-- supabase/tests.sql: checks rules R1 to R15, the ledger and the grants
-- (SPEC section 12 M2, section 17 points 19 and 35).
--
-- How to run: paste the whole file into the Supabase SQL Editor of the dev
-- project and press Run. Nothing is kept: every test runs inside one
-- subtransaction that is rolled back at the end on purpose, and the helper
-- functions live in pg_temp (gone when the session ends). The last statement
-- returns the result table: first row is the total, then failures, then passes.
--
-- Fake users are inserted straight into auth.users with fixed UUIDs, given
-- their role directly, and each one is impersonated with SET ROLE
-- authenticated plus request.jwt.claims, the way PostgREST does it.

create or replace function pg_temp.t_login(p_user uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.t_logout()
returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Runs a statement; returns null when it succeeds, else the error message.
create or replace function pg_temp.t_try(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlerrm;
end $$;

create or replace function pg_temp.t_value(p_sql text)
returns text language plpgsql as $$
declare
  v text;
begin
  execute p_sql into v;
  return v;
exception when others then
  return 'LỖI: ' || sqlerrm;
end $$;

create or replace function pg_temp.t_row(p_rule text, p_test text, p_passed boolean, p_detail text default null)
returns jsonb language sql as $$
  select jsonb_build_object('rule', p_rule, 'test', p_test, 'passed', coalesce(p_passed, false), 'detail', p_detail)
$$;

create or replace function pg_temp.t_ok(p_rule text, p_test text, p_sql text)
returns jsonb language plpgsql as $$
declare
  v_err text := pg_temp.t_try(p_sql);
begin
  return pg_temp.t_row(p_rule, p_test, v_err is null, 'Lỗi: ' || v_err);
end $$;

create or replace function pg_temp.t_err(p_rule text, p_test text, p_sql text, p_expected text)
returns jsonb language plpgsql as $$
declare
  v_err text := pg_temp.t_try(p_sql);
begin
  return pg_temp.t_row(
    p_rule, p_test,
    v_err is not null and position(p_expected in v_err) > 0,
    case
      when v_err is null then 'Không báo lỗi. Mong đợi lỗi chứa: ' || p_expected
      when position(p_expected in v_err) = 0 then 'Lỗi khác: ' || v_err || ' | mong đợi: ' || p_expected
    end
  );
end $$;

create or replace function pg_temp.t_eq(p_rule text, p_test text, p_sql text, p_expected text)
returns jsonb language plpgsql as $$
declare
  v text := pg_temp.t_value(p_sql);
begin
  return pg_temp.t_row(
    p_rule, p_test, v is not distinct from p_expected,
    case when v is distinct from p_expected
      then 'Nhận: ' || coalesce(v, 'null') || ' | mong đợi: ' || coalesce(p_expected, 'null') end
  );
end $$;

-- Read the newest block whoever is signed in (runs as the table owner).
create or replace function pg_temp.t_last_event()
returns text language sql security definer as $$
  select event_type from public.ledger_blocks order by seq desc limit 1
$$;

create or replace function pg_temp.t_last_content()
returns jsonb language sql security definer as $$
  select content::jsonb from public.ledger_blocks order by seq desc limit 1
$$;

-- p_pages fake files for one document, with valid paths and 64-hex hashes.
create or replace function pg_temp.t_files(p_shipment uuid, p_stage uuid, p_pages int, p_ext text default 'pdf')
returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'page_no', i,
    'storage_path', p_shipment || '/' || p_stage || '/' || gen_random_uuid() || '-trang-' || i || '.' || p_ext,
    'file_sha256', md5(p_stage::text || i) || md5(i || p_stage::text),
    'file_name', 'trang-' || i || '.' || p_ext,
    'size_bytes', 1000 * i
  ) order by i)
  from generate_series(1, p_pages) i
$$;

create or replace function pg_temp.mto_tests()
returns table (no int, rule text, test text, result text, detail text)
language plpgsql as $$
declare
  r jsonb := '[]';
  v_step text := 'chuẩn bị';
  -- fake users
  v_a uuid := '00000000-0000-4000-8000-00000000a001';
  v_m uuid := '00000000-0000-4000-8000-00000000b001';
  v_c1 uuid := '00000000-0000-4000-8000-00000000c001';
  v_c2 uuid := '00000000-0000-4000-8000-00000000c002';
  v_p uuid := '00000000-0000-4000-8000-00000000d001';
  v_x uuid := '00000000-0000-4000-8000-00000000e001';
  v_y uuid := '00000000-0000-4000-8000-00000000e002';
  -- shipments, stages, fees
  v_s1 uuid; v_s2 uuid; v_s3 uuid;
  v_code1 text; v_code2 text;
  v_g0 uuid; v_g1 uuid; v_g2 uuid; v_g3 uuid; v_new_stage uuid;
  v_s2_g1 uuid;
  v_fee_sea uuid; v_fee_inland uuid;
  v_seq bigint;
  v_report jsonb;
  v_zeros text := repeat('0', 64);
  v_vec1_content text := '{"email": "mto@example.com", "new_role": "mto", "old_role": null}';
  v_vec2_content text := '{"note": "Hàng xếp lên tàu | B/L A56FX30735", "stage": "GD1", "shipment": "LH-2511-001", "actual_date": "2025-11-08", "planned_date": "2025-11-07", "deviation_days": 1}';
begin
  begin -- everything below is rolled back at the end

    -- ======================================================================
    v_step := 'sổ cái: vector và định dạng';
    -- Same reference vectors as src/lib/ledger.test.ts: SQL and TS must agree.
    r := r || pg_temp.t_eq('Sổ cái', 'Hash vector 1 giống hệt bên TypeScript',
      format('select public.ledger_hash(1, %L, %L, %L, %L, %L, %L)',
        '2025-11-07T02:15:30.123Z', 'user_role_set', 'user mto@example.com', v_vec1_content, 'admin@example.com', v_zeros),
      '2d8d6b23de5ec30e9c9bf2ee50e64c519443a92f0a131841854b1001bccba30d');
    r := r || pg_temp.t_eq('Sổ cái', 'Hash vector 2 (tiếng Việt, có | trong nội dung) giống hệt bên TypeScript',
      format('select public.ledger_hash(2, %L, %L, %L, %L, %L, %L)',
        '2025-11-07T02:20:00.000Z', 'stage_completed', 'LH-2511-001 GD1', v_vec2_content, 'mto@example.com',
        '2d8d6b23de5ec30e9c9bf2ee50e64c519443a92f0a131841854b1001bccba30d'),
      '3f5d36036d13373387b71981aac4b396062e866ae9249cb86a2215d5158e2a99');
    r := r || pg_temp.t_eq('Sổ cái', 'jsonb::text tạo đúng chuỗi JSON của vector 2',
      $q$select jsonb_build_object('deviation_days', 1, 'planned_date', '2025-11-07', 'actual_date', '2025-11-08',
            'shipment', 'LH-2511-001', 'stage', 'GD1', 'note', 'Hàng xếp lên tàu | B/L A56FX30735')::text$q$,
      v_vec2_content);
    r := r || pg_temp.t_eq('Sổ cái', 'Mỗi chuỗi \r\n liền nhau thành một dấu cách',
      $q$select public.ledger_normalize(E'a\r\n\r\nb\nc\rd\n')$q$, 'a b c d ');

    -- ======================================================================
    v_step := 'đăng ký: trigger tạo profile';
    begin
      -- Pretend no admin exists yet; undone at the end of this block.
      update public.profiles set role = null where role = 'admin';
      insert into auth.users (id, aud, role, email, raw_user_meta_data) values
        (v_x, 'authenticated', 'authenticated', 'first@mto-tests.invalid',
         '{"full_name": "  Nguyễn Văn A ", "organization": "Công ty MTO"}'),
        (v_y, 'authenticated', 'authenticated', 'second@mto-tests.invalid', '{}');
      r := r || pg_temp.t_eq('Đăng ký', 'Chưa có admin thì người đăng ký đầu tiên tự thành admin',
        format('select role from public.profiles where id = %L', v_x), 'admin');
      r := r || pg_temp.t_eq('Đăng ký', 'Người đăng ký sau có role = null',
        format('select coalesce(role, %L) from public.profiles where id = %L', 'null', v_y), 'null');
      r := r || pg_temp.t_eq('Đăng ký', 'Họ tên và công ty lấy từ form đăng ký, bỏ khoảng trắng thừa',
        format('select full_name || %L || organization from public.profiles where id = %L', ' / ', v_x),
        'Nguyễn Văn A / Công ty MTO');
      r := r || pg_temp.t_eq('Đăng ký', 'Cấp admin tự động ghi khối user_role_set, người thực hiện là system',
        $q$select event_type || ' ' || actor_email || ' ' || (shipment_id is null)::text
           from public.ledger_blocks order by seq desc limit 1$q$,
        'user_role_set system true');
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Đăng ký', 'Khối test trigger chạy được', false, sqlerrm);
      end if;
    end;

    -- ======================================================================
    v_step := 'tạo user giả';
    insert into auth.users (id, aud, role, email, raw_user_meta_data) values
      (v_a, 'authenticated', 'authenticated', 'admin@mto-tests.invalid', '{"full_name": "Admin Test"}'),
      (v_m, 'authenticated', 'authenticated', 'mto@mto-tests.invalid', '{"full_name": "MTO Test"}'),
      (v_c1, 'authenticated', 'authenticated', 'customer1@mto-tests.invalid', '{"full_name": "Khách 1"}'),
      (v_c2, 'authenticated', 'authenticated', 'customer2@mto-tests.invalid', '{"full_name": "Khách 2"}'),
      (v_p, 'authenticated', 'authenticated', 'pending@mto-tests.invalid', '{"full_name": "Chờ duyệt"}');
    update public.profiles set role = 'admin' where id = v_a;
    update public.profiles set role = 'mto' where id = v_m;
    update public.profiles set role = 'customer' where id in (v_c1, v_c2);
    update public.profiles set role = null where id = v_p;

    -- ======================================================================
    v_step := 'tài khoản: set_user_role';
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_err('Tài khoản', 'Khách hàng không cấp được vai trò',
      format('select public.set_user_role(%L, %L)', v_p, 'mto'), 'Chỉ quản trị viên');
    perform pg_temp.t_login(v_p);
    r := r || pg_temp.t_err('Tài khoản', 'Người chưa có vai trò không gọi được RPC',
      format('select public.set_user_role(%L, %L)', v_p, 'admin'), 'chưa được quản trị viên cấp quyền');
    perform pg_temp.t_login(v_a);
    r := r || pg_temp.t_err('Tài khoản', 'Vai trò lạ bị từ chối',
      format('select public.set_user_role(%L, %L)', v_p, 'boss'), 'Vai trò không hợp lệ');
    r := r || pg_temp.t_ok('Tài khoản', 'Admin cấp vai trò khách hàng cho người đang chờ',
      format('select public.set_user_role(%L, %L)', v_p, 'customer'));
    r := r || pg_temp.t_eq('Tài khoản', 'Cấp vai trò ghi khối user_role_set không gắn lô hàng, có vai trò cũ và mới',
      $q$select event_type || ' ' || (shipment_id is null)::text || ' ' || (content::jsonb ->> 'new_role')
                || ' ' || coalesce(content::jsonb ->> 'old_role', 'null')
         from public.ledger_blocks order by seq desc limit 1$q$,
      'user_role_set true customer null');
    r := r || pg_temp.t_ok('Tài khoản', 'Admin thu hồi vai trò (về chờ cấp quyền)',
      format('select public.set_user_role(%L, null)', v_p));
    perform pg_temp.t_logout();
    begin
      -- Make the test admin the only admin; undone at the end of this block.
      update public.profiles set role = null where role = 'admin' and id <> v_a;
      perform pg_temp.t_login(v_a);
      r := r || pg_temp.t_err('Tài khoản', 'Admin cuối cùng không tự hạ quyền được',
        format('select public.set_user_role(%L, %L)', v_a, 'mto'), 'quản trị viên cuối cùng');
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Tài khoản', 'Khối test admin cuối cùng chạy được', false, sqlerrm);
      end if;
    end;

    -- ======================================================================
    v_step := 'tạo lô hàng S1, S2';
    perform pg_temp.t_login(v_a);
    r := r || pg_temp.t_err('R2', 'Admin không tạo được lô hàng',
      format('select public.create_shipment(%L)', jsonb_build_object('customer_id', v_c1)), 'Chỉ nhân viên MTO');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('R2', 'Thiếu mô tả hàng hoá thì không tạo được lô',
      format('select public.create_shipment(%L)', jsonb_build_object(
        'customer_id', v_c1, 'port_of_loading', 'Shanghai', 'final_destination', 'Tây Ninh',
        'stages', '[{"name": "Chốt kế hoạch vận chuyển"}]'::jsonb)),
      'Cần nhập mô tả hàng hoá');
    r := r || pg_temp.t_err('R2', 'Khách hàng phải là tài khoản vai trò customer',
      format('select public.create_shipment(%L)', jsonb_build_object(
        'customer_id', v_m, 'port_of_loading', 'Shanghai', 'final_destination', 'Tây Ninh',
        'goods_description', 'Thép', 'stages', '[{"name": "Chốt kế hoạch vận chuyển"}]'::jsonb)),
      'không phải tài khoản khách hàng');
    r := r || pg_temp.t_err('R2', 'Ngày kế hoạch giảm dần thì không tạo được lô',
      format('select public.create_shipment(%L)', jsonb_build_object(
        'customer_id', v_c1, 'port_of_loading', 'Shanghai', 'final_destination', 'Tây Ninh',
        'goods_description', 'Thép',
        'stages', '[{"name": "Chốt kế hoạch", "planned_date": "2025-11-07"},
                    {"name": "Lên tàu", "planned_date": "2025-11-06"}]'::jsonb)),
      'không được giảm');

    v_s1 := public.create_shipment(jsonb_build_object(
      'customer_id', v_c1,
      'shipper', 'SHANDONG',
      'consignee', 'JINYU (VIETNAM) TIRE CO., LTD',
      'port_of_loading', 'Shanghai, China',
      'port_of_discharge', 'Cát Lái, TP. Hồ Chí Minh',
      'final_destination', 'Nhà máy JINYU, KCN Phước Đông, Tây Ninh',
      'transport_modes', '["sea", "road"]'::jsonb,
      'incoterm', 'FOB Shanghai',
      'goods_description', 'Kết cấu thép, khung đỡ thiết bị',
      'packages', 12, 'gross_weight_kg', 44635, 'volume_cbm', 225.37,
      'vessel_voyage', 'WAN HAI 296 / S049',
      'extra_fields', '[{"label": "Trọng lượng tịnh", "value": "39.811 kg"}]'::jsonb,
      'containers', '[{"container_no": "BHCU4999983", "type": "40SD96", "seal_no": "IAAH919873"},
                      {"container_no": "IAAU1016794", "type": "40SD96", "seal_no": "IAAH919877"}]'::jsonb,
      'stages', '[{"name": "Chốt kế hoạch vận chuyển", "planned_date": "2025-11-07",
                   "required_doc_types": ["commercial_invoice", "packing_list"]},
                  {"name": "Hàng xếp lên tàu tại Shanghai", "planned_date": "2025-11-07",
                   "required_doc_types": ["bill_of_lading"]},
                  {"name": "Hàng đến cảng Cát Lái", "planned_date": "2025-11-14",
                   "required_doc_types": ["arrival_notice"]},
                  {"name": "Giao hàng tại nhà máy Tây Ninh", "planned_date": "2025-11-17",
                   "required_doc_types": []}]'::jsonb,
      'fees', '[{"stage_index": 1, "name": "Cước biển", "payee": "Realogistics (Qingdao)", "amount": 2425, "currency": "USD"},
                {"stage_index": 2, "name": "THC", "payee": "Interasia Lines Vietnam", "amount": 27692500, "currency": "VND"},
                {"stage_index": 3, "name": "Vận chuyển nội địa", "payee": "Công ty MTO", "amount": null, "currency": "VND"}]'::jsonb
    ));
    r := r || pg_temp.t_eq('R13', 'Tạo lô hàng ghi khối shipment_created', 'select pg_temp.t_last_event()', 'shipment_created');
    r := r || pg_temp.t_row('R2', 'Hai giai đoạn cùng ngày kế hoạch (GD0, GD1 cùng 07/11) vẫn tạo được', v_s1 is not null);

    v_s2 := public.create_shipment(jsonb_build_object(
      'customer_id', v_c2, 'port_of_loading', 'Busan', 'final_destination', 'Bình Dương',
      'goods_description', 'Linh kiện điện tử',
      'stages', '[{"name": "Chốt kế hoạch vận chuyển"}, {"name": "Giao hàng"}]'::jsonb,
      'fees', '[{"stage_index": 1, "name": "Cước", "amount": 100, "currency": "USD"}]'::jsonb
    ));

    select code into v_code1 from public.shipments where id = v_s1;
    select code into v_code2 from public.shipments where id = v_s2;
    r := r || pg_temp.t_row('Mã lô', 'Mã lô dạng LH-YYMM-NNN theo tháng giờ Việt Nam',
      v_code1 like 'LH-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-%'
        and v_code1 ~ '^LH-[0-9]{4}-[0-9]{3,}$',
      v_code1);
    r := r || pg_temp.t_row('Mã lô', 'Lô tạo sau trong cùng tháng tăng số thứ tự lên 1',
      substring(v_code2 from 9)::int = substring(v_code1 from 9)::int + 1, v_code1 || ' rồi ' || v_code2);
    r := r || pg_temp.t_eq('R2', 'Lô mới ở trạng thái planning', format('select status from public.shipments where id = %L', v_s1), 'planning');
    r := r || pg_temp.t_eq('R2', 'Giai đoạn được đánh mã GD0 đến GD3 theo thứ tự',
      format('select string_agg(code, %L order by sort_order) from public.stages where shipment_id = %L', ',', v_s1),
      'GD0,GD1,GD2,GD3');

    select id into v_g0 from public.stages where shipment_id = v_s1 and sort_order = 0;
    select id into v_g1 from public.stages where shipment_id = v_s1 and sort_order = 1;
    select id into v_g2 from public.stages where shipment_id = v_s1 and sort_order = 2;
    select id into v_g3 from public.stages where shipment_id = v_s1 and sort_order = 3;
    select id into v_s2_g1 from public.stages where shipment_id = v_s2 and sort_order = 1;
    select id into v_fee_sea from public.fees where shipment_id = v_s1 and name = 'Cước biển';
    select id into v_fee_inland from public.fees where shipment_id = v_s1 and name = 'Vận chuyển nội địa';

    -- ======================================================================
    v_step := 'R1 và quyền ghi trực tiếp';
    r := r || pg_temp.t_err('R1', 'MTO không insert thẳng vào stages được',
      format('insert into public.stages (shipment_id, code, sort_order, name) values (%L, %L, 9, %L)', v_s1, 'GD9', 'x'),
      'permission denied');
    r := r || pg_temp.t_err('R1', 'MTO không update thẳng trạng thái giai đoạn được',
      format('update public.stages set status = %L where id = %L', 'locked', v_g0), 'permission denied');
    r := r || pg_temp.t_err('R1', 'MTO không update thẳng phí sang đã trả được',
      format('update public.fees set payment_status = %L where id = %L', 'paid', v_fee_sea), 'permission denied');
    r := r || pg_temp.t_err('R1', 'MTO không sửa thẳng sổ cái được',
      'update public.ledger_blocks set content = content', 'permission denied');
    r := r || pg_temp.t_err('R1', 'MTO không xoá sổ cái được', 'delete from public.ledger_blocks', 'permission denied');
    r := r || pg_temp.t_err('R13', 'Client không gọi được append_ledger',
      $q$select public.append_ledger(null, 'x', 'y', '{}')$q$, 'permission denied');
    r := r || pg_temp.t_err('R13', 'Client không gọi được verify_ledger trực tiếp',
      'select public.verify_ledger()', 'permission denied');
    r := r || pg_temp.t_err('R13', 'Client không gọi được hàm nội bộ apply_shipment_patch',
      format('select public.apply_shipment_patch(%L, %L)', v_s1, '{}'), 'permission denied');
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_err('R1', 'Khách hàng không tự đổi vai trò của mình được',
      format('update public.profiles set role = %L where id = %L', 'admin', v_c1), 'permission denied');
    r := r || pg_temp.t_ok('R1', 'Khách hàng tự sửa họ tên của mình được',
      format('update public.profiles set full_name = %L where id = %L', 'Khách Một', v_c1));
    perform pg_temp.t_login(v_c1);
    perform pg_temp.t_try(format('update public.profiles set full_name = %L where id = %L', 'Bị sửa', v_c2));
    perform pg_temp.t_logout();
    r := r || pg_temp.t_eq('R1', 'Khách hàng không sửa được profile người khác',
      format('select full_name from public.profiles where id = %L', v_c2), 'Khách 2');
    r := r || pg_temp.t_eq('R1', 'Họ tên mới của khách hàng đã được lưu',
      format('select full_name from public.profiles where id = %L', v_c1), 'Khách Một');

    -- ======================================================================
    v_step := 'R2: sửa khi đang lập kế hoạch';
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_err('R2', 'Khách hàng không sửa được thông tin lô',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"shipper": "X"}'), 'Chỉ nhân viên MTO');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_ok('R2', 'MTO sửa thông tin chung khi GD0 chưa thực hiện',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"shipper": "SHANDONG JINYU RUBBER"}'));
    r := r || pg_temp.t_eq('R2', 'Khối shipment_info_updated ghi giá trị cũ và mới',
      $q$select pg_temp.t_last_event() || ' ' || (pg_temp.t_last_content() #>> '{changes,shipper,old}')
                || ' -> ' || (pg_temp.t_last_content() #>> '{changes,shipper,new}')$q$,
      'shipment_info_updated SHANDONG -> SHANDONG JINYU RUBBER');
    r := r || pg_temp.t_err('R2', 'Không sửa được trường hệ thống như status',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"status": "delivered"}'), 'Không sửa được trường "status"');
    r := r || pg_temp.t_err('R2', 'Thông tin bổ sung sai định dạng bị từ chối',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"extra_fields": [{"label": ""}]}'), 'Thông tin bổ sung');
    r := r || pg_temp.t_err('R2', 'Sửa ngày kế hoạch làm giảm thứ tự bị chặn',
      format('select public.upsert_stage(%L, %L)', v_s1, jsonb_build_object('id', v_g2, 'planned_date', '2025-11-01')),
      'không được giảm');
    r := r || pg_temp.t_err('R2', 'Phí không gắn được vào GD0',
      format('select public.upsert_fee(%L, %L)', v_s1,
        jsonb_build_object('stage_id', v_g0, 'name', 'Phí lạ', 'amount', 1, 'currency', 'USD')),
      'không gắn với GD0');
    r := r || pg_temp.t_err('R2', 'Tiền tệ chỉ nhận VND hoặc USD',
      format('select public.upsert_fee(%L, %L)', v_s1,
        jsonb_build_object('stage_id', v_g1, 'name', 'Phí lạ', 'amount', 1, 'currency', 'EUR')),
      'VND hoặc USD');

    v_new_stage := public.upsert_stage(v_s1, '{"name": "Kiểm hoá", "planned_date": "2025-11-17"}');
    r := r || pg_temp.t_eq('R2', 'Thêm giai đoạn mới thì nhận mã GD4 ở cuối',
      format('select code from public.stages where id = %L', v_new_stage), 'GD4');
    r := r || pg_temp.t_err('R2', 'GD0 phải luôn đứng đầu khi đổi thứ tự',
      format('select public.reorder_stages(%L, %L)', v_s1, array[v_g1, v_g0, v_g2, v_g3, v_new_stage]), 'luôn đứng đầu');
    r := r || pg_temp.t_err('R2', 'Danh sách đổi thứ tự phải đủ mọi giai đoạn',
      format('select public.reorder_stages(%L, %L)', v_s1, array[v_g0, v_g1, v_g2]), 'không khớp');
    r := r || pg_temp.t_ok('R2', 'Đổi thứ tự giai đoạn được khi đang lập kế hoạch',
      format('select public.reorder_stages(%L, %L)', v_s1, array[v_g0, v_g1, v_g2, v_new_stage, v_g3]));
    r := r || pg_temp.t_eq('R2', 'Đổi thứ tự xong thì mã giai đoạn được đánh lại',
      format('select string_agg(name, %L order by sort_order) from public.stages where shipment_id = %L and code in (%L, %L)',
        ' | ', v_s1, 'GD3', 'GD4'),
      'Kiểm hoá | Giao hàng tại nhà máy Tây Ninh');
    r := r || pg_temp.t_eq('R13', 'Đổi thứ tự ghi khối stages_reordered', 'select pg_temp.t_last_event()', 'stages_reordered');

    -- R15
    r := r || pg_temp.t_err('R15', 'Không xoá được GD0',
      format('select public.remove_stage(%L)', v_g0), 'Không xoá được GD0');
    r := r || pg_temp.t_err('R15', 'Không xoá được giai đoạn đang có phí, báo rõ số khoản phí',
      format('select public.remove_stage(%L)', v_g1), 'Giai đoạn GD1 đang có 1 khoản phí, hãy chuyển hoặc xoá phí trước.');
    r := r || pg_temp.t_ok('R15', 'Xoá được giai đoạn không có phí và chứng từ',
      format('select public.remove_stage(%L)', v_new_stage));
    r := r || pg_temp.t_eq('R15', 'Xoá xong thì các giai đoạn sau được đánh mã lại',
      format('select code from public.stages where id = %L', v_g3), 'GD3');
    r := r || pg_temp.t_eq('R13', 'Xoá giai đoạn ghi khối stage_removed', 'select pg_temp.t_last_event()', 'stage_removed');

    -- containers in planning
    r := r || pg_temp.t_err('R2', 'Số container trùng trong cùng lô bị từ chối',
      format('select public.upsert_container(%L, %L)', v_s1, '{"container_no": "BHCU4999983"}'), 'đã có trong lô hàng này');

    -- ======================================================================
    v_step := 'R11: chứng từ khi đang lập kế hoạch';
    r := r || pg_temp.t_eq('R11', 'check_can_add_document trả true khi hợp lệ',
      format('select public.check_can_add_document(%L, %L)::text', v_g0, 'commercial_invoice'), 'true');
    r := r || pg_temp.t_err('R11', 'Loại chứng từ lạ bị từ chối',
      format('select public.check_can_add_document(%L, %L)', v_g0, 'passport'), 'Loại chứng từ không hợp lệ');
    r := r || pg_temp.t_err('R11', 'Đường dẫn file không thuộc giai đoạn bị từ chối',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'commercial_invoice', 'CI',
        pg_temp.t_files(v_s1, v_g1, 1)),
      'Đường dẫn file không thuộc giai đoạn này');
    r := r || pg_temp.t_err('R11', 'Hash file sai định dạng bị từ chối',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'commercial_invoice', 'CI',
        jsonb_set(pg_temp.t_files(v_s1, v_g0, 1), '{0,file_sha256}', '"abc"')),
      'Hash SHA-256');
    r := r || pg_temp.t_err('R11', 'Số trang phải liên tục từ 1',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'commercial_invoice', 'CI',
        jsonb_set(pg_temp.t_files(v_s1, v_g0, 2), '{1,page_no}', '5')),
      'đánh liên tục');
    r := r || pg_temp.t_err('R11', 'Chỉ nhận file jpg, png, pdf',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'commercial_invoice', 'CI',
        pg_temp.t_files(v_s1, v_g0, 1, 'docx')),
      'jpg, png hoặc pdf');
    r := r || pg_temp.t_ok('R11', 'MTO tải Commercial Invoice 2 trang cho GD0',
      format('select public.add_document(%L, %L, %L, %L, %L, null, %L)', v_g0, 'commercial_invoice',
        'Commercial Invoice', 'Shandong Jinyu', '2025-11-01', pg_temp.t_files(v_s1, v_g0, 2)));
    r := r || pg_temp.t_eq('R11', 'Khối document_added chứa hash của cả 2 trang theo thứ tự',
      $q$select pg_temp.t_last_event() || ' ' || jsonb_array_length(pg_temp.t_last_content() -> 'pages')
                || ' ' || (pg_temp.t_last_content() #>> '{pages,0,page_no}')$q$,
      'document_added 2 1');
    r := r || pg_temp.t_eq('R11', 'Mỗi trang là một dòng trong document_files',
      format($q$select count(*)::text from public.document_files f join public.documents d on d.id = f.document_id
                where d.stage_id = %L$q$, v_g0),
      '2');
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R11', 'Khách hàng tải Packing List (loại bên mua bán) được',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'packing_list', 'Packing List',
        pg_temp.t_files(v_s1, v_g0, 1, 'png')));
    r := r || pg_temp.t_err('R11', 'Khách hàng không tải được Bill of Lading',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g1, 'bill_of_lading', 'B/L',
        pg_temp.t_files(v_s1, v_g1, 1)),
      'Khách hàng chỉ tải được');
    r := r || pg_temp.t_err('R11', 'Khách hàng không cập nhật thông tin lô từ chứng từ được',
      format('select public.add_document(%L, %L, %L, null, null, null, %L, %L)', v_g0, 'purchase_contract', 'HĐ',
        pg_temp.t_files(v_s1, v_g0, 1), '{"contract_no": "JYVN"}'),
      'Chỉ nhân viên MTO mới cập nhật được');
    perform pg_temp.t_login(v_c2);
    r := r || pg_temp.t_err('R11', 'Khách hàng khác không tải chứng từ vào lô không phải của mình',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'other', 'X',
        pg_temp.t_files(v_s1, v_g0, 1)),
      'không có quyền với lô hàng này');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('R11', 'Chứng từ chỉ cập nhật được trường đúng loại',
      format('select public.add_document(%L, %L, %L, null, null, null, %L, %L)', v_g0, 'commercial_invoice', 'CI 2',
        pg_temp.t_files(v_s1, v_g0, 1), '{"bl_no": "X"}'),
      'không cập nhật được trường');
    r := r || pg_temp.t_err('R11', 'Không xoá được chứng từ', 'delete from public.documents', 'permission denied');

    -- ======================================================================
    v_step := 'R5: báo hoàn thành GD0';
    r := r || pg_temp.t_err('R5', 'Báo hoàn thành cần ngày thực tế',
      format('select public.complete_stage(%L, null, null)', v_g0), 'Cần nhập ngày thực tế');
    r := r || pg_temp.t_err('R5', 'Chốt GD0 khi còn phí chưa có số tiền bị chặn, liệt kê tên khoản',
      format('select public.complete_stage(%L, %L, null)', v_g0, '2025-11-07'),
      'Còn khoản phí chưa có số tiền: Vận chuyển nội địa');
    r := r || pg_temp.t_ok('R2', 'MTO điền số tiền cho khoản phí trống',
      format('select public.upsert_fee(%L, %L)', v_s1, jsonb_build_object('id', v_fee_inland, 'amount', 5000000)));
    r := r || pg_temp.t_eq('R13', 'Sửa phí ghi khối fee_upserted có giá trị cũ',
      $q$select pg_temp.t_last_event() || ' ' || coalesce(pg_temp.t_last_content() #>> '{old,amount}', 'null')
                || ' -> ' || (pg_temp.t_last_content() #>> '{new,amount}')$q$,
      'fee_upserted null -> 5000000');
    r := r || pg_temp.t_err('R4', 'Không báo hoàn thành GD1 khi GD0 chưa khoá',
      format('select public.complete_stage(%L, %L, null)', v_g1, '2025-11-08'), 'Cần khoá GD0 trước khi báo hoàn thành GD1');
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_err('R5', 'Khách hàng không báo hoàn thành được',
      format('select public.complete_stage(%L, %L, null)', v_g0, '2025-11-07'), 'Chỉ nhân viên MTO');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_ok('R5', 'MTO báo hoàn thành GD0 khi đủ chứng từ và phí',
      format('select public.complete_stage(%L, %L, %L)', v_g0, '2025-11-07', 'Hai bên chốt kế hoạch'));
    r := r || pg_temp.t_eq('R5', 'GD0 chuyển sang chờ khách hàng xác nhận',
      format('select status from public.stages where id = %L', v_g0), 'awaiting_customer');
    r := r || pg_temp.t_eq('R13', 'Báo hoàn thành ghi khối stage_completed có số ngày lệch',
      $q$select pg_temp.t_last_event() || ' ' || (pg_temp.t_last_content() ->> 'deviation_days')$q$, 'stage_completed 0');

    -- ======================================================================
    v_step := 'R14: GD0 đang chờ xác nhận';
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được thông tin chung',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"shipper": "Y"}'), 'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được thông tin vận hành',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"bl_no": "A56FX30735"}'), 'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được container',
      format('select public.upsert_container(%L, %L)', v_s1, '{"container_no": "NEW0000001"}'), 'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được giai đoạn',
      format('select public.upsert_stage(%L, %L)', v_s1, jsonb_build_object('id', v_g3, 'name', 'Đổi tên')),
      'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được phí',
      format('select public.upsert_fee(%L, %L)', v_s1, jsonb_build_object('id', v_fee_sea, 'amount', 1)),
      'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không sửa được ghi chú giai đoạn khác (điểm 33)',
      format('select public.update_stage_note(%L, %L)', v_g1, 'ghi chú'), 'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không tải thêm chứng từ cho GD0',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g0, 'other', 'X',
        pg_temp.t_files(v_s1, v_g0, 1)),
      'đang chờ khách hàng xác nhận, không tải thêm');
    r := r || pg_temp.t_ok('R14', 'GD0 đang chờ: vẫn tải được chứng từ cho GD1 (điểm 34)',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g1, 'bill_of_lading', 'Bill of Lading A56FX30735',
        pg_temp.t_files(v_s1, v_g1, 2)));
    r := r || pg_temp.t_err('R14', 'GD0 đang chờ: không cập nhật thông tin lô từ chứng từ được (điểm 34)',
      format('select public.add_document(%L, %L, %L, null, null, null, %L, %L)', v_g1, 'bill_of_lading', 'B/L 2',
        pg_temp.t_files(v_s1, v_g1, 1), '{"bl_no": "A56FX30735"}'),
      'toàn bộ lô hàng tạm khoá');
    r := r || pg_temp.t_err('R5', 'Không báo hoàn thành lại giai đoạn đang chờ',
      format('select public.complete_stage(%L, %L, null)', v_g0, '2025-11-07'), 'đang chờ khách hàng xác nhận');

    -- ======================================================================
    v_step := 'R6, R7: xác nhận và từ chối GD0';
    r := r || pg_temp.t_err('R6', 'MTO không xác nhận được',
      format('select public.confirm_stage(%L)', v_g0), 'Chỉ khách hàng');
    perform pg_temp.t_login(v_c2);
    r := r || pg_temp.t_err('R6', 'Khách hàng khác không xác nhận được lô không phải của mình',
      format('select public.confirm_stage(%L)', v_g0), 'không có quyền với lô hàng này');
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_err('R7', 'Từ chối cần có lý do',
      format('select public.reject_stage(%L, %L)', v_g0, '   '), 'Cần nhập lý do từ chối');
    r := r || pg_temp.t_ok('R7', 'Khách hàng từ chối GD0 kèm lý do',
      format('select public.reject_stage(%L, %L)', v_g0, 'Thiếu bảng local charges'));
    r := r || pg_temp.t_eq('R7', 'Từ chối: về not_started, lưu lý do, giữ ngày thực tế, xoá người báo hoàn thành',
      format($q$select status || ' | ' || rejection_reason || ' | ' || actual_date || ' | ' || (rejected_by = %L)::text
                || ' | ' || coalesce(completed_by::text, 'null') from public.stages where id = %L$q$, v_c1, v_g0),
      'not_started | Thiếu bảng local charges | 2025-11-07 | true | null');
    r := r || pg_temp.t_eq('R13', 'Từ chối ghi khối stage_rejected', 'select pg_temp.t_last_event()', 'stage_rejected');
    r := r || pg_temp.t_err('R7', 'Không từ chối được giai đoạn chưa báo hoàn thành',
      format('select public.reject_stage(%L, %L)', v_g0, 'lý do'), 'Chỉ từ chối được');
    r := r || pg_temp.t_err('R6', 'Không xác nhận được giai đoạn chưa báo hoàn thành',
      format('select public.confirm_stage(%L)', v_g0), 'chưa được báo hoàn thành');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_ok('R2', 'Sau khi khách từ chối GD0, MTO sửa lại được lô hàng',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"notes": "Đã bổ sung local charges"}'));
    r := r || pg_temp.t_ok('R5', 'MTO báo hoàn thành GD0 lần hai',
      format('select public.complete_stage(%L, %L, null)', v_g0, '2025-11-07'));
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R6', 'Khách hàng xác nhận và khoá GD0',
      format('select public.confirm_stage(%L)', v_g0));
    r := r || pg_temp.t_eq('R6', 'Khoá GD0 thì lô sang in_transit',
      format('select status from public.shipments where id = %L', v_s1), 'in_transit');
    r := r || pg_temp.t_eq('R6', 'Khối stage_confirmed của GD0 chứa thông tin chung, container, kế hoạch và biểu phí',
      $q$select pg_temp.t_last_event() || ' ' || (pg_temp.t_last_content() #>> '{shipment_info,shipper}')
                || ' ' || jsonb_array_length(pg_temp.t_last_content() -> 'containers')
                || ' ' || jsonb_array_length(pg_temp.t_last_content() -> 'stages')
                || ' ' || jsonb_array_length(pg_temp.t_last_content() -> 'fees')$q$,
      'stage_confirmed SHANDONG JINYU RUBBER 2 4 3');

    -- ======================================================================
    v_step := 'R3: sau khi GD0 khoá';
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('R3', 'Thông tin chung đóng băng sau khi chốt kế hoạch',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"consignee": "Khác"}'), 'đã đóng băng từ khi chốt kế hoạch');
    r := r || pg_temp.t_err('R3', 'Không đổi được khách hàng sau khi chốt kế hoạch',
      format('select public.update_shipment_info(%L, %L)', v_s1, jsonb_build_object('customer_id', v_c2)), 'đã đóng băng');
    r := r || pg_temp.t_ok('R3', 'Thông tin vận hành (B/L, ETA) vẫn sửa được',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"bl_no": "A56FX30735", "eta": "2025-11-14"}'));
    r := r || pg_temp.t_eq('R3', 'Khối ghi giá trị cũ và mới của từng trường vận hành',
      $q$select coalesce(pg_temp.t_last_content() #>> '{changes,bl_no,old}', 'null') || ' -> '
                || (pg_temp.t_last_content() #>> '{changes,bl_no,new}') || ', '
                || (pg_temp.t_last_content() #>> '{changes,eta,new}')$q$,
      'null -> A56FX30735, 2025-11-14');
    r := r || pg_temp.t_err('R3', 'Ngày kế hoạch đóng băng, báo ngày chốt',
      format('select public.upsert_stage(%L, %L)', v_s1, jsonb_build_object('id', v_g2, 'planned_date', '2025-11-20')),
      'Kế hoạch đã chốt ngày');
    r := r || pg_temp.t_err('R3', 'Biểu phí đóng băng',
      format('select public.upsert_fee(%L, %L)', v_s1, jsonb_build_object('id', v_fee_sea, 'amount', 1)),
      'Kế hoạch đã chốt ngày');
    r := r || pg_temp.t_err('R3', 'Không thêm, xoá giai đoạn được nữa',
      format('select public.remove_stage(%L)', v_g3), 'Kế hoạch đã chốt ngày');
    r := r || pg_temp.t_ok('R3', 'Container vẫn thêm được',
      format('select public.upsert_container(%L, %L)', v_s1, '{"container_no": "IAAU1756260", "type": "40SD96"}'));
    r := r || pg_temp.t_eq('R13', 'Thêm container ghi khối container_upserted', 'select pg_temp.t_last_event()', 'container_upserted');
    r := r || pg_temp.t_ok('R14', 'Ghi chú giai đoạn chưa thực hiện sửa được',
      format('select public.update_stage_note(%L, %L)', v_g1, 'Chờ hãng tàu phát hành B/L'));
    r := r || pg_temp.t_eq('R13', 'Sửa ghi chú ghi khối stage_note_updated', 'select pg_temp.t_last_event()', 'stage_note_updated');
    r := r || pg_temp.t_err('R10', 'Không xác nhận thanh toán phí chưa đến hạn',
      format('select public.confirm_payment(%L)', v_fee_sea), 'chưa đến hạn: giai đoạn GD1 chưa khoá');

    -- ======================================================================
    v_step := 'GD1: chờ xác nhận, khoá, thanh toán';
    r := r || pg_temp.t_ok('R5', 'Báo hoàn thành GD1 (đã có B/L tải từ trước)',
      format('select public.complete_stage(%L, %L, %L)', v_g1, '2025-11-08', 'Laden on board 08/11/2025'));
    r := r || pg_temp.t_eq('R5', 'Trễ 1 ngày so với kế hoạch được ghi vào khối',
      $q$select pg_temp.t_last_content() ->> 'deviation_days'$q$, '1');
    r := r || pg_temp.t_err('R14', 'GD1 đang chờ: thông tin vận hành tạm khoá',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"vessel_voyage": "X"}'),
      'Giai đoạn GD1 đang chờ khách hàng xác nhận nên thông tin vận hành tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD1 đang chờ: container tạm khoá',
      format('select public.upsert_container(%L, %L)', v_s1, '{"container_no": "NEW0000002"}'), 'thông tin vận hành tạm khoá');
    r := r || pg_temp.t_err('R14', 'GD1 đang chờ: không sửa ghi chú GD1',
      format('select public.update_stage_note(%L, %L)', v_g1, 'x'), 'đang chờ khách hàng xác nhận, không sửa ghi chú');
    r := r || pg_temp.t_ok('R14', 'GD1 đang chờ: vẫn sửa được ghi chú GD2 (điểm 33)',
      format('select public.update_stage_note(%L, %L)', v_g2, 'Tàu dự kiến cập cảng 14/11'));
    r := r || pg_temp.t_ok('R14', 'GD1 đang chờ: vẫn tải được chứng từ cho GD2',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g2, 'other', 'Thư báo của hãng tàu',
        pg_temp.t_files(v_s1, v_g2, 1)));
    r := r || pg_temp.t_err('R14', 'GD1 đang chờ: chứng từ không cập nhật được ETA',
      format('select public.add_document(%L, %L, %L, null, null, null, %L, %L)', v_g2, 'arrival_notice', 'A/N',
        pg_temp.t_files(v_s1, v_g2, 1), '{"eta": "2025-11-15"}'),
      'thông tin vận hành tạm khoá');
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R6', 'Khách hàng khoá GD1', format('select public.confirm_stage(%L)', v_g1));
    r := r || pg_temp.t_eq('R9', 'Khối stage_confirmed liệt kê phí vừa đến hạn',
      $q$select (select string_agg(f ->> 'name', ', ' order by f ->> 'name') from jsonb_array_elements(pg_temp.t_last_content() -> 'fees_due') f)$q$,
      'Cước biển');
    r := r || pg_temp.t_err('R10', 'Khách hàng không xác nhận thanh toán được',
      format('select public.confirm_payment(%L)', v_fee_sea), 'Chỉ nhân viên MTO');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_ok('R10', 'MTO xác nhận đã nhận tiền cước biển', format('select public.confirm_payment(%L)', v_fee_sea));
    r := r || pg_temp.t_eq('R10', 'Khối payment_confirmed có amount (số), currency, fee_name, stage_code, payee',
      $q$select pg_temp.t_last_event() || ' ' || jsonb_typeof(pg_temp.t_last_content() -> 'amount')
                || ' ' || (pg_temp.t_last_content() ->> 'amount') || ' ' || (pg_temp.t_last_content() ->> 'currency')
                || ' ' || (pg_temp.t_last_content() ->> 'fee_name') || ' ' || (pg_temp.t_last_content() ->> 'stage_code')
                || ' ' || (pg_temp.t_last_content() ->> 'payee')$q$,
      'payment_confirmed number 2425 USD Cước biển GD1 Realogistics (Qingdao)');
    r := r || pg_temp.t_err('R10', 'Không xác nhận thanh toán hai lần',
      format('select public.confirm_payment(%L)', v_fee_sea), 'đã được xác nhận thanh toán rồi');

    -- ======================================================================
    v_step := 'R8: giai đoạn đã khoá';
    r := r || pg_temp.t_err('R8', 'Không sửa ghi chú giai đoạn đã khoá',
      format('select public.update_stage_note(%L, %L)', v_g1, 'sửa'), 'đã khoá, không sửa ghi chú');
    r := r || pg_temp.t_err('R8', 'Không báo hoàn thành lại giai đoạn đã khoá',
      format('select public.complete_stage(%L, %L, null)', v_g1, '2025-11-09'), 'đã khoá');
    r := r || pg_temp.t_err('R11', 'Không tải chứng từ vào giai đoạn đã khoá',
      format('select public.add_document(%L, %L, %L, null, null, null, %L)', v_g1, 'other', 'X',
        pg_temp.t_files(v_s1, v_g1, 1)),
      'đã khoá, không tải thêm');
    r := r || pg_temp.t_err('R8', 'Không thêm điều chỉnh cho giai đoạn chưa khoá',
      format('select public.add_adjustment(%L, null, %L, %L)', v_g2, 'mới', 'lý do'), 'Chỉ thêm điều chỉnh cho giai đoạn đã khoá');
    r := r || pg_temp.t_ok('R8', 'MTO thêm điều chỉnh cho GD0 đã khoá',
      format('select public.add_adjustment(%L, %L, %L, %L)', v_g0, 'Consignee cũ', 'Consignee mới', 'Sai chính tả'));
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R8', 'Khách hàng thêm điều chỉnh (đề nghị) cho GD1',
      format('select public.add_adjustment(%L, null, %L, %L)', v_g1, 'Ngày lên tàu là 08/11', 'Bổ sung'));
    r := r || pg_temp.t_eq('R8', 'Điều chỉnh ghi rõ ai đề nghị',
      format('select string_agg(author_role, %L order by created_at, author_role) from public.adjustments where shipment_id = %L', ',', v_s1),
      'customer,mto');
    r := r || pg_temp.t_eq('R13', 'Thêm điều chỉnh ghi khối adjustment_added', 'select pg_temp.t_last_event()', 'adjustment_added');

    -- ======================================================================
    v_step := 'GD2, GD3: hoàn tất';
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('R5', 'Thiếu chứng từ bắt buộc thì báo rõ thiếu loại nào',
      format('select public.complete_stage(%L, %L, null)', v_g2, '2025-11-14'), 'còn thiếu chứng từ: Arrival Notice');
    r := r || pg_temp.t_ok('R11', 'MTO tải Arrival Notice và cập nhật ETA từ chứng từ',
      format('select public.add_document(%L, %L, %L, null, null, null, %L, %L)', v_g2, 'arrival_notice', 'Arrival Notice',
        pg_temp.t_files(v_s1, v_g2, 3), '{"eta": "2025-11-15"}'));
    r := r || pg_temp.t_eq('R11', 'Cập nhật từ chứng từ ghi thêm khối shipment_info_updated có nguồn',
      $q$select pg_temp.t_last_event() || ' ' || (pg_temp.t_last_content() #>> '{changes,eta,old}') || ' -> '
                || (pg_temp.t_last_content() #>> '{changes,eta,new}') || ' ' || (pg_temp.t_last_content() #>> '{source,doc_type}')$q$,
      'shipment_info_updated 2025-11-14 -> 2025-11-15 arrival_notice');
    r := r || pg_temp.t_ok('R5', 'Báo hoàn thành GD2', format('select public.complete_stage(%L, %L, null)', v_g2, '2025-11-14'));
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R6', 'Khách hàng khoá GD2', format('select public.confirm_stage(%L)', v_g2));
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_ok('R5', 'Báo hoàn thành GD3 (giai đoạn cuối)',
      format('select public.complete_stage(%L, %L, null)', v_g3, '2025-11-17'));
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_ok('R12', 'Khách hàng khoá giai đoạn cuối', format('select public.confirm_stage(%L)', v_g3));
    r := r || pg_temp.t_eq('R12', 'Khoá giai đoạn cuối thì lô tự sang delivered',
      format('select status from public.shipments where id = %L', v_s1), 'delivered');
    r := r || pg_temp.t_eq('R12', 'Ghi thêm khối shipment_delivered sau khối stage_confirmed',
      $q$select string_agg(event_type, ',' order by seq) from
           (select seq, event_type from public.ledger_blocks order by seq desc limit 2) t$q$,
      'stage_confirmed,shipment_delivered');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('R3', 'Lô đã giao xong thì không sửa thông tin vận hành',
      format('select public.update_shipment_info(%L, %L)', v_s1, '{"notes": "x"}'), 'đã giao xong');
    r := r || pg_temp.t_ok('R10', 'Phí của giai đoạn cuối xác nhận thanh toán được sau khi giao',
      format('select public.confirm_payment(%L)', v_fee_inland));

    -- ======================================================================
    v_step := 'nhân bản';
    r := r || pg_temp.t_err('Nhân bản', 'Nhân bản cho tài khoản không phải khách hàng bị từ chối',
      format('select public.duplicate_shipment(%L, %L)', v_s1, v_m), 'không phải tài khoản khách hàng');
    v_s3 := public.duplicate_shipment(v_s1, v_c2);
    r := r || pg_temp.t_eq('Nhân bản', 'Lô nhân bản: planning, cùng số container, giai đoạn, phí; không có chứng từ',
      format($q$select s.status || ' ' || (select count(*) from public.containers where shipment_id = s.id)
                || ' ' || (select count(*) from public.stages where shipment_id = s.id and status = 'not_started'
                           and actual_date is null)
                || ' ' || (select count(*) from public.fees where shipment_id = s.id and payment_status = 'unpaid')
                || ' ' || (select count(*) from public.documents where shipment_id = s.id)
                || ' ' || (select count(*) from public.adjustments where shipment_id = s.id)
         from public.shipments s where s.id = %L$q$, v_s3),
      'planning 3 4 3 0 0');
    r := r || pg_temp.t_eq('Nhân bản', 'Lô nhân bản giữ số tiền và ngày kế hoạch',
      format($q$select (select amount::text from public.fees where shipment_id = %1$L and name = 'Vận chuyển nội địa')
                || ' ' || (select planned_date::text from public.stages where shipment_id = %1$L and code = 'GD2')$q$, v_s3),
      '5000000 2025-11-14');
    r := r || pg_temp.t_eq('R13', 'Nhân bản ghi khối shipment_duplicated', 'select pg_temp.t_last_event()', 'shipment_duplicated');

    -- ======================================================================
    v_step := 'R1: phạm vi nhìn thấy';
    perform pg_temp.t_login(v_c1);
    r := r || pg_temp.t_eq('R1', 'Khách hàng 1 chỉ thấy lô của mình',
      format('select (select count(*) from public.shipments where id = %L) || %L || (select count(*) from public.shipments where id in (%L, %L))',
        v_s1, ' ', v_s2, v_s3),
      '1 0');
    r := r || pg_temp.t_eq('R1', 'Khách hàng 1 không thấy giai đoạn, phí, container, chứng từ của lô khác',
      format($q$select (select count(*) from public.stages where shipment_id = %1$L)
                + (select count(*) from public.fees where shipment_id = %1$L)
                + (select count(*) from public.containers where shipment_id = %1$L)
                + (select count(*) from public.documents where shipment_id = %1$L)$q$, v_s3),
      '0');
    r := r || pg_temp.t_eq('R1', 'Khách hàng 1 thấy chứng từ và các trang file của lô mình',
      format($q$select (select count(*) from public.document_files f join public.documents d on d.id = f.document_id
                        where d.shipment_id = %L) > 0$q$, v_s1),
      'true');
    r := r || pg_temp.t_eq('R1', 'Khách hàng 1 chỉ thấy khối sổ cái của lô mình, không thấy khối không gắn lô',
      format($q$select (select count(*) from public.ledger_blocks where shipment_id = %L) > 0
                and (select count(*) from public.ledger_blocks where shipment_id is null or shipment_id <> %L) = 0$q$,
        v_s1, v_s1),
      'true');
    r := r || pg_temp.t_eq('R1', 'Khách hàng 1 thấy profile của mình, MTO và admin, không thấy khách khác',
      format('select string_agg(role, %L order by role) from public.profiles where id in (%L, %L, %L, %L, %L)',
        ',', v_a, v_m, v_c1, v_c2, v_p),
      'admin,customer,mto');
    r := r || pg_temp.t_eq('R1', 'Khách hàng thấy lịch sử kiểm tra toàn vẹn (bảng đọc được)',
      'select (select count(*) from public.integrity_checks) >= 0', 'true');
    perform pg_temp.t_login(v_c2);
    r := r || pg_temp.t_eq('R1', 'Khách hàng 2 không thấy file chứng từ của lô khách 1',
      format($q$select count(*) from public.document_files f join public.documents d on d.id = f.document_id
                where d.shipment_id = %L$q$, v_s1),
      '0');
    perform pg_temp.t_login(v_p);
    r := r || pg_temp.t_eq('R1', 'Người chưa có vai trò không thấy lô hàng, sổ cái, kiểm tra toàn vẹn',
      $q$select (select count(*) from public.shipments) + (select count(*) from public.ledger_blocks)
              + (select count(*) from public.integrity_checks) + (select count(*) from public.stages)$q$,
      '0');
    r := r || pg_temp.t_eq('R1', 'Người chưa có vai trò chỉ thấy profile của chính mình',
      format('select string_agg(email, %L) from public.profiles', ','), 'pending@mto-tests.invalid');
    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_eq('R1', 'MTO thấy mọi lô hàng',
      format('select count(*) from public.shipments where id in (%L, %L, %L)', v_s1, v_s2, v_s3), '3');
    r := r || pg_temp.t_eq('R1', 'MTO thấy khối sổ cái không gắn lô (cấp vai trò)',
      'select (select count(*) from public.ledger_blocks where shipment_id is null) > 0', 'true');
    r := r || pg_temp.t_eq('R1', 'MTO thấy profile của mọi người',
      format('select count(*) from public.profiles where id in (%L, %L, %L, %L, %L)', v_a, v_m, v_c1, v_c2, v_p), '5');
    perform pg_temp.t_login(v_a);
    r := r || pg_temp.t_eq('R1', 'Admin thấy mọi lô hàng',
      format('select count(*) from public.shipments where id in (%L, %L, %L)', v_s1, v_s2, v_s3), '3');

    -- ======================================================================
    v_step := 'kiểm tra toàn vẹn';
    perform pg_temp.t_login(v_p);
    r := r || pg_temp.t_err('Toàn vẹn', 'Người chưa có vai trò không chạy được kiểm tra',
      'select public.run_integrity_check()', 'chưa được quản trị viên cấp quyền');
    perform pg_temp.t_logout();
    r := r || pg_temp.t_eq('Toàn vẹn', 'seq liên tục từ 1 đến khối cuối',
      'select (min(seq) = 1 and max(seq) = count(*))::text from public.ledger_blocks', 'true');
    r := r || pg_temp.t_eq('Toàn vẹn', 'recorded_at đúng định dạng UTC có mili giây',
      $q$select (recorded_at ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$')::text
         from public.ledger_blocks order by seq desc limit 1$q$,
      'true');
    perform pg_temp.t_login(v_c1);
    v_report := public.run_integrity_check();
    r := r || pg_temp.t_row('Toàn vẹn', 'Chuỗi chưa bị sửa: kiểm tra phía máy chủ báo hợp lệ',
      v_report ->> 'result' = 'valid', v_report ->> 'issues');
    perform pg_temp.t_logout();
    r := r || pg_temp.t_eq('Toàn vẹn', 'Lần kiểm tra lưu đầu chuỗi (seq và hash khối cuối)',
      format($q$select (c.head_seq = (select max(seq) from public.ledger_blocks)
                and c.head_hash = (select hash from public.ledger_blocks order by seq desc limit 1))::text
         from public.integrity_checks c where c.id = %L$q$, v_report ->> 'id'),
      'true');

    perform pg_temp.t_login(v_m);
    r := r || pg_temp.t_err('Trình diễn', 'MTO không dùng được giả lập gian lận',
      'select public.demo_tamper(1, ''x'')', 'Chỉ quản trị viên');
    r := r || pg_temp.t_err('Trình diễn', 'MTO không khôi phục được', 'select public.demo_restore()', 'Chỉ quản trị viên');
    perform pg_temp.t_logout();

    -- Tamper case 1 through demo_tamper, then demo_restore (demo script step 9).
    select seq into v_seq from public.ledger_blocks where event_type = 'payment_confirmed' and shipment_id = v_s1
    order by seq limit 1;
    perform pg_temp.t_login(v_a);
    perform public.demo_tamper(v_seq, replace((select content from public.ledger_blocks where seq = v_seq), '2425', '24250'));
    v_report := public.run_integrity_check();
    r := r || pg_temp.t_row('Toàn vẹn', 'Sửa nội dung khối thanh toán: máy chủ báo đúng khối đó',
      v_report ->> 'result' = 'tampered'
        and (v_report -> 'issues') @> jsonb_build_array(jsonb_build_object(
          'kind', 'hash_mismatch', 'seq', v_seq,
          'message', format('Khối %s: nội dung đã bị sửa (hash không khớp)', v_seq)))
        and jsonb_array_length(v_report -> 'issues') = 1,
      v_report ->> 'issues');
    r := r || pg_temp.t_eq('Toàn vẹn', 'Lịch sử kiểm tra chỉ lưu loại lỗi, không lưu nội dung khối',
      format($q$select (details -> 'issues' -> 0 ? 'message')::text || ' ' || (details -> 'issues' -> 0 ->> 'kind')
         from public.integrity_checks where id = %L$q$, v_report ->> 'id'),
      'false hash_mismatch');
    r := r || pg_temp.t_eq('Trình diễn', 'Khôi phục trả lại 1 khối', 'select public.demo_restore()::text', '1');
    v_report := public.run_integrity_check();
    r := r || pg_temp.t_row('Toàn vẹn', 'Khôi phục xong thì kiểm tra lại hợp lệ',
      v_report ->> 'result' = 'valid', v_report ->> 'issues');
    perform pg_temp.t_logout();

    -- Tamper case 2: content edited and that block re-hashed.
    select max(seq) - 3 into v_seq from public.ledger_blocks;
    begin
      update public.ledger_blocks set
        content = content || ' ',
        hash = public.ledger_hash(seq, recorded_at, event_type, entity, content || ' ', actor_email, prev_hash)
      where seq = v_seq;
      v_report := public.verify_ledger();
      r := r || pg_temp.t_row('Toàn vẹn', 'Sửa rồi tính lại hash: báo chuỗi đứt ở khối kế tiếp',
        jsonb_array_length(v_report -> 'issues') = 1
          and v_report #>> '{issues,0,message}' = format('Khối %s: không khớp hash của khối trước (chuỗi bị đứt)', v_seq + 1),
        v_report ->> 'issues');
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Toàn vẹn', 'Khối test sửa rồi tính lại hash chạy được', false, sqlerrm);
      end if;
    end;

    -- Tamper case 3: a middle block deleted.
    begin
      delete from public.ledger_blocks where seq = v_seq;
      v_report := public.verify_ledger();
      r := r || pg_temp.t_row('Toàn vẹn', 'Xoá một khối ở giữa: báo số thứ tự sai và chuỗi đứt tại chỗ đó',
        (select jsonb_agg(i ->> 'message' order by o) from jsonb_array_elements(v_report -> 'issues') with ordinality t (i, o))
          = jsonb_build_array(
              format('Khối ở vị trí %s: số thứ tự sai', v_seq),
              format('Khối %s: không khớp hash của khối trước (chuỗi bị đứt)', v_seq + 1)),
        v_report ->> 'issues');
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Toàn vẹn', 'Khối test xoá khối ở giữa chạy được', false, sqlerrm);
      end if;
    end;

    -- Several issues on one block.
    begin
      update public.ledger_blocks set content = '{}', prev_hash = repeat('a', 64) where seq = v_seq;
      v_report := public.verify_ledger();
      r := r || pg_temp.t_row('Toàn vẹn', 'Một khối có nhiều lỗi thì báo hết',
        (select jsonb_agg(i ->> 'kind' order by o) from jsonb_array_elements(v_report -> 'issues') with ordinality t (i, o))
          = '["hash_mismatch", "broken_link"]'::jsonb,
        v_report ->> 'issues');
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Toàn vẹn', 'Khối test nhiều lỗi chạy được', false, sqlerrm);
      end if;
    end;

    -- Tamper case 4: last block deleted after a check saved the head.
    begin
      delete from public.ledger_blocks where seq = (select max(seq) from public.ledger_blocks);
      perform pg_temp.t_login(v_m);
      v_report := public.run_integrity_check();
      r := r || pg_temp.t_row('Toàn vẹn', 'Xoá khối cuối: báo "Khối cuối có thể đã bị xoá"',
        (v_report -> 'issues') @> '[{"kind": "tail_missing", "message": "Khối cuối có thể đã bị xoá"}]'::jsonb,
        v_report ->> 'issues');
      v_report := public.run_integrity_check();
      r := r || pg_temp.t_row('Toàn vẹn', 'Kiểm tra lần nữa vẫn báo khối cuối bị xoá (so với đầu chuỗi cao nhất)',
        (v_report -> 'issues') @> '[{"kind": "tail_missing"}]'::jsonb,
        v_report ->> 'issues');
      perform pg_temp.t_logout();
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Toàn vẹn', 'Khối test xoá khối cuối chạy được', false, sqlerrm);
      end if;
    end;

    -- ======================================================================
    v_step := 'Storage';
    begin
      perform pg_temp.t_login(v_c1);
      r := r || pg_temp.t_err('Storage', 'Không upload được vào giai đoạn đã khoá',
        format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'documents', v_s1 || '/' || v_g1 || '/x.pdf'),
        'row-level security');
      perform pg_temp.t_login(v_m);
      r := r || pg_temp.t_ok('Storage', 'MTO upload được vào giai đoạn chưa thực hiện',
        format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'documents',
          v_s3 || '/' || (select id from public.stages where shipment_id = v_s3 and sort_order = 0) || '/a-ci.pdf'));
      perform pg_temp.t_login(v_c1);
      r := r || pg_temp.t_err('Storage', 'Khách hàng không upload được vào lô của người khác',
        format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'documents',
          v_s3 || '/' || (select id from public.stages where shipment_id = v_s3 and sort_order = 0) || '/b.pdf'),
        'row-level security');
      r := r || pg_temp.t_eq('Storage', 'Khách hàng không thấy file của lô người khác',
        format('select count(*) from storage.objects where name like %L', v_s3 || '/%'), '0');
      perform pg_temp.t_login(v_c2);
      r := r || pg_temp.t_eq('Storage', 'Khách hàng thấy file của lô mình',
        format('select count(*) from storage.objects where name like %L', v_s3 || '/%'), '1');
      r := r || pg_temp.t_ok('Storage', 'Khách hàng upload được vào lô của mình',
        format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'documents',
          v_s3 || '/' || (select id from public.stages where shipment_id = v_s3 and sort_order = 0) || '/c-pl.pdf'));
      perform pg_temp.t_logout();
      raise exception 'mto_tests_undo_block';
    exception when others then
      if sqlerrm <> 'mto_tests_undo_block' then
        r := r || pg_temp.t_row('Storage', 'Khối test Storage chạy được', false, sqlerrm);
      end if;
    end;
    perform pg_temp.t_logout();
    r := r || pg_temp.t_eq('Storage', 'Bucket documents là private, tối đa 10 MB, chỉ jpg, png, pdf',
      $q$select public::text || ' ' || file_size_limit || ' ' || array_to_string(allowed_mime_types, ',')
         from storage.buckets where id = 'documents'$q$,
      'false 10485760 image/jpeg,image/png,application/pdf');

    -- ======================================================================
    v_step := 'Realtime và quyền gọi hàm';
    r := r || pg_temp.t_eq('Realtime', 'Đủ 7 bảng trong publication supabase_realtime',
      $q$select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
           and tablename in ('shipments', 'stages', 'fees', 'documents', 'document_files', 'adjustments', 'ledger_blocks')$q$,
      '7');
    r := r || pg_temp.t_eq('Quyền', 'anon không gọi được RPC nào',
      $q$select has_function_privilege('anon', 'public.create_shipment(jsonb)', 'execute')::text$q$, 'false');
    r := r || pg_temp.t_eq('Quyền', 'authenticated không gọi được append_ledger',
      $q$select has_function_privilege('authenticated', 'public.append_ledger(uuid, text, text, jsonb)', 'execute')::text$q$, 'false');
    r := r || pg_temp.t_eq('Quyền', 'anon không đọc được bảng nào',
      $q$select has_table_privilege('anon', 'public.shipments', 'select')::text$q$, 'false');

    v_step := 'kết thúc';
    raise exception 'mto_tests_rollback';
  exception when others then
    if sqlerrm <> 'mto_tests_rollback' then
      r := r || pg_temp.t_row('Lỗi', 'Test dừng giữa chừng ở bước: ' || v_step, false, sqlerrm);
    end if;
  end;

  return query
  with t as (
    select (e.o)::int as no, e.v ->> 'rule' as rule, e.v ->> 'test' as test,
           case when (e.v ->> 'passed')::boolean then 'PASS' else 'FAIL' end as result,
           e.v ->> 'detail' as detail
    from jsonb_array_elements(r) with ordinality as e (v, o)
  )
  select * from (
    select 0, 'TỔNG', format('%s/%s test qua', count(*) filter (where t.result = 'PASS'), count(*)),
           case when bool_and(t.result = 'PASS') then 'PASS' else 'FAIL' end, null::text
    from t
    union all
    select t.no, t.rule, t.test, t.result, case when t.result = 'FAIL' then t.detail end from t
  ) x (no, rule, test, result, detail)
  order by case when x.no = 0 then 0 when x.result = 'FAIL' then 1 else 2 end, x.no;
end $$;

select * from pg_temp.mto_tests();
