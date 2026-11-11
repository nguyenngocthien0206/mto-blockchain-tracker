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

## Cấu trúc thư mục

```text
src/
  App.tsx          route và các màn hình theo trạng thái đăng nhập
  auth/            đăng nhập, đăng ký, chặn trang theo vai trò
  nav.ts           danh sách mục menu, nhóm và vai trò được thấy
  layout/          khung trang: menu trái, ngăn kéo trên điện thoại, thanh trên cùng
  components/      thành phần dùng chung (trạng thái trống, tiêu đề trang, ô chọn lô hàng)
  pages/           mỗi trang một file
  lib/             hàm tiện ích không phụ thuộc giao diện
supabase/
  migrations/      bảng, RLS, sổ cái, RPC, Storage, Realtime, quyền gọi hàm
  tests.sql        kiểm thử quy tắc R1 đến R15, chạy trong SQL Editor
scripts/           chạy test SQL trên máy bằng PGlite
docs/              đặc tả và dữ liệu lô hàng mẫu
```

## Tiến độ

Đã xong M0 (khung app), M1 (sổ cái phía trình duyệt), M2 (cơ sở dữ liệu) và M3 (đăng ký, đăng nhập, cấp vai trò). Các trang có dữ liệu lô hàng làm ở các mốc sau (SPEC mục 12). Hướng dẫn triển khai lên Vercel và mục "Nhập lô hàng mẫu" sẽ được thêm vào README ở các mốc tương ứng.
