# Đặc tả: Web theo dõi kế hoạch logistics giữa MTO và khách hàng theo dạng Blockchain

Tài liệu này là nguồn sự thật duy nhất cho dự án. Claude Code đọc hết file này trước khi viết code, và làm theo từng mốc ở mục 12.

## 1. Bối cảnh

Bài tập nhóm môn Quản trị vận tải đa phương thức. Tên đề tài:

> Phần mềm theo dõi kế hoạch logistics giữa công ty MTO và khách hàng theo dạng Blockchain (xác nhận và khoá theo giai đoạn, thanh toán phí theo giai đoạn hoàn thành).

Giảng viên đã đưa bản đề xuất "Website giả lập quản lý lô hàng MTO". Các điểm bắt buộc phải bám theo:

- Năm mục chính trên menu trái: Tổng quan, Lô hàng, Chứng từ, Tiến độ, Chi phí.
- Quy trình 5 bước: Tạo lô hàng, Bổ sung chứng từ, Cập nhật tiến độ, Cập nhật chi phí, Hoàn tất (lô hàng chuyển sang "Đã giao hàng").
- Phân quyền 3 vai: Nhân viên MTO, Khách hàng, Quản trị viên.
- "Blockchain đơn giản": mỗi giai đoạn hoàn thành thì bấm Xác nhận, hệ thống lưu người xác nhận, thời gian, nội dung, trạng thái; sau khi xác nhận thì bản ghi bị khoá, sai thì tạo bản ghi điều chỉnh mới.
- Không cần kết nối hải quan, hãng tàu, ngân hàng thật; không cần thanh toán trực tuyến; không cần blockchain thật.

Ứng dụng làm đúng 3 ý trong tên đề tài:

| Ý trong đề tài | Cách hiện thực |
| --- | --- |
| Theo dõi kế hoạch logistics | Mỗi lô hàng có một kế hoạch gồm các giai đoạn, mỗi giai đoạn có ngày kế hoạch, ngày thực tế, số ngày lệch |
| Xác nhận và khoá theo giai đoạn | MTO báo hoàn thành, khách hàng xác nhận hoặc từ chối; đã khoá thì không sửa được, chỉ thêm bản ghi điều chỉnh |
| Thanh toán phí theo giai đoạn hoàn thành | Mỗi khoản phí gắn với một giai đoạn; chỉ khi giai đoạn đó khoá thì phí mới "đến hạn" và mới xác nhận thanh toán được |

Mọi thao tác thay đổi dữ liệu đều được ghi thành một khối trong sổ cái có chuỗi hash SHA-256. Có trang kiểm tra toàn vẹn để chứng minh sửa lén là bị phát hiện.

## 2. Phạm vi

Web khởi đầu trống hoàn toàn: không nạp sẵn lô hàng, chứng từ hay tài khoản nào. Người dùng đăng ký, Quản trị viên cấp quyền, MTO tạo lô hàng và nhập liệu từ đầu.

Làm:

- Đăng ký, đăng nhập bằng email và mật khẩu; Quản trị viên cấp vai trò.
- Nhiều lô hàng. MTO tạo lô hàng mới, gán cho một tài khoản khách hàng. Khách hàng chỉ thấy lô hàng của mình.
- 5 trang chính theo đề xuất, cộng trang Sổ cái, Kiểm tra toàn vẹn, Quản lý tài khoản (admin), Công cụ trình diễn (admin).
- Tải chứng từ (ảnh, PDF) theo loại chứng từ cho từng giai đoạn; lưu hash SHA-256 của file vào sổ cái.
- Nhân bản lô hàng (sao chép thông tin, kế hoạch, biểu phí; không sao chép tiến độ, chứng từ, sổ cái) để tập demo nhiều lần.
- Cập nhật thời gian thực giữa các máy đang mở cùng lô hàng.

Không làm:

- Dữ liệu hoặc tài khoản nạp sẵn, script seed.
- Thanh toán thật, cổng thanh toán, ví điện tử.
- Blockchain thật, smart contract, token.
- Phần mềm tự tạo chứng từ (B/L, D/O...).
- Tự đọc chữ từ ảnh chứng từ để điền form (OCR); MTO nhập tay.

## 3. Công nghệ và triển khai (đều miễn phí)

| Phần | Công cụ | Ghi chú |
| --- | --- | --- |
| Giao diện | Vite + React + TypeScript + Tailwind CSS | SPA, React Router |
| Dữ liệu, đăng nhập, lưu file | Supabase gói Free (Postgres, Auth, Storage, Realtime) | Quy tắc nghiệp vụ đặt trong Postgres (RLS + hàm RPC), không chỉ ở giao diện |
| Đưa lên mạng | Vercel gói Hobby, kết nối repo GitHub | Mỗi lần push nhánh main là tự deploy |
| Kiểm thử | Vitest | Test hàm hash và logic hiển thị phía client |

Gói Free của Supabase cho 2 dự án: dùng một dự án `dev` để phát triển và chạy thử, một dự án `prod` cho bản đưa lên Vercel. Dự án Free bị tạm dừng nếu 7 ngày không có hoạt động; trước buổi demo phải mở dashboard kiểm tra, bị tạm dừng thì bấm Restore.

Biến môi trường chỉ có `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (client). Không dùng service role key ở bất kỳ đâu trong repo.

## 4. Vai trò và tài khoản

| Vai trò | Mã | Được làm |
| --- | --- | --- |
| Nhân viên MTO | `mto` | Tạo, nhân bản lô hàng; sửa kế hoạch, biểu phí trước khi chốt; cập nhật thông tin vận hành; tải chứng từ; báo hoàn thành; xác nhận đã nhận tiền; thêm điều chỉnh. Thấy mọi lô hàng |
| Khách hàng | `customer` | Xem lô hàng của mình; xác nhận và khoá giai đoạn; từ chối; thêm điều chỉnh (đề nghị) |
| Quản trị viên | `admin` | Thấy mọi lô hàng (chỉ xem); cấp và đổi vai trò; công cụ trình diễn |

Mọi vai trò đều xem được Sổ cái (khách hàng chỉ thấy khối thuộc lô hàng của mình) và bấm Kiểm tra toàn vẹn.

Luồng tài khoản:

1. Ai cũng tự đăng ký ở trang đăng nhập (email, mật khẩu, họ tên, công ty). Trong Supabase Auth tắt "Confirm email".
2. Trigger trên `auth.users` tạo dòng `profiles`. Nếu chưa có admin nào thì người đăng ký đầu tiên tự thành `admin`; các người sau có `role = null`.
3. Người có `role = null` đăng nhập thấy màn hình "Tài khoản đang chờ quản trị viên cấp quyền", không thấy dữ liệu nào.
4. Admin vào Quản lý tài khoản để gán vai trò. Admin không tự hạ quyền của chính mình nếu là admin cuối cùng.

## 5. Quy trình nghiệp vụ (theo mục 4 đề xuất)

**Bước 1. Tạo lô hàng.** MTO bấm "Tạo lô hàng mới", đi qua 4 bước của form:

1. Thông tin chung: khách hàng (chọn từ danh sách tài khoản vai trò `customer`), số B/L hoặc số booking, shipper, consignee, địa chỉ giao hàng, cảng xếp, cảng dỡ, nơi giao cuối, phương thức vận tải (chọn nhiều: biển, bộ, sắt, hàng không, thuỷ nội địa), điều kiện giao hàng, mô tả hàng hoá, số kiện, trọng lượng, thể tích. Chỉ bắt buộc: khách hàng, cảng xếp, nơi giao cuối, mô tả hàng hoá.
2. Container (có thể bỏ qua, thêm sau): số container, loại, số seal, số kiện, trọng lượng, thể tích.
3. Kế hoạch giai đoạn: điền sẵn theo mẫu mặc định ở mục 6; MTO sửa tên, mô tả, ngày kế hoạch, loại chứng từ bắt buộc; thêm, xoá, đổi thứ tự giai đoạn. GD0 "Chốt kế hoạch vận chuyển" luôn đứng đầu, không xoá được.
4. Biểu phí: các khoản phí, mỗi khoản gắn với một giai đoạn (trừ GD0), số tiền có thể để trống tạm thời, tiền tệ VND hoặc USD.

Lưu xong, mã lô hàng tự sinh dạng `LH-YYMM-NNN` (ví dụ `LH-2511-001`), trạng thái lô hàng là "Đang lập kế hoạch".

**Bước 2. Bổ sung chứng từ.** MTO tải chứng từ cho từng giai đoạn chưa khoá, chọn loại chứng từ. Trang Chứng từ hiện danh sách "Chứng từ cần có" theo từng giai đoạn với dấu tick khi đã đủ.

**Bước 3. Cập nhật tiến độ.** Đi lần lượt từng giai đoạn: MTO báo hoàn thành, khách hàng xác nhận và khoá, hoặc từ chối. Khi GD0 khoá, lô hàng chuyển sang "Đang vận chuyển".

**Bước 4. Cập nhật chi phí.** Phí của giai đoạn đã khoá chuyển sang "Đến hạn thanh toán"; MTO xác nhận đã nhận tiền.

**Bước 5. Hoàn tất.** Khi giai đoạn cuối cùng được khoá, lô hàng tự chuyển sang "Đã giao hàng" và ghi một khối sổ cái.

## 6. Mẫu kế hoạch mặc định và loại chứng từ

Mẫu 6 giai đoạn khi tạo lô hàng (phù hợp lô nhập khẩu đường biển, giao tận kho):

| Mã | Tên | Chứng từ bắt buộc mặc định |
| --- | --- | --- |
| GD0 | Chốt kế hoạch vận chuyển | Commercial Invoice, Packing List |
| GD1 | Hàng xếp lên tàu tại cảng đi | Bill of Lading |
| GD2 | Hàng đến cảng đích | Arrival Notice |
| GD3 | Thông quan nhập khẩu | Tờ khai hải quan |
| GD4 | Lấy lệnh giao hàng | Delivery Order |
| GD5 | Giao hàng tại kho khách hàng | Biên bản giao nhận |

Loại chứng từ (mã trong code, nhãn tiếng Việt trên giao diện): `purchase_contract` Hợp đồng mua bán; `commercial_invoice` Commercial Invoice; `packing_list` Packing List; `booking_confirmation` Xác nhận booking; `bill_of_lading` Bill of Lading; `multimodal_transport_document` Chứng từ vận tải đa phương thức; `freight_invoice` Hoá đơn cước; `arrival_notice` Arrival Notice; `customs_declaration` Tờ khai hải quan; `delivery_order` Delivery Order; `delivery_receipt` Biên bản giao nhận; `other` Khác.

## 7. Mô hình dữ liệu

Tên bảng và cột bằng tiếng Anh, snake_case. Tất cả bảng bật RLS.

**profiles**: `id uuid pk references auth.users`, `email`, `full_name`, `organization`, `role text null check in ('mto','customer','admin')`, `created_at`.

**shipments**: `id uuid pk`, `code text unique`, `status text check in ('planning','in_transit','delivered')`, `customer_id uuid references profiles`, `created_by`, `created_at`, `bl_no`, `shipper`, `consignee`, `delivery_address`, `port_of_loading`, `port_of_discharge`, `final_destination`, `transport_modes text[]`, `incoterm`, `goods_description`, `packages int`, `gross_weight_kg numeric`, `volume_cbm numeric`, `vessel_voyage`, `notes`. Các cột ngoài 4 cột bắt buộc ở bước 1 đều cho phép null.

**containers**: `id`, `shipment_id`, `container_no`, `type`, `seal_no`, `packages`, `gross_kg`, `cbm`. Unique `(shipment_id, container_no)`.

**stages**: `id`, `shipment_id`, `code text` (GD0, GD1...; đánh lại khi đổi thứ tự trước lúc chốt), `sort_order int`, `name`, `description`, `required_doc_types text[]`, `planned_date date`, `actual_date date`, `status text check in ('not_started','awaiting_customer','locked')`, `note`, `completed_by`, `completed_at`, `confirmed_by`, `confirmed_at`.

**documents**: `id`, `shipment_id`, `stage_id`, `doc_type text`, `title`, `issuer`, `issued_date date`, `note`, `storage_path`, `file_sha256`, `uploaded_by`, `uploaded_at`.

**fees**: `id`, `shipment_id`, `stage_id`, `name`, `payee`, `amount numeric null`, `currency text check in ('VND','USD')`, `note`, `payment_status text check in ('unpaid','paid')`, `paid_confirmed_by`, `paid_confirmed_at`.

**adjustments**: `id`, `shipment_id`, `stage_id`, `old_content`, `new_content`, `reason`, `created_by`, `created_at`. Chỉ thêm.

**ledger_blocks**: `seq bigint pk`, `shipment_id uuid null`, `recorded_at text`, `event_type text`, `entity text`, `content text`, `actor_email text`, `prev_hash text`, `hash text`. Một chuỗi chung cho toàn hệ thống; `shipment_id` chỉ dùng để lọc hiển thị và phân quyền đọc, không nằm trong chuỗi băm (mã lô hàng nằm trong `entity`, ví dụ `LH-2511-001 GD1`).

**integrity_checks**: `id`, `requested_by`, `requested_at`, `result text check in ('valid','tampered')`, `block_count int`, `details jsonb`.

**tamper_backups** (chỉ cho công cụ trình diễn): `seq bigint pk`, `original_content text`, `tampered_at`.

Các giá trị hiển thị (trễ bao nhiêu ngày, phí đến hạn hay chưa, tổng đã trả, chứng từ còn thiếu) tính trong view SQL hoặc ở client, không lưu cứng.

Storage: bucket `documents` private, đường dẫn `{shipment_id}/{stage_id}/{uuid}-{tên file}`, đọc qua signed URL. Policy cho phép MTO upload; cấm update và delete; đọc theo cùng quyền với lô hàng.

## 8. Quy tắc nghiệp vụ

Các quy tắc này phải được ép trong Postgres (trong hàm RPC và RLS); giao diện chỉ ẩn hoặc hiện nút cho dễ dùng.

- **R1. Phạm vi nhìn thấy.** Khách hàng chỉ đọc lô hàng có `customer_id` là mình và mọi dữ liệu thuộc lô đó. MTO, admin đọc tất cả. Người `role = null` không đọc gì.
- **R2. Giai đoạn kế hoạch.** Khi lô hàng đang `planning` (GD0 chưa khoá): MTO được sửa mọi thông tin, container, giai đoạn (thêm, xoá, đổi thứ tự, đổi ngày kế hoạch, đổi chứng từ bắt buộc) và biểu phí (thêm, xoá, đổi số tiền). Mỗi lần sửa ghi một khối sổ cái.
- **R3. Khoá kế hoạch.** Khi GD0 khoá: danh sách giai đoạn, ngày kế hoạch, chứng từ bắt buộc, danh sách phí và số tiền bị đóng băng. Chỉ còn sửa được "thông tin vận hành" (số B/L, tàu chuyến, container, ghi chú lô hàng) cho tới khi lô hàng `delivered`, mỗi lần sửa ghi khối sổ cái có giá trị cũ và mới.
- **R4. Đúng thứ tự.** Giai đoạn thứ n chỉ được báo hoàn thành khi giai đoạn n-1 đã khoá.
- **R5. Báo hoàn thành.** Chỉ MTO; giai đoạn `not_started`; bắt buộc có `actual_date`; phải có đủ các loại chứng từ trong `required_doc_types` của giai đoạn đó. Thiếu thì báo rõ thiếu loại nào.
- **R6. Xác nhận và khoá.** Chỉ khách hàng của lô đó; giai đoạn `awaiting_customer`.
- **R7. Từ chối.** Chỉ khách hàng của lô đó; giai đoạn `awaiting_customer`; bắt buộc có lý do; quay về `not_started`.
- **R8. Giai đoạn đã khoá là bất biến.** Muốn sửa thì thêm điều chỉnh.
- **R9. Phí theo giai đoạn.** Hiển thị "Đang khoá" nếu giai đoạn chưa khoá; "Đến hạn thanh toán" nếu đã khoá và `unpaid`; "Đã thanh toán" nếu `paid`.
- **R10. Xác nhận thanh toán.** Chỉ MTO; phí `unpaid`; giai đoạn của nó đã khoá; `amount` khác null. Vì vậy MTO phải điền đủ số tiền trước khi chốt GD0; nút Báo hoàn thành của GD0 cảnh báo nếu còn phí trống.
- **R11. Chứng từ chỉ thêm.** Tải lên cho giai đoạn chưa khoá; không sửa, không xoá.
- **R12. Hoàn tất.** Khoá giai đoạn cuối thì lô hàng tự chuyển `delivered`.
- **R13. Mọi thay đổi đều vào sổ cái.** Mỗi hàm RPC ở mục 10 ghi khối trong cùng transaction với thay đổi dữ liệu. Không có đường nào thay đổi dữ liệu nghiệp vụ mà không ghi sổ cái.

## 9. Blockchain giả lập (sổ cái hash)

**Cách tính hash.** Chuỗi đem băm là 7 trường nối bằng ký tự `|`, đúng thứ tự:

```
seq | recorded_at | event_type | entity | content | actor_email | prev_hash
```

`hash = sha256(chuỗi trên, UTF-8)`, hex chữ thường 64 ký tự. Khối đầu tiên có `prev_hash` là 64 ký tự `0`. Ký tự xuống dòng trong các trường văn bản được thay bằng dấu cách trước khi băm và lưu.

**Ghi khối.** Chỉ qua hàm nội bộ `append_ledger(shipment_id, event_type, entity, content)` bằng PL/pgSQL, `security definer`:

1. `pg_advisory_xact_lock` cố định để các thao tác đồng thời không làm lộn thứ tự.
2. Lấy khối có `seq` lớn nhất làm khối trước; chưa có thì `prev_hash` là 64 số 0.
3. `recorded_at = to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`.
4. `actor_email` lấy từ `profiles` theo `auth.uid()`.
5. Hash bằng `encode(extensions.digest(convert_to(chuoi, 'UTF8'), 'sha256'), 'hex')` (bật `pgcrypto`).
6. Insert.

**Quyền.** RLS trên `ledger_blocks`: chỉ `select` theo R1 (khối có `shipment_id` null như sự kiện cấp tài khoản chỉ admin đọc); không có policy `insert`, `update`, `delete` cho client.

**Kiểm tra toàn vẹn.** Làm ở cả hai phía để chứng minh "ai cũng kiểm chứng được":

- Hàm SQL `verify_ledger()` (security definer, duyệt toàn bộ chuỗi) trả về số khối và danh sách lỗi; RPC `run_integrity_check()` gọi nó và lưu kết quả vào `integrity_checks`.
- Ở client, `src/lib/ledger.ts` có `canonicalString(block)`, `sha256Hex(text)` (Web Crypto), `verifyChain(blocks)`. Admin và MTO kiểm tra phía trình duyệt trên toàn chuỗi. Khách hàng chỉ đọc được khối của mình nên phía trình duyệt chỉ kiểm tra được hash từng khối và liên kết giữa các khối liền nhau mà họ thấy; phía máy chủ vẫn kiểm tra toàn chuỗi. Giao diện ghi rõ điều này.

Ba loại gian lận phải phát hiện được, có test cho từng loại:

| Kiểu gian lận | Thông báo |
| --- | --- |
| Sửa nội dung một khối | Khối n: nội dung đã bị sửa (hash không khớp) |
| Sửa nội dung rồi tính lại hash khối đó | Khối n+1: không khớp hash của khối trước (chuỗi bị đứt) |
| Xoá hoặc chèn một khối | Khối ở vị trí n: số thứ tự sai |

**Hash file chứng từ.** Client tính SHA-256 của file trước khi upload và gửi kèm khi gọi RPC; khối sổ cái ghi hash đó. Nút "Kiểm tra file" tải file từ Storage, tính lại, so với sổ cái.

**Công cụ trình diễn (chỉ admin, ghi rõ trên giao diện là "Công cụ trình diễn"):**

- `demo_tamper(seq, new_content)`: lưu nội dung gốc vào `tamper_backups`, sửa `content` của khối mà không tính lại hash, giả lập kẻ có quyền quản trị cơ sở dữ liệu sửa lén.
- `demo_restore()`: trả lại nội dung gốc.

Cách khác để demo sửa lén: Table Editor của Supabase (tài khoản quản trị bỏ qua RLS); hướng dẫn trong README.

## 10. Hàm RPC

Tất cả là `security definer`, tự kiểm tra vai trò, kiểm tra quy tắc mục 8, ném lỗi bằng thông báo tiếng Việt dễ hiểu (giao diện hiện nguyên thông báo), rồi gọi `append_ledger`.

| Hàm | Ai gọi | Ghi chú |
| --- | --- | --- |
| `set_user_role(user_id, role)` | admin | Ghi khối sổ cái không gắn lô hàng |
| `create_shipment(payload jsonb)` | mto | Tạo lô, container, giai đoạn, phí trong 1 transaction; khối "Tạo lô hàng" chứa tóm tắt kế hoạch |
| `duplicate_shipment(shipment_id, customer_id)` | mto | Lô mới trạng thái `planning`, sao chép thông tin, container, giai đoạn (ngày kế hoạch, chứng từ bắt buộc), phí (số tiền) |
| `update_shipment_info(shipment_id, patch jsonb)` | mto | Theo R2, R3; khối ghi giá trị cũ và mới |
| `upsert_container`, `remove_container` | mto | Theo R2, R3 |
| `upsert_stage`, `remove_stage`, `reorder_stages` | mto | Chỉ khi `planning` |
| `upsert_fee`, `remove_fee` | mto | Chỉ khi `planning` |
| `add_document(stage_id, doc_type, title, issuer, issued_date, note, storage_path, file_sha256)` | mto | Theo R11 |
| `complete_stage(stage_id, actual_date, note)` | mto | Theo R4, R5; khối ghi kế hoạch, thực tế, số ngày lệch |
| `confirm_stage(stage_id)` | customer | Theo R6, R12; khoá GD0 thì khối ghi kèm toàn bộ kế hoạch và biểu phí đã chốt; GD0 khoá thì lô sang `in_transit` |
| `reject_stage(stage_id, reason)` | customer | Theo R7 |
| `confirm_payment(fee_id)` | mto | Theo R10 |
| `add_adjustment(stage_id, old_content, new_content, reason)` | mto, customer | Chỉ cho giai đoạn đã khoá |
| `run_integrity_check()` | mọi vai đã được cấp quyền | Không ghi sổ cái |
| `demo_tamper`, `demo_restore` | admin | Không ghi sổ cái |

## 11. Giao diện

**Bố cục.** Thanh menu bên trái (mục 7 đề xuất): Tổng quan, Lô hàng, Chứng từ, Tiến độ, Chi phí; nhóm phụ: Sổ cái, Kiểm tra toàn vẹn; admin thêm Quản lý tài khoản và Công cụ trình diễn. Trên cùng có ô chọn lô hàng đang xem (nhớ lựa chọn trong localStorage); các trang Chứng từ, Tiến độ, Chi phí hiển thị theo lô đang chọn. Góc phải là tên, nhãn vai trò, nút đăng xuất. Điện thoại: menu thu vào nút mở ngăn kéo. Chữ trên giao diện bằng tiếng Việt có dấu. Ngày `dd/mm/yyyy`, VND có dấu chấm ngăn hàng nghìn, USD 2 chữ số thập phân, giờ theo Asia/Ho_Chi_Minh.

**Phong cách.** Gọn, rõ, kiểu công cụ nội bộ của doanh nghiệp logistics. Nhãn màu trạng thái: giai đoạn Chưa thực hiện (xám), Chờ KH xác nhận (cam), Đã khoá (xanh lá, biểu tượng ổ khoá); phí Đang khoá (xám), Đến hạn (cam), Đã thanh toán (xanh lá); lô hàng Đang lập kế hoạch, Đang vận chuyển, Đã giao hàng. Trễ kế hoạch chữ đỏ, sớm chữ xanh. Có chế độ sáng và tối.

**Trạng thái trống.** Web mới chưa có gì: MTO thấy nút lớn "Tạo lô hàng đầu tiên"; khách hàng thấy "Bạn chưa có lô hàng nào. Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn."; trang nào chưa có dữ liệu đều có câu hướng dẫn bước tiếp theo, không để trang trắng.

**Tổng quan.** Nếu chưa chọn lô: bảng tất cả lô hàng thấy được (mã, khách hàng, tuyến, trạng thái, giai đoạn hiện tại, tiến độ n/m). Nếu đã chọn lô: ô thông tin lớn (mã lô, số B/L, khách hàng, trạng thái, giai đoạn đang chạy, ngày đến dự kiến, số giai đoạn đã khoá, phí đã trả và còn lại theo VND và USD), thanh tiến trình, 5 khối sổ cái mới nhất của lô.

**Lô hàng.** Danh sách lô hàng có lọc theo trạng thái và ô tìm (mã, B/L, khách hàng); MTO có nút Tạo lô hàng mới và Nhân bản. Trang chi tiết: ba nhóm thông tin như đề xuất (đối tác, hành trình, hàng hoá và container); MTO sửa được theo R2, R3.

**Tạo lô hàng mới.** Form 4 bước như mục 5, có thanh bước, nút Quay lại, Tiếp, kiểm tra hợp lệ từng bước, bước cuối có trang xem lại toàn bộ trước khi Lưu. Ngày kế hoạch các giai đoạn phải tăng dần, báo lỗi nếu không.

**Chứng từ.** Theo lô đang chọn, nhóm theo giai đoạn. Mỗi giai đoạn có danh sách "Chứng từ cần có" (tick xanh khi đã có loại đó, đỏ khi thiếu) và bảng chứng từ đã tải: loại, tên, đơn vị phát hành, ngày, ghi chú, nút Xem (ảnh hoặc PDF mở trong khung xem ngay trên trang), nút Kiểm tra file. MTO có nút Tải chứng từ lên.

**Tiến độ.** Thanh tiến trình các giai đoạn. Mỗi giai đoạn một thẻ: tên, mô tả, ngày kế hoạch, ngày thực tế, nhãn Trễ n ngày, Sớm n ngày hoặc Đúng kế hoạch, trạng thái, người và thời điểm báo hoàn thành và xác nhận, chứng từ và khoản phí của giai đoạn, lịch sử điều chỉnh. Nút theo vai trò và trạng thái: MTO nhập ngày thực tế, ghi chú, bấm Báo hoàn thành; khách hàng bấm Xác nhận và khoá hoặc Từ chối. Hộp thoại xác nhận trong trang: "Sau khi khoá, giai đoạn này không sửa được nữa." Giai đoạn đã khoá có nút Thêm điều chỉnh.

**Chi phí.** Bảng theo giai đoạn: tên phí, đơn vị thu, số tiền, tiền tệ, trạng thái theo R9, nút Xác nhận đã nhận tiền cho MTO. Dòng tổng theo từng tiền tệ: tổng, đã trả, còn lại.

**Sổ cái.** Lọc theo lô đang chọn hoặc tất cả (theo quyền). Bảng khối mới nhất ở trên: số thứ tự, thời gian, loại sự kiện, đối tượng, nội dung, người thực hiện, hash rút gọn 10 ký tự; bấm vào dòng xem đủ prev_hash và hash; rê chuột lên một khối thì tô cùng màu hash của khối trước và prev_hash của nó.

**Kiểm tra toàn vẹn.** Nút lớn "Kiểm tra toàn vẹn chuỗi". Kết quả Hợp lệ (xanh) hoặc Phát hiện sai lệch (đỏ) kèm danh sách khối lỗi, hiện riêng kết quả máy chủ và trình duyệt. Lịch sử các lần kiểm tra.

**Quản lý tài khoản (admin).** Bảng người dùng: email, họ tên, công ty, vai trò (ô chọn), ngày đăng ký; người đang chờ cấp quyền nằm trên cùng.

**Công cụ trình diễn (admin).** Chọn một khối, nhập nội dung giả để giả lập gian lận; nút Khôi phục. Hộp thoại xác nhận trong trang.

**Thời gian thực.** Supabase Realtime cho `shipments`, `stages`, `fees`, `documents`, `adjustments`, `ledger_blocks`. Lỗi kết nối thì hiện nút Làm mới.

**Không dùng** `alert`, `confirm`, `prompt` của trình duyệt.

## 12. Các mốc thực hiện

Làm lần lượt. Hết mỗi mốc: chạy `npm run build` và `npm test`, báo ngắn gọn đã làm gì và cách tự kiểm tra, rồi dừng chờ người dùng xác nhận.

| Mốc | Nội dung | Xong khi |
| --- | --- | --- |
| M0 | Khởi tạo Vite + React + TS + Tailwind + React Router + Vitest; layout menu trái, các trang rỗng có trạng thái trống; README cách chạy | `npm run dev` chạy, chuyển trang được |
| M1 | `src/lib/ledger.ts` và test cho 3 kiểu gian lận | `npm test` qua hết |
| M2 | Migration SQL trong `supabase/migrations/`: bảng, RLS, Storage policy, trigger tạo profile, `append_ledger`, `verify_ledger`, toàn bộ RPC; file `supabase/tests.sql` chạy thử các quy tắc R1 đến R13 | Chạy migration và tests trên dự án `dev` thành công |
| M3 | Đăng ký, đăng nhập, màn hình chờ cấp quyền, Quản lý tài khoản | Người đầu tiên thành admin, cấp được vai trò MTO và khách hàng cho 2 tài khoản khác |
| M4 | Danh sách lô hàng, Tạo lô hàng mới (form 4 bước), chi tiết lô hàng, Nhân bản, Tổng quan | MTO tạo được lô hàng mẫu ở mục 14; khách hàng chỉ thấy lô của mình |
| M5 | Chứng từ (cần có, tải lên, xem, kiểm tra file) và Tiến độ (báo hoàn thành, xác nhận, từ chối, điều chỉnh), Realtime | Chạy GD0 đến GD2 bằng 2 trình duyệt, máy kia tự cập nhật; thiếu chứng từ bắt buộc thì không báo hoàn thành được |
| M6 | Chi phí | Phí mở khoá đúng R9, R10; lô sang "Đã giao hàng" khi khoá giai đoạn cuối |
| M7 | Sổ cái, Kiểm tra toàn vẹn (2 phía), Công cụ trình diễn | Giả lập gian lận thì cả 2 phía báo đỏ đúng khối; khôi phục thì về xanh |
| M8 | Hoàn thiện giao diện (điện thoại, chế độ tối), README triển khai, đưa lên Vercel với dự án `prod` | Link Vercel chạy được kịch bản demo mục 15 từ đầu đến cuối |

## 13. Hướng dẫn triển khai (ghi vào README)

1. Tạo 2 dự án trên supabase.com (gói Free): `mto-dev` và `mto-prod`, chọn khu vực Singapore.
2. Ở cả hai: Authentication > Providers > Email, tắt Confirm email; chạy các file trong `supabase/migrations/` bằng SQL Editor hoặc Supabase CLI.
3. Máy cá nhân: tạo `.env.local` từ `.env.example`, điền URL và anon key của `mto-dev`, chạy `npm run dev`.
4. Vercel: Import repo GitHub, framework Vite, thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` của `mto-prod`, Deploy. Có `vercel.json` rewrite mọi đường dẫn về `/index.html`.
5. Ngay sau khi deploy: tự đăng ký tài khoản đầu tiên trên bản Vercel để trở thành admin, rồi cho các thành viên đăng ký và cấp vai trò.
6. Trước buổi demo: mở dashboard Supabase kiểm tra dự án còn chạy.

## 14. Dữ liệu mẫu để nhập thử

`docs/sample-shipment-A56FX30735.json` là số liệu lấy từ bộ chứng từ thật của lô hàng B/L A56FX30735 (hợp đồng, invoice, packing list, B/L, arrival notice, tờ khai, D/O, hoá đơn cước). Ảnh chứng từ nhóm tự giữ, không đưa vào repo.

- App không tự nạp file này vào cơ sở dữ liệu. Nhóm dùng nó để nhập tay qua form Tạo lô hàng mới khi tập demo.
- Được dùng file này làm dữ liệu cho test logic phía client (ví dụ tính tổng phí, số ngày lệch).
- Trường `gia_dinh: true` là số liệu nhóm tự đặt, không có trong chứng từ.
- README có mục "Nhập lô hàng mẫu" liệt kê ngắn gọn cần điền gì ở từng bước của form.

## 15. Kịch bản demo (khoảng 12 phút, dùng để nghiệm thu)

Chuẩn bị: lô A56FX30735 đã được nhập đầy đủ kế hoạch và biểu phí nhưng chưa chốt (tạo một lần rồi dùng Nhân bản cho mỗi lần tập). Hai máy: một máy MTO, một máy khách hàng.

1. MTO bấm Tạo lô hàng mới, đi nhanh qua 4 bước với vài trường để lớp thấy quy trình tạo lô; hủy ở trang xem lại.
2. Mở lô A56FX30735. Tổng quan: 0/6 giai đoạn đã khoá, tổng phí theo VND và USD. Lô hàng: Shanghai, Cát Lái, Tây Ninh; WAN HAI 296 / S049; 5 container 40'.
3. Chứng từ: GD0 cần Commercial Invoice và Packing List; MTO tải hai file lên, dấu tick chuyển xanh.
4. GD0: MTO báo hoàn thành ngày 07/11/2025; khách hàng khoá. Thử sửa ngày kế hoạch: bị chặn. Lô sang "Đang vận chuyển".
5. GD1: thử báo hoàn thành khi chưa có B/L: bị chặn, báo thiếu Bill of Lading. Tải B/L, nhập 08/11/2025, hệ thống báo "Trễ 1 ngày"; khách hàng khoá. Chi phí: cước biển, bảo hiểm chuyển "Đến hạn"; MTO xác nhận đã nhận tiền cước biển.
6. GD2: MTO tải Arrival Notice, nhập 14/11/2025; khách hàng từ chối (lý do: thiếu bảng local charges); MTO tải thêm trang local charges, báo lại; khách hàng khoá. Local charges đến hạn.
7. Thử sửa ghi chú GD2 đã khoá: không được; thêm điều chỉnh.
8. Sổ cái: prev_hash nối với hash khối trước. Kiểm tra toàn vẹn: Hợp lệ.
9. Admin giả lập gian lận: sửa số tiền trong khối thanh toán cước biển. Kiểm tra: Phát hiện sai lệch đúng khối đó ở cả máy chủ và trình duyệt. Khôi phục: Hợp lệ.
10. Kết: các giai đoạn còn lại chạy tương tự; khoá GD5 thì lô tự chuyển "Đã giao hàng" và phí vận chuyển nội địa mới đến hạn.

## 16. Câu hỏi còn mở (không chặn việc làm)

Xem `open_questions` trong file dữ liệu mẫu. Không tự sửa số liệu chứng từ cho "khớp"; giữ đúng như chứng từ.
