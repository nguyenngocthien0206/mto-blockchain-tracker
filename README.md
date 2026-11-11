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

Từ mốc M3 app cần kết nối Supabase. Lúc đó tạo file `.env.local` từ `.env.example` và điền URL cùng anon key của dự án `mto-dev`. Chỉ dùng anon key, không bao giờ đưa service role key vào repo.

## Các lệnh

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy thử trên máy, tự tải lại khi sửa code |
| `npm test` | Chạy test bằng Vitest |
| `npm run build` | Kiểm tra kiểu TypeScript rồi build bản production vào `dist/` |
| `npm run preview` | Chạy thử bản đã build |

Lưu ý trên Windows: nếu `npm test` báo `Vitest failed to find the current suite` ở `src/test/setup.ts`, thường là do terminal đang đứng ở thư mục có ký tự ổ đĩa viết thường (`c:\...`). Vitest khi đó nạp hai bản của chính nó. Chuyển sang đường dẫn viết hoa rồi chạy lại, ví dụ trong PowerShell: `Set-Location 'C:\đường\dẫn\tới\mto-blockchain-tracker'`.

## Cấu trúc thư mục

```text
src/
  App.tsx          định nghĩa các route
  nav.ts           danh sách mục menu, nhóm và vai trò được thấy
  layout/          khung trang: menu trái, ngăn kéo trên điện thoại, thanh trên cùng
  components/      thành phần dùng chung (trạng thái trống, tiêu đề trang, ô chọn lô hàng)
  pages/           mỗi trang một file
  lib/             hàm tiện ích không phụ thuộc giao diện
docs/              đặc tả và dữ liệu lô hàng mẫu
```

## Tiến độ

Đang ở mốc M0: khung app, menu, các trang rỗng có trạng thái trống. Đăng nhập, dữ liệu và sổ cái làm ở các mốc sau (SPEC mục 12). Hướng dẫn triển khai lên Vercel và mục "Nhập lô hàng mẫu" sẽ được thêm vào README ở các mốc tương ứng.
