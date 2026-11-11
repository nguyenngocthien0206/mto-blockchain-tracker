-- 0005: RPCs for accounts, shipments, containers, the plan and the fee table
-- (SPEC sections 8 and 10, rules R2, R3, R15). Every RPC checks the caller's
-- role, checks the rules, raises a Vietnamese error the UI shows as-is, and
-- writes a ledger block in the same transaction.

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create or replace function public.assert_json_object(p_obj jsonb, p_allowed text[], p_what text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
begin
  if p_obj is null or jsonb_typeof(p_obj) <> 'object' then
    raise exception 'Dữ liệu % gửi lên không đúng định dạng.', p_what;
  end if;
  for v_key in select jsonb_object_keys(p_obj) loop
    if not (v_key = any (p_allowed)) then
      raise exception 'Không sửa được trường "%" của %.', v_key, p_what;
    end if;
  end loop;
end
$$;

create or replace function public.shipment_general_fields()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'customer_id', 'shipper', 'consignee', 'delivery_address', 'port_of_loading', 'port_of_discharge',
    'final_destination', 'transport_modes', 'incoterm', 'goods_description', 'packages',
    'gross_weight_kg', 'volume_cbm'
  ]
$$;

create or replace function public.shipment_operational_fields()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'bl_no', 'carrier', 'vessel_voyage', 'eta', 'hs_code', 'contract_no', 'invoice_no',
    'customs_declaration_no', 'notes', 'extra_fields'
  ]
$$;

create or replace function public.shipment_field_label(p_field text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_field
    when 'customer_id' then 'Khách hàng'
    when 'shipper' then 'Shipper'
    when 'consignee' then 'Consignee'
    when 'delivery_address' then 'Địa chỉ giao hàng'
    when 'port_of_loading' then 'Cảng xếp hàng'
    when 'port_of_discharge' then 'Cảng dỡ hàng'
    when 'final_destination' then 'Nơi giao cuối'
    when 'transport_modes' then 'Phương thức vận tải'
    when 'incoterm' then 'Điều kiện giao hàng'
    when 'goods_description' then 'Mô tả hàng hoá'
    when 'packages' then 'Số kiện'
    when 'gross_weight_kg' then 'Trọng lượng'
    when 'volume_cbm' then 'Thể tích'
    when 'bl_no' then 'Số B/L'
    when 'carrier' then 'Hãng vận chuyển'
    when 'vessel_voyage' then 'Tàu và chuyến'
    when 'eta' then 'ETA'
    when 'hs_code' then 'Mã HS'
    when 'contract_no' then 'Số hợp đồng'
    when 'invoice_no' then 'Số invoice'
    when 'customs_declaration_no' then 'Số tờ khai hải quan'
    when 'notes' then 'Ghi chú lô hàng'
    when 'extra_fields' then 'Thông tin bổ sung'
    else p_field
  end
$$;

create or replace function public.assert_customer(p_customer_id uuid)
returns public.profiles
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = p_customer_id;
  if not found or v_profile.role is distinct from 'customer' then
    raise exception 'Khách hàng được chọn không phải tài khoản khách hàng.';
  end if;
  return v_profile;
end
$$;

-- Business checks on a shipment row before insert or update.
create or replace function public.validate_shipment(p_row public.shipments)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
begin
  perform public.assert_customer(p_row.customer_id);
  if p_row.port_of_loading is null or btrim(p_row.port_of_loading) = '' then
    raise exception 'Cần nhập cảng xếp hàng.';
  end if;
  if p_row.final_destination is null or btrim(p_row.final_destination) = '' then
    raise exception 'Cần nhập nơi giao cuối.';
  end if;
  if p_row.goods_description is null or btrim(p_row.goods_description) = '' then
    raise exception 'Cần nhập mô tả hàng hoá.';
  end if;
  if p_row.transport_modes is null or not (p_row.transport_modes <@ public.transport_mode_codes()) then
    raise exception 'Phương thức vận tải không hợp lệ.';
  end if;
  if p_row.packages < 0 or p_row.gross_weight_kg < 0 or p_row.volume_cbm < 0 then
    raise exception 'Số kiện, trọng lượng và thể tích không được âm.';
  end if;
  if p_row.extra_fields is null or jsonb_typeof(p_row.extra_fields) <> 'array' then
    raise exception 'Thông tin bổ sung phải là danh sách các dòng có nhãn và giá trị.';
  end if;
  for v_item in select jsonb_array_elements(p_row.extra_fields) loop
    if jsonb_typeof(v_item) <> 'object'
      or jsonb_typeof(v_item -> 'label') is distinct from 'string'
      or btrim(v_item ->> 'label') = ''
      or jsonb_typeof(v_item -> 'value') is distinct from 'string' then
      raise exception 'Thông tin bổ sung phải là danh sách các dòng có nhãn và giá trị.';
    end if;
  end loop;
end
$$;

-- Lock the shipment row and check the caller may act on it. Locking the
-- shipment first (before its stages) keeps lock order the same everywhere.
create or replace function public.lock_shipment(p_shipment_id uuid)
returns public.shipments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment public.shipments;
begin
  select * into v_shipment from public.shipments where id = p_shipment_id for update;
  if not found or not public.can_read_shipment(p_shipment_id) then
    raise exception 'Không tìm thấy lô hàng hoặc bạn không có quyền với lô hàng này.';
  end if;
  return v_shipment;
end
$$;

create or replace function public.lock_stage(p_stage_id uuid)
returns public.stages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment_id uuid;
  v_stage public.stages;
begin
  select shipment_id into v_shipment_id from public.stages where id = p_stage_id;
  if not found then
    raise exception 'Không tìm thấy giai đoạn.';
  end if;
  perform public.lock_shipment(v_shipment_id);
  select * into v_stage from public.stages where id = p_stage_id for update;
  return v_stage;
end
$$;

create or replace function public.gd0_of(p_shipment_id uuid)
returns public.stages
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.stages where shipment_id = p_shipment_id and sort_order = 0
$$;

create or replace function public.frozen_message()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'GD0 đang chờ khách hàng xác nhận nên toàn bộ lô hàng tạm khoá. Muốn sửa, khách hàng cần từ chối GD0 trước.'
$$;

-- R2: the plan (stages, planned dates, required documents, fees) and the
-- general information can change only while GD0 is not_started.
create or replace function public.assert_plan_editable(p_shipment_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_gd0 public.stages := public.gd0_of(p_shipment_id);
begin
  if v_gd0.status = 'awaiting_customer' then
    raise exception '%', public.frozen_message();
  elsif v_gd0.status = 'locked' then
    raise exception 'Kế hoạch đã chốt ngày %, không sửa được nữa. Nếu cần thay đổi, hãy thêm điều chỉnh.',
      public.fmt_local_date(v_gd0.confirmed_at);
  end if;
end
$$;

-- R2, R3: operational information can change until delivered, except while
-- GD0 or any other stage is waiting for the customer.
create or replace function public.assert_operational_editable(p_shipment_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_gd0 public.stages := public.gd0_of(p_shipment_id);
  v_waiting text;
begin
  select status into v_status from public.shipments where id = p_shipment_id;
  if v_status = 'delivered' then
    raise exception 'Lô hàng đã giao xong, không sửa thông tin được nữa.';
  end if;
  if v_gd0.status = 'awaiting_customer' then
    raise exception '%', public.frozen_message();
  end if;
  select code into v_waiting from public.stages
  where shipment_id = p_shipment_id and status = 'awaiting_customer'
  order by sort_order limit 1;
  if v_waiting is not null then
    raise exception 'Giai đoạn % đang chờ khách hàng xác nhận nên thông tin vận hành tạm khoá. Muốn sửa, khách hàng cần từ chối giai đoạn đó trước.',
      v_waiting;
  end if;
end
$$;

-- Planned dates must not go down along the stage order (equal dates are fine).
create or replace function public.assert_planned_dates(p_shipment_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_stage record;
  v_last_date date;
  v_last_code text;
begin
  for v_stage in
    select code, planned_date from public.stages
    where shipment_id = p_shipment_id and planned_date is not null
    order by sort_order
  loop
    if v_last_date is not null and v_stage.planned_date < v_last_date then
      raise exception 'Ngày kế hoạch của % (%) sớm hơn % (%). Ngày kế hoạch không được giảm theo thứ tự giai đoạn.',
        v_stage.code, public.fmt_date(v_stage.planned_date), v_last_code, public.fmt_date(v_last_date);
    end if;
    v_last_date := v_stage.planned_date;
    v_last_code := v_stage.code;
  end loop;
end
$$;

create or replace function public.renumber_stages(p_shipment_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.stages s
  set sort_order = r.new_order, code = 'GD' || r.new_order
  from (
    select id, (row_number() over (order by sort_order) - 1)::int as new_order
    from public.stages where shipment_id = p_shipment_id
  ) r
  where s.id = r.id and (s.sort_order <> r.new_order or s.code <> 'GD' || r.new_order)
$$;

create or replace function public.container_snapshot(p_row public.containers)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'container_no', p_row.container_no, 'type', p_row.type, 'seal_no', p_row.seal_no,
    'packages', p_row.packages, 'gross_kg', p_row.gross_kg, 'cbm', p_row.cbm
  )
$$;

create or replace function public.stage_snapshot(p_row public.stages)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'code', p_row.code, 'name', p_row.name, 'description', p_row.description,
    'planned_date', p_row.planned_date, 'required_doc_types', to_jsonb(p_row.required_doc_types)
  )
$$;

create or replace function public.fee_snapshot(p_row public.fees)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'stage_code', (select s.code from public.stages s where s.id = p_row.stage_id),
    'name', p_row.name, 'payee', p_row.payee, 'amount', p_row.amount,
    'currency', p_row.currency, 'note', p_row.note
  )
$$;

create or replace function public.validate_container(p_row public.containers)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_row.container_no is null or btrim(p_row.container_no) = '' then
    raise exception 'Cần nhập số container.';
  end if;
  if p_row.packages < 0 or p_row.gross_kg < 0 or p_row.cbm < 0 then
    raise exception 'Số kiện, trọng lượng và thể tích của container không được âm.';
  end if;
end
$$;

create or replace function public.validate_stage(p_row public.stages)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_row.name is null or btrim(p_row.name) = '' then
    raise exception 'Cần nhập tên giai đoạn.';
  end if;
  if p_row.required_doc_types is null or not (p_row.required_doc_types <@ public.doc_types()) then
    raise exception 'Loại chứng từ bắt buộc không hợp lệ.';
  end if;
end
$$;

create or replace function public.validate_fee(p_row public.fees)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_stage public.stages;
begin
  if p_row.name is null or btrim(p_row.name) = '' then
    raise exception 'Cần nhập tên khoản phí.';
  end if;
  if p_row.currency is null or p_row.currency not in ('VND', 'USD') then
    raise exception 'Tiền tệ chỉ được là VND hoặc USD.';
  end if;
  if p_row.amount < 0 then
    raise exception 'Số tiền không được âm.';
  end if;
  select * into v_stage from public.stages where id = p_row.stage_id and shipment_id = p_row.shipment_id;
  if not found then
    raise exception 'Khoản phí phải gắn với một giai đoạn của lô hàng này.';
  end if;
  if v_stage.sort_order = 0 then
    raise exception 'Khoản phí phải gắn với một giai đoạn từ GD1 trở đi, không gắn với GD0.';
  end if;
end
$$;

-- Insert a container, turning a duplicate number into a readable error.
create or replace function public.insert_container(p_row public.containers)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.validate_container(p_row);
  insert into public.containers select (p_row).*;
exception
  when unique_violation then
    raise exception 'Container % đã có trong lô hàng này.', p_row.container_no;
end
$$;

-- Shared by update_shipment_info and add_document: applies a patch of shipment
-- fields under R2 and R3 and writes one shipment_info_updated block with old
-- and new values. Returns the changes (empty object when nothing changed).
create or replace function public.apply_shipment_patch(p_shipment_id uuid, p_patch jsonb, p_source jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.shipments;
  v_new public.shipments;
  v_gd0 public.stages;
  v_key text;
  v_changes jsonb := '{}';
  v_content jsonb;
begin
  v_old := public.lock_shipment(p_shipment_id);
  perform public.assert_json_object(
    p_patch, public.shipment_general_fields() || public.shipment_operational_fields(), 'lô hàng'
  );
  perform public.assert_operational_editable(p_shipment_id);

  v_gd0 := public.gd0_of(p_shipment_id);
  if v_gd0.status = 'locked' then
    for v_key in select jsonb_object_keys(p_patch) loop
      if v_key = any (public.shipment_general_fields()) then
        raise exception 'Trường "%" đã đóng băng từ khi chốt kế hoạch. Nếu cần thay đổi, hãy thêm điều chỉnh.',
          public.shipment_field_label(v_key);
      end if;
    end loop;
  end if;

  v_new := jsonb_populate_record(v_old, p_patch);
  perform public.validate_shipment(v_new);

  for v_key in select jsonb_object_keys(p_patch) loop
    if to_jsonb(v_old) -> v_key is distinct from to_jsonb(v_new) -> v_key then
      v_changes := v_changes || jsonb_build_object(
        v_key, jsonb_build_object('old', to_jsonb(v_old) -> v_key, 'new', to_jsonb(v_new) -> v_key)
      );
    end if;
  end loop;

  if v_changes = '{}' then
    return v_changes;
  end if;

  update public.shipments set
    customer_id = v_new.customer_id,
    shipper = v_new.shipper,
    consignee = v_new.consignee,
    delivery_address = v_new.delivery_address,
    port_of_loading = v_new.port_of_loading,
    port_of_discharge = v_new.port_of_discharge,
    final_destination = v_new.final_destination,
    transport_modes = v_new.transport_modes,
    incoterm = v_new.incoterm,
    goods_description = v_new.goods_description,
    packages = v_new.packages,
    gross_weight_kg = v_new.gross_weight_kg,
    volume_cbm = v_new.volume_cbm,
    bl_no = v_new.bl_no,
    carrier = v_new.carrier,
    vessel_voyage = v_new.vessel_voyage,
    eta = v_new.eta,
    hs_code = v_new.hs_code,
    contract_no = v_new.contract_no,
    invoice_no = v_new.invoice_no,
    customs_declaration_no = v_new.customs_declaration_no,
    notes = v_new.notes,
    extra_fields = v_new.extra_fields
  where id = p_shipment_id;

  v_content := jsonb_build_object('shipment', v_old.code, 'changes', v_changes);
  if p_source is not null then
    v_content := v_content || jsonb_build_object('source', p_source);
  end if;
  perform public.append_ledger(p_shipment_id, 'shipment_info_updated', v_old.code, v_content);
  return v_changes;
end
$$;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------

create or replace function public.set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['admin']);
  v_target public.profiles;
begin
  if p_role is not null and p_role not in ('mto', 'customer', 'admin') then
    raise exception 'Vai trò không hợp lệ.';
  end if;

  -- Serialise role changes so two admins cannot demote each other at once.
  perform pg_advisory_xact_lock(727002);

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'Không tìm thấy tài khoản.';
  end if;
  if v_target.role is not distinct from p_role then
    return;
  end if;
  if v_target.role = 'admin'
    and (select count(*) from public.profiles where role = 'admin') = 1 then
    if v_target.id = v_caller then
      raise exception 'Bạn là quản trị viên cuối cùng nên không tự hạ quyền của mình được.';
    end if;
  end if;

  update public.profiles set role = p_role where id = p_user_id;

  perform public.append_ledger(
    null,
    'user_role_set',
    'user ' || v_target.email,
    jsonb_build_object('email', v_target.email, 'old_role', v_target.role, 'new_role', p_role)
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Shipments
-- ---------------------------------------------------------------------------

create or replace function public.next_shipment_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_next int;
begin
  -- Month of creation in Vietnam time; the counter restarts at 001 each month.
  perform pg_advisory_xact_lock(727003);
  v_prefix := 'LH-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-';
  select coalesce(max(substring(code from length(v_prefix) + 1)::int), 0) + 1 into v_next
  from public.shipments
  where code like v_prefix || '%' and substring(code from length(v_prefix) + 1) ~ '^[0-9]+$';
  return v_prefix || lpad(v_next::text, 3, '0');
end
$$;

-- payload: shipment fields (general and operational), plus
--   containers: [{container_no, type, seal_no, packages, gross_kg, cbm}]
--   stages:     [{name, description, planned_date, required_doc_types}], first one is GD0
--   fees:       [{stage_index, name, payee, amount, currency, note}], stage_index >= 1
create or replace function public.create_shipment(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto']);
  v_fields jsonb;
  v_row public.shipments;
  v_container public.containers;
  v_stage public.stages;
  v_fee public.fees;
  v_item jsonb;
  v_index int;
  v_stage_ids uuid[] := '{}';
  v_stage_count int;
  v_customer public.profiles;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Dữ liệu lô hàng gửi lên không đúng định dạng.';
  end if;
  v_fields := p_payload - 'containers' - 'stages' - 'fees';
  perform public.assert_json_object(
    v_fields, public.shipment_general_fields() || public.shipment_operational_fields(), 'lô hàng'
  );

  v_row := jsonb_populate_record(null::public.shipments, v_fields);
  v_row.id := gen_random_uuid();
  v_row.code := public.next_shipment_code();
  v_row.status := 'planning';
  v_row.created_by := v_caller;
  v_row.created_at := now();
  v_row.transport_modes := coalesce(v_row.transport_modes, '{}');
  v_row.extra_fields := coalesce(v_row.extra_fields, '[]');
  if v_row.customer_id is null then
    raise exception 'Cần chọn khách hàng.';
  end if;
  perform public.validate_shipment(v_row);
  insert into public.shipments select (v_row).*;

  for v_item in select jsonb_array_elements(coalesce(p_payload -> 'containers', '[]')) loop
    perform public.assert_json_object(
      v_item, array['container_no', 'type', 'seal_no', 'packages', 'gross_kg', 'cbm'], 'container'
    );
    v_container := jsonb_populate_record(null::public.containers, v_item);
    v_container.id := gen_random_uuid();
    v_container.shipment_id := v_row.id;
    perform public.insert_container(v_container);
  end loop;

  v_stage_count := jsonb_array_length(coalesce(p_payload -> 'stages', '[]'));
  if v_stage_count = 0 then
    raise exception 'Kế hoạch cần có ít nhất giai đoạn GD0.';
  end if;
  for v_item, v_index in
    select e, (o - 1)::int from jsonb_array_elements(p_payload -> 'stages') with ordinality as t (e, o)
  loop
    perform public.assert_json_object(
      v_item, array['name', 'description', 'planned_date', 'required_doc_types'], 'giai đoạn'
    );
    v_stage := jsonb_populate_record(null::public.stages, v_item);
    v_stage.id := gen_random_uuid();
    v_stage.shipment_id := v_row.id;
    v_stage.sort_order := v_index;
    v_stage.code := 'GD' || v_index;
    v_stage.status := 'not_started';
    v_stage.required_doc_types := coalesce(v_stage.required_doc_types, '{}');
    perform public.validate_stage(v_stage);
    insert into public.stages select (v_stage).*;
    v_stage_ids := v_stage_ids || v_stage.id;
  end loop;
  perform public.assert_planned_dates(v_row.id);

  for v_item in select jsonb_array_elements(coalesce(p_payload -> 'fees', '[]')) loop
    perform public.assert_json_object(
      v_item, array['stage_index', 'name', 'payee', 'amount', 'currency', 'note'], 'khoản phí'
    );
    v_index := (v_item ->> 'stage_index')::int;
    if v_index is null or v_index < 1 or v_index >= v_stage_count then
      raise exception 'Khoản phí "%" phải gắn với một giai đoạn từ GD1 trở đi.', v_item ->> 'name';
    end if;
    v_fee := jsonb_populate_record(null::public.fees, v_item - 'stage_index');
    v_fee.id := gen_random_uuid();
    v_fee.shipment_id := v_row.id;
    v_fee.stage_id := v_stage_ids[v_index + 1];
    v_fee.payment_status := 'unpaid';
    perform public.validate_fee(v_fee);
    insert into public.fees select (v_fee).*;
  end loop;

  select * into v_customer from public.profiles where id = v_row.customer_id;
  perform public.append_ledger(
    v_row.id,
    'shipment_created',
    v_row.code,
    jsonb_build_object(
      'shipment', v_row.code,
      'customer_email', v_customer.email,
      'port_of_loading', v_row.port_of_loading,
      'final_destination', v_row.final_destination,
      'transport_modes', to_jsonb(v_row.transport_modes),
      'containers', (select coalesce(jsonb_agg(c.container_no order by c.container_no), '[]')
                     from public.containers c where c.shipment_id = v_row.id),
      'stages', (select jsonb_agg(public.stage_snapshot(s) order by s.sort_order)
                 from public.stages s where s.shipment_id = v_row.id),
      'fees', (select coalesce(jsonb_agg(public.fee_snapshot(f) order by f.name), '[]')
               from public.fees f where f.shipment_id = v_row.id)
    )
  );
  return v_row.id;
end
$$;

-- New planning shipment copying information, containers, stages and fees;
-- not progress, documents, adjustments or ledger (SPEC section 2).
create or replace function public.duplicate_shipment(p_shipment_id uuid, p_customer_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := public.require_role(array['mto']);
  v_source public.shipments;
  v_row public.shipments;
  v_stage public.stages;
  v_new_stage_id uuid;
begin
  v_source := public.lock_shipment(p_shipment_id);
  perform public.assert_customer(p_customer_id);

  v_row := v_source;
  v_row.id := gen_random_uuid();
  v_row.code := public.next_shipment_code();
  v_row.status := 'planning';
  v_row.customer_id := p_customer_id;
  v_row.created_by := v_caller;
  v_row.created_at := now();
  insert into public.shipments select (v_row).*;

  insert into public.containers (shipment_id, container_no, type, seal_no, packages, gross_kg, cbm)
  select v_row.id, container_no, type, seal_no, packages, gross_kg, cbm
  from public.containers where shipment_id = p_shipment_id;

  for v_stage in select * from public.stages where shipment_id = p_shipment_id order by sort_order loop
    insert into public.stages (shipment_id, code, sort_order, name, description, required_doc_types, planned_date)
    values (v_row.id, v_stage.code, v_stage.sort_order, v_stage.name, v_stage.description,
            v_stage.required_doc_types, v_stage.planned_date)
    returning id into v_new_stage_id;

    insert into public.fees (shipment_id, stage_id, name, payee, amount, currency, note)
    select v_row.id, v_new_stage_id, name, payee, amount, currency, note
    from public.fees where stage_id = v_stage.id;
  end loop;

  perform public.append_ledger(
    v_row.id,
    'shipment_duplicated',
    v_row.code,
    jsonb_build_object(
      'shipment', v_row.code,
      'source_shipment', v_source.code,
      'customer_email', (select email from public.profiles where id = p_customer_id)
    )
  );
  return v_row.id;
end
$$;

create or replace function public.update_shipment_info(p_shipment_id uuid, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['mto']);
  return public.apply_shipment_patch(p_shipment_id, p_patch);
end
$$;

-- ---------------------------------------------------------------------------
-- Containers (operational information, R3)
-- ---------------------------------------------------------------------------

create or replace function public.upsert_container(p_shipment_id uuid, p_container jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment public.shipments;
  v_old public.containers;
  v_new public.containers;
begin
  perform public.require_role(array['mto']);
  v_shipment := public.lock_shipment(p_shipment_id);
  perform public.assert_json_object(
    p_container, array['id', 'container_no', 'type', 'seal_no', 'packages', 'gross_kg', 'cbm'], 'container'
  );
  perform public.assert_operational_editable(p_shipment_id);

  if p_container ? 'id' and p_container ->> 'id' is not null then
    select * into v_old from public.containers
    where id = (p_container ->> 'id')::uuid and shipment_id = p_shipment_id for update;
    if not found then
      raise exception 'Không tìm thấy container trong lô hàng này.';
    end if;
    v_new := jsonb_populate_record(v_old, p_container - 'id');
    perform public.validate_container(v_new);
    if public.container_snapshot(v_old) = public.container_snapshot(v_new) then
      return v_old.id;
    end if;
    begin
      update public.containers set
        container_no = v_new.container_no, type = v_new.type, seal_no = v_new.seal_no,
        packages = v_new.packages, gross_kg = v_new.gross_kg, cbm = v_new.cbm
      where id = v_old.id;
    exception
      when unique_violation then
        raise exception 'Container % đã có trong lô hàng này.', v_new.container_no;
    end;
  else
    v_new := jsonb_populate_record(null::public.containers, p_container - 'id');
    v_new.id := gen_random_uuid();
    v_new.shipment_id := p_shipment_id;
    perform public.insert_container(v_new);
  end if;

  perform public.append_ledger(
    p_shipment_id,
    'container_upserted',
    v_shipment.code || ' ' || v_new.container_no,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'container_no', v_new.container_no,
      'old', case when v_old.id is null then null else public.container_snapshot(v_old) end,
      'new', public.container_snapshot(v_new)
    )
  );
  return v_new.id;
end
$$;

create or replace function public.remove_container(p_container_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_container public.containers;
  v_shipment public.shipments;
begin
  perform public.require_role(array['mto']);
  select * into v_container from public.containers where id = p_container_id;
  if not found then
    raise exception 'Không tìm thấy container.';
  end if;
  v_shipment := public.lock_shipment(v_container.shipment_id);
  perform public.assert_operational_editable(v_container.shipment_id);

  delete from public.containers where id = p_container_id;

  perform public.append_ledger(
    v_container.shipment_id,
    'container_removed',
    v_shipment.code || ' ' || v_container.container_no,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'container_no', v_container.container_no,
      'old', public.container_snapshot(v_container)
    )
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Stages of the plan (R2, R15)
-- ---------------------------------------------------------------------------

create or replace function public.upsert_stage(p_shipment_id uuid, p_stage jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment public.shipments;
  v_old public.stages;
  v_new public.stages;
begin
  perform public.require_role(array['mto']);
  v_shipment := public.lock_shipment(p_shipment_id);
  perform public.assert_json_object(
    p_stage, array['id', 'name', 'description', 'planned_date', 'required_doc_types'], 'giai đoạn'
  );
  perform public.assert_plan_editable(p_shipment_id);

  if p_stage ? 'id' and p_stage ->> 'id' is not null then
    select * into v_old from public.stages
    where id = (p_stage ->> 'id')::uuid and shipment_id = p_shipment_id for update;
    if not found then
      raise exception 'Không tìm thấy giai đoạn trong lô hàng này.';
    end if;
    v_new := jsonb_populate_record(v_old, p_stage - 'id');
    perform public.validate_stage(v_new);
    if public.stage_snapshot(v_old) = public.stage_snapshot(v_new) then
      return v_old.id;
    end if;
    update public.stages set
      name = v_new.name, description = v_new.description,
      planned_date = v_new.planned_date, required_doc_types = v_new.required_doc_types
    where id = v_old.id;
  else
    v_new := jsonb_populate_record(null::public.stages, p_stage - 'id');
    v_new.id := gen_random_uuid();
    v_new.shipment_id := p_shipment_id;
    select coalesce(max(sort_order), -1) + 1 into v_new.sort_order from public.stages where shipment_id = p_shipment_id;
    v_new.code := 'GD' || v_new.sort_order;
    v_new.status := 'not_started';
    v_new.required_doc_types := coalesce(v_new.required_doc_types, '{}');
    perform public.validate_stage(v_new);
    insert into public.stages select (v_new).*;
  end if;

  perform public.assert_planned_dates(p_shipment_id);

  perform public.append_ledger(
    p_shipment_id,
    'stage_upserted',
    v_shipment.code || ' ' || v_new.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage', v_new.code,
      'old', case when v_old.id is null then null else public.stage_snapshot(v_old) end,
      'new', public.stage_snapshot(v_new)
    )
  );
  return v_new.id;
end
$$;

create or replace function public.remove_stage(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stage public.stages;
  v_shipment public.shipments;
  v_fee_count int;
  v_doc_count int;
begin
  perform public.require_role(array['mto']);
  v_stage := public.lock_stage(p_stage_id);
  select * into v_shipment from public.shipments where id = v_stage.shipment_id;
  perform public.assert_plan_editable(v_stage.shipment_id);

  if v_stage.sort_order = 0 then
    raise exception 'Không xoá được GD0 "Chốt kế hoạch vận chuyển".';
  end if;
  select count(*) into v_fee_count from public.fees where stage_id = p_stage_id;
  if v_fee_count > 0 then
    raise exception 'Giai đoạn % đang có % khoản phí, hãy chuyển hoặc xoá phí trước.', v_stage.code, v_fee_count;
  end if;
  select count(*) into v_doc_count from public.documents where stage_id = p_stage_id;
  if v_doc_count > 0 then
    raise exception 'Giai đoạn % đang có % chứng từ. Chứng từ không xoá được nên giai đoạn này cũng không xoá được.',
      v_stage.code, v_doc_count;
  end if;

  delete from public.stages where id = p_stage_id;
  perform public.renumber_stages(v_stage.shipment_id);

  perform public.append_ledger(
    v_stage.shipment_id,
    'stage_removed',
    v_shipment.code || ' ' || v_stage.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage', v_stage.code,
      'old', public.stage_snapshot(v_stage),
      'stages_after', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name) order by sort_order), '[]')
                       from public.stages where shipment_id = v_stage.shipment_id)
    )
  );
end
$$;

-- p_stage_ids: every stage id of the shipment, in the new order, GD0 first.
create or replace function public.reorder_stages(p_shipment_id uuid, p_stage_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment public.shipments;
  v_gd0 public.stages;
  v_old_order jsonb;
begin
  perform public.require_role(array['mto']);
  v_shipment := public.lock_shipment(p_shipment_id);
  perform public.assert_plan_editable(p_shipment_id);
  v_gd0 := public.gd0_of(p_shipment_id);

  if p_stage_ids is null
    or cardinality(p_stage_ids) <> (select count(distinct x) from unnest(p_stage_ids) as x)
    or (select array_agg(id order by id) from public.stages where shipment_id = p_shipment_id)
       is distinct from (select array_agg(x order by x) from unnest(p_stage_ids) as x) then
    raise exception 'Danh sách giai đoạn không khớp với lô hàng.';
  end if;
  if p_stage_ids[1] <> v_gd0.id then
    raise exception 'GD0 "Chốt kế hoạch vận chuyển" phải luôn đứng đầu.';
  end if;

  select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by sort_order) into v_old_order
  from public.stages where shipment_id = p_shipment_id;

  update public.stages s
  set sort_order = (t.o - 1)::int, code = 'GD' || (t.o - 1)
  from unnest(p_stage_ids) with ordinality as t (id, o)
  where s.id = t.id;

  perform public.assert_planned_dates(p_shipment_id);

  perform public.append_ledger(
    p_shipment_id,
    'stages_reordered',
    v_shipment.code,
    jsonb_build_object(
      'shipment', v_shipment.code,
      'old', v_old_order,
      'new', (select jsonb_agg(jsonb_build_object('code', code, 'name', name) order by sort_order)
              from public.stages where shipment_id = p_shipment_id)
    )
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Fee table (R2)
-- ---------------------------------------------------------------------------

create or replace function public.upsert_fee(p_shipment_id uuid, p_fee jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shipment public.shipments;
  v_old public.fees;
  v_new public.fees;
  v_new_snapshot jsonb;
begin
  perform public.require_role(array['mto']);
  v_shipment := public.lock_shipment(p_shipment_id);
  perform public.assert_json_object(
    p_fee, array['id', 'stage_id', 'name', 'payee', 'amount', 'currency', 'note'], 'khoản phí'
  );
  perform public.assert_plan_editable(p_shipment_id);

  if p_fee ? 'id' and p_fee ->> 'id' is not null then
    select * into v_old from public.fees
    where id = (p_fee ->> 'id')::uuid and shipment_id = p_shipment_id for update;
    if not found then
      raise exception 'Không tìm thấy khoản phí trong lô hàng này.';
    end if;
    v_new := jsonb_populate_record(v_old, p_fee - 'id');
    perform public.validate_fee(v_new);
    v_new_snapshot := public.fee_snapshot(v_new);
    if public.fee_snapshot(v_old) = v_new_snapshot then
      return v_old.id;
    end if;
    update public.fees set
      stage_id = v_new.stage_id, name = v_new.name, payee = v_new.payee,
      amount = v_new.amount, currency = v_new.currency, note = v_new.note
    where id = v_old.id;
  else
    v_new := jsonb_populate_record(null::public.fees, p_fee - 'id');
    v_new.id := gen_random_uuid();
    v_new.shipment_id := p_shipment_id;
    v_new.payment_status := 'unpaid';
    perform public.validate_fee(v_new);
    insert into public.fees select (v_new).*;
    v_new_snapshot := public.fee_snapshot(v_new);
  end if;

  perform public.append_ledger(
    p_shipment_id,
    'fee_upserted',
    v_shipment.code || ' ' || (v_new_snapshot ->> 'stage_code'),
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage_code', v_new_snapshot ->> 'stage_code',
      'fee_name', v_new.name,
      'old', case when v_old.id is null then null else public.fee_snapshot(v_old) end,
      'new', v_new_snapshot
    )
  );
  return v_new.id;
end
$$;

create or replace function public.remove_fee(p_fee_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fee public.fees;
  v_shipment public.shipments;
  v_snapshot jsonb;
begin
  perform public.require_role(array['mto']);
  select * into v_fee from public.fees where id = p_fee_id;
  if not found then
    raise exception 'Không tìm thấy khoản phí.';
  end if;
  v_shipment := public.lock_shipment(v_fee.shipment_id);
  perform public.assert_plan_editable(v_fee.shipment_id);
  v_snapshot := public.fee_snapshot(v_fee);

  delete from public.fees where id = p_fee_id;

  perform public.append_ledger(
    v_fee.shipment_id,
    'fee_removed',
    v_shipment.code || ' ' || (v_snapshot ->> 'stage_code'),
    jsonb_build_object(
      'shipment', v_shipment.code,
      'stage_code', v_snapshot ->> 'stage_code',
      'fee_name', v_fee.name,
      'old', v_snapshot
    )
  );
end
$$;
