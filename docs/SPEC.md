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
- Tải chứng từ (ảnh jpg, png hoặc PDF; một chứng từ có thể gồm nhiều trang, mỗi trang một file) theo loại chứng từ cho từng giai đoạn; lưu hash SHA-256 của từng file vào sổ cái. MTO tải được mọi loại, khách hàng chỉ tải các loại thuộc bên mua bán (mục 6).
- Nhân bản lô hàng để tập demo nhiều lần: sao chép thông tin lô hàng, container, giai đoạn (tên, mô tả, ngày kế hoạch, chứng từ bắt buộc) và phí (tên, đơn vị thu, số tiền, tiền tệ); không sao chép tiến độ, chứng từ, điều chỉnh, sổ cái.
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
| Nhân viên MTO | `mto` | Tạo, nhân bản lô hàng; sửa kế hoạch, biểu phí trước khi chốt; cập nhật thông tin vận hành; tải mọi loại chứng từ; báo hoàn thành; xác nhận đã nhận tiền; thêm điều chỉnh; dùng mục "Thử thao tác trái quy tắc". Thấy mọi lô hàng |
| Khách hàng | `customer` | Xem lô hàng của mình; tải chứng từ thuộc bên mua bán (mục 6); xác nhận và khoá giai đoạn; từ chối; thêm điều chỉnh (đề nghị) |
| Quản trị viên | `admin` | Thấy mọi lô hàng (chỉ xem); cấp và đổi vai trò; công cụ trình diễn (cả giả lập gian lận và thử thao tác trái quy tắc) |

Mọi vai trò đều xem được Sổ cái và bấm Kiểm tra toàn vẹn. MTO và admin thấy toàn bộ chuỗi, kể cả khối không gắn lô hàng; khách hàng chỉ thấy khối thuộc lô hàng của mình.

Luồng tài khoản:

1. Ai cũng tự đăng ký ở trang đăng nhập (email, mật khẩu, họ tên, công ty). Trong Supabase Auth tắt "Confirm email".
2. Trigger trên `auth.users` tạo dòng `profiles`. Nếu chưa có admin nào thì người đăng ký đầu tiên tự thành `admin`; các người sau có `role = null`.
3. Người có `role = null` đăng nhập thấy màn hình "Tài khoản đang chờ quản trị viên cấp quyền", không thấy dữ liệu nào.
4. Admin vào Quản lý tài khoản để gán vai trò. Admin không tự hạ quyền của chính mình nếu là admin cuối cùng.

## 5. Quy trình nghiệp vụ (theo mục 4 đề xuất)

**Bước 1. Tạo lô hàng.** MTO bấm "Tạo lô hàng mới", đi qua 4 bước của form:

1. Thông tin chung: khách hàng (chọn từ danh sách tài khoản vai trò `customer`), số B/L hoặc số booking, shipper, consignee, địa chỉ giao hàng, cảng xếp, cảng dỡ, nơi giao cuối, phương thức vận tải (chọn nhiều: biển, bộ, sắt, hàng không, thuỷ nội địa), điều kiện giao hàng, mô tả hàng hoá, số kiện, trọng lượng, thể tích. Chỉ bắt buộc: khách hàng, cảng xếp, nơi giao cuối, mô tả hàng hoá. Cuối bước có nhóm thu gọn "Thông tin vận hành (không bắt buộc)": hãng vận chuyển, tàu và chuyến, ETA (ngày dự kiến đến cảng dỡ), mã HS, số hợp đồng, số invoice, số tờ khai hải quan, ghi chú lô hàng, và phần "Thông tin bổ sung" gồm các dòng nhãn và giá trị tự do, thêm hoặc bớt được.
2. Container (có thể bỏ qua, thêm sau): số container, loại, số seal, số kiện, trọng lượng, thể tích.
3. Kế hoạch giai đoạn: điền sẵn theo mẫu mặc định ở mục 6; MTO sửa tên, mô tả, ngày kế hoạch, loại chứng từ bắt buộc; thêm, xoá, đổi thứ tự giai đoạn. GD0 "Chốt kế hoạch vận chuyển" luôn đứng đầu, không xoá được. Ngày kế hoạch không được giảm theo thứ tự giai đoạn (hai giai đoạn được cùng ngày).
4. Biểu phí: các khoản phí, mỗi khoản gắn với một giai đoạn (trừ GD0), tiền tệ VND hoặc USD. Số tiền có thể để trống tạm thời nhưng phải điền đủ trước khi MTO báo hoàn thành GD0 (R5).

Lưu xong, mã lô hàng tự sinh dạng `LH-YYMM-NNN` (ví dụ `LH-2511-001`): `YYMM` là tháng tạo tính theo giờ Asia/Ho_Chi_Minh, `NNN` đếm lại từ 001 mỗi tháng, sinh trong `create_shipment` dưới advisory lock. Trạng thái lô hàng là "Đang lập kế hoạch".

**Bước 2. Bổ sung chứng từ.** MTO (mọi loại) và khách hàng (các loại thuộc bên mua bán, mục 6) tải chứng từ cho từng giai đoạn đang chưa thực hiện, chọn loại chứng từ; mỗi chứng từ gồm một hoặc nhiều trang. Khi tải, MTO có thể cập nhật luôn thông tin lô hàng lấy từ chứng từ đó (mục 17, điểm 23). Trang Chứng từ hiện danh sách "Chứng từ cần có" theo từng giai đoạn với dấu tick khi đã đủ.

**Bước 3. Cập nhật tiến độ.** Đi lần lượt từng giai đoạn: MTO báo hoàn thành, khách hàng xác nhận và khoá, hoặc từ chối kèm lý do (giai đoạn quay về chưa thực hiện, lý do hiện trên thẻ giai đoạn). Khi GD0 khoá, lô hàng chuyển sang "Đang vận chuyển".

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

Ai được tải loại nào: MTO tải được mọi loại. Khách hàng chỉ tải được các loại thuộc bên mua bán: `purchase_contract`, `commercial_invoice`, `packing_list`, `delivery_receipt` (biên bản giao nhận có chữ ký hai bên), `other`.

## 7. Mô hình dữ liệu

Tên bảng và cột bằng tiếng Anh, snake_case. Tất cả bảng bật RLS.

**profiles**: `id uuid pk references auth.users`, `email`, `full_name`, `organization`, `role text null check in ('mto','customer','admin')`, `created_at`. Đọc: ai cũng đọc được profile của chính mình (để màn hình chờ cấp quyền biết mình chưa có vai trò); người đã được cấp quyền đọc thêm mọi profile có role `mto` hoặc `admin`; MTO và admin đọc tất cả; khách hàng không thấy khách hàng khác. Sửa: mỗi người chỉ tự sửa được `full_name` và `organization` của mình; `role` chỉ đổi qua `set_user_role`.

**shipments**: `id uuid pk`, `code text unique`, `status text check in ('planning','in_transit','delivered')`, `customer_id uuid references profiles`, `created_by`, `created_at`, `bl_no`, `shipper`, `consignee`, `delivery_address`, `port_of_loading`, `port_of_discharge`, `final_destination`, `transport_modes text[]`, `incoterm`, `goods_description`, `packages int`, `gross_weight_kg numeric`, `volume_cbm numeric`, `vessel_voyage`, `notes`, `carrier`, `eta date` (ngày dự kiến đến cảng dỡ), `hs_code`, `contract_no`, `invoice_no`, `customs_declaration_no`, `extra_fields jsonb not null default '[]'` (mảng các cặp `{label, value}`). Các cột ngoài 4 cột bắt buộc ở bước 1 và `extra_fields` đều cho phép null.

**containers**: `id`, `shipment_id`, `container_no`, `type`, `seal_no`, `packages`, `gross_kg`, `cbm`. Unique `(shipment_id, container_no)`.

**stages**: `id`, `shipment_id`, `code text` (GD0, GD1...; đánh lại khi đổi thứ tự trước lúc chốt), `sort_order int`, `name`, `description`, `required_doc_types text[]`, `planned_date date`, `actual_date date`, `status text check in ('not_started','awaiting_customer','locked')`, `note`, `completed_by`, `completed_at`, `confirmed_by`, `confirmed_at`, `rejection_reason`, `rejected_by`, `rejected_at` (ba cột cuối lưu lần từ chối gần nhất; toàn bộ lịch sử từ chối nằm trong sổ cái).

**documents**: `id`, `shipment_id`, `stage_id`, `doc_type text`, `title`, `issuer`, `issued_date date`, `note`, `uploaded_by`, `uploaded_at`. Chỉ thêm.

**document_files**: `id`, `document_id`, `page_no int`, `storage_path`, `file_sha256`, `file_name`, `size_bytes bigint`. Unique `(document_id, page_no)`. Mỗi trang của chứng từ là một dòng. Chỉ thêm.

**fees**: `id`, `shipment_id`, `stage_id`, `name`, `payee`, `amount numeric null`, `currency text check in ('VND','USD')`, `note`, `payment_status text check in ('unpaid','paid')`, `paid_confirmed_by`, `paid_confirmed_at`.

**adjustments**: `id`, `shipment_id`, `stage_id`, `old_content`, `new_content`, `reason`, `created_by`, `author_role text check in ('mto','customer')` (vai trò người đề nghị lúc tạo, để hiển thị MTO hay khách hàng đề nghị), `created_at`. Chỉ thêm, không có bước duyệt.

**ledger_blocks**: `seq bigint pk` (bắt đầu từ 1, liên tục, không dùng sequence), `shipment_id uuid null`, `recorded_at text`, `event_type text`, `entity text`, `content text` (chuỗi JSON, mục 9), `actor_email text`, `prev_hash text`, `hash text`. Một chuỗi chung cho toàn hệ thống; `shipment_id` chỉ dùng để lọc hiển thị và phân quyền đọc, không nằm trong chuỗi băm (mã lô hàng nằm trong `entity`, ví dụ `LH-2511-001 GD1`).

**integrity_checks**: `id`, `requested_by`, `requested_at`, `result text check in ('valid','tampered')`, `block_count int`, `head_seq bigint`, `head_hash text` (đầu chuỗi lúc kiểm tra: seq và hash của khối cuối), `details jsonb` (chỉ chứa số khối và loại lỗi theo từng seq, không chứa nội dung khối). Mọi người đã được cấp quyền đều đọc được.

**tamper_backups** (chỉ cho công cụ trình diễn): `seq bigint pk`, `original_content text`, `tampered_at`.

Các giá trị hiển thị (trễ bao nhiêu ngày, phí đến hạn hay chưa, tổng đã trả, chứng từ còn thiếu, ngày giao dự kiến) tính trong view SQL hoặc ở client, không lưu cứng.

Storage: bucket `documents` private, đường dẫn `{shipment_id}/{stage_id}/{uuid}-{tên file}`, đọc qua signed URL. Bucket chỉ nhận jpg, png, pdf, tối đa 10 MB mỗi file. Policy cho phép MTO upload vào mọi lô, khách hàng upload vào lô của mình; cấm update và delete; đọc theo cùng quyền với lô hàng.

## 8. Quy tắc nghiệp vụ

Các quy tắc này phải được ép trong Postgres (trong hàm RPC và RLS). Giao diện chỉ phản ánh quy tắc cho dễ dùng (hiện control bị khoá kèm lý do, mục 11), không phải nơi ép quy tắc.

- **R1. Phạm vi nhìn thấy.** Khách hàng chỉ đọc lô hàng có `customer_id` là mình và mọi dữ liệu thuộc lô đó. MTO, admin đọc tất cả, kể cả khối sổ cái không gắn lô hàng. Người `role = null` không đọc gì ngoài profile của chính mình. Quyền đọc `profiles` và `integrity_checks` theo mục 7.
- **R2. Giai đoạn kế hoạch.** Khi GD0 đang `not_started`: MTO được sửa mọi thông tin lô hàng (thông tin chung, thông tin vận hành, `extra_fields`), container, kế hoạch (thêm, xoá, đổi thứ tự giai đoạn; đổi tên, mô tả, ngày kế hoạch, chứng từ bắt buộc) và biểu phí (thêm, xoá, đổi số tiền). Khi GD0 đang `awaiting_customer`: toàn bộ lô hàng bị đóng băng (thông tin chung, thông tin vận hành, `extra_fields`, container, giai đoạn, phí), vì khách hàng xác nhận GD0 là đồng ý với cả lô hàng; muốn sửa phải chờ khách hàng từ chối. Ngày kế hoạch không được giảm theo thứ tự giai đoạn. Mỗi lần sửa ghi một khối sổ cái.
- **R3. Sau khi GD0 khoá.** Các trường của lô hàng chia thành 2 nhóm:
  - Đóng băng vĩnh viễn: `customer_id`, `shipper`, `consignee`, `delivery_address`, `port_of_loading`, `port_of_discharge`, `final_destination`, `transport_modes`, `incoterm`, `goods_description`, `packages`, `gross_weight_kg`, `volume_cbm`, cùng giai đoạn (danh sách, thứ tự, tên, mô tả, ngày kế hoạch, chứng từ bắt buộc) và phí (danh sách, số tiền). Muốn đổi thì thêm điều chỉnh, gắn vào một giai đoạn đã khoá (thường là GD0).
  - Thông tin vận hành, sửa được tới khi lô hàng `delivered`, mỗi lần sửa ghi khối sổ cái có giá trị cũ và mới: `bl_no`, `carrier`, `vessel_voyage`, `eta`, `hs_code`, `contract_no`, `invoice_no`, `customs_declaration_no`, `notes`, `extra_fields`, container (thêm, sửa, xoá). Nhóm này cũng bị khoá khi có giai đoạn bất kỳ đang `awaiting_customer`, để khách xác nhận đúng cái họ đang thấy.
- **R4. Đúng thứ tự.** Giai đoạn thứ n chỉ được báo hoàn thành khi giai đoạn n-1 đã khoá.
- **R5. Báo hoàn thành.** Chỉ MTO; giai đoạn `not_started`; bắt buộc có `actual_date`; phải có đủ các loại chứng từ trong `required_doc_types` của giai đoạn đó (chứng từ do MTO hay khách hàng tải đều tính). Thiếu thì báo rõ thiếu loại nào. Riêng GD0: mọi khoản phí của lô phải có `amount`; còn khoản trống thì báo lỗi, liệt kê tên các khoản đó.
- **R6. Xác nhận và khoá.** Chỉ khách hàng của lô đó; giai đoạn `awaiting_customer`.
- **R7. Từ chối.** Chỉ khách hàng của lô đó; giai đoạn `awaiting_customer`; bắt buộc có lý do; quay về `not_started`. Lưu lý do, người và thời điểm vào `rejection_reason`, `rejected_by`, `rejected_at` (ghi đè lần trước). Giữ `actual_date` và `note` để MTO sửa tiếp; xoá `completed_by`, `completed_at`.
- **R8. Giai đoạn đã khoá là bất biến.** Muốn sửa thì thêm điều chỉnh. Điều chỉnh chỉ là bản ghi văn bản, không có bước duyệt.
- **R9. Phí theo giai đoạn.** Hiển thị "Đang khoá" nếu giai đoạn chưa khoá; "Đến hạn thanh toán" nếu đã khoá và `unpaid`; "Đã thanh toán" nếu `paid`.
- **R10. Xác nhận thanh toán.** Chỉ MTO; phí `unpaid`; giai đoạn của nó đã khoá; `amount` khác null (R5 đã bảo đảm mọi phí có số tiền khi chốt GD0).
- **R11. Chứng từ chỉ thêm.** Chỉ tải lên cho giai đoạn `not_started` (không cho giai đoạn đang chờ xác nhận hay đã khoá). MTO tải mọi loại; khách hàng chỉ tải các loại thuộc bên mua bán (mục 6) và chỉ cho lô của mình. Mỗi chứng từ gồm một hoặc nhiều file jpg, png, pdf, mỗi file tối đa 10 MB. Không sửa, không xoá chứng từ và file. Giai đoạn khác đang chờ xác nhận (kể cả GD0) không chặn việc tải chứng từ cho giai đoạn `not_started` (mục 17, điểm 34).
- **R12. Hoàn tất.** Khoá giai đoạn cuối thì lô hàng tự chuyển `delivered`.
- **R13. Mọi thay đổi đều vào sổ cái.** Mỗi hàm RPC ở mục 10 (trừ các hàm ghi rõ "Không ghi sổ cái") ghi khối trong cùng transaction với thay đổi dữ liệu. Không có đường nào thay đổi dữ liệu nghiệp vụ mà không ghi sổ cái.
- **R14. Giai đoạn đang chờ xác nhận.** Khi một giai đoạn đang `awaiting_customer`, MTO không được tải thêm chứng từ, sửa ngày thực tế hay ghi chú của giai đoạn đó. Muốn sửa thì khách hàng từ chối trước. Ghi chú giai đoạn chỉ sửa được (qua `update_stage_note`) khi giai đoạn `not_started`, và không sửa được khi GD0 đang `awaiting_customer` (R2). Khi có giai đoạn bất kỳ đang `awaiting_customer`, thông tin vận hành của lô bị khoá (R3).
- **R15. Xoá giai đoạn.** Không xoá được giai đoạn đang có chứng từ hoặc phí gắn vào. Báo lỗi rõ, ví dụ: "Giai đoạn GD3 đang có 2 khoản phí, hãy chuyển hoặc xoá phí trước."

## 9. Blockchain giả lập (sổ cái hash)

**Cách tính hash.** Chuỗi đem băm là 7 trường nối bằng ký tự `|`, đúng thứ tự:

```text
seq | recorded_at | event_type | entity | content | actor_email | prev_hash
```

`hash = sha256(chuỗi trên, UTF-8)`, hex chữ thường 64 ký tự. Khối đầu tiên có `seq = 1` và `prev_hash` là 64 ký tự `0`. Trong các trường văn bản, mỗi chuỗi liên tiếp gồm ký tự `\r` và `\n` được thay bằng một dấu cách trước khi băm và lưu; quy tắc này giống hệt ở SQL và TS. Ký tự `|` không thoát.

**Nội dung khối.** `content` là chuỗi JSON, lưu dạng text, tạo bằng `jsonb::text` trong Postgres để định dạng ổn định. Bên kiểm tra (SQL và trình duyệt) băm lại đúng chuỗi đã lưu, không parse rồi serialize lại. Giao diện parse JSON để hiển thị thành câu tiếng Việt. Danh sách `event_type` và các trường bắt buộc: mục 17, điểm 7.

**Ghi khối.** Chỉ qua hàm nội bộ `append_ledger(shipment_id, event_type, entity, content)` bằng PL/pgSQL, `security definer`:

1. `pg_advisory_xact_lock` cố định để các thao tác đồng thời không làm lộn thứ tự.
2. Lấy khối có `seq` lớn nhất làm khối trước, `seq` mới bằng seq đó cộng 1; chưa có khối nào thì `seq = 1` và `prev_hash` là 64 số 0.
3. `recorded_at = to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`.
4. `actor_email` lấy từ `profiles` theo `auth.uid()`.
5. Hash bằng `encode(extensions.digest(convert_to(chuoi, 'UTF8'), 'sha256'), 'hex')` (bật `pgcrypto`).
6. Insert.

**Quyền.** RLS trên `ledger_blocks`: chỉ `select` theo R1 (khối có `shipment_id` null như sự kiện cấp tài khoản: MTO và admin đọc được, khách hàng không); không có policy `insert`, `update`, `delete` cho client.

**Kiểm tra toàn vẹn.** Làm ở cả hai phía để chứng minh "ai cũng kiểm chứng được":

- Hàm SQL `verify_ledger()` (security definer, duyệt toàn bộ chuỗi) trả về số khối và danh sách lỗi; RPC `run_integrity_check()` gọi nó, so với đầu chuỗi có `head_seq` lớn nhất từng lưu (mục 17, điểm 36), rồi lưu kết quả cùng đầu chuỗi hiện tại (`head_seq`, `head_hash`) vào `integrity_checks`.
- Ở client, `src/lib/ledger.ts` có `canonicalString(block)`, `sha256Hex(text)` (Web Crypto), `verifyChain(blocks, savedHead?)`. `savedHead` là đầu chuỗi có `head_seq` lớn nhất từng lưu (đọc qua RPC `saved_ledger_head()`), dùng để kiểm tra khối cuối giống phía máy chủ. MTO và admin kiểm tra phía trình duyệt trên toàn chuỗi. Khách hàng chỉ đọc được khối của mình nên phía trình duyệt chỉ kiểm tra được hash từng khối và liên kết giữa các khối liền nhau mà họ thấy; phía máy chủ vẫn kiểm tra toàn chuỗi. Giao diện ghi rõ điều này.
- Một khối có nhiều lỗi thì báo hết, không dừng ở lỗi đầu tiên.

Bốn trường hợp phải phát hiện được, có test cho từng trường hợp (cả ở `ledger.ts` lẫn `supabase/tests.sql`):

| Kiểu gian lận | Thông báo |
| --- | --- |
| Sửa nội dung một khối | Khối n: nội dung đã bị sửa (hash không khớp) |
| Sửa nội dung rồi tính lại hash khối đó | Khối n+1: không khớp hash của khối trước (chuỗi bị đứt) |
| Xoá hoặc chèn một khối | Khối ở vị trí n: số thứ tự sai |
| Xoá khối cuối (chuỗi ngắn hơn đầu chuỗi đã lưu, hoặc hash ở `head_seq` đã khác) | Khối cuối có thể đã bị xoá |

**Hash file chứng từ.** Client tính SHA-256 của từng file trước khi upload và gửi kèm khi gọi RPC; khối `document_added` ghi danh sách hash từng trang theo thứ tự. Nút "Kiểm tra file" tải từng file từ Storage, tính lại, so với sổ cái.

**Công cụ trình diễn (ghi rõ trên giao diện là "Công cụ trình diễn"):**

- Giả lập gian lận, chỉ admin:
  - `demo_tamper(seq, new_content)`: lưu nội dung gốc vào `tamper_backups`, sửa `content` của khối mà không tính lại hash, giả lập kẻ có quyền quản trị cơ sở dữ liệu sửa lén.
  - `demo_restore()`: trả lại nội dung gốc.
- Thử thao tác trái quy tắc, cho admin và MTO: các nút gọi thẳng RPC thật với thao tác trái quy tắc (sửa ngày kế hoạch khi đã chốt, sửa ghi chú giai đoạn đã khoá, xác nhận thanh toán phí chưa đến hạn, báo hoàn thành khi thiếu chứng từ) rồi hiện nguyên lỗi máy chủ trả về, để chứng minh quy tắc nằm ở cơ sở dữ liệu. Không cần RPC riêng.

Cách khác để demo sửa lén: Table Editor của Supabase (tài khoản quản trị bỏ qua RLS); hướng dẫn trong README.

## 10. Hàm RPC

Tất cả là `security definer`, tự kiểm tra vai trò, kiểm tra quy tắc mục 8, ném lỗi bằng thông báo tiếng Việt dễ hiểu (giao diện hiện nguyên thông báo), rồi gọi `append_ledger`.

| Hàm | Ai gọi | Ghi chú |
| --- | --- | --- |
| `set_user_role(user_id, role)` | admin | Ghi khối `user_role_set` không gắn lô hàng (email, vai trò cũ, mới) |
| `create_shipment(payload jsonb)` | mto | Tạo lô, container, giai đoạn, phí trong 1 transaction; sinh mã lô dưới advisory lock (mục 5); khối `shipment_created` chứa tóm tắt kế hoạch |
| `duplicate_shipment(shipment_id, customer_id)` | mto | Lô mới trạng thái `planning`, sao chép như mục 2; khối `shipment_duplicated` ghi mã lô nguồn và mã lô mới |
| `update_shipment_info(shipment_id, patch jsonb)` | mto | Theo R2, R3; khối `shipment_info_updated` ghi giá trị cũ và mới |
| `upsert_container`, `remove_container` | mto | Theo R2, R3 |
| `upsert_stage`, `remove_stage`, `reorder_stages` | mto | Chỉ khi GD0 `not_started` (R2); `remove_stage` theo R15 |
| `update_stage_note(stage_id, note)` | mto | Chỉ khi giai đoạn `not_started` và GD0 không đang chờ xác nhận (R2, R14); khối `stage_note_updated` ghi giá trị cũ và mới |
| `upsert_fee`, `remove_fee` | mto | Chỉ khi GD0 `not_started` (R2) |
| `check_can_add_document(stage_id, doc_type)` | mto, customer | Gọi trước khi upload để báo lỗi sớm theo R11, R14. Không ghi sổ cái |
| `add_document(stage_id, doc_type, title, issuer, issued_date, note, files jsonb, shipment_patch jsonb default null)` | mto, customer | Theo R11, R14. `files` là mảng `{page_no, storage_path, file_sha256, file_name, size_bytes}`. `shipment_patch` chỉ cho MTO, chỉ các trường ứng với loại chứng từ (mục 17, điểm 23), theo R2, R3 (bị từ chối khi có giai đoạn đang `awaiting_customer`); có thì ghi thêm khối `shipment_info_updated` trong cùng transaction |
| `complete_stage(stage_id, actual_date, note)` | mto | Theo R4, R5, R14; khối ghi kế hoạch, thực tế, số ngày lệch |
| `confirm_stage(stage_id)` | customer | Theo R6, R12; khoá GD0 thì khối ghi kèm thông tin chung, danh sách container, toàn bộ kế hoạch và biểu phí đã chốt; GD0 khoá thì lô sang `in_transit`; khoá giai đoạn cuối thì ghi thêm khối `shipment_delivered` |
| `reject_stage(stage_id, reason)` | customer | Theo R7 |
| `confirm_payment(fee_id)` | mto | Theo R10 |
| `add_adjustment(stage_id, old_content, new_content, reason)` | mto, customer | Chỉ cho giai đoạn đã khoá; lưu `author_role` |
| `run_integrity_check()` | mọi vai đã được cấp quyền | Kiểm tra đầu chuỗi (mục 9), lưu kết quả và đầu chuỗi mới. Không ghi sổ cái |
| `saved_ledger_head()` | mọi vai đã được cấp quyền | Trả về đầu chuỗi có `head_seq` lớn nhất từng lưu, để trình duyệt kiểm tra khối cuối. Không ghi sổ cái |
| `demo_tamper`, `demo_restore` | admin | Không ghi sổ cái |

## 11. Giao diện

**Bố cục.** Thanh menu bên trái (mục 7 đề xuất): Tổng quan, Lô hàng, Chứng từ, Tiến độ, Chi phí; nhóm phụ: Sổ cái, Kiểm tra toàn vẹn; admin thêm Quản lý tài khoản; admin và MTO thấy Công cụ trình diễn (MTO chỉ thấy mục Thử thao tác trái quy tắc). Trên cùng có ô chọn lô hàng đang xem (nhớ lựa chọn trong localStorage); các trang Chứng từ, Tiến độ, Chi phí hiển thị theo lô đang chọn. Góc phải là tên, nhãn vai trò, nút đăng xuất. Điện thoại: menu thu vào nút mở ngăn kéo. Chữ trên giao diện bằng tiếng Việt có dấu. Ngày `dd/mm/yyyy`, VND có dấu chấm ngăn hàng nghìn, USD 2 chữ số thập phân, giờ theo Asia/Ho_Chi_Minh.

**Phong cách.** Gọn, rõ, kiểu công cụ nội bộ của doanh nghiệp logistics. Nhãn màu trạng thái: giai đoạn Chưa thực hiện (xám), Chờ KH xác nhận (cam), Đã khoá (xanh lá, biểu tượng ổ khoá); phí Đang khoá (xám), Đến hạn (cam), Đã thanh toán (xanh lá); lô hàng Đang lập kế hoạch, Đang vận chuyển, Đã giao hàng. Trễ kế hoạch chữ đỏ, sớm chữ xanh. Có chế độ sáng và tối.

**Control bị khoá.** Thao tác của vai trò đang đăng nhập mà quy tắc chưa cho làm thì không ẩn hẳn: control hiện ở trạng thái khoá, kèm biểu tượng ổ khoá và lý do ngắn, ví dụ "Kế hoạch đã chốt ngày 07/11/2025", "Giai đoạn đang chờ khách hàng xác nhận". Thao tác không thuộc vai trò đó (ví dụ nút Xác nhận và khoá đối với MTO) thì không hiện.

**Trạng thái trống.** Web mới chưa có gì: MTO thấy nút lớn "Tạo lô hàng đầu tiên"; khách hàng thấy "Bạn chưa có lô hàng nào. Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn."; trang nào chưa có dữ liệu đều có câu hướng dẫn bước tiếp theo, không để trang trắng.

**Tổng quan.** Nếu chưa chọn lô: bảng tất cả lô hàng thấy được (mã, khách hàng, tuyến, trạng thái, giai đoạn hiện tại, tiến độ n/m). Nếu đã chọn lô: ô thông tin lớn (mã lô, số B/L, khách hàng, trạng thái, giai đoạn đang chạy, ETA (ngày dự kiến đến cảng dỡ), ngày giao dự kiến (ngày kế hoạch của giai đoạn cuối cùng), số giai đoạn đã khoá, phí đã trả và còn lại theo VND và USD), thanh tiến trình, 5 khối sổ cái mới nhất của lô.

**Lô hàng.** Danh sách lô hàng có lọc theo trạng thái và ô tìm (mã, B/L, khách hàng); MTO có nút Tạo lô hàng mới và Nhân bản. Trang chi tiết: ba nhóm thông tin như đề xuất (đối tác, hành trình, hàng hoá và container), cộng nhóm Thông tin vận hành và mục Thông tin bổ sung (các dòng nhãn và giá trị); MTO sửa được theo R2, R3. Loại container `40SD96` có thể hiển thị là "40' HC (40SD96)".

**Tạo lô hàng mới.** Form 4 bước như mục 5, có thanh bước, nút Quay lại, Tiếp, kiểm tra hợp lệ từng bước, bước cuối có trang xem lại toàn bộ trước khi Lưu. Ngày kế hoạch các giai đoạn không được giảm (hai giai đoạn liền nhau được cùng ngày), báo lỗi nếu ngày sau sớm hơn ngày trước. Khoản phí chưa có số tiền hiện cảnh báo vàng: "Chưa có số tiền, cần điền trước khi chốt kế hoạch".

**Chứng từ.** Theo lô đang chọn, nhóm theo giai đoạn. Mỗi giai đoạn có danh sách "Chứng từ cần có" (tick xanh khi đã có loại đó, đỏ khi thiếu) và bảng chứng từ đã tải: loại, tên, đơn vị phát hành, ngày, số trang, người tải lên (tên và vai trò), ghi chú, nút Xem (khung xem ảnh hoặc PDF ngay trên trang, lật được từng trang), nút Kiểm tra file (kiểm tra hash từng trang). MTO và khách hàng có nút Tải chứng từ lên; khách hàng chỉ chọn được các loại ở mục 6.

Hộp thoại tải chứng từ: chọn nhiều file một lần, kéo thả để sắp thứ tự trang, xem trước ảnh thu nhỏ; chỉ nhận jpg, png, pdf, tối đa 10 MB mỗi file; gọi `check_can_add_document` trước khi upload. Riêng MTO có thêm mục tuỳ chọn "Cập nhật thông tin lô hàng từ chứng từ này", điền sẵn giá trị hiện tại để sửa, các trường theo loại chứng từ ở mục 17, điểm 23.

**Tiến độ.** Thanh tiến trình các giai đoạn. Mỗi giai đoạn một thẻ: tên, mô tả, ngày kế hoạch, ngày thực tế, nhãn Trễ n ngày, Sớm n ngày hoặc Đúng kế hoạch, trạng thái, người và thời điểm báo hoàn thành và xác nhận, lý do từ chối gần nhất (nếu có, kèm người và thời điểm), chứng từ và khoản phí của giai đoạn, lịch sử điều chỉnh (ghi rõ MTO hay khách hàng đề nghị). Nút theo vai trò và trạng thái: MTO nhập ngày thực tế, ghi chú, bấm Báo hoàn thành (ngày thực tế và ghi chú khoá lại khi giai đoạn đang chờ xác nhận); khách hàng bấm Xác nhận và khoá hoặc Từ chối. Hộp thoại xác nhận trong trang: "Sau khi khoá, giai đoạn này không sửa được nữa." Giai đoạn đã khoá có nút Thêm điều chỉnh.

**Chi phí.** Bảng theo giai đoạn: tên phí, đơn vị thu, số tiền, tiền tệ, trạng thái theo R9, nút Xác nhận đã nhận tiền cho MTO. Khoản phí chưa có số tiền hiện cảnh báo vàng: "Chưa có số tiền, cần điền trước khi chốt kế hoạch". Dòng tổng theo từng tiền tệ: tổng, đã trả, còn lại.

**Sổ cái.** Lọc theo lô đang chọn hoặc tất cả (theo quyền). Bảng khối mới nhất ở trên: số thứ tự, thời gian, loại sự kiện, đối tượng, nội dung, người thực hiện, hash rút gọn 10 ký tự; bấm vào dòng xem đủ prev_hash và hash; rê chuột lên một khối thì tô cùng màu hash của khối trước và prev_hash của nó.

**Kiểm tra toàn vẹn.** Nút lớn "Kiểm tra toàn vẹn chuỗi". Kết quả Hợp lệ (xanh) hoặc Phát hiện sai lệch (đỏ) kèm danh sách khối lỗi (một khối có nhiều lỗi thì liệt kê hết), hiện riêng kết quả máy chủ và trình duyệt. Lịch sử các lần kiểm tra.

**Quản lý tài khoản (admin).** Bảng người dùng: email, họ tên, công ty, vai trò (ô chọn), ngày đăng ký; người đang chờ cấp quyền nằm trên cùng.

**Công cụ trình diễn (admin và MTO).** Hai mục:

- Giả lập gian lận (chỉ admin thấy): chọn một khối, nhập nội dung giả; nút Khôi phục. Hộp thoại xác nhận trong trang.
- Thử thao tác trái quy tắc (admin và MTO): các nút sửa ngày kế hoạch khi đã chốt, sửa ghi chú giai đoạn đã khoá, xác nhận thanh toán phí chưa đến hạn, báo hoàn thành khi thiếu chứng từ. Mỗi nút gọi thẳng RPC trên lô đang chọn và hiện nguyên thông báo lỗi máy chủ trả về.

**Thời gian thực.** Supabase Realtime cho `shipments`, `stages`, `fees`, `documents`, `document_files`, `adjustments`, `ledger_blocks`. Lỗi kết nối thì hiện nút Làm mới.

**Không dùng** `alert`, `confirm`, `prompt` của trình duyệt.

## 12. Các mốc thực hiện

Làm lần lượt. Hết mỗi mốc: chạy `npm run build` và `npm test`, báo ngắn gọn đã làm gì và cách tự kiểm tra, rồi dừng chờ người dùng xác nhận.

| Mốc | Nội dung | Xong khi |
| --- | --- | --- |
| M0 | Khởi tạo Vite + React + TS + Tailwind + React Router + Vitest; layout menu trái, các trang rỗng có trạng thái trống; README cách chạy | `npm run dev` chạy, chuyển trang được |
| M1 | `src/lib/ledger.ts` và test cho 3 kiểu gian lận, trường hợp xoá khối cuối, trường hợp một khối nhiều lỗi | `npm test` qua hết |
| M2 | Migration SQL trong `supabase/migrations/`: bảng, RLS, Storage policy, trigger tạo profile, `append_ledger`, `verify_ledger`, toàn bộ RPC; file `supabase/tests.sql` chạy thử các quy tắc R1 đến R15 theo cách ở mục 17, điểm 19 | Người dùng chạy migration và tests trên dự án `dev`, dán bảng kết quả lại, tất cả pass |
| M3 | Đăng ký, đăng nhập, màn hình chờ cấp quyền, Quản lý tài khoản | Người đầu tiên thành admin, cấp được vai trò MTO và khách hàng cho 2 tài khoản khác |
| M4 | Danh sách lô hàng, Tạo lô hàng mới (form 4 bước), chi tiết lô hàng, Nhân bản, Tổng quan | MTO tạo được lô hàng mẫu ở mục 14; khách hàng chỉ thấy lô của mình |
| M5 | Chứng từ (cần có, tải lên nhiều trang, xem từng trang, kiểm tra file, cập nhật thông tin lô từ chứng từ, khách hàng tải loại được phép) và Tiến độ (báo hoàn thành, xác nhận, từ chối, sửa ghi chú, điều chỉnh), Realtime | Chạy GD0 đến GD2 bằng 2 trình duyệt, máy kia tự cập nhật; thiếu chứng từ bắt buộc thì không báo hoàn thành được |
| M6 | Chi phí | Phí mở khoá đúng R9, R10; lô sang "Đã giao hàng" khi khoá giai đoạn cuối |
| M7 | Sổ cái, Kiểm tra toàn vẹn (2 phía, có kiểm tra đầu chuỗi), Công cụ trình diễn (giả lập gian lận, thử thao tác trái quy tắc) | Giả lập gian lận thì cả 2 phía báo đỏ đúng khối; khôi phục thì về xanh; mỗi nút thử trái quy tắc hiện đúng lỗi máy chủ |
| M8 | Hoàn thiện giao diện (điện thoại, chế độ tối), README triển khai, đưa lên Vercel với dự án `prod` | Link Vercel chạy được kịch bản demo mục 15 từ đầu đến cuối |

## 13. Hướng dẫn triển khai (ghi vào README)

1. Tạo 2 dự án trên supabase.com (gói Free): `mto-dev` và `mto-prod`, chọn khu vực Singapore.
2. Ở cả hai: Authentication > Providers > Email, tắt Confirm email; chạy các file trong `supabase/migrations/` bằng SQL Editor hoặc Supabase CLI.
3. Máy cá nhân: tạo `.env.local` từ `.env.example`, điền URL và anon key của `mto-dev`, chạy `npm run dev`.
4. Vercel: Import repo GitHub, framework Vite, thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` của `mto-prod`, Deploy. Có `vercel.json` rewrite mọi đường dẫn về `/index.html`.
5. Ngay sau khi deploy: tự đăng ký tài khoản đầu tiên trên bản Vercel để trở thành admin, rồi cho các thành viên đăng ký và cấp vai trò.
6. Trước buổi demo: mở dashboard Supabase kiểm tra dự án còn chạy.
7. Dọn file mồ côi (file đã lên Storage nhưng `add_document` báo lỗi nên không có dòng trong `document_files`): admin mở Storage > bucket `documents` trên dashboard Supabase, đối chiếu thư mục `{shipment_id}/{stage_id}` với bảng `document_files`, xoá file không có dòng tương ứng. Dashboard bỏ qua policy cấm xoá; trong app không có đường nào xoá file.

## 14. Dữ liệu mẫu để nhập thử

`docs/sample-shipment-A56FX30735.json` là số liệu lấy từ bộ chứng từ thật của lô hàng B/L A56FX30735 (hợp đồng, invoice, packing list, B/L, arrival notice, tờ khai, D/O, hoá đơn cước). Ảnh chứng từ nhóm tự giữ, không đưa vào repo.

- App không tự nạp file này vào cơ sở dữ liệu. Nhóm dùng nó để nhập tay qua form Tạo lô hàng mới khi tập demo.
- Được dùng file này làm dữ liệu cho test logic phía client (ví dụ tính tổng phí, số ngày lệch).
- Trường `gia_dinh: true` là số liệu nhóm tự đặt, không có trong chứng từ.
- CP09 và CP10 để trống số tiền trong file. Khi nhập lô mẫu, nhóm tự điền số giả định (bắt buộc, vì R5 chặn chốt GD0 khi còn phí trống). Không sửa file JSON.
- Các số liệu không có cột riêng (trọng lượng tịnh, trị giá tính thuế, thuế nhập khẩu, VAT, loại hình, chi cục hải quan, tỷ giá, nơi vận chuyển bảo thuế...) nhập vào mục Thông tin bổ sung.
- README có mục "Nhập lô hàng mẫu" liệt kê ngắn gọn cần điền gì ở từng bước của form.

## 15. Kịch bản demo (khoảng 12 phút, dùng để nghiệm thu)

Chuẩn bị: lô A56FX30735 đã được nhập đầy đủ kế hoạch và biểu phí nhưng chưa chốt (tạo một lần rồi dùng Nhân bản cho mỗi lần tập). Hai máy: một máy MTO, một máy khách hàng.

1. MTO bấm Tạo lô hàng mới, đi nhanh qua 4 bước với vài trường để lớp thấy quy trình tạo lô; hủy ở trang xem lại.
2. Mở lô A56FX30735. Tổng quan: 0/6 giai đoạn đã khoá, tổng phí theo VND và USD. Lô hàng: Shanghai, Cát Lái, Tây Ninh; WAN HAI 296 / S049; 5 container 40' HC.
3. Chứng từ: GD0 cần Commercial Invoice và Packing List; MTO tải hai file lên, dấu tick chuyển xanh.
4. GD0: MTO báo hoàn thành ngày 07/11/2025; khách hàng khoá. Lô sang "Đang vận chuyển". Trên trang Tiến độ, ô ngày kế hoạch hiện ổ khoá kèm lý do "Kế hoạch đã chốt ngày 07/11/2025". MTO vào Công cụ trình diễn > Thử thao tác trái quy tắc, bấm "Sửa ngày kế hoạch khi đã chốt": hiện nguyên lỗi máy chủ trả về.
5. GD1: thử báo hoàn thành khi chưa có B/L: bị chặn, báo thiếu Bill of Lading. Tải B/L, nhập 08/11/2025, hệ thống báo "Trễ 1 ngày"; khách hàng khoá. Chi phí: cước biển, bảo hiểm chuyển "Đến hạn"; MTO xác nhận đã nhận tiền cước biển.
6. GD2: MTO tải Arrival Notice, nhập 14/11/2025; khách hàng từ chối (lý do: thiếu bảng local charges); MTO tải thêm trang local charges, báo lại; khách hàng khoá. Local charges đến hạn.
7. Trên thẻ GD2 đã khoá, ô ghi chú hiện ổ khoá kèm lý do. Trong Thử thao tác trái quy tắc, MTO bấm "Sửa ghi chú giai đoạn đã khoá": hiện nguyên lỗi máy chủ. Quay lại thẻ GD2, thêm điều chỉnh; lịch sử điều chỉnh ghi rõ MTO đề nghị.
8. Sổ cái: prev_hash nối với hash khối trước. Kiểm tra toàn vẹn: Hợp lệ.
9. Admin giả lập gian lận: sửa số tiền trong khối thanh toán cước biển. Kiểm tra: Phát hiện sai lệch đúng khối đó ở cả máy chủ và trình duyệt. Khôi phục: Hợp lệ.
10. Kết: các giai đoạn còn lại chạy tương tự; khoá GD5 thì lô tự chuyển "Đã giao hàng" và phí vận chuyển nội địa mới đến hạn.

## 16. Câu hỏi còn mở (không chặn việc làm)

Xem `open_questions` trong file dữ liệu mẫu. Không tự sửa số liệu chứng từ cho "khớp"; giữ đúng như chứng từ.

## 17. Quyết định bổ sung

Các quyết định chốt với nhóm sau lần đọc SPEC đầu tiên (11/2026). Các mục 2 đến 15 đã được sửa cho khớp. Nếu còn chỗ nào lệch thì theo mục này và hỏi lại người dùng.

### Mâu thuẫn đã xử lý

1. **Ngày kế hoạch.** Quy tắc là "không được giảm": hai giai đoạn được cùng ngày, chỉ báo lỗi khi ngày sau sớm hơn ngày trước.
2. **Kiểm tra chuỗi phía trình duyệt.** MTO và admin đọc được mọi khối sổ cái, kể cả khối không gắn lô hàng (`user_role_set`, nội dung chỉ có email, vai trò cũ và mới), nên kiểm tra được toàn chuỗi ở trình duyệt. Khách hàng vẫn chỉ đọc khối thuộc lô của mình như mục 9.
3. **Phí chưa có số tiền.** Chặn hẳn. `complete_stage` cho GD0 báo lỗi nếu còn khoản phí có `amount` null, liệt kê tên các khoản đó. Form tạo lô và trang Chi phí hiện cảnh báo vàng cho khoản trống: "Chưa có số tiền, cần điền trước khi chốt kế hoạch".
4. **Nhân bản.** Có sao chép container. Sao chép: thông tin lô hàng, container, giai đoạn (tên, mô tả, ngày kế hoạch, chứng từ bắt buộc), phí (tên, đơn vị thu, số tiền, tiền tệ). Không sao chép: tiến độ, chứng từ, điều chỉnh, sổ cái.
5. **Trường trong form bước 1.** Bước 1 có thêm nhóm thu gọn "Thông tin vận hành (không bắt buộc)": `carrier`, `vessel_voyage`, `eta`, `hs_code`, `contract_no`, `invoice_no`, `customs_declaration_no`, `notes` và phần "Thông tin bổ sung" (`extra_fields`, điểm 17). Sửa được ở trang chi tiết sau khi tạo.
6. **40HQ và 40SD96.** Là cùng một loại container (40 feet, dry, cao 9'6", High Cube), không phải chỗ lệch, không cần ghi chú. Giao diện có thể hiển thị "40' HC (40SD96)".

### Sổ cái

7. **Nội dung khối.** `content` là chuỗi JSON, lưu dạng text, tạo bằng `jsonb::text` trong Postgres để định dạng ổn định. Bên kiểm tra băm lại đúng chuỗi đã lưu, không serialize lại. Giao diện parse JSON để hiển thị thành câu tiếng Việt.
   - `event_type` gồm: `user_role_set`, `shipment_created`, `shipment_duplicated`, `shipment_info_updated`, `container_upserted`, `container_removed`, `stage_upserted`, `stage_removed`, `stages_reordered`, `stage_note_updated`, `fee_upserted`, `fee_removed`, `document_added`, `stage_completed`, `stage_confirmed`, `stage_rejected`, `payment_confirmed`, `adjustment_added`, `shipment_delivered`.
   - Mỗi loại tự định nghĩa trường JSON hợp lý, luôn kèm mã lô và mã giai đoạn hoặc mã phí.
   - `payment_confirmed` bắt buộc có `amount` (kiểu số), `currency`, `fee_name`, `stage_code`, `payee`.
   - `stage_confirmed` của GD0 chứa toàn bộ kế hoạch và biểu phí đã chốt, cùng thông tin chung và danh sách container (điểm 30).
   - `document_added` chứa danh sách hash từng trang theo thứ tự (điểm 21).
   - Các sự kiện sửa đổi ghi cả giá trị cũ và mới.
8. **Số thứ tự và định dạng.** `seq` bắt đầu từ 1, bằng seq lớn nhất cộng 1, lấy trong advisory lock (không dùng sequence, vì rollback để lại lỗ sẽ bị báo nhầm "số thứ tự sai").
   - Không thoát ký tự `|`.
   - Thay mọi chuỗi liên tiếp gồm `\r` và `\n` bằng một dấu cách, ở cả SQL và TS.
   - Một khối có nhiều lỗi thì báo hết.
9. **Xoá khối cuối.** Giảm thiểu bằng cách mỗi lần `run_integrity_check` lưu "đầu chuỗi" (seq và hash của khối cuối) vào `integrity_checks`. Lần kiểm tra sau báo lỗi nếu chuỗi ngắn hơn đầu chuỗi đã lưu, hoặc hash ở seq đó đã khác. Thông báo: "Khối cuối có thể đã bị xoá". Có test cho trường hợp này. (Đầu chuỗi dùng để so sánh: điểm 36.)

### Quy tắc nghiệp vụ

10. **Sửa khi đang chờ xác nhận.** Chặn. Sửa kế hoạch và biểu phí chỉ được làm khi GD0 đang `not_started` (điểm 30 mở rộng ra toàn bộ lô hàng). Khi một giai đoạn đang `awaiting_customer`, MTO không được tải thêm chứng từ hay sửa ngày thực tế, ghi chú của giai đoạn đó. Muốn sửa thì khách hàng từ chối trước. (R2, R14)
11. **Nút bị khoá và demo "thử sửa".** Giao diện hiện control bị khoá kèm biểu tượng ổ khoá và lý do (ví dụ "Kế hoạch đã chốt ngày 07/11/2025"), không ẩn hẳn. Thêm RPC `update_stage_note(stage_id, note)`, chỉ cho MTO khi giai đoạn `not_started`. Trang Công cụ trình diễn có thêm mục "Thử thao tác trái quy tắc", dành cho admin và MTO: các nút gọi thẳng RPC trái quy tắc (sửa ngày kế hoạch khi đã chốt, sửa ghi chú giai đoạn đã khoá, xác nhận thanh toán phí chưa đến hạn, báo hoàn thành khi thiếu chứng từ) rồi hiện nguyên lỗi máy chủ trả về, để chứng minh quy tắc nằm ở cơ sở dữ liệu. Các nút giả lập gian lận vẫn chỉ admin thấy.
12. **Từ chối.** Thêm cột `rejection_reason`, `rejected_by`, `rejected_at` vào `stages` (lần từ chối gần nhất); toàn bộ lịch sử nằm trong sổ cái. Khi quay về `not_started`: giữ `actual_date` và `note` để MTO sửa tiếp, xoá `completed_by` và `completed_at`. Thẻ giai đoạn hiện lý do từ chối gần nhất.
13. **Điều chỉnh.** Chỉ là bản ghi văn bản, không có bước duyệt. Hiển thị rõ ai đề nghị (MTO hay khách hàng), lưu ở cột `adjustments.author_role`.
14. **Mã lô hàng.** `NNN` đếm lại từ 001 mỗi tháng, tháng tính theo giờ Asia/Ho_Chi_Minh, sinh trong `create_shipment` dưới advisory lock. Mã `LH-2611-...` là đúng vì là tháng tạo thật.
15. **Xoá giai đoạn.** Chặn xoá giai đoạn đang có chứng từ hoặc phí gắn vào. Báo lỗi rõ, ví dụ: "Giai đoạn GD3 đang có 2 khoản phí, hãy chuyển hoặc xoá phí trước." (R15)
16. **Ngày đến dự kiến.** Thêm cột `eta date` vào `shipments` (ngày dự kiến đến cảng dỡ), thuộc nhóm thông tin vận hành (sửa được sau khi chốt, có ghi sổ cái). Tổng quan hiện ETA, cùng "Ngày giao dự kiến" lấy theo ngày kế hoạch của giai đoạn cuối cùng.
17. **Trường dữ liệu thêm.** Thêm cột `carrier`, `hs_code`, `contract_no`, `invoice_no`, `customs_declaration_no`. Thêm cột `extra_fields jsonb` là mảng các cặp `{label, value}`; form có mục "Thông tin bổ sung" cho thêm hoặc bớt dòng tự do, trang Lô hàng hiển thị mục này. Trọng lượng tịnh, trị giá tính thuế, thuế, loại hình, chi cục... của lô mẫu nhập vào đây.

### Quyền truy cập và kiểm thử

18. **RLS `profiles` và `integrity_checks`.**
    - `profiles`: người đã được cấp quyền đọc được profile của mình và mọi profile có role `mto` hoặc `admin`. MTO và admin đọc tất cả. Khách hàng không thấy khách hàng khác. Người chưa được cấp quyền chỉ đọc profile của mình. Mỗi người chỉ tự sửa được `full_name` và `organization` của mình; `role` chỉ đổi qua `set_user_role`.
    - `integrity_checks`: mọi người đã được cấp quyền đều đọc được. `details` chỉ chứa số khối và loại lỗi, không chứa nội dung khối.
19. **`supabase/tests.sql`.** Chạy trong một transaction, kết thúc bằng `ROLLBACK`. Tạo user giả bằng cách insert thẳng vào `auth.users` với UUID cố định, gán role trực tiếp, rồi giả lập từng người bằng `set local role authenticated` và `set local request.jwt.claims`. Test không phụ thuộc trigger "người đầu tiên thành admin" (trigger đó có test riêng, cũng trong transaction). Thiết kế sao cho bảng kết quả pass/fail hiện ra trong SQL Editor; nếu cần thì tách thành 2 lần chạy. Người dùng tự chạy migration và test trên dự án `dev` rồi dán kết quả lại. (Cách làm cụ thể thay cho `ROLLBACK`: điểm 35.)

### Chứng từ

20. **File mồ côi.** Chấp nhận việc có thể còn file mồ côi. Để hạn chế: RPC `check_can_add_document(stage_id, doc_type)` được gọi trước khi upload để báo lỗi sớm. Đường dẫn file theo `shipment_id/stage_id` nên file mồ côi dễ nhận ra. README ghi cách admin dọn file mồ côi bằng dashboard Supabase (mục 13).
21. **Chứng từ nhiều trang.** Một chứng từ có nhiều file. Bảng `document_files` (`id`, `document_id`, `page_no`, `storage_path`, `file_sha256`, `file_name`, `size_bytes`). Hộp thoại tải lên cho chọn nhiều file một lần, kéo thả để sắp thứ tự trang, xem trước ảnh thu nhỏ. Khối sổ cái `document_added` chứa danh sách hash từng trang theo thứ tự. Khung xem chứng từ lật được từng trang. Chỉ nhận jpg, png, pdf, tối đa 10 MB mỗi file.
22. **Khách hàng tải chứng từ.** Khách hàng cũng được tải chứng từ, nhưng chỉ các loại thuộc bên mua bán: `purchase_contract`, `commercial_invoice`, `packing_list`, `delivery_receipt` (biên bản giao nhận có chữ ký hai bên), `other`. MTO tải được mọi loại. Bảng chứng từ hiện rõ ai tải lên. Quy tắc khoá giai đoạn và chỉ thêm, không xoá áp dụng như cũ.
23. **Cập nhật thông tin lô từ chứng từ.** Hộp thoại tải chứng từ có mục tuỳ chọn "Cập nhật thông tin lô hàng từ chứng từ này", điền sẵn giá trị hiện tại để sửa:
    - `bill_of_lading`: `bl_no`, `vessel_voyage`, `carrier`
    - `arrival_notice`: `eta`
    - `customs_declaration`: `customs_declaration_no`, `hs_code`
    - `commercial_invoice`: `invoice_no`
    - `purchase_contract`: `contract_no`

    Chỉ MTO thấy mục này. Lưu cùng chứng từ trong một RPC (`add_document` với `shipment_patch`), ghi thêm khối `shipment_info_updated` có giá trị cũ và mới. Không tự đọc chữ từ ảnh.
24. **Dữ liệu mẫu.** Nhóm tự điền số tiền cho CP09 và CP10 khi nhập lô mẫu (số giả định). Không sửa file `docs/sample-shipment-A56FX30735.json`.

### Bổ sung sau lần rà soát thứ hai

25. **Đọc profile của chính mình.** Ai cũng đọc được profile của chính mình, kể cả người chưa được cấp quyền, để màn hình "Tài khoản đang chờ quản trị viên cấp quyền" biết mình chưa có vai trò.
26. **Vai trò người đề nghị điều chỉnh.** Thêm cột `adjustments.author_role` (`mto` hoặc `customer`), lưu vai trò lúc tạo vì vai trò của tài khoản có thể đổi sau này.
27. **Kiểm tra khối cuối ở trình duyệt.** `verifyChain(blocks, savedHead?)` nhận đầu chuỗi của lần kiểm tra gần nhất (đọc từ `integrity_checks`) và kiểm tra khối cuối giống phía máy chủ. Trường hợp xoá khối cuối có test ở cả `ledger.ts` lẫn `tests.sql`.
28. **Control không thuộc vai trò.** Thao tác không thuộc vai trò đang đăng nhập (ví dụ nút Xác nhận và khoá đối với MTO) thì ẩn hẳn. Chỉ thao tác đúng vai trò mà quy tắc chưa cho làm mới hiện ở trạng thái khoá kèm lý do.
29. **Khối hoàn tất riêng.** Khoá giai đoạn cuối thì ngoài khối `stage_confirmed` còn ghi thêm một khối `shipment_delivered` trong cùng transaction.
30. **Khoá toàn bộ lô khi GD0 chờ xác nhận.** Khi GD0 đang `awaiting_customer`, toàn bộ lô hàng bị đóng băng: thông tin chung, thông tin vận hành, `extra_fields`, container, giai đoạn, phí. Khách hàng xác nhận GD0 là đồng ý với cả lô hàng, nên khối `stage_confirmed` của GD0 chứa cả thông tin chung và danh sách container, cùng với kế hoạch và biểu phí. (R2)
31. **Hai nhóm trường sau khi GD0 khoá.** (R3)
    - Bị đóng băng vĩnh viễn: `customer_id`, `shipper`, `consignee`, `delivery_address`, `port_of_loading`, `port_of_discharge`, `final_destination`, `transport_modes`, `incoterm`, `goods_description`, `packages`, `gross_weight_kg`, `volume_cbm`, cùng giai đoạn và phí. Muốn đổi thì thêm điều chỉnh.
    - Thông tin vận hành, sửa được tới khi lô "Đã giao hàng", mỗi lần sửa ghi khối có giá trị cũ và mới: `bl_no`, `carrier`, `vessel_voyage`, `eta`, `hs_code`, `contract_no`, `invoice_no`, `customs_declaration_no`, `notes`, `extra_fields`, container (thêm, sửa, xoá).
    - Riêng thông tin vận hành cũng bị khoá khi có giai đoạn bất kỳ đang `awaiting_customer`, để khách xác nhận đúng cái họ đang thấy.
32. **Điều chỉnh cho trường bị đóng băng.** Bảng `adjustments` cần `stage_id` và chỉ nhận giai đoạn đã khoá, nên điều chỉnh các trường đóng băng vĩnh viễn (ví dụ đổi consignee) gắn vào một giai đoạn đã khoá, thường là GD0. (R3)
33. **Ghi chú giai đoạn khi có giai đoạn đang chờ.** Ghi chú giai đoạn là một phần của "giai đoạn", nên bị đóng băng khi GD0 đang `awaiting_customer`. Khi một giai đoạn khác (ví dụ GD2) đang chờ, ghi chú của các giai đoạn `not_started` sau nó vẫn sửa được, vì ghi chú giai đoạn không thuộc nhóm thông tin vận hành. (R14)
34. **Tải chứng từ khi GD0 đang chờ.** Điểm 30 không đóng băng chứng từ: khi GD0 đang `awaiting_customer`, MTO và khách hàng vẫn tải được chứng từ cho các giai đoạn `not_started` (GD1 trở đi); chỉ GD0 bị chặn theo R14. Mục "Cập nhật thông tin lô hàng từ chứng từ này" thì bị khoá, vì thông tin vận hành đang đóng băng. (R11, R3)

### Bổ sung khi làm M2

35. **Cách chạy `tests.sql`.** SQL Editor chỉ hiện kết quả của câu lệnh cuối, nên file không kết thúc bằng `ROLLBACK`. Toàn bộ test nằm trong hàm tạm `pg_temp.mto_tests()`, chạy trong một subtransaction và tự ném lỗi ở cuối để huỷ mọi thay đổi (user giả, lô hàng, khối sổ cái, file Storage). Kết quả được giữ trong biến của hàm, và câu lệnh cuối `SELECT` bảng kết quả: dòng TỔNG trước, rồi các dòng FAIL, rồi PASS. Một lần chạy, không lưu lại gì.
36. **Đầu chuỗi để so sánh.** Lấy đầu chuỗi có `head_seq` lớn nhất từng lưu (`saved_ledger_head()`), không lấy lần kiểm tra gần nhất. Nếu lấy lần gần nhất thì sau khi khối cuối bị xoá, lần kiểm tra thứ hai đã lưu chuỗi ngắn hơn làm đầu chuỗi mới và sẽ báo hợp lệ trở lại.
37. **Kiểm tra SQL trên máy.** `npm run test:sql` chạy mọi migration (và chạy lại các file không tạo bảng để chắc chạy lại được), rồi chạy `tests.sql` trong PGlite (Postgres chạy trong Node) trên một bản giả lập phần auth, storage, role và quyền mặc định của Supabase (`scripts/pglite-supabase-stub.sql`). Lệnh cũng kiểm tra không còn dòng dữ liệu nào sau khi chạy test. Đây là bước kiểm tra nhanh; nghiệm thu vẫn là chạy trên dự án `dev`.
38. **Mã phương thức vận tải.** `sea` (biển), `road` (bộ), `rail` (sắt), `air` (hàng không), `inland_waterway` (thuỷ nội địa).
39. **Khối cấp admin cho người đăng ký đầu tiên.** Trigger ghi khối `user_role_set` với `actor_email = 'system'` (lúc đăng ký chưa ai đăng nhập) và `reason: first_user` trong nội dung.
40. **Dữ liệu đầu vào của RPC.** `create_shipment` nhận các trường của lô cùng `containers`, `stages` (phần tử đầu là GD0) và `fees`; phí chỉ tới giai đoạn bằng `stage_index` (từ 1 trở lên) vì lúc tạo giai đoạn chưa có id. Các hàm `upsert_*` nhận một object, có `id` thì sửa, không có thì thêm. Trường không được phép sửa thì báo lỗi rõ tên trường. `storage_path` của file chứng từ phải bắt đầu bằng `{shipment_id}/{stage_id}/`, và policy Storage chỉ cho upload vào giai đoạn `not_started`.
41. **Thời điểm ghi khối.** `recorded_at` lấy `now()` như mục 9, tức giờ bắt đầu transaction. Các khối ghi trong cùng một thao tác (ví dụ khoá giai đoạn cuối ghi cả `stage_confirmed` lẫn `shipment_delivered`) có cùng `recorded_at`; thứ tự vẫn theo `seq`.
42. **Giá trị hiển thị.** Trạng thái phí theo R9, số ngày lệch, tổng đã trả, chứng từ còn thiếu tính ở client (trong `src/lib`, có test Vitest), chưa dùng view SQL. Khối `stage_confirmed` có thêm `fees_due` liệt kê các phí vừa đến hạn.

### Bổ sung khi làm M3

43. **Form đăng ký.** Bắt buộc đủ họ tên, công ty, email, mật khẩu (tối thiểu 6 ký tự, mức mặc định của Supabase) và nhập lại mật khẩu. Họ tên và công ty gửi kèm khi đăng ký (`options.data`), trigger ghi vào `profiles`. Nếu Supabase vẫn bật "Confirm email" thì trang báo người dùng mở email để xác nhận.
44. **Lỗi đăng nhập, đăng ký.** Supabase Auth trả lỗi tiếng Anh; giao diện dịch sang tiếng Việt theo mã lỗi (`invalid_credentials`, `user_already_exists`, `weak_password`...), không có mã thì theo nội dung, cuối cùng là một câu chung. Lỗi từ RPC vẫn hiện nguyên văn vì đã là tiếng Việt.
45. **Chưa đăng nhập và chờ cấp quyền.** Chưa đăng nhập thì mọi đường dẫn đều hiện trang đăng nhập, đăng nhập xong ở lại đúng trang đã mở. Màn hình chờ cấp quyền có nút "Kiểm tra lại" và tự kiểm tra lại khi người dùng quay lại tab; không có Realtime cho `profiles`.
46. **Trang không thuộc vai trò.** Menu chỉ hiện mục của vai trò hiện tại. Mở thẳng đường dẫn của trang không thuộc vai trò (ví dụ khách hàng mở `/accounts`) thì hiện "Bạn không có quyền xem trang này".
47. **Quản lý tài khoản.** Đổi vai trò bằng ô chọn, có hộp thoại xác nhận trong trang, có lựa chọn "Chờ cấp quyền" để thu hồi. Ô chọn của chính admin bị khoá kèm lý do khi đó là admin duy nhất. Người chờ cấp quyền nằm trên cùng, mới nhất trước.

### Bổ sung khi làm M4

48. **Nháp form tạo lô.** Form "Tạo lô hàng mới" tự lưu vào localStorage của trình duyệt đang nhập (khoá `mto.shipmentDraft.v1`), chỉ bắt đầu lưu khi người dùng đã nhập hoặc chuyển bước. Mở lại trang thì hiện "Đang dùng bản nháp lưu lúc ..." kèm nút "Xoá nháp". Lưu thành công hoặc Huỷ thì nháp bị xoá. Nháp không lên database; trình duyệt chặn localStorage thì form vẫn chạy, chỉ không có nháp.
49. **Lấy dữ liệu ở giao diện.** Dùng TanStack Query. Khoá: `['shipments', 'list']`, `['shipments', 'detail', id]`, `['ledger', 'recent', id]`, `['profiles', 'customers']`. Mỗi RPC thành công thì làm mới mọi khoá `shipments` và `ledger`; Realtime (M5) chỉ cần làm mới đúng các khoá đó. Đăng xuất thì xoá toàn bộ cache.
50. **Sửa ở trang chi tiết lô.** MTO sửa được thông tin lô, container, kế hoạch và biểu phí ngay trên trang chi tiết; mỗi thao tác gọi RPC tương ứng ngay khi bấm Lưu. Đổi thứ tự giai đoạn bằng nút lên, xuống (GD0 đứng yên). Sửa thông tin chỉ gửi các trường thay đổi. Khách hàng và admin chỉ xem.
51. **Định dạng tiền.** VND như `49.150.263 VND`; USD theo cùng kiểu Việt Nam, luôn 2 chữ số thập phân: `2.568,59 USD` (giống ghi chú trong file mẫu).
52. **Danh sách lô hàng.** Lọc theo trạng thái; ô tìm khớp mã lô, số B/L, tên công ty, họ tên hoặc email khách hàng, không phân biệt hoa thường và dấu tiếng Việt.
53. **Lô đang chọn.** Mở trang chi tiết lô thì lô đó thành lô đang chọn ở thanh trên. Ở Tổng quan, bấm mã lô trong bảng để chọn; chọn "Tất cả lô hàng" để về bảng.
54. **Mẫu kế hoạch.** Form tạo lô điền sẵn 6 giai đoạn của mục 6 kèm mô tả ngắn và chứng từ bắt buộc; ngày kế hoạch để trống cho MTO điền.
55. **Loại container.** `40SD96` hiển thị là "40' HC (40SD96)" (điểm 6); loại khác hiển thị nguyên văn.

### Bổ sung khi làm M5

56. **Khung xem chứng từ.** Ảnh hiện thẳng; PDF dùng trình xem sẵn của trình duyệt (iframe), không thêm thư viện. Nút "Trang trước", "Trang sau" lật giữa các file của chứng từ, có ghi "Trang 2/3" và link "Mở trong tab mới" (cho trình duyệt điện thoại không hiện được PDF). File đọc qua signed URL sống 5 phút.
57. **Realtime.** Một kênh cho 7 bảng trong publication. Thay đổi ở `shipments`, `stages`, `fees` làm mới khoá `shipments`; `documents`, `document_files` làm mới `documents`; `adjustments` làm mới `adjustments`. Khối sổ cái mới làm mới tất cả, vì mọi thay đổi đều ghi khối (kể cả container, bảng không có trong publication). Các thay đổi dồn dập trong 250 ms được gom lại làm mới một lần. Khi khối mới do người khác ghi, góc màn hình hiện một dòng trong 6 giây, ví dụ "khach@... vừa xác nhận và khoá LH-2611-001 GD1"; thao tác của chính mình thì không. Mất kết nối thì hiện băng vàng có nút "Làm mới".
58. **Tải chứng từ.** Loại mặc định là loại bắt buộc đầu tiên còn thiếu của giai đoạn, tên mặc định theo loại. Thứ tự: `check_can_add_document`, tính SHA-256 từng file, upload từng file, rồi `add_document`; số trang theo thứ tự trong danh sách (kéo thả hoặc nút lên, xuống). Tên file trong đường dẫn Storage được chuyển sang ASCII (bỏ dấu, dấu cách thành `-`); tên gốc giữ trong `document_files.file_name`. Mục "Cập nhật thông tin lô hàng" chỉ gửi các trường đã sửa so với giá trị hiện tại.
59. **Kiểm tra file.** So 3 nguồn cho từng trang: hash tính lại từ file tải về, hash trong `document_files`, và hash ghi trong khối `document_added`. Kết quả theo từng trang: khớp, file đã bị thay đổi, hash không có trong sổ cái, hoặc không tải được file. Khối `document_added` không chứa id chứng từ, nên so theo giai đoạn, loại chứng từ, số trang và hash.
60. **Thẻ giai đoạn.** MTO có "Lưu ghi chú" riêng (`update_stage_note`) và "Báo hoàn thành" (gửi cả ngày thực tế và ghi chú). Thẻ nhắc trước chứng từ còn thiếu và khoản phí trống của GD0, nhưng vẫn để máy chủ quyết định. Khách hàng thấy "Xác nhận và khoá", "Từ chối" ở trạng thái khoá kèm lý do khi MTO chưa báo hoàn thành. Admin chỉ xem. Tên người báo hoàn thành, xác nhận, từ chối lấy từ các profile người xem đọc được; không đọc được thì ghi "người dùng khác".
61. **Test không chạm Supabase thật.** `vite.config.ts` ép `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` thành rỗng khi chạy Vitest, kể cả khi có `.env.local`; file setup dừng test nếu thấy URL. Mọi lời gọi dữ liệu trong test đều được giả lập.

### Bổ sung khi làm M6

62. **Trang Chi phí (M6).** Theo lô đang chọn. Trên cùng là ô tổng theo từng tiền tệ (tổng, đã trả, còn lại) và số khoản "đến hạn chưa thanh toán". Bảng nhóm phí theo giai đoạn (kèm nhãn trạng thái giai đoạn), cột số tiền không kèm mã tiền tệ vì đã có cột Tiền tệ riêng. Khoản đã thanh toán ghi người xác nhận và thời điểm.
63. **Nút "Xác nhận đã nhận tiền".** Chỉ MTO thấy. Khoản chưa đến hạn hoặc chưa có số tiền thì nút bị khoá kèm lý do ("Chưa đến hạn: GD2 chưa khoá", "Chưa có số tiền"); khoản đã thanh toán thì không có nút. Bấm thì hiện hộp thoại trong trang ghi rõ số tiền, tên phí, đơn vị thu, và nói rõ thao tác không hoàn tác được.

### Bổ sung khi làm M7

64. **Trang Sổ cái.** Mặc định hiện khối của lô đang chọn, có nút chuyển sang "Tất cả" (khách hàng: "Tất cả lô của tôi"). Tải mọi khối người xem đọc được (quy mô demo vài trăm khối, không phân trang). Mỗi khối có câu tiếng Việt dựng từ nội dung JSON; nội dung không đọc được (ví dụ bị sửa lén thành chữ thường) thì hiện nguyên văn. Bảng có thêm cột "Hash khối trước" rút gọn để khi rê chuột lên một khối, ô prev_hash của nó và ô hash của khối trước được tô cùng màu (màu sinh từ hash). Bấm dòng để xem prev_hash, hash, nội dung gốc và recorded_at đầy đủ.
65. **Trang Kiểm tra toàn vẹn.** Một nút chạy cả hai phía: trình duyệt lấy đầu chuỗi đã lưu (`saved_ledger_head`), tải các khối đọc được và tự tính lại bằng `verifyChain` (full cho MTO, admin; partial cho khách hàng), rồi máy chủ chạy `run_integrity_check`. Hai khung kết quả "Máy chủ" và "Trình duyệt" hiện riêng; khung trình duyệt của khách hàng ghi rõ chỉ kiểm được khối của lô mình. Lịch sử 20 lần kiểm tra gần nhất dựng lại câu lỗi từ kind, seq, position (không lưu nội dung khối).
66. **Giả lập gian lận.** Chỉ admin thấy. Chọn khối từ 40 khối mới nhất, hoặc bấm "Chọn khối thanh toán gần nhất (số tiền ×10)" cho demo bước 9: nội dung giả là nội dung gốc với số tiền nhân 10, thay tại chỗ. Danh sách khối đang bị sửa lấy từ `tamper_backups`; "Khôi phục" trả tất cả về nội dung gốc. Cả hai thao tác có hộp thoại xác nhận trong trang.
67. **Thử thao tác trái quy tắc.** Admin và MTO, trên lô đang chọn, 4 nút gọi thẳng RPC thật: đổi ngày kế hoạch GD1 (+1 ngày), sửa ghi chú giai đoạn đã khoá đầu tiên, xác nhận thanh toán một khoản có giai đoạn chưa khoá, báo hoàn thành một giai đoạn còn thiếu chứng từ. Mỗi nút chỉ bật khi chắc chắn bị máy chủ từ chối (ví dụ nút đổi ngày chỉ bật khi GD0 đã khoá), nếu không thì khoá kèm lý do, để bấm thử không bao giờ sửa dữ liệu thật. Lỗi máy chủ hiện nguyên văn ("Máy chủ từ chối, đúng như mong đợi: ..."); nếu máy chủ chấp nhận thì hiện cảnh báo đỏ. Admin gọi RPC của MTO nhận lỗi vai trò, vẫn cho thấy quy tắc nằm ở cơ sở dữ liệu.

### Bổ sung khi làm M8

68. **Chế độ sáng và tối.** Nút ở thanh trên cùng (và góc màn hình đăng nhập) đổi vòng: sáng, tối, theo hệ thống; lựa chọn lưu trong localStorage (`mto.theme`), mặc định theo hệ thống, và được áp ngay trong `index.html` trước khi app chạy để không chớp sáng. Giao diện tối làm bằng cách đổi bảng màu Tailwind trong `src/index.css` (đảo dải slate, đổi các tông nhạt của màu trạng thái thành tông tối có chữ sáng), không thêm lớp `dark:` vào từng component. Nền mờ sau hộp thoại dùng màu đen; ô hash được tô màu luôn dùng chữ tối.
69. **Điện thoại.** Thanh trên cùng xuống dòng khi hẹp, ô chọn lô hẹp lại trên điện thoại; mọi bảng nằm trong khung cuộn ngang; hộp thoại có giới hạn chiều cao và cuộn bên trong.
70. **Tải trang theo nhu cầu.** Tổng quan, Lô hàng và các màn hình trước khi vào app tải cùng app; các trang còn lại là file riêng (`React.lazy`), tải lần đầu khi mở, trong lúc chờ hiện "Đang tải trang...". Hết cảnh báo file JS quá 500 kB khi build.
71. **Vercel.** `vercel.json` khai báo framework Vite, lệnh build, thư mục `dist` và rewrite mọi đường dẫn về `/index.html`. Hướng dẫn triển khai, dọn file mồ côi và cách sửa lén bằng Table Editor nằm trong README; kịch bản demo nằm trong `docs/DEMO.md`.
