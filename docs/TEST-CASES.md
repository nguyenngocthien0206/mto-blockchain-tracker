# Kịch bản test từ A đến Z

Bộ kịch bản để cả nhóm chia nhau test app trước buổi demo. Mỗi dòng là một kịch bản: làm theo cột "Các bước", so với cột "Kết quả mong đợi", rồi điền **Đạt** hoặc **Không đạt** vào cột cuối. Dòng nào không đạt, ghi lại mã kịch bản, ảnh chụp màn hình và nguyên văn thông báo.

- Chữ in đậm trong cột "Các bước" là tên nút hoặc ô đúng như trên màn hình.
- Chữ trong ngoặc kép ở cột "Kết quả mong đợi" là thông báo phải hiện ra, đúng nguyên văn.
- Số liệu lô hàng lấy từ `README.md` (mục "Nhập lô hàng mẫu") và `docs/DEMO.md`.
- Ngày nhập theo `dd/mm/yyyy`. Nếu ô ngày của trình duyệt hiện kiểu `mm/dd/yyyy`, bấm biểu tượng lịch để chọn.

## 0. Chuẩn bị

| Thứ cần có | Ghi chú |
| --- | --- |
| Link app | Bản Vercel (`mto-prod`), hoặc `npm run dev` với `mto-dev` |
| 5 tài khoản | **AD** quản trị viên; **MT** nhân viên MTO; **K1** khách hàng JINYU; **K2** một khách hàng khác; **CH** một tài khoản mới đăng ký, chưa cấp vai trò |
| 3 trình duyệt riêng phiên | Ví dụ Chrome thường, Chrome ẩn danh, Edge. Cùng một trình duyệt thì các tab dùng chung phiên đăng nhập |
| File chứng từ | Bộ ảnh của nhóm (xem bảng file trong `docs/DEMO.md`), thêm 1 file `.docx` và 1 file lớn hơn 10 MB để thử lỗi |
| Lô mẫu | Đã nhập đủ theo README, kể cả số tiền nhóm tự đặt cho CP09, CP10 |
| Lô test | Nhân bản lô mẫu cho K1, gọi là **LÔ-T**. Phần nào cần lô mới thì nhân bản thêm |

## 1. Tài khoản và đăng nhập (TK)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| TK-01 | (chưa có) | Chỉ làm trên dự án Supabase mới, chưa ai đăng ký: đăng ký tài khoản đầu tiên | Vào thẳng app, góc phải có nhãn "Quản trị viên"; menu có "Quản lý tài khoản" và "Công cụ trình diễn" | |
| TK-02 | (chưa có) | Tab **Đăng ký**, bấm **Đăng ký** khi để trống | Lỗi dưới từng ô: "Cần nhập họ tên.", "Cần nhập tên công ty.", "Email không hợp lệ.", "Mật khẩu cần ít nhất 6 ký tự." | |
| TK-03 | (chưa có) | Đăng ký với 2 ô mật khẩu khác nhau | "Hai lần nhập mật khẩu không khớp." | |
| TK-04 | CH | Đăng ký đầy đủ bằng email mới | Màn hình "Tài khoản đang chờ quản trị viên cấp quyền", có email vừa đăng ký, không có menu | |
| TK-05 | (bất kỳ) | Đăng ký lại bằng email đã có | "Email này đã được đăng ký. Hãy đăng nhập." | |
| TK-06 | MT | Đăng nhập với mật khẩu sai | "Email hoặc mật khẩu không đúng." | |
| TK-07 | AD | **Quản lý tài khoản** | CH nằm trên cùng, nền vàng, nhãn "Chờ cấp quyền"; ngày đăng ký dạng dd/mm/yyyy | |
| TK-08 | AD | Ở dòng CH chọn **Khách hàng**, rồi bấm **Huỷ** trong hộp thoại | Ô chọn quay về "Chờ cấp quyền" | |
| TK-09 | AD | Ở dòng CH chọn **Khách hàng**, bấm **Đổi vai trò** | "Đã đổi vai trò của ... thành "Khách hàng"." | |
| TK-10 | CH | Ở màn hình chờ, bấm **Kiểm tra lại** | Vào app với nhãn "Khách hàng" | |
| TK-11 | AD | Xem dòng của chính mình (khi chỉ có 1 admin) | Ô vai trò bị khoá, có dòng "Bạn là quản trị viên duy nhất nên không tự hạ quyền được" | |
| TK-12 | AD | Đưa CH về **Chờ cấp quyền**; CH bấm **Kiểm tra lại** | CH quay lại màn hình chờ | |
| TK-13 | MT | Bấm **Đăng xuất**, mở `/fees`, đăng nhập lại | Hiện trang đăng nhập; đăng nhập xong ở lại đúng trang Chi phí | |

## 2. Phân quyền (PQ)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| PQ-01 | K1 | Xem menu trái | Chỉ có Tổng quan, Lô hàng, Chứng từ, Tiến độ, Chi phí, Sổ cái, Kiểm tra toàn vẹn | |
| PQ-02 | MT | Xem menu trái | Có "Công cụ trình diễn", không có "Quản lý tài khoản" | |
| PQ-03 | K1 | Gõ thẳng `/accounts`, rồi `/demo-tools`, rồi `/shipments/new` | Cả 3: "Bạn không có quyền xem trang này" | |
| PQ-04 | MT | Gõ thẳng `/accounts` | "Bạn không có quyền xem trang này" | |
| PQ-05 | K1, K2 | Mở trang Lô hàng ở cả hai | Mỗi người chỉ thấy lô của mình | |
| PQ-06 | K1 | Mở trang chi tiết LÔ-T | Xem được đầy đủ; không có nút "Sửa thông tin", "Thêm container", "Nhân bản" | |
| PQ-07 | AD | Mở LÔ-T ở trang Tiến độ và Chi phí | Chỉ xem: không có nút Báo hoàn thành, Xác nhận và khoá, Xác nhận đã nhận tiền | |

## 3. Lô hàng (LH)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| LH-01 | MT | Lô hàng > **Tạo lô hàng mới**, bấm **Tiếp** khi để trống | "Cần chọn khách hàng.", "Cần nhập cảng xếp hàng.", "Cần nhập nơi giao cuối.", "Cần nhập mô tả hàng hoá." | |
| LH-02 | MT | Điền vài ô ở bước 1, bấm F5 | Hiện "Đang dùng bản nháp lưu lúc ..."; dữ liệu vẫn còn | |
| LH-03 | MT | Bấm **Xoá nháp** | Form trống lại | |
| LH-04 | MT | Bước 2: thêm 2 container cùng số `BHCU4999983`, bấm **Tiếp** | "Số container bị trùng." | |
| LH-05 | MT | Bước 3: đặt ngày GD3 sớm hơn GD2 | "Sớm hơn GD2 (...). Ngày kế hoạch không được giảm." | |
| LH-06 | MT | Bước 3: đặt GD0 và GD1 cùng ngày 07/11/2025 | Không báo lỗi | |
| LH-07 | MT | Bước 3: thẻ GD0 | Không có nút xoá, không có nút lên, xuống | |
| LH-08 | MT | Bước 4: thêm phí gắn vào GD2; quay lại bước 3, bấm xoá GD2 | "Giai đoạn GD2 đang có 1 khoản phí, hãy chuyển hoặc xoá phí trước." | |
| LH-09 | MT | Bước 4: để trống số tiền một khoản phí | Cảnh báo vàng "Còn 1 khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch." | |
| LH-10 | MT | Đến **Xem lại**, bấm **Huỷ** > **Huỷ và xoá nháp** | Quay về danh sách, không có lô mới | |
| LH-11 | MT | Tạo lô đầy đủ, bấm **Lưu lô hàng** | Sang trang chi tiết, "Đã tạo lô hàng...", mã dạng `LH-YYMM-NNN`, trạng thái "Đang lập kế hoạch" | |
| LH-12 | MT | Trang chi tiết lô mới: **Sửa thông tin**, đổi Ghi chú lô hàng, **Lưu** | "Đã lưu thông tin lô hàng." | |
| LH-13 | MT | **Sửa thông tin**, không đổi gì, **Lưu** | "Không có thay đổi nào." | |
| LH-14 | MT | Mục Container: **Thêm container** trùng số đã có | "Container ... đã có trong lô hàng này." | |
| LH-15 | MT | Mục Kế hoạch: **Thêm giai đoạn**, rồi đưa lên, xuống, rồi xoá | Mã GD được đánh lại đúng thứ tự | |
| LH-16 | MT | Mục Biểu phí: sửa số tiền một khoản | Dòng tổng VND, USD đổi theo | |
| LH-17 | MT | Danh sách lô: **Nhân bản** lô mẫu cho K2 | Lô mới "Đang lập kế hoạch", đủ container, kế hoạch, phí; chưa có chứng từ, tiến độ | |
| LH-18 | MT | Danh sách: gõ `jinyu` (không dấu), rồi lọc trạng thái "Đang vận chuyển" | Tìm đúng lô; lọc đúng trạng thái; không có thì "Không có lô hàng khớp bộ lọc" | |
| LH-19 | MT | Tổng quan, chưa chọn lô | Bảng mọi lô: tuyến, trạng thái, giai đoạn hiện tại, n/m | |
| LH-20 | MT | Tổng quan, chọn LÔ-T ở ô **Lô hàng đang xem** | Khối thông tin: B/L, khách hàng, giai đoạn đang chạy, ETA, ngày giao dự kiến, phí đã trả và còn lại theo VND và USD, 5 khối sổ cái mới nhất | |
| LH-21 | MT | Trang chi tiết LÔ-T | 5 container hiện loại "40' HC (40SD96)" | |

## 4. Chứng từ (CT)

Dùng LÔ-T, chọn sẵn ở ô "Lô hàng đang xem".

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| CT-01 | MT | Trang Chứng từ, khung GD0 | Nhãn đỏ "Commercial Invoice", "Packing List" | |
| CT-02 | MT | GD0 > **Tải chứng từ lên** | Loại chứng từ chọn sẵn "Commercial Invoice" (loại còn thiếu đầu tiên), tên tự điền theo loại | |
| CT-03 | MT | Chọn file `.docx`, **Tải lên** | ""...docx": chỉ nhận file jpg, png hoặc pdf." | |
| CT-04 | MT | Chọn file lớn hơn 10 MB, **Tải lên** | ""...": lớn hơn 10 MB." | |
| CT-05 | MT | Tải Commercial Invoice (file 2.1) | "Đã tải lên "Commercial Invoice" (1 trang) cho GD0."; nhãn chuyển xanh | |
| CT-06 | K1 | GD0 > **Tải chứng từ lên**, mở ô Loại | Chỉ 5 loại: Hợp đồng mua bán, Commercial Invoice, Packing List, Biên bản giao nhận, Khác. Không có mục "Cập nhật thông tin lô hàng" | |
| CT-07 | K1 | Tải Packing List (file 2.2) | Nhãn Packing List xanh; cột Người tải lên ghi tên K1 và "Khách hàng" | |
| CT-08 | K1 | Tải Hợp đồng mua bán 4 file (1.1 đến 1.4); kéo trang 4 lên đầu rồi đưa về cuối bằng nút mũi tên | Số trang đánh lại khi kéo; sau khi tải: "(4 trang)" | |
| CT-09 | MT | Dòng hợp đồng > **Xem**, bấm **Trang sau** tới hết, bấm **Mở trong tab mới** | "Trang 1/4" đến "Trang 4/4"; tab mới mở đúng ảnh | |
| CT-10 | K1 | Dòng hợp đồng > **Kiểm tra file** | "Khớp: 4/4 trang khớp với hash trong sổ cái." | |
| CT-11 | MT | GD1 > tải Bill of Lading, tick **Cập nhật thông tin lô hàng từ chứng từ này** | 3 ô điền sẵn giá trị hiện tại: Số B/L, Tàu và chuyến, Hãng vận chuyển | |
| CT-12 | MT | Khi GD0 đang "Chờ KH xác nhận": thử tải chứng từ cho GD0 | Nút bị khoá kèm "Đang chờ khách hàng xác nhận, không tải thêm chứng từ" | |
| CT-13 | MT | Khi GD0 đang "Chờ KH xác nhận": tải chứng từ cho GD1 | Tải được, nhưng ô tick "Cập nhật thông tin lô hàng" bị khoá kèm "GD0 đang chờ khách hàng xác nhận nên lô hàng tạm khoá" | |
| CT-14 | MT | Sau khi GD0 khoá: khung GD0 | Nút tải bị khoá kèm "Giai đoạn đã khoá, không tải thêm chứng từ" | |
| CT-15 | MT | GD2 > tải Arrival Notice, tick cập nhật, điền ETA `14/11/2025` | Trang chi tiết và Tổng quan hiện ETA 14/11/2025 | |

## 5. Tiến độ (TD)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| TD-01 | MT | Tiến độ > GD0, bấm **Báo hoàn thành** khi chưa nhập ngày | "Cần nhập ngày thực tế trước khi báo hoàn thành." | |
| TD-02 | MT | Trên lô mới chưa có chứng từ: nhập ngày cho GD0, **Báo hoàn thành** | "Giai đoạn GD0 còn thiếu chứng từ: Commercial Invoice, Packing List. Hãy tải lên trước khi báo hoàn thành." | |
| TD-03 | MT | Lô có phí chưa có số tiền, đủ chứng từ GD0: **Báo hoàn thành** GD0 | "Còn khoản phí chưa có số tiền: .... Cần điền trước khi chốt kế hoạch." | |
| TD-04 | MT | Thẻ GD1 khi GD0 chưa khoá | Nút Báo hoàn thành khoá kèm "Cần khoá GD0 trước" | |
| TD-05 | MT | GD0: ngày `07/11/2025`, ghi chú `Hai bên chốt kế hoạch và biểu phí`, **Báo hoàn thành** | "Đã báo hoàn thành, đang chờ khách hàng xác nhận."; nhãn cam "Chờ KH xác nhận" | |
| TD-06 | MT | Khi GD0 đang chờ: mở trang chi tiết lô | Nút "Sửa thông tin" bị khoá; Kế hoạch, Biểu phí có ổ khoá "GD0 đang chờ khách hàng xác nhận..." | |
| TD-07 | K1 | Thẻ GD1 (chưa báo hoàn thành) | "Xác nhận và khoá", "Từ chối" bị khoá kèm "MTO chưa báo hoàn thành giai đoạn này" | |
| TD-08 | K1 | GD0 > **Từ chối**, bấm **Từ chối** khi chưa nhập lý do | "Cần nhập lý do từ chối." | |
| TD-09 | K1 | Lý do `Thiếu bảng local charges`, **Từ chối** | GD0 về "Chưa thực hiện" | |
| TD-10 | MT | Xem thẻ GD0 sau khi bị từ chối | Khung vàng "Khách hàng từ chối lần gần nhất (...): Thiếu bảng local charges"; ngày và ghi chú vẫn còn | |
| TD-11 | MT, K1 | MT báo hoàn thành lại; K1 **Xác nhận và khoá** | Hộp thoại ghi "Sau khi khoá, giai đoạn này không sửa được nữa."; sau đó nhãn xanh có ổ khoá; lô sang "Đang vận chuyển" | |
| TD-12 | MT | Trang chi tiết lô sau khi GD0 khoá: **Sửa thông tin** | Ô Shipper, Consignee bị khoá, kèm "Thông tin chung: Kế hoạch đã chốt ngày ..."; ô Số B/L, ETA vẫn sửa được | |
| TD-13 | MT | Thẻ GD2 (chưa thực hiện): nhập ghi chú, **Lưu ghi chú** | "Đã lưu ghi chú." | |
| TD-14 | MT, K1 | GD1: ngày `08/11/2025`, báo hoàn thành; K1 khoá | Ngày thực tế 08/11/2025 "Trễ 1 ngày" (chữ đỏ) | |
| TD-15 | MT | Khi GD1 đang chờ: mở trang chi tiết, mục Container | "Thêm container" bị khoá kèm "Giai đoạn GD1 đang chờ khách hàng xác nhận" | |
| TD-16 | MT | GD0 đã khoá > **Thêm điều chỉnh**, bấm luôn khi để trống | "Cần nhập nội dung điều chỉnh.", "Cần nhập lý do điều chỉnh." | |
| TD-17 | MT | Nhập nội dung mới và lý do, **Thêm điều chỉnh** | Lịch sử điều chỉnh ghi "MTO đề nghị" | |
| TD-18 | K1 | Thêm điều chỉnh cho GD1 | Lịch sử ghi "Khách hàng đề nghị" | |
| TD-19 | MT, K1 | Chạy tiếp GD2 đến GD5 (theo `docs/DEMO.md` kịch bản B) | Khoá GD5 xong: lô "Đã giao hàng" | |
| TD-20 | MT | Lô đã giao: **Sửa thông tin** | Nút bị khoá kèm "Lô hàng đã giao xong" | |

## 6. Chi phí (CP)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| CP-01 | MT | Trang Chi phí, lô chưa khoá GD nào | Mọi khoản "Đang khoá"; nút "Xác nhận đã nhận tiền" bị khoá kèm "Chưa đến hạn: GDx chưa khoá" | |
| CP-02 | MT | Khoản chưa có số tiền | Nút khoá kèm "Chưa có số tiền"; dòng số tiền ghi cảnh báo vàng | |
| CP-03 | MT | Sau khi GD1 khoá | Cước biển, bảo hiểm "Đến hạn thanh toán"; ô "Đến hạn chưa thanh toán" ghi 2 | |
| CP-04 | MT | Dòng Cước biển > **Xác nhận đã nhận tiền** | Hộp thoại ghi "Xác nhận đã nhận 2.425,00 USD cho khoản "Cước biển..." ..." | |
| CP-05 | MT | Bấm xác nhận trong hộp thoại | "Đã thanh toán", kèm người và giờ; ô USD: đã trả 2.425,00, còn lại 143,59 | |
| CP-06 | K1 | Trang Chi phí | Thấy trạng thái và tổng; không có nút xác nhận | |
| CP-07 | MT | Sau khi GD2 khoá | 6 khoản local charges "Đến hạn"; tổng VND 49.150.263 cộng hai khoản nhóm tự đặt | |
| CP-08 | MT | Sau khi GD5 khoá | Phí vận chuyển nội địa "Đến hạn"; thu hết thì "Còn lại" về 0 | |

## 7. Cập nhật thời gian thực (RT)

Mở MT và K1 cạnh nhau, cùng chọn LÔ-T.

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| RT-01 | MT, K1 | MT tải một chứng từ | Máy K1 tự hiện chứng từ mới, không cần F5; góc dưới có thông báo "mto@... vừa tải chứng từ ..." | |
| RT-02 | MT, K1 | K1 khoá một giai đoạn | Máy MT tự đổi nhãn; thông báo "khach@... vừa xác nhận và khoá ..." | |
| RT-03 | MT | Tự thao tác một việc | Máy mình không hiện thông báo của chính mình | |
| RT-04 | K1 | Tắt wifi khoảng 30 giây | Băng vàng "Mất kết nối cập nhật thời gian thực..." có nút **Làm mới** | |
| RT-05 | K1 | Bật lại wifi, bấm **Làm mới** | Băng vàng biến mất, dữ liệu mới | |

## 8. Sổ cái (SC)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| SC-01 | MT | Trang Sổ cái (đang chọn LÔ-T) | Mặc định nút "Lô đang chọn (...)" sáng; khối mới nhất ở trên; mỗi khối có câu tiếng Việt và hash 10 ký tự | |
| SC-02 | MT | Rê chuột lên một khối | Ô "Hash khối trước" của khối đó cùng màu với ô "Hash" của khối ngay dưới | |
| SC-03 | MT | Bấm vào một dòng | Mở prev_hash, hash đầy đủ, nội dung gốc, recorded_at | |
| SC-04 | MT | Bấm **Tất cả** | Thấy khối của mọi lô và khối "Cấp vai trò" (người thực hiện "Hệ thống" ở khối đầu tiên) | |
| SC-05 | K1 | Trang Sổ cái, bấm **Tất cả lô của tôi** | Dòng "Khách hàng chỉ thấy các khối thuộc lô hàng của mình."; không có khối của lô K2, không có khối cấp vai trò | |

## 9. Kiểm tra toàn vẹn và giả lập gian lận (TV)

| Mã | Tài khoản | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| TV-01 | MT | Kiểm tra toàn vẹn > **Kiểm tra toàn vẹn chuỗi** | Khung "Máy chủ" và "Trình duyệt" đều "Hợp lệ"; lịch sử có thêm 1 dòng | |
| TV-02 | K1 | Bấm kiểm tra | Hai khung "Hợp lệ"; khung trình duyệt ghi "Chỉ các khối thuộc lô hàng của bạn..." | |
| TV-03 | CH | (Tài khoản chưa có vai trò) | Không vào được trang; chỉ thấy màn hình chờ | |
| TV-04 | AD | Công cụ trình diễn > **Chọn khối thanh toán gần nhất (số tiền ×10)** | Ô "Nội dung giả" có số tiền gấp 10 | |
| TV-05 | AD | **Giả lập gian lận** > xác nhận | "Đã sửa lén khối #... mà không tính lại hash..."; mục "Khối đang bị sửa" có 1 dòng | |
| TV-06 | AD, K1 | Cả hai bấm kiểm tra toàn vẹn | Cả máy chủ và trình duyệt: "Phát hiện sai lệch", "Khối N: nội dung đã bị sửa (hash không khớp)", đúng số khối vừa sửa | |
| TV-07 | AD | Sổ cái: xem khối vừa sửa | Câu tiếng Việt hiện số tiền giả (gấp 10) | |
| TV-08 | AD | Công cụ trình diễn > **Khôi phục** > xác nhận, rồi kiểm tra lại | "Đã khôi phục 1 khối..."; kiểm tra lại: cả hai "Hợp lệ" | |
| TV-09 | AD | (Chỉ trên `mto-dev`) Supabase Table Editor > `ledger_blocks`, sửa ô `content` một khối, rồi kiểm tra | Cả hai phía đỏ đúng khối đó. Nhớ sửa lại nguyên văn nội dung cũ sau khi test | |

## 10. Thử thao tác trái quy tắc (TT)

Trang Công cụ trình diễn, đăng nhập MT, chọn LÔ-T.

| Mã | Điều kiện | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| TT-01 | GD0 chưa khoá | Xem nút 1 | Nút khoá kèm "Cần khoá GD0 trước; lúc này đổi ngày kế hoạch vẫn hợp lệ nên sẽ sửa thật" | |
| TT-02 | GD0 đã khoá | **Thử: 1. Sửa ngày kế hoạch khi đã chốt** | "Máy chủ từ chối, đúng như mong đợi: Kế hoạch đã chốt ngày ..., không sửa được nữa..." | |
| TT-03 | Có giai đoạn đã khoá | **Thử: 2. Sửa ghi chú giai đoạn đã khoá** | "Máy chủ từ chối...: Giai đoạn GDx đã khoá, không sửa ghi chú được nữa..." | |
| TT-04 | Có phí của giai đoạn chưa khoá | **Thử: 3. Xác nhận thanh toán phí chưa đến hạn** | "Máy chủ từ chối...: Khoản phí "..." chưa đến hạn: giai đoạn GDx chưa khoá." | |
| TT-05 | Có giai đoạn thiếu chứng từ | **Thử: 4. Báo hoàn thành khi thiếu chứng từ** | "Máy chủ từ chối...: ... còn thiếu chứng từ ..." (hoặc "Cần khoá GDx trước...") | |
| TT-06 | Đăng nhập AD | Bấm một nút thử | "Máy chủ từ chối...: Bạn không có quyền làm thao tác này. Chỉ nhân viên MTO mới được làm." | |
| TT-07 | Sau các lần thử | Xem lại Tiến độ, Chi phí, Sổ cái | Dữ liệu không đổi gì; sổ cái không có khối mới | |

## 11. Giao diện (GD)

| Mã | Các bước | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- |
| GD-01 | Bấm nút mặt trời, mặt trăng ở thanh trên nhiều lần | Đổi vòng: sáng, tối, theo hệ thống; chữ, bảng, hộp thoại, thông báo đều đọc rõ ở cả hai chế độ | |
| GD-02 | Chọn giao diện tối, F5 | Vẫn tối, không chớp sáng khi tải | |
| GD-03 | Mở trên điện thoại (hoặc DevTools chế độ điện thoại) | Menu thu vào nút ba gạch; ngăn kéo mở, chọn trang thì tự đóng; bảng cuộn ngang, không tràn trang | |
| GD-04 | Xem các ngày, số tiền | Ngày dd/mm/yyyy; VND như 49.150.263; USD như 2.568,59 | |
| GD-05 | Mở `/khong-co-trang-nay` | "Không tìm thấy trang" | |
| GD-06 | Trên link Vercel, đứng ở `/progress` bấm F5 | Vẫn mở đúng trang Tiến độ | |
| GD-07 | Tài khoản khách hàng mới, chưa có lô | Tổng quan: "Bạn chưa có lô hàng nào. Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn." | |
| GD-08 | Trang Chứng từ khi chưa chọn lô | "Chưa chọn lô hàng" kèm các nút chọn nhanh mã lô | |
| GD-09 | Mọi hộp thoại xác nhận | Hiện trong trang; không có hộp thoại xám của trình duyệt | |

## 12. Kết thúc: đối chiếu sổ cái bằng SQL (tuỳ chọn)

Trong Supabase SQL Editor:

```sql
select seq, event_type, entity, actor_email from ledger_blocks order by seq desc limit 30;
```

Đọc từ dưới lên, các khối phải khớp đúng thứ tự những gì nhóm vừa làm: tạo lô, tải chứng từ, báo hoàn thành, từ chối, xác nhận, thanh toán, điều chỉnh. Các lần "Thử thao tác trái quy tắc" và "Kiểm tra toàn vẹn" **không** sinh khối nào.

## Tổng kết

| Nhóm | Số kịch bản | Đạt | Không đạt | Người test |
| --- | --- | --- | --- | --- |
| TK Tài khoản | 13 | | | |
| PQ Phân quyền | 7 | | | |
| LH Lô hàng | 21 | | | |
| CT Chứng từ | 15 | | | |
| TD Tiến độ | 20 | | | |
| CP Chi phí | 8 | | | |
| RT Thời gian thực | 5 | | | |
| SC Sổ cái | 5 | | | |
| TV Toàn vẹn | 9 | | | |
| TT Trái quy tắc | 7 | | | |
| GD Giao diện | 9 | | | |
| **Tổng** | **119** | | | |
