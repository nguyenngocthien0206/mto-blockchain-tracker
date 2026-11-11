# MTO Blockchain Tracker

Web theo dõi kế hoạch logistics giữa công ty MTO và khách hàng theo dạng blockchain giả lập: xác nhận và khoá theo giai đoạn, thanh toán phí theo giai đoạn hoàn thành. Bài tập nhóm môn Quản trị vận tải đa phương thức.

## Đọc trước khi làm

- `docs/SPEC.md`: đặc tả đầy đủ, là nguồn sự thật. Mục 17 "Quyết định bổ sung" ghi các quyết định đã chốt với người dùng; các mục khác đã sửa cho khớp. Có mâu thuẫn thì theo mục 17 rồi đến phần còn lại của SPEC, và hỏi lại người dùng.
- `docs/sample-shipment-A56FX30735.json`: số liệu thật của một lô hàng, chỉ để người dùng nhập tay khi tập demo và làm dữ liệu test. App không tự nạp file này. Không tự bịa thêm số liệu chứng từ.

## Công nghệ

Vite + React + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage, Realtime) gói Free, deploy Vercel gói Hobby. Không thêm dịch vụ trả phí hay dịch vụ ngoài khác khi chưa hỏi.

## Quy ước

- Web khởi đầu trống: không seed dữ liệu, không tạo sẵn tài khoản. Người đăng ký đầu tiên thành admin.
- Làm theo từng mốc ở mục 12 của SPEC. Hết mỗi mốc chạy `npm run build` và `npm test`, báo kết quả, rồi dừng chờ xác nhận.
- Quy tắc nghiệp vụ đặt trong Postgres (RLS và hàm RPC `security definer`). Giao diện chỉ phản ánh quy tắc: thao tác của vai trò hiện tại mà quy tắc chưa cho làm thì hiện control bị khoá kèm biểu tượng ổ khoá và lý do, không ẩn hẳn. Không bao giờ đổi trạng thái giai đoạn, phí hay chứng từ bằng `update` trực tiếp từ client.
- Mọi thay đổi trạng thái phải ghi một khối vào `ledger_blocks` trong cùng transaction, qua `append_ledger`. Không viết đường nào sửa hay xoá khối sổ cái, trừ `demo_tamper` và `demo_restore` chỉ dành cho admin đã mô tả trong SPEC. Mục "Thử thao tác trái quy tắc" chỉ gọi RPC thật, không có RPC riêng.
- Định dạng chuỗi băm của khối (mục 9 SPEC) phải giống hệt nhau ở SQL và ở `src/lib/ledger.ts`. Sửa một bên thì sửa cả bên kia và chạy lại test. `seq` bắt đầu từ 1, liên tục; `content` là chuỗi JSON tạo bằng `jsonb::text`; bên kiểm tra băm lại đúng chuỗi đã lưu, không parse rồi serialize lại.
- `supabase/tests.sql` chạy toàn bộ test trong một subtransaction tự huỷ ở cuối (SPEC mục 17 điểm 35) và in bảng pass/fail. Sửa SQL thì chạy `npm run test:sql` (PGlite trên máy) trước, rồi mới đưa người dùng chạy trên dự án `dev`. Không có quyền vào Supabase: người dùng tự chạy migration và test trên `dev` rồi dán kết quả lại.
- Thêm hay sửa quy tắc trong SQL thì thêm test vào `tests.sql` cho cả trường hợp được phép và bị chặn, kiểm tra thông báo lỗi tiếng Việt.
- Vitest không bao giờ kết nối Supabase thật: `vite.config.ts` ép biến môi trường Supabase thành rỗng khi test, mọi lời gọi dữ liệu trong test đều giả lập qua `vi.mock('../lib/api')`. Không bỏ cơ chế này.
- Code, tên bảng, tên cột, tên biến bằng tiếng Anh. Chữ hiển thị trên giao diện và thông báo lỗi bằng tiếng Việt có dấu.
- Ngày hiển thị `dd/mm/yyyy`; VND có dấu chấm ngăn hàng nghìn; USD 2 chữ số thập phân; giờ hiển thị theo Asia/Ho_Chi_Minh.
- Không dùng `alert`, `confirm`, `prompt` của trình duyệt; dùng hộp thoại trong trang.
- Không commit bí mật. Chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`; không dùng service role key ở bất kỳ đâu. Giữ `.env.example` cập nhật.
- Migration SQL đặt trong `supabase/migrations/`, đánh số theo thứ tự, chạy lại được trên dự án mới.

## Lệnh

- `npm run dev`: chạy thử trên máy
- `npm test`: chạy Vitest
- `npm run test:sql`: chạy migration và `supabase/tests.sql` trong PGlite
- `npm run build`: build bản production
