-- 0006: RPCs for documents, stage progress, payments and adjustments
-- (rules R4 to R12, R14; SPEC section 17 points 20 to 23).

-- ---------------------------------------------------------------------------
-- Documents (R11, R14)
-- ---------------------------------------------------------------------------

create or replace function public.customer_doc_types()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['purchase_contract', 'commercial_invoice', 'packing_list', 'delivery_receipt', 'other']
$$;

-- Shipment fields a document may update, by document type (point 23).
create or replace function public.doc_patch_fields(p_doc_type text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_doc_type
    when 'bill_of_lading' then array['bl_no', 'vessel_voyage', 'carrier']
    when 'arrival_notice' then array['eta']
    when 'customs_declaration' then array['customs_declaration_no', 'hs_code']
    when 'commercial_invoice' then array['invoice_no']
    when 'purchase_contract' then array['contract_no']
    else array[]::text[]
  end
$$;

-- Raises the reason when the caller cannot add a document of this type to
-- this stage. Returns the locked stage.
create or replace function public.assert_can_add_document(p_stage_id uuid, p_doc_type text)
returns public.stages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_stage public.stages;
begin
  perform public.require_role(array['mto', 'customer']);
  v_role := public.app_role();
  v_stage := public.lock_stage(p_stage_id);

  if p_doc_type is null or not (p_doc_type = any (public.doc_types())) then
    raise exception 'Loại chứng từ không hợp lệ.';
  end if;
  if v_role = 'customer' and not (p_doc_type = any (public.customer_doc_types())) then
    raise exception 'Khách hàng chỉ tải được hợp đồng mua bán, Commercial Invoice, Packing List, biên bản giao nhận hoặc chứng từ khác.';
  end if;
  if v_stage.status = 'locked' then
    raise exception 'Giai đoạn % đã khoá, không tải thêm chứng từ được.', v_stage.code;
  end if;
  if v_stage.status = 'awaiting_customer' then
    raise exception 'Giai đoạn % đang chờ khách hàng xác nhận, không tải thêm chứng từ được. Muốn bổ sung, khách hàng cần từ chối giai đoạn này trước.',
      v_stage.code;
  end if;
  return v_stage;
end
$$;

-- Called before uploading files, to fail early (point 20). No ledger block.
create or replace function public.check_can_add_document(p_stage_id uuid, p_doc_type text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_add_document(p_stage_id, p_doc_type);
  return true;
end
$$;

-- p_files: [{page_no, storage_path, file_sha256, file_name, size_bytes}], pages 1..n.
-- p_shipment_patch: optional shipment fields read from this document (MTO only).
create or replace function public.add_document(
  p_stage_id uuid,
  p_doc_type text,
  p_title text,
  p_issuer text,
  p_issued_date date,
  p_note text,
  p_files jsonb,
  p_shipment_patch jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_role text;
  v_stage public.stages;
  v_shipment public.shipments;
  v_document_id uuid := gen_random_uuid();
  v_file jsonb;
  v_count int;
  v_key text;
  v_prefix text;
begin
  v_stage := public.assert_can_add_document(p_stage_id, p_doc_type);
  v_role := public.app_role();
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if p_title is null or btrim(p_title) = '' then
    raise exception 'Cần nhập tên chứng từ.';
  end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) = 0 then
    raise exception 'Chứng từ cần có ít nhất một file.';
  end if;
  v_count := jsonb_array_length(p_files);
  if (select array_agg((e ->> 'page_no')::int order by (e ->> 'page_no')::int) from jsonb_array_elements(p_files) e)
     is distinct from (select array_agg(i order by i) from generate_series(1, v_count) i) then
    raise exception 'Số trang của chứng từ phải đánh liên tục từ 1 đến %.', v_count;
  end if;

  v_prefix := v_stage.shipment_id || '/' || v_stage.id || '/';
  for v_file in select jsonb_array_elements(p_files) loop
    perform public.assert_json_object(
      v_file, array['page_no', 'storage_path', 'file_sha256', 'file_name', 'size_bytes'], 'file chứng từ'
    );
    if coalesce(v_file ->> 'storage_path', '') not like v_prefix || '%' then
      raise exception 'Đường dẫn file không thuộc giai đoạn này.';
    end if;
    if coalesce(v_file ->> 'file_sha256', '') !~ '^[0-9a-f]{64}$' then
      raise exception 'Hash SHA-256 của file không hợp lệ.';
    end if;
    if lower(coalesce(v_file ->> 'file_name', '')) !~ '\.(jpe?g|png|pdf)$' then
      raise exception 'Chỉ nhận file jpg, png hoặc pdf.';
    end if;
    if coalesce((v_file ->> 'size_bytes')::bigint, 0) not between 1 and 10485760 then
      raise exception 'Mỗi file tối đa 10 MB.';
    end if;
  end loop;

  insert into public.documents (id, shipment_id, stage_id, doc_type, title, issuer, issued_date, note, uploaded_by)
  values (v_document_id, v_stage.shipment_id, v_stage.id, p_doc_type, btrim(p_title), p_issuer, p_issued_date, p_note, v_caller);

  insert into public.document_files (document_id, page_no, storage_path, file_sha256, file_name, size_bytes)
  select v_document_id, (e ->> 'page_no')::int, e ->> 'storage_path', e ->> 'file_sha256',
         e ->> 'file_name', (e ->> 'size_bytes')::bigint
  from jsonb_array_elements(p_files) e;

  perform public.append_ledger(
    v_stage.shipment_id,
    'document_added',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage', v_stage.code,
      'doc_type', p_doc_type,
      'title', btrim(p_title),
      'issuer', p_issuer,
      'issued_date', p_issued_date,
      'uploaded_by_role', v_role,
      'pages', (select jsonb_agg(jsonb_build_object(
                  'page_no', (e ->> 'page_no')::int, 'file_name', e ->> 'file_name',
                  'file_sha256', e ->> 'file_sha256', 'size_bytes', (e ->> 'size_bytes')::bigint
                ) order by (e ->> 'page_no')::int)
                from jsonb_array_elements(p_files) e)
    )
  );

  if p_shipment_patch is not null and p_shipment_patch <> '{}' then
    if v_role <> 'mto' then
      raise exception 'Chỉ nhân viên MTO mới cập nhật được thông tin lô hàng từ chứng từ.';
    end if;
    if jsonb_typeof(p_shipment_patch) <> 'object' then
      raise exception 'Dữ liệu cập nhật lô hàng không đúng định dạng.';
    end if;
    for v_key in select jsonb_object_keys(p_shipment_patch) loop
      if not (v_key = any (public.doc_patch_fields(p_doc_type))) then
        raise exception 'Chứng từ loại % không cập nhật được trường "%".',
          public.doc_type_label(p_doc_type), public.shipment_field_label(v_key);
      end if;
    end loop;
    perform public.apply_shipment_patch(
      v_stage.shipment_id,
      p_shipment_patch,
      jsonb_build_object('document_title', btrim(p_title), 'doc_type', p_doc_type, 'stage', v_stage.code)
    );
  end if;

  return v_document_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Stage progress (R4 to R8, R12, R14)
-- ---------------------------------------------------------------------------

create or replace function public.update_stage_note(p_stage_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stage public.stages;
  v_shipment public.shipments;
  v_gd0 public.stages;
begin
  perform public.require_role(array['mto']);
  v_stage := public.lock_stage(p_stage_id);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if v_stage.status = 'locked' then
    raise exception 'Giai đoạn % đã khoá, không sửa ghi chú được nữa. Nếu cần thay đổi, hãy thêm điều chỉnh.', v_stage.code;
  end if;
  if v_stage.status = 'awaiting_customer' then
    raise exception 'Giai đoạn % đang chờ khách hàng xác nhận, không sửa ghi chú được. Muốn sửa, khách hàng cần từ chối giai đoạn này trước.',
      v_stage.code;
  end if;
  v_gd0 := public.gd0_of(v_stage.shipment_id);
  if v_gd0.status = 'awaiting_customer' then
    raise exception '%', public.frozen_message();
  end if;
  if v_stage.note is not distinct from p_note then
    return;
  end if;

  update public.stages set note = p_note where id = p_stage_id;

  perform public.append_ledger(
    v_stage.shipment_id,
    'stage_note_updated',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object('shipment', v_shipment.code, 'stage', v_stage.code, 'old', v_stage.note, 'new', p_note)
  );
end
$$;

create or replace function public.complete_stage(p_stage_id uuid, p_actual_date date, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto']);
  v_stage public.stages;
  v_shipment public.shipments;
  v_prev public.stages;
  v_missing text;
  v_empty_fees text;
begin
  v_stage := public.lock_stage(p_stage_id);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if v_stage.status = 'awaiting_customer' then
    raise exception 'Giai đoạn % đã báo hoàn thành và đang chờ khách hàng xác nhận.', v_stage.code;
  end if;
  if v_stage.status = 'locked' then
    raise exception 'Giai đoạn % đã khoá.', v_stage.code;
  end if;
  if p_actual_date is null then
    raise exception 'Cần nhập ngày thực tế trước khi báo hoàn thành.';
  end if;

  if v_stage.sort_order > 0 then
    select * into v_prev from public.stages
    where shipment_id = v_stage.shipment_id and sort_order = v_stage.sort_order - 1;
    if v_prev.status <> 'locked' then
      raise exception 'Cần khoá % trước khi báo hoàn thành %.', v_prev.code, v_stage.code;
    end if;
  end if;

  select string_agg(public.doc_type_label(t), ', ' order by t) into v_missing
  from unnest(v_stage.required_doc_types) as t
  where not exists (select 1 from public.documents d where d.stage_id = v_stage.id and d.doc_type = t);
  if v_missing is not null then
    raise exception 'Giai đoạn % còn thiếu chứng từ: %. Hãy tải lên trước khi báo hoàn thành.', v_stage.code, v_missing;
  end if;

  if v_stage.sort_order = 0 then
    select string_agg(name, ', ' order by name) into v_empty_fees
    from public.fees where shipment_id = v_stage.shipment_id and amount is null;
    if v_empty_fees is not null then
      raise exception 'Còn khoản phí chưa có số tiền: %. Cần điền trước khi chốt kế hoạch.', v_empty_fees;
    end if;
  end if;

  update public.stages set
    status = 'awaiting_customer',
    actual_date = p_actual_date,
    note = p_note,
    completed_by = v_caller,
    completed_at = now()
  where id = p_stage_id;

  perform public.append_ledger(
    v_stage.shipment_id,
    'stage_completed',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage', v_stage.code,
      'stage_name', v_stage.name,
      'planned_date', v_stage.planned_date,
      'actual_date', p_actual_date,
      'deviation_days', p_actual_date - v_stage.planned_date,
      'note', p_note
    )
  );
end
$$;

create or replace function public.assert_stage_customer(p_stage public.stages)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['customer']);
begin
  if not exists (select 1 from public.shipments where id = p_stage.shipment_id and customer_id = v_caller) then
    raise exception 'Chỉ khách hàng của lô hàng này mới được xác nhận hoặc từ chối.';
  end if;
  return v_caller;
end
$$;

create or replace function public.confirm_stage(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid;
  v_stage public.stages;
  v_shipment public.shipments;
  v_is_last boolean;
  v_content jsonb;
begin
  perform public.require_role(array['customer']);
  v_stage := public.lock_stage(p_stage_id);
  v_caller := public.assert_stage_customer(v_stage);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if v_stage.status = 'not_started' then
    raise exception 'Giai đoạn % chưa được báo hoàn thành nên chưa xác nhận được.', v_stage.code;
  end if;
  if v_stage.status = 'locked' then
    raise exception 'Giai đoạn % đã khoá rồi.', v_stage.code;
  end if;

  update public.stages set status = 'locked', confirmed_by = v_caller, confirmed_at = now()
  where id = p_stage_id;

  v_content := jsonb_build_object(
    'shipment', v_shipment.code,
    'stage', v_stage.code,
    'stage_name', v_stage.name,
    'actual_date', v_stage.actual_date,
    'fees_due', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'amount', amount, 'currency', currency) order by name), '[]')
                 from public.fees where stage_id = p_stage_id)
  );

  if v_stage.sort_order = 0 then
    -- Confirming GD0 is agreeing to the whole shipment (point 30): record it all.
    v_content := v_content || jsonb_build_object(
      'shipment_info', (select to_jsonb(s) - 'id' - 'status' - 'created_by' - 'created_at' - 'customer_id'
                        from public.shipments s where s.id = v_stage.shipment_id),
      'customer_email', (select p.email from public.profiles p where p.id = v_shipment.customer_id),
      'containers', (select coalesce(jsonb_agg(public.container_snapshot(c) order by c.container_no), '[]')
                     from public.containers c where c.shipment_id = v_stage.shipment_id),
      'stages', (select jsonb_agg(public.stage_snapshot(s) order by s.sort_order)
                 from public.stages s where s.shipment_id = v_stage.shipment_id),
      'fees', (select coalesce(jsonb_agg(public.fee_snapshot(f) order by f.name), '[]')
               from public.fees f where f.shipment_id = v_stage.shipment_id)
    );
    update public.shipments set status = 'in_transit' where id = v_stage.shipment_id;
  end if;

  perform public.append_ledger(v_stage.shipment_id, 'stage_confirmed', v_shipment.code || ' ' || v_stage.code, v_content);

  select not exists (
    select 1 from public.stages where shipment_id = v_stage.shipment_id and sort_order > v_stage.sort_order
  ) into v_is_last;
  if v_is_last then
    update public.shipments set status = 'delivered' where id = v_stage.shipment_id;
    perform public.append_ledger(
      v_stage.shipment_id,
      'shipment_delivered',
      v_shipment.code,
      jsonb_build_object(
        'shipment', v_shipment.code,
        'last_stage', v_stage.code,
        'delivered_date', v_stage.actual_date,
        'stage_count', v_stage.sort_order + 1
      )
    );
  end if;
end
$$;

create or replace function public.reject_stage(p_stage_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid;
  v_stage public.stages;
  v_shipment public.shipments;
begin
  perform public.require_role(array['customer']);
  v_stage := public.lock_stage(p_stage_id);
  v_caller := public.assert_stage_customer(v_stage);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if v_stage.status <> 'awaiting_customer' then
    raise exception 'Chỉ từ chối được giai đoạn đang chờ khách hàng xác nhận.';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'Cần nhập lý do từ chối.';
  end if;

  -- Keep actual_date and note so MTO can fix them; clear who completed it.
  update public.stages set
    status = 'not_started',
    rejection_reason = btrim(p_reason),
    rejected_by = v_caller,
    rejected_at = now(),
    completed_by = null,
    completed_at = null
  where id = p_stage_id;

  perform public.append_ledger(
    v_stage.shipment_id,
    'stage_rejected',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object('shipment', v_shipment.code, 'stage', v_stage.code, 'reason', btrim(p_reason))
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Payments (R10) and adjustments (R8)
-- ---------------------------------------------------------------------------

create or replace function public.confirm_payment(p_fee_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto']);
  v_fee public.fees;
  v_stage public.stages;
  v_shipment public.shipments;
begin
  select * into v_fee from public.fees where id = p_fee_id;
  if not found then
    raise exception 'Không tìm thấy khoản phí.';
  end if;
  v_shipment := public.lock_shipment(v_fee.shipment_id);
  select * into v_fee from public.fees where id = p_fee_id for update;
  select * into v_stage from public.stages where id = v_fee.stage_id;

  if v_fee.payment_status = 'paid' then
    raise exception 'Khoản phí "%" đã được xác nhận thanh toán rồi.', v_fee.name;
  end if;
  if v_stage.status <> 'locked' then
    raise exception 'Khoản phí "%" chưa đến hạn: giai đoạn % chưa khoá.', v_fee.name, v_stage.code;
  end if;
  if v_fee.amount is null then
    raise exception 'Khoản phí "%" chưa có số tiền.', v_fee.name;
  end if;

  update public.fees set payment_status = 'paid', paid_confirmed_by = v_caller, paid_confirmed_at = now()
  where id = p_fee_id;

  perform public.append_ledger(
    v_fee.shipment_id,
    'payment_confirmed',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage_code', v_stage.code,
      'fee_name', v_fee.name,
      'payee', v_fee.payee,
      'amount', v_fee.amount,
      'currency', v_fee.currency
    )
  );
end
$$;

create or replace function public.add_adjustment(p_stage_id uuid, p_old_content text, p_new_content text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto', 'customer']);
  v_role text := public.app_role();
  v_stage public.stages;
  v_shipment public.shipments;
  v_id uuid;
begin
  v_stage := public.lock_stage(p_stage_id);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;

  if v_stage.status <> 'locked' then
    raise exception 'Chỉ thêm điều chỉnh cho giai đoạn đã khoá. Giai đoạn chưa khoá thì sửa trực tiếp.';
  end if;
  if p_new_content is null or btrim(p_new_content) = '' then
    raise exception 'Cần nhập nội dung điều chỉnh.';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'Cần nhập lý do điều chỉnh.';
  end if;

  insert into public.adjustments (shipment_id, stage_id, old_content, new_content, reason, created_by, author_role)
  values (v_stage.shipment_id, v_stage.id, p_old_content, btrim(p_new_content), btrim(p_reason), v_caller, v_role)
  returning id into v_id;

  perform public.append_ledger(
    v_stage.shipment_id,
    'adjustment_added',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage', v_stage.code,
      'author_role', v_role,
      'old_content', p_old_content,
      'new_content', btrim(p_new_content),
      'reason', btrim(p_reason)
    )
  );
  return v_id;
end
$$;
