-- 0002: shared helpers and the hash-chained ledger (SPEC sections 8 and 9).
-- The hash format must stay identical to src/lib/ledger.ts.

-- ---------------------------------------------------------------------------
-- Caller and access helpers. security definer so RLS policies can call them
-- without recursing into the RLS of profiles.
-- ---------------------------------------------------------------------------

create or replace function public.app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.can_read_shipment(p_shipment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.app_role()
    when 'mto' then true
    when 'admin' then true
    when 'customer' then exists (
      select 1 from public.shipments s where s.id = p_shipment_id and s.customer_id = auth.uid()
    )
    else false
  end
$$;

create or replace function public.role_label(p_role text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'mto' then 'nhân viên MTO'
    when 'customer' then 'khách hàng'
    when 'admin' then 'quản trị viên'
    else 'chưa có vai trò'
  end
$$;

-- Returns the caller's id, or raises a Vietnamese error the UI shows as-is.
create or replace function public.require_role(p_roles text[])
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.app_role();
  v_labels text;
begin
  if auth.uid() is null or v_role is null then
    raise exception 'Tài khoản của bạn chưa được quản trị viên cấp quyền.';
  end if;
  if not (v_role = any (p_roles)) then
    select string_agg(public.role_label(r), ' hoặc ') into v_labels from unnest(p_roles) as r;
    raise exception 'Bạn không có quyền làm thao tác này. Chỉ % mới được làm.', v_labels;
  end if;
  return auth.uid();
end
$$;

create or replace function public.fmt_date(p_date date)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_date, 'DD/MM/YYYY')
$$;

create or replace function public.fmt_local_date(p_ts timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_ts at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY')
$$;

create or replace function public.doc_type_label(p_doc_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_doc_type
    when 'purchase_contract' then 'Hợp đồng mua bán'
    when 'commercial_invoice' then 'Commercial Invoice'
    when 'packing_list' then 'Packing List'
    when 'booking_confirmation' then 'Xác nhận booking'
    when 'bill_of_lading' then 'Bill of Lading'
    when 'multimodal_transport_document' then 'Chứng từ vận tải đa phương thức'
    when 'freight_invoice' then 'Hoá đơn cước'
    when 'arrival_notice' then 'Arrival Notice'
    when 'customs_declaration' then 'Tờ khai hải quan'
    when 'delivery_order' then 'Delivery Order'
    when 'delivery_receipt' then 'Biên bản giao nhận'
    when 'other' then 'Khác'
    else p_doc_type
  end
$$;

-- ---------------------------------------------------------------------------
-- Ledger
-- ---------------------------------------------------------------------------

-- Every run of \r and \n becomes one space. Applied when a block is written,
-- never when verifying (same rule as normalizeLedgerText in ledger.ts).
create or replace function public.ledger_normalize(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(p_text, E'[\r\n]+', ' ', 'g')
$$;

-- seq | recorded_at | event_type | entity | content | actor_email | prev_hash, SHA-256, lowercase hex.
create or replace function public.ledger_hash(
  p_seq bigint,
  p_recorded_at text,
  p_event_type text,
  p_entity text,
  p_content text,
  p_actor_email text,
  p_prev_hash text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    extensions.digest(
      convert_to(
        p_seq::text || '|' || p_recorded_at || '|' || p_event_type || '|' || p_entity || '|'
          || p_content || '|' || p_actor_email || '|' || p_prev_hash,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  )
$$;

-- The only way blocks are written. Called inside the same transaction as the
-- data change it records.
create or replace function public.append_ledger(
  p_shipment_id uuid,
  p_event_type text,
  p_entity text,
  p_content jsonb
)
returns public.ledger_blocks
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev public.ledger_blocks;
  v_block public.ledger_blocks;
begin
  -- One fixed lock key so concurrent writers line up one after another.
  perform pg_advisory_xact_lock(727001);

  select * into v_prev from public.ledger_blocks order by seq desc limit 1;

  v_block.seq := coalesce(v_prev.seq, 0) + 1;
  v_block.shipment_id := p_shipment_id;
  v_block.recorded_at := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_block.event_type := public.ledger_normalize(p_event_type);
  v_block.entity := public.ledger_normalize(p_entity);
  -- jsonb::text gives a stable layout; the verifier hashes this exact string.
  v_block.content := public.ledger_normalize(p_content::text);
  v_block.actor_email := public.ledger_normalize(
    coalesce((select p.email from public.profiles p where p.id = auth.uid()), 'system')
  );
  v_block.prev_hash := coalesce(v_prev.hash, repeat('0', 64));
  v_block.hash := public.ledger_hash(
    v_block.seq, v_block.recorded_at, v_block.event_type, v_block.entity,
    v_block.content, v_block.actor_email, v_block.prev_hash
  );

  insert into public.ledger_blocks select (v_block).*;
  return v_block;
end
$$;

create or replace function public.ledger_issue(p_kind text, p_seq bigint, p_position bigint)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'kind', p_kind,
    'seq', p_seq,
    'position', p_position,
    'message', case p_kind
      when 'hash_mismatch' then format('Khối %s: nội dung đã bị sửa (hash không khớp)', p_seq)
      when 'broken_link' then format('Khối %s: không khớp hash của khối trước (chuỗi bị đứt)', p_seq)
      when 'bad_seq' then format('Khối ở vị trí %s: số thứ tự sai', p_position)
      when 'tail_missing' then 'Khối cuối có thể đã bị xoá'
    end
  )
$$;

-- Walks the whole chain (same checks, same order and same messages as
-- verifyChain in ledger.ts, full scope). Pass the saved head to detect a
-- deleted last block. Returns {block_count, head_seq, head_hash, issues}.
create or replace function public.verify_ledger(p_head_seq bigint default null, p_head_hash text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_block public.ledger_blocks;
  v_prev_seq bigint;
  v_prev_hash text;
  v_position bigint := 0;
  v_issues jsonb := '[]';
  v_head_block_hash text;
begin
  for v_block in select * from public.ledger_blocks order by seq loop
    v_position := v_position + 1;

    if v_block.seq <> coalesce(v_prev_seq + 1, 1) then
      v_issues := v_issues || public.ledger_issue('bad_seq', v_block.seq, v_position);
    end if;

    if public.ledger_hash(
      v_block.seq, v_block.recorded_at, v_block.event_type, v_block.entity,
      v_block.content, v_block.actor_email, v_block.prev_hash
    ) <> v_block.hash then
      v_issues := v_issues || public.ledger_issue('hash_mismatch', v_block.seq, v_position);
    end if;

    if v_block.prev_hash <> coalesce(v_prev_hash, repeat('0', 64)) then
      v_issues := v_issues || public.ledger_issue('broken_link', v_block.seq, v_position);
    end if;

    v_prev_seq := v_block.seq;
    v_prev_hash := v_block.hash;
  end loop;

  if p_head_seq is not null then
    select b.hash into v_head_block_hash from public.ledger_blocks b where b.seq = p_head_seq;
    if v_head_block_hash is null or v_head_block_hash <> p_head_hash then
      v_issues := v_issues || public.ledger_issue('tail_missing', p_head_seq, null);
    end if;
  end if;

  return jsonb_build_object(
    'block_count', v_position,
    'head_seq', v_prev_seq,
    'head_hash', v_prev_hash,
    'issues', v_issues
  );
end
$$;
