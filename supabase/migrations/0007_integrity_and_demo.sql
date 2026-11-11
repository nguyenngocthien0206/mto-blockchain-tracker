-- 0007: integrity check and demo tools (SPEC section 9, section 17 points 9 and 36).

-- The head to compare against is the highest one ever saved. Using the latest
-- check instead would let a deleted last block pass from the second check on,
-- because that check saves the shorter chain as the new head.
create or replace function public.saved_ledger_head()
returns table (head_seq bigint, head_hash text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.head_seq, c.head_hash
  from public.integrity_checks c
  where c.head_seq is not null
  order by c.head_seq desc, c.requested_at desc
  limit 1
$$;

-- Runs verify_ledger on the server, stores the result with the current head,
-- and returns {id, result, block_count, head_seq, head_hash, saved_head, issues}.
-- Does not write a ledger block.
create or replace function public.run_integrity_check()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto', 'customer', 'admin']);
  v_saved record;
  v_report jsonb;
  v_result text;
  v_id uuid;
begin
  -- Same lock as append_ledger, so the head is not read halfway through a write.
  perform pg_advisory_xact_lock(727001);
  select * into v_saved from public.saved_ledger_head();
  v_report := public.verify_ledger(v_saved.head_seq, v_saved.head_hash);
  v_result := case when jsonb_array_length(v_report -> 'issues') = 0 then 'valid' else 'tampered' end;

  insert into public.integrity_checks (requested_by, result, block_count, head_seq, head_hash, details)
  values (
    v_caller,
    v_result,
    (v_report ->> 'block_count')::int,
    (v_report ->> 'head_seq')::bigint,
    v_report ->> 'head_hash',
    jsonb_build_object(
      'block_count', (v_report ->> 'block_count')::int,
      'issues', (select coalesce(jsonb_agg(i - 'message'), '[]') from jsonb_array_elements(v_report -> 'issues') i)
    )
  )
  returning id into v_id;

  return v_report || jsonb_build_object(
    'id', v_id,
    'result', v_result,
    'saved_head', case when v_saved.head_seq is null then null
                       else jsonb_build_object('seq', v_saved.head_seq, 'hash', v_saved.head_hash) end
  );
end
$$;

-- Demo only: edit a block's content without recomputing its hash, as someone
-- with database admin rights would. The original is kept for demo_restore.
create or replace function public.demo_tamper(p_seq bigint, p_new_content text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_block public.ledger_blocks;
begin
  perform public.require_role(array['admin']);
  select * into v_block from public.ledger_blocks where seq = p_seq for update;
  if not found then
    raise exception 'Không có khối số %.', p_seq;
  end if;
  if p_new_content is null then
    raise exception 'Cần nhập nội dung giả.';
  end if;

  insert into public.tamper_backups (seq, original_content) values (p_seq, v_block.content)
  on conflict (seq) do nothing;
  update public.ledger_blocks set content = p_new_content where seq = p_seq;
end
$$;

-- Demo only: put back every tampered block. Returns how many were restored.
create or replace function public.demo_restore()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  perform public.require_role(array['admin']);
  update public.ledger_blocks b set content = t.original_content
  from public.tamper_backups t where b.seq = t.seq;
  get diagnostics v_count = row_count;
  delete from public.tamper_backups;
  return v_count;
end
$$;
