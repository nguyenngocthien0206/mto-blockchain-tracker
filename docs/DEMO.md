# Kịch bản demo

Ba kịch bản dùng chung một bộ chuẩn bị:

- **A. Kịch bản chính** (khoảng 12 phút, theo SPEC mục 15): trình bày trước lớp, chạy GD0 đến GD2 và giả lập gian lận.
- **B. Chạy trọn GD3 đến GD5**: để tập và để có sẵn một lô "Đã giao hàng" cho phần kết.
- **C. Kiểm tra nhanh quyền và lỗi** (khoảng 5 phút): chạy sau mỗi lần deploy, hoặc khi giảng viên hỏi "nếu làm sai thì sao".

Số liệu lấy từ bộ chứng từ thật của lô B/L A56FX30735 (`docs/sample-shipment-A56FX30735.json`). Chỗ nào ghi "nhóm tự đặt" là số giả định, không có trong chứng từ.

## Chuẩn bị (làm trước buổi demo)

1. **Supabase `mto-prod` còn chạy**: mở dashboard; nếu thấy "Paused" thì bấm Restore và đợi vài phút.
2. **Tài khoản** (đã được cấp vai trò):

   | Tài khoản | Vai trò | Dùng ở |
   | --- | --- | --- |
   | Quản trị viên | admin | Máy 1, cửa sổ ẩn danh (chỉ dùng ở bước 9) |
   | Nhân viên MTO | mto | Máy 1, cửa sổ thường |
   | JINYU (VIETNAM) TIRE CO., LTD | customer | Máy 2 |

3. **Lô mẫu A56FX30735** đã nhập đủ theo README mục "Nhập lô hàng mẫu", kể cả số tiền nhóm tự đặt cho CP09 (phí dịch vụ khai hải quan) và CP10 (phí vận chuyển nội địa). Lô mẫu không đụng tới khi tập.
4. **Lô để demo**: ở trang Lô hàng, dòng lô mẫu, bấm **Nhân bản** và chọn khách hàng JINYU. Ghi lại mã lô mới (ví dụ `LH-2611-005`). Mỗi lần tập lại thì nhân bản thêm một lô.
5. **Lô đã hoàn tất** (cho bước 10): chạy kịch bản B một lần trên một lô nhân bản khác.
6. **File chứng từ** để sẵn trong một thư mục, đúng tên như bộ ảnh của nhóm:

   | Giai đoạn | File |
   | --- | --- |
   | GD0 | `2.1 COMMERCIAL INVOICE - PACKING LIST.png`, `2.2 COMMERCIAL INVOICE - PACKING LIST.png` |
   | GD1 | `3.1 BillOfLading.png`, `3.2 BillOfLading.png` |
   | GD2 | `4.1 Arrival Notice.png`, `4.2 Arrival Notice.png` |
   | GD3 | `6.1 Tờ khai HQ.png`, `6.2 Tờ khai HQ.png`, `6.3 Tờ khai HQ.png` |
   | GD4 | `Lệnh Giao Hàng.png` |
   | GD5 | biên bản giao nhận do nhóm tự soạn (png hoặc pdf) |

7. **Hai máy mở sẵn**: chọn lô demo ở ô **Lô hàng đang xem** trên cả hai máy. Máy 1 (MTO) chiếu lên màn hình, Máy 2 (khách hàng) đặt cạnh để lớp thấy máy kia tự cập nhật.
8. **Ô ngày**: nếu trình duyệt hiện ngày kiểu `mm/dd/yyyy`, hãy bấm biểu tượng lịch để chọn ngày cho khỏi nhầm.

## A. Kịch bản chính (khoảng 12 phút)

| Bước | Máy | Làm gì | Lớp thấy gì |
| --- | --- | --- | --- |
| 1. Tạo lô (1 phút) | 1 | Lô hàng > **Tạo lô hàng mới**. Bước 1: Khách hàng JINYU, Cảng xếp hàng `Shanghai, China`, Nơi giao cuối `Tây Ninh`, Mô tả hàng hoá `Kết cấu thép`. Bấm **Tiếp** qua bước Container, Kế hoạch (mẫu 6 giai đoạn điền sẵn), Biểu phí. Ở trang **Xem lại**, bấm **Huỷ** rồi **Huỷ và xoá nháp** | Form 4 bước, kiểm tra lỗi từng bước, trang xem lại |
| 2. Giới thiệu lô (1 phút) | 1 | Tổng quan (lô demo đang chọn), rồi trang Lô hàng của lô đó | 0/6 giai đoạn đã khoá; phí theo VND và USD; Shanghai, Cát Lái, Tây Ninh; WAN HAI 296 / S049; 5 container 40' HC |
| 3. Chứng từ GD0 (1 phút) | 1 | Chứng từ > khung GD0 > **Tải chứng từ lên** hai lần: Commercial Invoice (Đơn vị `Shandong Jinyu`, ngày `01/11/2025`, file 2.1) và Packing List (cùng đơn vị và ngày, file 2.2) | Hai nhãn "Chứng từ cần có" chuyển đỏ sang xanh; Máy 2 hiện thông báo góc |
| 4. Chốt GD0 (1,5 phút) | 1, 2 | Máy 1: Tiến độ > GD0, Ngày thực tế `07/11/2025`, Ghi chú `Hai bên chốt kế hoạch và biểu phí`, **Báo hoàn thành**. Máy 2: GD0 > **Xác nhận và khoá** > xác nhận. Máy 1: mở trang lô hàng; rồi Công cụ trình diễn > **Thử: 1. Sửa ngày kế hoạch khi đã chốt** | GD0 khoá, lô sang "Đang vận chuyển". Trang lô hàng: ổ khoá "Kế hoạch đã chốt ngày ...". Nút thử: "Máy chủ từ chối, đúng như mong đợi: Kế hoạch đã chốt ngày ..., không sửa được nữa" |
| 5. GD1 (2 phút) | 1, 2 | Máy 1: Tiến độ > GD1, ngày `08/11/2025`, **Báo hoàn thành** khi chưa có B/L. Sau đó Chứng từ > GD1 > tải Bill of Lading (Tên `Bill of Lading A56FX30735`, Đơn vị `IAL International Shipping Agency (đại lý Interasia)`, ngày `08/11/2025`, file 3.1 và 3.2) và báo hoàn thành lại. Máy 2 khoá GD1. Máy 1: Chi phí > dòng "Cước biển" > **Xác nhận đã nhận tiền** | Lần đầu bị chặn: "còn thiếu chứng từ: Bill of Lading". Sau khi khoá: "Trễ 1 ngày"; cước biển và bảo hiểm "Đến hạn thanh toán"; cước biển chuyển "Đã thanh toán" |
| 6. GD2 có từ chối (2 phút) | 1, 2 | Máy 1: GD2 > tải Arrival Notice (Tên `Arrival Notice (bản sửa ngày đến)`, Đơn vị `Interasia Lines Vietnam`, ngày `12/11/2025`, file 4.1; tick **Cập nhật thông tin lô hàng** và điền ETA `14/11/2025`), báo hoàn thành ngày `14/11/2025`. Máy 2: **Từ chối**, lý do `Thiếu bảng local charges`. Máy 1: tải thêm `Arrival Notice: bảng local charges` (file 4.2, ghi chú `Tổng 49.150.263 VND.`), báo hoàn thành lại. Máy 2 khoá | Máy 1 thấy khung vàng ghi lý do từ chối, ngày và ghi chú vẫn giữ. Sau khi khoá: "Đúng kế hoạch", 6 khoản local charges "Đến hạn thanh toán" |
| 7. Không sửa được giai đoạn đã khoá (1 phút) | 1 | Công cụ trình diễn > **Thử: 2. Sửa ghi chú giai đoạn đã khoá**. Rồi Tiến độ > GD2 > **Thêm điều chỉnh**: Nội dung mới `Bảng local charges tải bổ sung sau khi khách hàng từ chối`, Lý do `Ghi đủ lý do tải bổ sung` | Máy chủ từ chối kèm lý do. Lịch sử điều chỉnh ghi "MTO đề nghị" |
| 8. Sổ cái (1 phút) | 1 | Sổ cái: rê chuột lên vài khối, bấm một khối. Kiểm tra toàn vẹn > **Kiểm tra toàn vẹn chuỗi** | Ô "Hash khối trước" của khối này cùng màu với ô "Hash" của khối trước. Cả "Máy chủ" và "Trình duyệt" đều "Hợp lệ" |
| 9. Giả lập gian lận (1,5 phút) | 1 (admin, cửa sổ ẩn danh) | Công cụ trình diễn > **Chọn khối thanh toán gần nhất (số tiền ×10)** > **Giả lập gian lận** > xác nhận. Sang Kiểm tra toàn vẹn, bấm kiểm tra. Quay lại, bấm **Khôi phục**, kiểm tra lại | Cả hai phía đỏ: "Khối N: nội dung đã bị sửa (hash không khớp)", đúng khối thanh toán cước biển. Sau khi khôi phục: cả hai xanh |
| 10. Kết (0,5 phút) | 1 | Mở lô đã hoàn tất (kịch bản B) | GD3 đến GD5 chạy tương tự; khoá GD5 thì lô tự sang "Đã giao hàng" và phí vận chuyển nội địa mới đến hạn |

**Ý chính để nói:**
- Mỗi giai đoạn hai bên đều xác nhận; đã khoá thì không sửa, chỉ thêm điều chỉnh.
- Phí chỉ đến hạn khi giai đoạn tương ứng khoá: thanh toán theo tiến độ thực tế.
- Quy tắc nằm ở cơ sở dữ liệu (nút thử bị máy chủ từ chối), không chỉ ở giao diện.
- Sửa lén một khối là bị phát hiện ngay, ở cả máy chủ lẫn trình duyệt của từng người.

## B. Chạy trọn GD3 đến GD5 (tập, hoặc chuẩn bị lô đã hoàn tất)

Làm tiếp trên lô đã qua kịch bản A (hoặc chạy A nhanh không cần nói).

| Bước | Máy | Làm gì | Kết quả |
| --- | --- | --- | --- |
| B1. Thanh toán local charges | 1 | Chi phí > lần lượt 6 khoản GD2 > **Xác nhận đã nhận tiền** | Ô tổng VND "Đã trả" tăng đúng 49.150.263 |
| B2. Tờ khai GD3 | 1 | Chứng từ > GD3 > Tờ khai hải quan: Tên `Tờ khai hải quan 107707969130`, Đơn vị `Người khai hải quan (VNACCS)`, ngày `14/11/2025`, Ghi chú `Luồng xanh, cấp phép 14/11/2025 14:59:25; vận chuyển bảo thuế về 45F2CF2.`, 3 file 6.1 đến 6.3. Tick **Cập nhật thông tin lô hàng**: Số tờ khai hải quan `107707969130`, Mã HS để `73089020` | Trang lô hàng có số tờ khai |
| B3. Khoá GD3 | 1, 2 | Tiến độ > GD3: ngày `14/11/2025`, ghi chú `Tờ khai 107707969130, luồng xanh, cấp phép 14/11/2025 14:59:25`, báo hoàn thành. Máy 2 khoá | "Sớm 1 ngày"; phí dịch vụ khai hải quan đến hạn |
| B4. D/O GD4 | 1, 2 | Chứng từ > GD4 > Delivery Order: Tên `Lệnh giao hàng (Delivery Order)`, Đơn vị `Interasia Lines Vietnam`, ngày `14/11/2025`, Ghi chú `Mã nhận container AM36EARO, hạn lệnh 27/11/2025.`, file `Lệnh Giao Hàng.png`. Tiến độ > GD4: ngày `14/11/2025`, ghi chú `D/O mã nhận container AM36EARO, hạn lệnh 27/11/2025`, báo hoàn thành. Máy 2 khoá | "Sớm 1 ngày" |
| B5. Biên bản giao nhận GD5 | 2 | Máy 2 (khách hàng): Chứng từ > GD5 > Biên bản giao nhận: Tên `Biên bản giao nhận 5 container`, file biên bản nhóm tự soạn | Khách hàng tải được loại này; nhãn GD5 chuyển xanh |
| B6. Hoàn tất | 1, 2 | Tiến độ > GD5: ngày `17/11/2025` (nhóm tự đặt), báo hoàn thành. Máy 2 khoá | Lô tự sang **Đã giao hàng**; Máy 1 có thông báo "Lô ... đã chuyển sang "Đã giao hàng""; phí vận chuyển nội địa đến hạn |
| B7. Thu nốt phí | 1 | Chi phí > xác nhận phí khai hải quan và phí vận chuyển nội địa | "Còn lại" về 0 ở cả VND và USD |

## C. Kiểm tra nhanh quyền và lỗi (khoảng 5 phút)

| Thử | Kết quả đúng |
| --- | --- |
| Khách hàng gõ thẳng `/accounts` hoặc `/demo-tools` | "Bạn không có quyền xem trang này" |
| Khách hàng mở Tải chứng từ lên | Ô Loại chỉ có 5 loại (không có Bill of Lading); không có mục cập nhật thông tin lô hàng |
| Tải file `.docx` | "chỉ nhận file jpg, png hoặc pdf" |
| MTO, Công cụ trình diễn, bấm cả 4 nút **Thử** (nút nào khoá thì đọc lý do) | Mỗi nút hiện "Máy chủ từ chối, đúng như mong đợi: ..." |
| Đăng nhập sai mật khẩu | "Email hoặc mật khẩu không đúng." |
| Người mới đăng ký | Màn hình "Tài khoản đang chờ quản trị viên cấp quyền" |
| Tắt wifi 30 giây ở Máy 2 | Băng vàng "Mất kết nối cập nhật thời gian thực" có nút Làm mới |
| Bấm nút mặt trời, mặt trăng ở thanh trên | Đổi giao diện sáng, tối, theo hệ thống; F5 vẫn giữ lựa chọn |
| Mở trên điện thoại | Menu thu vào nút ba gạch; bảng cuộn ngang được, không tràn trang |
| F5 khi đang ở `/progress` trên link Vercel | Vẫn mở đúng trang (không lỗi 404) |

## Nếu có sự cố trong lúc demo

- **Máy 2 không tự cập nhật**: bấm F5. Nếu thấy băng vàng thì bấm **Làm mới**. Sau buổi demo, kiểm tra Database > Publications > `supabase_realtime` có đủ 7 bảng.
- **"Còn khoản phí chưa có số tiền" khi báo hoàn thành GD0**: lô nhân bản từ lô mẫu chưa điền CP09, CP10. Điền ở trang lô hàng > Biểu phí rồi báo lại.
- **Bấm nhầm, khoá sai giai đoạn**: không sửa được; dùng **Thêm điều chỉnh**, hoặc nhân bản lô mới và chạy lại từ đầu.
- **Quên khôi phục sau bước 9**: vào Công cụ trình diễn bằng tài khoản admin, bấm **Khôi phục**.
