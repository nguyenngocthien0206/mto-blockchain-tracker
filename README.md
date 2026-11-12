# MTO Blockchain Tracker

Web theo dõi kế hoạch logistics giữa công ty MTO và khách hàng theo dạng blockchain giả lập: xác nhận và khoá theo giai đoạn, thanh toán phí theo giai đoạn hoàn thành. Bài tập nhóm môn Quản trị vận tải đa phương thức.

Đặc tả đầy đủ nằm ở [docs/SPEC.md](docs/SPEC.md).

## Yêu cầu

- Node.js 24 LTS (tối thiểu 22.22.2). Kiểm tra bằng `node -v`.
- npm đi kèm Node.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở địa chỉ mà Vite in ra (thường là `http://localhost:5173`). Menu bên trái chuyển được giữa các trang; trên điện thoại, bấm nút menu ở góc trên để mở ngăn kéo.

App cần kết nối Supabase. Tạo file `.env.local` từ `.env.example` và điền URL cùng anon key của dự án `mto-dev` (Supabase dashboard > Project Settings > API). Chỉ dùng anon key, không bao giờ đưa service role key vào repo. Thiếu file này thì app hiện màn hình hướng dẫn cấu hình thay vì báo lỗi.

Lần đầu chạy trên một dự án trống: người đăng ký đầu tiên tự thành quản trị viên. Những người đăng ký sau thấy màn hình "đang chờ cấp quyền" cho tới khi quản trị viên chọn vai trò ở trang Quản lý tài khoản.

## Các lệnh

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy thử trên máy, tự tải lại khi sửa code |
| `npm test` | Chạy test bằng Vitest |
| `npm run test:sql` | Chạy mọi migration và `supabase/tests.sql` trong PGlite (Postgres chạy trong Node), không cần Supabase. Thêm `-- --all` để in cả dòng PASS |
| `npm run build` | Kiểm tra kiểu TypeScript rồi build bản production vào `dist/` |
| `npm run preview` | Chạy thử bản đã build |

Lưu ý trên Windows: nếu `npm test` báo `Vitest failed to find the current suite` ở `src/test/setup.ts`, thường là do terminal đang đứng ở thư mục có ký tự ổ đĩa viết thường (`c:\...`). Vitest khi đó nạp hai bản của chính nó. Chuyển sang đường dẫn viết hoa rồi chạy lại, ví dụ trong PowerShell: `Set-Location 'C:\đường\dẫn\tới\mto-blockchain-tracker'`.

## Cơ sở dữ liệu (Supabase)

Mọi quy tắc nghiệp vụ nằm trong Postgres: bảng, RLS và các hàm RPC ở `supabase/migrations/`, đánh số theo thứ tự chạy.

Chạy trên một dự án Supabase mới (ví dụ `mto-dev`):

1. Authentication > Providers > Email: tắt "Confirm email".
2. SQL Editor: chạy lần lượt từng file từ `0001_tables.sql` đến `0010_function_grants.sql`, đúng thứ tự. File 0001 tạo bảng nên chỉ chạy một lần; các file 0002 đến 0010 chạy lại được nếu cần.
3. Kiểm thử: mở SQL Editor mới, dán toàn bộ `supabase/tests.sql`, bấm Run. Dòng đầu tiên là tổng số test qua; các dòng FAIL (nếu có) nằm ngay dưới. Không có gì được lưu lại: user giả, lô hàng và khối sổ cái tạo ra trong lúc test đều bị huỷ khi test xong.

Trên máy, `npm run test:sql` chạy cùng các file đó trong PGlite với một bản giả lập phần auth, storage và quyền của Supabase (`scripts/pglite-supabase-stub.sql`). Dùng để kiểm tra nhanh trước khi chạy trên Supabase thật.

## Nhập lô hàng mẫu

Số liệu lấy từ `docs/sample-shipment-A56FX30735.json`. Đăng nhập bằng tài khoản MTO, vào Lô hàng > Tạo lô hàng mới. Cần có sẵn một tài khoản khách hàng (công ty JINYU) đã được cấp vai trò.

### Bước 1. Thông tin chung

| Ô | Điền |
| --- | --- |
| Khách hàng | tài khoản khách hàng JINYU |
| Shipper | SHANDONG JINYU RUBBER TECHNOLOGY CO., LTD |
| Consignee | JINYU (VIETNAM) TIRE CO., LTD |
| Địa chỉ giao hàng | Lô 09-2, đường N8, KCN Phước Đông, xã Hưng Thuận, tỉnh Tây Ninh |
| Cảng xếp hàng / cảng dỡ hàng | Shanghai, China / Cát Lái, TP. Hồ Chí Minh |
| Nơi giao cuối | Nhà máy JINYU, KCN Phước Đông, Tây Ninh |
| Phương thức vận tải | Đường biển, Đường bộ |
| Điều kiện giao hàng | FOB Shanghai |
| Mô tả hàng hoá | Kết cấu thép, khung đỡ thiết bị (cấu kiện tiền chế, 392 m2) dùng trong nhà xưởng sản xuất lốp xe |
| Số kiện / trọng lượng / thể tích | 12 / 44635 / 225.37 |

Mở "Thông tin vận hành": số B/L `A56FX30735`, hãng vận chuyển `Interasia Lines (tàu WAN HAI 296)`, tàu và chuyến `WAN HAI 296 / S049`, mã HS `73089020`, số hợp đồng `JYVN-2024(02)-02-79`, số invoice `JYVN-2024(02)-02-79-3`. Để trống ETA và số tờ khai; hai ô này cập nhật từ Arrival Notice (GD2) và tờ khai (GD3) khi tải chứng từ.

"Thông tin bổ sung" (mỗi dòng một cặp tên, giá trị): Trọng lượng tịnh `39.811 kg`; Trị giá invoice `130.539 USD`; Đơn vị giao nhận đường biển `Realogistics International (Qingdao) Co., Ltd`; Trị giá tính thuế `3.476.104.712,85 VND`; Tỷ giá tính thuế `26.115`; Loại hình `E13`; Chi cục hải quan `Hải quan KCN Trảng Bàng (PDONGTBTN)`; Thuế nhập khẩu `Không chịu thuế (XNK32)`; VAT `Không chịu thuế (VK130)`; Nơi vận chuyển bảo thuế `45F2CF2`.

### Bước 2. Container (5 container, loại `40SD96`)

| Số container | Số seal | Số kiện | Trọng lượng (kg) | CBM |
| --- | --- | --- | --- | --- |
| BHCU4999983 | IAAH919873 | 2 | 12270 | 51.18 |
| IAAU1016794 | IAAH919877 | 2 | 9535 | 40.6 |
| IAAU1756260 | IAAH919851 | 2 | 11810 | 45.94 |
| IAAU1909708 | IAAH919853 | 2 | 5800 | 49.83 |
| TCKU6026770 | IAAH919878 | 4 | 5220 | 37.82 |

### Bước 3. Kế hoạch (sửa tên và ngày của mẫu 6 giai đoạn; chứng từ bắt buộc giữ như mẫu)

| Mã | Tên | Ngày kế hoạch |
| --- | --- | --- |
| GD0 | Chốt kế hoạch vận chuyển | 07/11/2025 |
| GD1 | Hàng xếp lên tàu tại Shanghai | 07/11/2025 |
| GD2 | Hàng đến cảng Cát Lái | 14/11/2025 |
| GD3 | Thông quan nhập khẩu | 15/11/2025 |
| GD4 | Lấy lệnh giao hàng (D/O) | 15/11/2025 |
| GD5 | Giao hàng tại nhà máy Tây Ninh | 17/11/2025 |

### Bước 4. Biểu phí

| Giai đoạn | Khoản phí | Đơn vị thu | Số tiền |
| --- | --- | --- | --- |
| GD1 | Cước biển (485 USD x 5 cont 40HQ) | Realogistics (Qingdao) | 2425 USD |
| GD1 | Phí bảo hiểm hàng hoá | Realogistics (Qingdao) | 143.59 USD |
| GD2 | THC (5.538.500 x 5 cont) | Interasia Lines Vietnam | 27692500 VND |
| GD2 | DOC (phí chứng từ) | Interasia Lines Vietnam | 1097250 VND |
| GD2 | CEIW (266.000 x 5 cont) | Interasia Lines Vietnam | 1330000 VND |
| GD2 | CIC (2.914.600 x 5 cont) | Interasia Lines Vietnam | 14573000 VND |
| GD2 | MNR (400.000 x 5 cont) | Interasia Lines Vietnam | 2000000 VND |
| GD2 | VAT trên local charges | Interasia Lines Vietnam | 2457513 VND |
| GD3 | Phí dịch vụ khai hải quan | Công ty MTO | nhóm tự đặt, VND |
| GD5 | Phí vận chuyển nội địa Cát Lái - Tây Ninh (5 cont) | Công ty MTO | nhóm tự đặt, VND |

Hai khoản cuối là số giả định; để trống lúc tạo cũng được, nhưng phải điền trước khi MTO báo hoàn thành GD0. Xem lại rồi bấm "Lưu lô hàng". Lô mẫu tạo một lần; mỗi lần tập demo dùng nút "Nhân bản" để có lô mới ở trạng thái "Đang lập kế hoạch".

## Cấu trúc thư mục

```text
src/
  App.tsx          route và các màn hình theo trạng thái đăng nhập
  auth/            đăng nhập, đăng ký, chặn trang theo vai trò
  nav.ts           danh sách mục menu, nhóm và vai trò được thấy
  layout/          khung trang: menu trái, ngăn kéo trên điện thoại, thanh trên cùng
  components/      thành phần dùng chung (trạng thái trống, tiêu đề trang, ô chọn lô hàng)
  pages/           mỗi trang một file
  shipments/       lấy dữ liệu (TanStack Query), lô đang chọn, Realtime, form và các mục của trang lô hàng
  documents/       tải chứng từ nhiều trang, khung xem, kiểm tra hash file
  progress/        thẻ giai đoạn: báo hoàn thành, xác nhận, từ chối, điều chỉnh
  lib/             hàm tiện ích không phụ thuộc giao diện
supabase/
  migrations/      bảng, RLS, sổ cái, RPC, Storage, Realtime, quyền gọi hàm
  tests.sql        kiểm thử quy tắc R1 đến R15, chạy trong SQL Editor
scripts/           chạy test SQL trên máy bằng PGlite
docs/              đặc tả và dữ liệu lô hàng mẫu
```

## Tiến độ

Đã xong M0 (khung app), M1 (sổ cái phía trình duyệt), M2 (cơ sở dữ liệu), M3 (đăng ký, đăng nhập, cấp vai trò), M4 (lô hàng, form tạo lô, nhân bản, Tổng quan), M5 (chứng từ nhiều trang, tiến độ, cập nhật thời gian thực), M6 (chi phí, xác nhận thanh toán) và M7 (sổ cái, kiểm tra toàn vẹn hai phía, công cụ trình diễn). Còn M8: hoàn thiện giao diện điện thoại và chế độ tối, triển khai lên Vercel (SPEC mục 12).

Test (`npm test`) không bao giờ kết nối Supabase, kể cả khi có `.env.local`: `vite.config.ts` để trống biến môi trường Supabase lúc chạy test. Hướng dẫn triển khai lên Vercel và mục "Nhập lô hàng mẫu" sẽ được thêm vào README ở các mốc tương ứng.
