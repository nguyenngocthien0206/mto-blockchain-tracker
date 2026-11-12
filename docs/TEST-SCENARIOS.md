# Kịch bản test chi tiết: từ tạo tài khoản đến lô hàng giao xong

Tài liệu này dẫn cả nhóm đi trọn đời một lô hàng trên app thật, từng bước một, có sẵn giá trị cho mọi ô. Các kịch bản nối tiếp nhau: làm KB1 xong mới sang KB2, cứ thế đến cuối. Làm hết mất khoảng 2 đến 3 tiếng nếu 2 người cùng ngồi.

**Cách đọc:**
- **Chữ đậm** là tên nút, tên ô, tên mục đúng như trên màn hình.
- `Chữ trong khung` là giá trị gõ vào ô.
- **Phải thấy:** là kết quả đúng. Thấy khác thì dừng lại, chụp màn hình, ghi số kịch bản và số bước (ví dụ "KB6 bước 4"), kèm nguyên văn thông báo.
- 🅼 là làm ở cửa sổ MTO, 🅺 là cửa sổ khách hàng JINYU, 🅰 là cửa sổ quản trị viên, 🅺² là cửa sổ khách hàng thứ hai.

**Số liệu:** lấy từ bộ chứng từ thật của lô B/L A56FX30735 (`docs/sample-shipment-A56FX30735.json`). Chỗ ghi *(nhóm tự đặt)* là số giả định, không có trên chứng từ; nhóm có thể đổi, nhưng nhớ đổi luôn các con số tổng ở phần "Phải thấy".

---

## Chuẩn bị chung

**Tài khoản test.** Dùng Gmail của một người với dấu `+` để tạo nhiều tài khoản mà thư vẫn về một hộp (thay `tenban` bằng tên Gmail thật):

| Ký hiệu | Họ tên | Công ty | Email | Mật khẩu | Vai trò sẽ cấp |
| --- | --- | --- | --- | --- | --- |
| 🅰 | `Admin Nhóm` | `Công ty MTO Logistics` | `tenban+admin@gmail.com` | `Test@12345` | Quản trị viên (tự động) |
| 🅼 | `Nhân viên MTO 1` | `Công ty MTO Logistics` | `tenban+mto@gmail.com` | `Test@12345` | Nhân viên MTO |
| 🅺 | `Khách JINYU` | `JINYU (VIETNAM) TIRE CO., LTD` | `tenban+jinyu@gmail.com` | `Test@12345` | Khách hàng |
| 🅺² | `Khách Thứ Hai` | `Công ty TNHH Thử Nghiệm` | `tenban+khach2@gmail.com` | `Test@12345` | Khách hàng |
| (chờ) | `Người Chờ Duyệt` | `Công ty TNHH Thử Nghiệm` | `tenban+cho@gmail.com` | `Test@12345` | để trống |

**Trình duyệt.** Cùng một trình duyệt thì các tab dùng chung phiên đăng nhập, nên cần cửa sổ riêng:
- 🅰: Chrome ẩn danh.
- 🅼: Chrome thường.
- 🅺: Edge.
- 🅺²: Firefox, hoặc một hồ sơ Chrome khác.

Đặt 🅼 và 🅺 cạnh nhau trên màn hình để thấy máy kia tự cập nhật.

**File chứng từ.** Để trong một thư mục, đúng tên như bộ ảnh của nhóm:

| Mã | File |
| --- | --- |
| CT01 đến CT04 | `1.1 PURCHASE CONTRACT.png`, `1.2 PURCHASE CONTRACT.png`, `1.3 PURCHASE CONTRACT.png`, `1.4 PURCHASE CONTRACT.png` |
| CT05, CT06 | `2.1 COMMERCIAL INVOICE - PACKING LIST.png`, `2.2 COMMERCIAL INVOICE - PACKING LIST.png` |
| CT07, CT08 | `3.1 BillOfLading.png`, `3.2 BillOfLading.png` |
| CT09 | `7 Invoice Ship.png` |
| CT10 đến CT12 | `4.1 Arrival Notice.png`, `4.2 Arrival Notice.png`, `4.3 Arrival Notice.png` |
| CT13 đến CT15 | `6.1 Tờ khai HQ.png`, `6.2 Tờ khai HQ.png`, `6.3 Tờ khai HQ.png` |
| CT16 | `Lệnh Giao Hàng.png` |
| Biên bản GD5 | file biên bản giao nhận nhóm tự soạn, đặt tên `Bien ban giao nhan.pdf` *(nhóm tự soạn)* |
| Để thử lỗi | 1 file `.docx` bất kỳ, 1 file ảnh hoặc pdf lớn hơn 10 MB |

**Ô ngày.** Ô ngày theo ngôn ngữ trình duyệt. Nếu thấy dạng `mm/dd/yyyy`, bấm biểu tượng lịch để chọn ngày cho khỏi nhầm tháng và ngày.

---

## KB1. Tạo tài khoản và cấp vai trò

**Điều kiện:** dự án Supabase mới, chưa ai đăng ký. Nếu dự án đã có admin thì bỏ qua bước 1 đến 3 và dùng admin hiện có.

1. 🅰 Mở link app. **Phải thấy:** trang có 2 tab **Đăng nhập** và **Đăng ký**.
2. 🅰 Chọn tab **Đăng ký**, bấm **Đăng ký** khi chưa điền gì.
   **Phải thấy:** lỗi đỏ dưới từng ô: "Cần nhập họ tên.", "Cần nhập tên công ty.", "Email không hợp lệ.", "Mật khẩu cần ít nhất 6 ký tự."
3. 🅰 Điền dòng 🅰 của bảng tài khoản: **Họ tên**, **Công ty**, **Email**, **Mật khẩu**, **Nhập lại mật khẩu** (`Test@12345`). Bấm **Đăng ký**.
   **Phải thấy:**
   - Vào thẳng app, góc phải có tên "Admin Nhóm" và nhãn tím **Quản trị viên**.
   - Menu trái có 5 mục chính, nhóm **Sổ cái** và nhóm **Quản trị** (Quản lý tài khoản, Công cụ trình diễn).
4. 🅼 Đăng ký dòng 🅼. Thử trước: ô **Nhập lại mật khẩu** gõ `Test@1234` (thiếu một số), bấm Đăng ký. **Phải thấy** "Hai lần nhập mật khẩu không khớp." Sửa cho đúng, bấm **Đăng ký**.
   **Phải thấy:** màn hình đồng hồ cát "Tài khoản đang chờ quản trị viên cấp quyền", có email `tenban+mto@gmail.com`, không có menu.
5. 🅺 Đăng ký dòng 🅺. 🅺² Đăng ký dòng 🅺². Ở một cửa sổ bất kỳ (đăng xuất trước nếu cần), đăng ký thêm dòng "(chờ)". **Phải thấy:** cả 3 đều ở màn hình chờ.
6. 🅺 Đăng xuất, rồi đăng ký lại bằng chính email `tenban+jinyu@gmail.com`. **Phải thấy:** "Email này đã được đăng ký. Hãy đăng nhập." Chuyển sang tab **Đăng nhập** và đăng nhập lại cho đúng.
7. 🅰 Menu **Quản lý tài khoản**. **Phải thấy:**
   - Mô tả "5 tài khoản, 4 đang chờ cấp quyền."
   - 4 người chờ nằm trên cùng, nền vàng, người đăng ký sau đứng trước.
   - Dòng của 🅰 có chữ "(bạn)". Ô vai trò của 🅰 bị khoá, kèm dòng "Bạn là quản trị viên duy nhất nên không tự hạ quyền được".
8. 🅰 Dòng `tenban+mto@...`, ô vai trò chọn **Nhân viên MTO**. Trong hộp thoại "Đổi vai trò", bấm **Huỷ**. **Phải thấy:** ô quay về "Chờ cấp quyền".
9. 🅰 Chọn lại **Nhân viên MTO**, bấm **Đổi vai trò**. **Phải thấy:** khung xanh "Đã đổi vai trò của Nhân viên MTO 1 thành "Nhân viên MTO"."
10. 🅰 Cấp **Khách hàng** cho `tenban+jinyu@...` và `tenban+khach2@...`. Để nguyên `tenban+cho@...` ở "Chờ cấp quyền".
11. 🅼, 🅺, 🅺² Bấm **Kiểm tra lại**, hoặc chuyển tab rồi quay lại.
    **Phải thấy:**
    - 🅼: nhãn xanh dương "Nhân viên MTO"; menu có "Công cụ trình diễn", không có "Quản lý tài khoản".
    - 🅺 và 🅺²: nhãn xanh lá "Khách hàng"; menu chỉ có Tổng quan, Lô hàng, Chứng từ, Tiến độ, Chi phí, Sổ cái, Kiểm tra toàn vẹn.
12. 🅺 Mở Tổng quan. **Phải thấy:** "Bạn chưa có lô hàng nào. Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn."
13. 🅼 Mở Tổng quan. **Phải thấy:** nút lớn **Tạo lô hàng đầu tiên**.

---

## KB2. Tạo lô hàng mẫu A56FX30735 đầy đủ

**Người làm:** 🅼. Lô này là **lô mẫu**: tạo một lần, về sau chỉ nhân bản ra để chạy, không chạy tiến độ trên chính nó.

### Bước 1 của form: Thông tin chung

1. 🅼 Bấm **Tạo lô hàng đầu tiên** (hoặc Lô hàng > **Tạo lô hàng mới**). **Phải thấy:** thanh bước 1 Thông tin chung, 2 Container, 3 Kế hoạch giai đoạn, 4 Biểu phí, 5 Xem lại.
2. Bấm **Tiếp** khi chưa điền gì. **Phải thấy:** "Cần chọn khách hàng.", "Cần nhập cảng xếp hàng.", "Cần nhập nơi giao cuối.", "Cần nhập mô tả hàng hoá."
3. Điền nhóm **Đối tác**, **Hành trình**, **Hàng hoá**:

   | Ô | Giá trị |
   | --- | --- |
   | Khách hàng | chọn dòng `JINYU (VIETNAM) TIRE CO., LTD - Khách JINYU - tenban+jinyu@gmail.com` |
   | Shipper | `SHANDONG JINYU RUBBER TECHNOLOGY CO., LTD` |
   | Consignee | `JINYU (VIETNAM) TIRE CO., LTD` |
   | Địa chỉ giao hàng | `Lô 09-2, đường N8, KCN Phước Đông, xã Hưng Thuận, tỉnh Tây Ninh` |
   | Cảng xếp hàng | `Shanghai, China` |
   | Cảng dỡ hàng | `Cát Lái, TP. Hồ Chí Minh` |
   | Nơi giao cuối | `Nhà máy JINYU, KCN Phước Đông, Tây Ninh` |
   | Phương thức vận tải | bấm **Đường biển** và **Đường bộ** (hai nút chuyển xanh) |
   | Điều kiện giao hàng | `FOB Shanghai` |
   | Mô tả hàng hoá | `Kết cấu thép, khung đỡ thiết bị (cấu kiện tiền chế, 392 m2) dùng trong nhà xưởng sản xuất lốp xe` |
   | Số kiện | `12` |
   | Trọng lượng (kg) | `44635` |
   | Thể tích (CBM) | `225.37` |

4. Thử bấm F5. **Phải thấy:** dòng xanh "Đang dùng bản nháp lưu lúc ...", mọi ô vừa điền vẫn còn.
5. Mở nhóm **Thông tin vận hành (không bắt buộc)**:

   | Ô | Giá trị |
   | --- | --- |
   | Số B/L hoặc booking | `A56FX30735` |
   | Hãng vận chuyển | `Interasia Lines (tàu WAN HAI 296)` |
   | Tàu và chuyến | `WAN HAI 296 / S049` |
   | ETA (ngày dự kiến đến cảng dỡ) | để trống (sẽ cập nhật từ Arrival Notice ở GD2) |
   | Mã HS | `73089020` |
   | Số hợp đồng | `JYVN-2024(02)-02-79` |
   | Số invoice | `JYVN-2024(02)-02-79-3` |
   | Số tờ khai hải quan | để trống (sẽ cập nhật từ tờ khai ở GD3) |
   | Ghi chú lô hàng | `Lô nhập khẩu kết cấu thép, vận chuyển bảo thuế về KCN Phước Đông` |

6. Trong **Thông tin bổ sung**, bấm **Thêm dòng** 10 lần, điền **Tên dòng** và **Giá trị**:

   | Tên dòng | Giá trị |
   | --- | --- |
   | `Trọng lượng tịnh` | `39.811 kg` |
   | `Trị giá invoice` | `130.539 USD` |
   | `Đơn vị giao nhận đường biển` | `Realogistics International (Qingdao) Co., Ltd` |
   | `Trị giá tính thuế` | `3.476.104.712,85 VND` |
   | `Tỷ giá tính thuế` | `26.115` |
   | `Loại hình` | `E13` |
   | `Chi cục hải quan` | `Hải quan KCN Trảng Bàng (PDONGTBTN)` |
   | `Thuế nhập khẩu` | `Không chịu thuế (XNK32)` |
   | `VAT` | `Không chịu thuế (VK130)` |
   | `Nơi vận chuyển bảo thuế` | `45F2CF2` |

   Thử thêm một dòng thứ 11, chỉ điền **Giá trị** `abc` mà bỏ trống tên, bấm **Tiếp**. **Phải thấy:** "Cần nhập tên dòng." Bấm nút thùng rác của dòng đó để xoá.
7. Bấm **Tiếp**.

### Bước 2: Container

8. Bấm **Thêm container** 5 lần, điền (cột Loại cả 5 dòng là `40SD96`):

   | Số container | Loại | Số seal | Số kiện | Trọng lượng (kg) | Thể tích (CBM) |
   | --- | --- | --- | --- | --- | --- |
   | `BHCU4999983` | `40SD96` | `IAAH919873` | `2` | `12270` | `51.18` |
   | `IAAU1016794` | `40SD96` | `IAAH919877` | `2` | `9535` | `40.6` |
   | `IAAU1756260` | `40SD96` | `IAAH919851` | `2` | `11810` | `45.94` |
   | `IAAU1909708` | `40SD96` | `IAAH919853` | `2` | `5800` | `49.83` |
   | `TCKU6026770` | `40SD96` | `IAAH919878` | `4` | `5220` | `37.82` |

9. Thử thêm container thứ 6 với số `bhcu4999983` (chữ thường), bấm **Tiếp**. **Phải thấy:** "Số container bị trùng." Bấm **Xoá container 6**, rồi bấm **Tiếp**.

### Bước 3: Kế hoạch giai đoạn

10. **Phải thấy:** 6 giai đoạn điền sẵn, GD0 đến GD5, mỗi giai đoạn đã chọn sẵn chứng từ bắt buộc. Thẻ GD0 không có nút lên, xuống, xoá.
11. Sửa tên, ngày, mô tả cho khớp lô thật. **Giữ nguyên** chứng từ bắt buộc:

    | Mã | Tên giai đoạn | Ngày kế hoạch | Mô tả | Chứng từ bắt buộc (đã chọn sẵn) |
    | --- | --- | --- | --- | --- |
    | GD0 | `Chốt kế hoạch vận chuyển` | `07/11/2025` | `MTO và khách hàng thống nhất lịch trình, các giai đoạn và biểu phí. Sau khi khoá, kế hoạch và biểu phí không sửa được nữa.` | Commercial Invoice, Packing List |
    | GD1 | `Hàng xếp lên tàu tại Shanghai` | `07/11/2025` | `Hàng lên tàu WAN HAI 296 / S049, hãng tàu phát hành B/L.` | Bill of Lading |
    | GD2 | `Hàng đến cảng Cát Lái` | `14/11/2025` | `Tàu cập cảng, hãng tàu gửi Arrival Notice và bảng local charges.` | Arrival Notice |
    | GD3 | `Thông quan nhập khẩu` | `15/11/2025` *(nhóm tự đặt)* | `Mở tờ khai, nhận kết quả phân luồng và thông quan tại Hải quan KCN Trảng Bàng.` | Tờ khai hải quan |
    | GD4 | `Lấy lệnh giao hàng (D/O)` | `15/11/2025` *(nhóm tự đặt)* | `Thanh toán local charges, nhận D/O và mã nhận container.` | Delivery Order |
    | GD5 | `Giao hàng tại nhà máy Tây Ninh` | `17/11/2025` *(nhóm tự đặt)* | `Vận chuyển bảo thuế 5 container từ Cát Lái về KCN Phước Đông, hai bên ký biên bản giao nhận.` | Biên bản giao nhận |

12. Thử lỗi ngày: đổi ngày GD3 thành `13/11/2025`, bấm **Tiếp**. **Phải thấy:** dưới ô ngày GD3 "Sớm hơn GD2 (14/11/2025). Ngày kế hoạch không được giảm." Sửa lại thành `15/11/2025`.
    Lưu ý: GD0 và GD1 cùng ngày 07/11, GD3 và GD4 cùng ngày 15/11 là **hợp lệ**, không được báo lỗi.
13. Bấm **Tiếp**.

### Bước 4: Biểu phí

14. Bấm **Thêm khoản phí** 10 lần, điền (cột Ghi chú để trống):

    | Giai đoạn | Tên khoản phí | Đơn vị thu | Số tiền | Tiền tệ |
    | --- | --- | --- | --- | --- |
    | GD1 | `Cước biển (485 USD x 5 cont 40HQ)` | `Realogistics (Qingdao)` | `2425` | USD |
    | GD1 | `Phí bảo hiểm hàng hoá` | `Realogistics (Qingdao)` | `143.59` | USD |
    | GD2 | `THC (5.538.500 x 5 cont)` | `Interasia Lines Vietnam` | `27692500` | VND |
    | GD2 | `DOC (phí chứng từ)` | `Interasia Lines Vietnam` | `1097250` | VND |
    | GD2 | `CEIW (266.000 x 5 cont)` | `Interasia Lines Vietnam` | `1330000` | VND |
    | GD2 | `CIC (2.914.600 x 5 cont)` | `Interasia Lines Vietnam` | `14573000` | VND |
    | GD2 | `MNR (400.000 x 5 cont)` | `Interasia Lines Vietnam` | `2000000` | VND |
    | GD2 | `VAT trên local charges` | `Interasia Lines Vietnam` | `2457513` | VND |
    | GD3 | `Phí dịch vụ khai hải quan` | `Công ty MTO` | **để trống** | VND |
    | GD5 | `Phí vận chuyển nội địa Cát Lái - Tây Ninh (5 cont)` | `Công ty MTO` | **để trống** | VND |

    **Phải thấy:**
    - Ô Giai đoạn có GD0 nhưng **không chọn được** (phí không gắn vào GD0).
    - Hai khoản để trống có chữ vàng "Chưa có số tiền, cần điền trước khi chốt kế hoạch".
    - Đầu trang có khung vàng "Còn 2 khoản phí chưa có số tiền...".
15. Thử xoá giai đoạn đang có phí: bấm **Quay lại** về bước 3, bấm **Xoá GD2**. **Phải thấy:** khung đỏ "Giai đoạn GD2 đang có 6 khoản phí, hãy chuyển hoặc xoá phí trước." Bấm **Tiếp** sang bước 4, rồi **Tiếp** sang Xem lại.

### Bước 5: Xem lại và Lưu

16. **Phải thấy** ở trang Xem lại:
    - Thông tin chung: Tuyến "Shanghai, China → Nhà máy JINYU, KCN Phước Đông, Tây Ninh", Phương thức "Đường biển, Đường bộ".
    - "Container (5)".
    - "Kế hoạch (6 giai đoạn)", mỗi dòng có ngày và "cần ..." chứng từ.
    - "Biểu phí (10 khoản)": cước biển "2.425,00 USD", bảo hiểm "143,59 USD", hai khoản cuối "chưa có số tiền" màu vàng.
17. Bấm **Lưu lô hàng**. **Phải thấy:**
    - Sang trang chi tiết, khung xanh "Đã tạo lô hàng. Lô đang ở trạng thái "Đang lập kế hoạch"."
    - Mã dạng `LH-YYMM-NNN`, với YYMM là năm và tháng hiện tại (giờ Việt Nam); NNN bắt đầu từ 001 nếu đây là lô đầu tiên trong tháng. Nhãn "Đang lập kế hoạch".
18. Kiểm tra trang chi tiết:
    - Thanh tiến trình 6 đoạn xám.
    - **Thông tin lô hàng** đủ các nhóm. Mục Thông tin bổ sung có 10 dòng.
    - **Container (5)**: cột Loại ghi "40' HC (40SD96)".
    - **Biểu phí (10)**: dòng "Tổng USD" 2.568,59 USD, "Tổng VND" 49.150.263 VND, cảnh báo "Còn 2 khoản phí chưa có số tiền...".
19. Vào Lô hàng > **Tạo lô hàng mới**. **Phải thấy:** form trống, **không** còn dòng "Đang dùng bản nháp" (nháp đã xoá khi lưu). Bấm **Huỷ** > **Huỷ và xoá nháp**.

---

## KB3. Sửa kế hoạch trước khi chốt

**Người làm:** 🅼 trên **lô mẫu** vừa tạo. Mục tiêu: thử mọi thao tác sửa khi GD0 còn "Chưa thực hiện", rồi trả lô mẫu về đúng như KB2.

1. Mục **Biểu phí**, dòng "Phí dịch vụ khai hải quan", bấm bút chì **Sửa phí**. Điền **Số tiền** `2000000` *(nhóm tự đặt)*, bấm **Lưu**. Làm tương tự với "Phí vận chuyển nội địa Cát Lái - Tây Ninh (5 cont)": `15000000` *(nhóm tự đặt)*.
   **Phải thấy:** cảnh báo vàng biến mất; "Tổng VND" thành **66.150.263 VND**.
2. Mục **Kế hoạch giai đoạn**, bấm **Thêm giai đoạn**: **Tên giai đoạn** `Kiểm hoá (thử)`, **Ngày kế hoạch** `17/11/2025`, bấm **Lưu**. **Phải thấy:** giai đoạn mới mang mã GD6.
3. Bấm **Đưa GD6 lên** một lần. **Phải thấy:** "Kiểm hoá (thử)" thành GD5, giao hàng thành GD6, các mã được đánh lại.
4. Bấm **Xoá GD5** (Kiểm hoá) > **Xoá giai đoạn**. **Phải thấy:** còn 6 giai đoạn, giao hàng về lại GD5.
5. Thử đổi ngày GD2 thành `20/11/2025` (bút chì **Sửa GD2**, **Lưu**). **Phải thấy:** báo lỗi ngày giảm (vì GD3 ngày 15/11). Bấm **Huỷ**.
6. Mục **Container**, bấm **Thêm container**: Số `TEST0000001`, bấm **Lưu**. Bấm thùng rác **Xoá container TEST0000001** > **Xoá container**. **Phải thấy:** về lại 5 container.
7. Mục **Thông tin lô hàng** > **Sửa thông tin**, đổi **Ghi chú lô hàng** thêm chữ ` (đã kiểm tra)`, bấm **Lưu**. **Phải thấy:** "Đã lưu thông tin lô hàng." Bấm **Sửa thông tin** lần nữa, không đổi gì, bấm **Lưu**. **Phải thấy:** "Không có thay đổi nào."
8. Menu **Sổ cái**. **Phải thấy:** các khối mới nhất: "Sửa thông tin lô hàng", "Xoá container", "Lưu container", "Xoá giai đoạn", "Đổi thứ tự giai đoạn", "Lưu giai đoạn", "Lưu khoản phí"... Mỗi khối có câu tiếng Việt, ví dụ "Sửa phí "Phí dịch vụ khai hải quan" (GD3): chưa có số tiền → 2.000.000 VND".

---

## KB4. Nhân bản lô để chạy tiến độ

**Người làm:** 🅼. Từ đây chạy trên bản nhân bản, gọi là **LÔ-1**. Lô mẫu giữ sạch để lần sau nhân bản tiếp.

1. Menu **Lô hàng**, dòng lô mẫu, bấm **Nhân bản**.
2. Hộp thoại "Nhân bản LH-...": **Khách hàng của lô mới** chọn khách JINYU, bấm **Nhân bản**.
3. **Phải thấy:**
   - Trang chi tiết lô mới, khung xanh "Đã nhân bản từ LH-...001. Lô mới đang lập kế hoạch."
   - Mã LÔ-1 tăng thêm 1 (ví dụ `LH-YYMM-002`). Đủ 5 container, 6 giai đoạn, 10 khoản phí, tổng VND **66.150.263**.
   - Chưa có chứng từ nào.
4. 🅼 và 🅺: chọn LÔ-1 ở ô **Lô hàng đang xem** trên thanh trên cùng. 🅺 bấm F5 trước nếu chưa thấy lô.
5. 🅺 Mở Tổng quan. **Phải thấy:**
   - Khối thông tin của LÔ-1: Số B/L A56FX30735, Khách hàng JINYU, Giai đoạn đang chạy "GD0 Chốt kế hoạch vận chuyển", Giai đoạn đã khoá 0/6, Ngày giao dự kiến 17/11/2025.
   - Phí VND "0 VND / 66.150.263 VND", phí USD "0,00 USD / 2.568,59 USD".

---

## KB5. GD0: chứng từ thương mại, báo hoàn thành, khoá kế hoạch

**Bố trí:** 🅼 ở trang **Chứng từ**, 🅺 ở trang **Tiến độ**, cùng LÔ-1.

1. 🅼 Khung **GD0 Chốt kế hoạch vận chuyển**. **Phải thấy:** "Chứng từ cần có" có 2 nhãn **đỏ** (Commercial Invoice, Packing List); dòng "Chưa có chứng từ nào cho giai đoạn này."
2. 🅼 Bấm **Tải chứng từ lên** (CT05):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Commercial Invoice (đã chọn sẵn) |
   | Tên chứng từ | `Commercial Invoice` (tự điền) |
   | Đơn vị phát hành | `Shandong Jinyu` |
   | Ngày phát hành | `01/11/2025` |
   | Ghi chú | `JYVN-2024(02)-02-79-3: 1 set, 130.539 USD FOB Shanghai.` |
   | Chọn file... | `2.1 COMMERCIAL INVOICE - PACKING LIST.png` |
   | Cập nhật thông tin lô hàng từ chứng từ này | tick thử để xem: ô **Số invoice** đã điền sẵn `JYVN-2024(02)-02-79-3`. Bỏ tick |

   Bấm **Tải lên**. **Phải thấy:**
   - Trong hộp thoại lần lượt "Đang kiểm tra quyền...", "Đang tính hash trang 1/1...", "Đang tải trang 1/1 lên...", "Đang ghi chứng từ vào sổ cái...".
   - Khung xanh "Đã tải lên "Commercial Invoice" (1 trang) cho GD0.", nhãn Commercial Invoice **xanh**.
   - 🅺: góc dưới hiện "tenban+mto@gmail.com vừa tải chứng từ LH-... GD0"; thẻ GD0 tự hiện "Commercial Invoice: Commercial Invoice (1 trang)".
3. 🅼 Thử lỗi: **Tải chứng từ lên** ở GD0, **Chọn file...**, đổi bộ lọc sang "All files", chọn file `.docx`, bấm **Tải lên**. **Phải thấy:** ""tên file.docx": chỉ nhận file jpg, png hoặc pdf." Làm lại với file lớn hơn 10 MB. **Phải thấy:** ""...": lớn hơn 10 MB." Bấm **Huỷ**.
4. 🅺 Sang trang **Chứng từ**, khung GD0 > **Tải chứng từ lên**. Mở ô **Loại chứng từ**. **Phải thấy:** chỉ có 5 loại (Hợp đồng mua bán, Commercial Invoice, Packing List, Biên bản giao nhận, Khác); không có mục "Cập nhật thông tin lô hàng".
5. 🅺 Tải Packing List (CT06):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Packing List (đã chọn sẵn) |
   | Tên chứng từ | `Packing List` |
   | Đơn vị phát hành | `Shandong Jinyu` |
   | Ngày phát hành | `01/11/2025` |
   | Ghi chú | `N.W 39.811 kg, G.W 44.635 kg, 12 kiện, 225,37 CBM.` |
   | Chọn file... | `2.2 COMMERCIAL INVOICE - PACKING LIST.png` |

   **Phải thấy:** cả 2 nhãn xanh. 🅼 tự cập nhật và có thông báo "tenban+jinyu@gmail.com vừa tải chứng từ...".
6. 🅺 Tải hợp đồng mua bán gồm 4 trang (CT01 đến CT04):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Hợp đồng mua bán |
   | Tên chứng từ | `Purchase Contract JYVN-2024(02)-02-79` |
   | Đơn vị phát hành | `Shandong Jinyu / Jinyu Vietnam` |
   | Ngày phát hành | `09/11/2024` |
   | Ghi chú | `Ký 09/11/2024. Tổng giá trị hợp đồng 3.901.945 USD, 14 hạng mục; lô này là một phần. FOB cảng chính Trung Quốc, đích Cát Lái; giao trước 15/01/2026. T/T: 15% sau khi ký phụ lục, phần còn lại trong 3 tháng.` |
   | Chọn file... | chọn cả 4 file `1.1` đến `1.4` một lần (giữ Ctrl) |

   Trước khi tải, thử sắp trang:
   1. Kéo dòng `1.4` lên đầu. **Phải thấy** số trang đánh lại: `1.4` thành "Trang 1".
   2. Ở dòng `1.4`, bấm nút mũi tên xuống liên tục (tên nút đổi theo vị trí: "Đưa trang 1 xuống", rồi "Đưa trang 2 xuống"...) cho tới khi `1.4` về cuối.
   3. Kiểm tra thứ tự cuối cùng là `1.1`, `1.2`, `1.3`, `1.4`.

   Bấm **Tải lên**. **Phải thấy:** "(4 trang)"; cột Người tải lên ghi "Khách JINYU / Khách hàng".
7. 🅼 Dòng Purchase Contract > **Xem**.
   **Phải thấy:** "Trang 1/4". Bấm **Trang sau** đến "Trang 4/4", bấm **Mở trong tab mới** (tab mới mở đúng ảnh). Đóng hộp thoại.
8. 🅺 Dòng Purchase Contract > **Kiểm tra file**. **Phải thấy:** khung xanh "Khớp: 4/4 trang khớp với hash trong sổ cái."
9. 🅼 Sang trang **Tiến độ**, thẻ GD0. **Phải thấy:**
   - Không còn dòng đỏ "Còn thiếu".
   - Thẻ GD1 có nút **Báo hoàn thành** bị khoá, kèm "Cần khoá GD0 trước".
10. 🅼 Thẻ GD0, bấm **Báo hoàn thành** khi chưa nhập ngày. **Phải thấy:** "Cần nhập ngày thực tế trước khi báo hoàn thành."
11. 🅼 Điền **Ngày thực tế** `07/11/2025`, **Ghi chú** `Hai bên chốt kế hoạch và biểu phí`, bấm **Báo hoàn thành**.
    **Phải thấy:**
    - "Đã báo hoàn thành, đang chờ khách hàng xác nhận."
    - Nhãn **cam** "Chờ KH xác nhận". Dòng "Báo hoàn thành: Nhân viên MTO 1, <ngày giờ hiện tại>".
12. 🅼 Kiểm tra lô đang bị đóng băng:
    - **Chứng từ**: khung GD0, nút tải bị khoá kèm "Đang chờ khách hàng xác nhận, không tải thêm chứng từ".
    - **Chứng từ**: khung GD1, bấm **Tải chứng từ lên**, ô Loại chọn Bill of Lading. Ô tick "Cập nhật thông tin lô hàng..." bị khoá kèm "GD0 đang chờ khách hàng xác nhận nên lô hàng tạm khoá". Bấm **Huỷ**.
    - **Lô hàng**, mở LÔ-1: nút **Sửa thông tin**, **Thêm container**, **Thêm giai đoạn**, **Thêm khoản phí** đều bị khoá, có ổ khoá kèm lý do.
13. 🅺 **Phải thấy** (không bấm F5): thông báo "tenban+mto@... vừa báo hoàn thành LH-... GD0"; thẻ GD0 tự chuyển cam; nút **Xác nhận và khoá**, **Từ chối** bật lên.
14. 🅺 Bấm **Xác nhận và khoá**. Hộp thoại "Xác nhận và khoá GD0?" ghi "Sau khi khoá, giai đoạn này không sửa được nữa...". Bấm **Xác nhận và khoá**.
    **Phải thấy:**
    - "Đã xác nhận và khoá giai đoạn." Nhãn **xanh có ổ khoá** "Đã khoá".
    - Dòng "Xác nhận và khoá: Khách JINYU, <giờ>". Ngày thực tế 07/11/2025 "Đúng kế hoạch". Có nút **Thêm điều chỉnh**.
15. 🅼 **Phải thấy:**
    - Thông báo "tenban+jinyu@... vừa xác nhận và khoá ...".
    - Đầu trang Tiến độ đổi sang **Đang vận chuyển**.
16. 🅼 Mở trang lô LÔ-1. **Phải thấy:**
    - Kế hoạch, Biểu phí có ổ khoá "Kế hoạch đã chốt ngày <hôm nay>". Đây là ngày bấm khoá, không phải 07/11/2025.
    - Bấm **Sửa thông tin**: ô Shipper, Consignee, Cảng... bị khoá, kèm "Thông tin chung: Kế hoạch đã chốt ngày ..."; ô Số B/L, ETA, Ghi chú vẫn sửa được. Bấm **Huỷ**.

---

## KB6. GD1: Bill of Lading, trễ 1 ngày, thanh toán cước biển

1. 🅼 Tiến độ > thẻ GD1: **Ngày thực tế** `08/11/2025`, **Ghi chú** `B/L A56FX30735, laden on board 08/11/2025`, bấm **Báo hoàn thành**.
   **Phải thấy:** khung đỏ "Giai đoạn GD1 còn thiếu chứng từ: Bill of Lading. Hãy tải lên trước khi báo hoàn thành."
2. 🅼 Chứng từ > khung GD1 > **Tải chứng từ lên** (CT07, CT08):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Bill of Lading (đã chọn sẵn) |
   | Tên chứng từ | `Bill of Lading A56FX30735` |
   | Đơn vị phát hành | `IAL International Shipping Agency (đại lý Interasia)` |
   | Ngày phát hành | `08/11/2025` |
   | Ghi chú | `Laden on board 08/11/2025; ghi FREIGHT COLLECT. Trang 2: danh sách đính kèm, mô tả hàng, HS 730890.` |
   | Chọn file... | `3.1 BillOfLading.png`, `3.2 BillOfLading.png` (đúng thứ tự 3.1 rồi 3.2) |
   | Cập nhật thông tin lô hàng từ chứng từ này | **tick**. Kiểm tra 3 ô điền sẵn: Số B/L hoặc booking `A56FX30735`, Tàu và chuyến `WAN HAI 296 / S049`, Hãng vận chuyển `Interasia Lines (tàu WAN HAI 296)`. Khớp B/L giấy thì để nguyên |

   Bấm **Tải lên**. **Phải thấy:** "(2 trang)". Vì không đổi ô nào nên sổ cái **không** có thêm khối "Sửa thông tin lô hàng".
3. 🅼 Cùng khung GD1, tải hoá đơn cước (CT09):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Hoá đơn cước |
   | Tên chứng từ | `Invoice cước biển và bảo hiểm` |
   | Đơn vị phát hành | `Realogistics International (Qingdao)` |
   | Ngày phát hành | `07/11/2025` |
   | Ghi chú | `2.425 USD cước + 143,59 USD bảo hiểm = 2.568,59 USD.` |
   | Chọn file... | `7 Invoice Ship.png` |

4. 🅼 Tiến độ > GD1, ngày và ghi chú vẫn còn (nếu mất thì điền lại như bước 1). Bấm **Báo hoàn thành**.
   **Phải thấy:** nhãn cam; dòng Ngày thực tế "08/11/2025 **Trễ 1 ngày**" (chữ đỏ).
5. 🅼 Khi GD1 đang chờ, mở trang lô > mục Container. **Phải thấy:** **Thêm container** bị khoá, kèm "Giai đoạn GD1 đang chờ khách hàng xác nhận".
6. 🅺 Thẻ GD1 > **Xác nhận và khoá** > xác nhận.
   **Phải thấy:** mục "Phí của giai đoạn" có "Cước biển (485 USD x 5 cont 40HQ) 2.425,00 USD **Đến hạn thanh toán**" và "Phí bảo hiểm hàng hoá 143,59 USD **Đến hạn thanh toán**".
7. 🅼 Menu **Chi phí**. **Phải thấy:**
   - Ô "Đến hạn chưa thanh toán" ghi **2**.
   - Các khoản GD2, GD3, GD5 "Đang khoá", nút **Xác nhận đã nhận tiền** bị khoá kèm "Chưa đến hạn: GDx chưa khoá".
8. 🅼 Dòng Cước biển > **Xác nhận đã nhận tiền**. Hộp thoại ghi "Xác nhận đã nhận **2.425,00 USD** cho khoản "Cước biển (485 USD x 5 cont 40HQ)" (Realogistics (Qingdao)). Thao tác được ghi vào sổ cái và không hoàn tác được." Bấm **Xác nhận đã nhận tiền**.
   **Phải thấy:**
   - "Đã xác nhận nhận 2.425,00 USD cho khoản "Cước biển...".".
   - Dòng chuyển **Đã thanh toán**, kèm "Nhân viên MTO 1, <giờ>".
   - Ô USD: Tổng 2.568,59, Đã trả 2.425,00, Còn lại 143,59.
9. 🅼 Xác nhận tiếp khoản bảo hiểm 143,59 USD. **Phải thấy:** USD "Còn lại 0,00".
10. 🅺 Trang Chi phí. **Phải thấy:** cùng các trạng thái, nhưng **không có** nút Xác nhận đã nhận tiền.

---

## KB7. GD2: Arrival Notice, khách từ chối, bổ sung rồi khoá

1. 🅼 Chứng từ > khung GD2 > **Tải chứng từ lên** (CT10):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Arrival Notice |
   | Tên chứng từ | `Arrival Notice (bản sửa ngày đến)` |
   | Đơn vị phát hành | `Interasia Lines Vietnam` |
   | Ngày phát hành | `12/11/2025` |
   | Ghi chú | `ETA 14/11/2025, trễ do Cát Lái kẹt cầu bến.` |
   | Chọn file... | `4.1 Arrival Notice.png` |
   | Cập nhật thông tin lô hàng từ chứng từ này | **tick**, ô **ETA (ngày dự kiến đến cảng dỡ)** đang trống, điền `14/11/2025` |

   **Phải thấy:**
   - 🅺 nhận 2 thông báo: "... vừa tải chứng từ ... GD2" và "... vừa sửa thông tin lô hàng LH-...".
   - Tổng quan và trang lô ghi ETA **14/11/2025**.
2. 🅼 Tiến độ > GD2: **Ngày thực tế** `14/11/2025`, **Ghi chú** `A/N gửi 12/11 báo dời ngày đến do Cát Lái kẹt cầu bến`, bấm **Báo hoàn thành**.
3. 🅺 Thẻ GD2 > **Từ chối**. Bấm **Từ chối** trong hộp thoại khi để trống. **Phải thấy:** "Cần nhập lý do từ chối." Điền **Lý do từ chối** `Thiếu bảng local charges`, bấm **Từ chối**.
   **Phải thấy:** "Đã từ chối, MTO sẽ sửa rồi báo lại."; nhãn về xám "Chưa thực hiện".
4. 🅼 **Phải thấy:**
   - Thông báo "... vừa từ chối LH-... GD2".
   - Thẻ GD2 có khung vàng "Khách hàng từ chối lần gần nhất (Khách JINYU, <giờ>): Thiếu bảng local charges".
   - Ô ngày 14/11/2025 và ghi chú **vẫn giữ nguyên**; dòng "Báo hoàn thành" về "chưa".
5. 🅼 Chứng từ > GD2, tải bảng local charges (CT11):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Arrival Notice |
   | Tên chứng từ | `Arrival Notice: bảng local charges` |
   | Đơn vị phát hành | `Interasia Lines Vietnam` |
   | Ngày phát hành | `12/11/2025` |
   | Ghi chú | `Tổng 49.150.263 VND.` |
   | Chọn file... | `4.2 Arrival Notice.png` |

6. 🅼 Tải trang tài khoản thanh toán (CT12): Loại **Arrival Notice**, Tên `Arrival Notice: tài khoản thanh toán`, Đơn vị `Interasia Lines Vietnam`, Ngày `12/11/2025`, Ghi chú để trống, file `4.3 Arrival Notice.png`.
7. 🅼 Tiến độ > GD2 > **Báo hoàn thành** (ngày vẫn 14/11/2025). 🅺 > **Xác nhận và khoá** > xác nhận.
   **Phải thấy:**
   - "14/11/2025 **Đúng kế hoạch**".
   - Khung vàng lý do từ chối biến mất (giai đoạn đã khoá); lịch sử từ chối vẫn có trong Sổ cái.
   - 6 khoản THC, DOC, CEIW, CIC, MNR, VAT đều "Đến hạn thanh toán".
8. 🅼 Chi phí > xác nhận lần lượt 6 khoản GD2. **Phải thấy:** ô VND Đã trả **49.150.263**, Còn lại **17.000.000** (hai khoản nhóm tự đặt).

---

## KB8. GD3: tờ khai hải quan 3 trang, sớm 1 ngày

1. 🅼 Chứng từ > khung GD3 > **Tải chứng từ lên** (CT13 đến CT15 thành **một** chứng từ 3 trang):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Tờ khai hải quan (đã chọn sẵn) |
   | Tên chứng từ | `Tờ khai hải quan 107707969130` |
   | Đơn vị phát hành | `Người khai hải quan (VNACCS)` |
   | Ngày phát hành | `14/11/2025` |
   | Ghi chú | `Đăng ký 14/11/2025 14:59:25, luồng xanh. Cấp phép 14/11/2025 14:59:25; vận chuyển bảo thuế về 45F2CF2. HS 73089020; trị giá tính thuế 3.476.104.712,85 VND; không chịu thuế.` |
   | Chọn file... | `6.1 Tờ khai HQ.png`, `6.2 Tờ khai HQ.png`, `6.3 Tờ khai HQ.png` |
   | Cập nhật thông tin lô hàng từ chứng từ này | **tick**: **Số tờ khai hải quan** đang trống, điền `107707969130`; **Mã HS** để nguyên `73089020` |

   **Phải thấy:** "(3 trang)"; trang lô có Số tờ khai hải quan 107707969130.
2. 🅼 Tiến độ > GD3: **Ngày thực tế** `14/11/2025`, **Ghi chú** `Tờ khai 107707969130, luồng xanh, cấp phép 14/11/2025 14:59:25`, **Báo hoàn thành**. 🅺 khoá.
   **Phải thấy:** "14/11/2025 **Sớm 1 ngày**" (chữ xanh). Phí dịch vụ khai hải quan "Đến hạn thanh toán".
3. 🅼 Chi phí > xác nhận "Phí dịch vụ khai hải quan" (2.000.000 VND).

---

## KB9. GD4: lệnh giao hàng

1. 🅼 Chứng từ > khung GD4 > **Tải chứng từ lên** (CT16):

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Delivery Order (đã chọn sẵn) |
   | Tên chứng từ | `Lệnh giao hàng (Delivery Order)` |
   | Đơn vị phát hành | `Interasia Lines Vietnam` |
   | Ngày phát hành | `14/11/2025` |
   | Ghi chú | `Mã nhận container AM36EARO, hạn lệnh 27/11/2025.` |
   | Chọn file... | `Lệnh Giao Hàng.png` |

2. 🅼 Tiến độ > GD4: **Ngày thực tế** `14/11/2025`, **Ghi chú** `D/O mã nhận container AM36EARO, hạn lệnh 27/11/2025`, **Báo hoàn thành**. 🅺 khoá.
   **Phải thấy:** "Sớm 1 ngày". GD4 không có khoản phí ("Không có khoản phí.").

---

## KB10. GD5: biên bản giao nhận, lô giao xong

1. 🅺 Chứng từ > khung GD5 > **Tải chứng từ lên**. Khách hàng được tải loại này:

   | Ô | Giá trị |
   | --- | --- |
   | Loại chứng từ | Biên bản giao nhận (đã chọn sẵn) |
   | Tên chứng từ | `Biên bản giao nhận 5 container` |
   | Đơn vị phát hành | `Công ty MTO Logistics / JINYU (VIETNAM) TIRE CO., LTD` *(nhóm tự soạn)* |
   | Ngày phát hành | `17/11/2025` *(nhóm tự đặt)* |
   | Ghi chú | `Hai bên ký nhận đủ 5 container tại KCN Phước Đông.` *(nhóm tự soạn)* |
   | Chọn file... | `Bien ban giao nhan.pdf` |

   **Phải thấy:** nhãn Biên bản giao nhận xanh; cột Người tải lên "Khách JINYU / Khách hàng".
2. 🅼 Tiến độ > GD5: **Ngày thực tế** `17/11/2025` *(nhóm tự đặt)*, **Ghi chú** `Giao đủ 5 container, hai bên ký biên bản`, **Báo hoàn thành**.
3. 🅺 GD5 > **Xác nhận và khoá** > xác nhận.
   **Phải thấy:**
   - 🅼 nhận thông báo "Lô LH-... đã chuyển sang "Đã giao hàng"".
   - Đầu trang Tiến độ: **Đã giao hàng**. Thanh tiến trình 6 đoạn xanh.
   - Tổng quan: "Giai đoạn đang chạy: Đã hoàn tất", 6/6.
4. 🅼 Chi phí > xác nhận "Phí vận chuyển nội địa Cát Lái - Tây Ninh (5 cont)" (15.000.000 VND).
   **Phải thấy:** VND Tổng 66.150.263, Đã trả 66.150.263, Còn lại 0; USD Còn lại 0,00; ô "Đến hạn chưa thanh toán" **0**.
5. 🅼 Mở trang lô > **Sửa thông tin**. **Phải thấy:** nút bị khoá, kèm "Lô hàng đã giao xong".

---

## KB11. Điều chỉnh sau khi đã khoá

Hai điều chỉnh dựa trên hai điểm còn lệch thật trong bộ chứng từ (mục `open_questions` của file mẫu).

1. 🅺 Tiến độ > thẻ GD1 (đã khoá) > **Thêm điều chỉnh**. Bấm **Thêm điều chỉnh** khi để trống. **Phải thấy:** "Cần nhập nội dung điều chỉnh.", "Cần nhập lý do điều chỉnh." Điền rồi bấm **Thêm điều chỉnh**:

   | Ô | Giá trị |
   | --- | --- |
   | Nội dung cũ (nếu có) | `B/L ghi FREIGHT COLLECT` |
   | Nội dung mới | `Arrival Notice và D/O ghi FREIGHT PREPAID; đề nghị MTO xác nhận điều kiện cước đúng` |
   | Lý do | `Chứng từ ghi điều kiện cước không thống nhất` |

   **Phải thấy:**
   - "Lịch sử điều chỉnh": giờ · **Khách hàng đề nghị (Khách JINYU)**.
   - "B/L ghi FREIGHT COLLECT" gạch ngang → nội dung mới; dòng "Lý do: ...".
2. 🅼 Thẻ GD2 > **Thêm điều chỉnh**:

   | Ô | Giá trị |
   | --- | --- |
   | Nội dung cũ (nếu có) | `VAT trên local charges 2.457.513 VND tính riêng` |
   | Nội dung mới | `Trang 2 Arrival Notice ghi các phí đã gồm VAT; giữ dòng VAT riêng theo trang 1, chờ hãng tàu xác nhận` |
   | Lý do | `Hai trang Arrival Notice ghi VAT khác nhau` |

   **Phải thấy:** dòng lịch sử ghi **MTO đề nghị**. 🅺 nhận thông báo "... vừa thêm điều chỉnh ...".

---

## KB12. Lô thứ hai cho khách khác: kiểm tra phạm vi nhìn thấy

1. 🅼 Lô hàng > dòng **lô mẫu** > **Nhân bản**. Ô **Khách hàng của lô mới** chọn `Công ty TNHH Thử Nghiệm`, bấm **Nhân bản**. Gọi lô này là **LÔ-2**.
2. 🅺² Bấm F5, mở Lô hàng. **Phải thấy:** chỉ có LÔ-2. Không thấy lô mẫu, không thấy LÔ-1.
3. 🅺 Mở Lô hàng. **Phải thấy:** lô mẫu và LÔ-1, **không** có LÔ-2.
4. 🅺 Gõ tìm `thu nghiem` trong ô tìm. **Phải thấy:** "Không có lô hàng khớp bộ lọc".
5. 🅼 Ô tìm gõ `thu nghiem` (không dấu). **Phải thấy:** ra LÔ-2. Ô lọc chọn **Đã giao hàng**: chỉ còn LÔ-1.
6. 🅺² Gõ thẳng `/accounts`, `/demo-tools`, `/shipments/new`. **Phải thấy:** cả 3 đều "Bạn không có quyền xem trang này".
7. 🅺² Trang Sổ cái, bấm **Tất cả lô của tôi**. **Phải thấy:** chỉ khối của LÔ-2; không có khối cấp vai trò, không có khối của LÔ-1.
8. Cửa sổ của `tenban+cho@...` (chưa cấp vai trò). **Phải thấy:** vẫn ở màn hình chờ; gõ đường dẫn nào cũng không vào được.

---

## KB13. Sổ cái, kiểm tra toàn vẹn, giả lập gian lận, thử trái quy tắc

1. 🅼 Chọn LÔ-1, menu **Sổ cái**. **Phải thấy:**
   - Nút "Lô đang chọn (LH-...)" đang sáng; khối mới nhất ở trên cùng.
   - Câu tiếng Việt, ví dụ "Xác nhận đã nhận 2.425,00 USD cho "Cước biển (485 USD x 5 cont 40HQ)" (GD1, Realogistics (Qingdao))", "Từ chối GD2: Thiếu bảng local charges", "Tải Tờ khai hải quan "Tờ khai hải quan 107707969130" cho GD3, 3 trang".
2. 🅼 Rê chuột lên một khối. **Phải thấy:** ô "Hash khối trước" của khối đó và ô "Hash" của khối ngay dưới **cùng một màu**. Bấm vào dòng: mở prev_hash, hash đầy đủ 64 ký tự, nội dung gốc JSON.
3. 🅼 Bấm **Tất cả**. **Phải thấy:** khối của mọi lô, có khối "Cấp vai trò"; khối số 1 người thực hiện "Hệ thống".
4. 🅼 Menu **Kiểm tra toàn vẹn** > **Kiểm tra toàn vẹn chuỗi**. **Phải thấy:** khung "Máy chủ" và "Trình duyệt" đều **Hợp lệ**, kèm số khối; bảng lịch sử thêm 1 dòng.
5. 🅺 Bấm kiểm tra. **Phải thấy:** hai khung Hợp lệ; khung trình duyệt ghi "Chỉ các khối thuộc lô hàng của bạn...".
6. 🅼 Menu **Công cụ trình diễn**, mục "Thử thao tác trái quy tắc" (đang chọn LÔ-2, chưa chốt kế hoạch). **Phải thấy:**
   - Nút **Thử: 1** bị khoá kèm "Cần khoá GD0 trước; lúc này đổi ngày kế hoạch vẫn hợp lệ nên sẽ sửa thật".
   - Nút 2 bị khoá ("Chưa có giai đoạn nào đã khoá").
7. 🅼 Chọn **LÔ-1** ở ô Lô hàng đang xem, bấm từng nút còn bật:
   - **Thử: 1. Sửa ngày kế hoạch khi đã chốt**: "Máy chủ từ chối, đúng như mong đợi: Kế hoạch đã chốt ngày ..., không sửa được nữa. Nếu cần thay đổi, hãy thêm điều chỉnh."
   - **Thử: 2. Sửa ghi chú giai đoạn đã khoá**: "... Giai đoạn GD0 đã khoá, không sửa ghi chú được nữa..."
   - Nút 3 và 4 với LÔ-1 đã giao xong thì bị khoá kèm lý do. Muốn thấy 2 nút này chạy thì chọn một lô đang ở giữa chừng: nút 3 báo "Khoản phí "..." chưa đến hạn: giai đoạn GDx chưa khoá.", nút 4 báo "... còn thiếu chứng từ ...".
8. 🅰 Menu **Công cụ trình diễn**, mục "Giả lập gian lận (chỉ quản trị viên)". Bấm **Chọn khối thanh toán gần nhất (số tiền ×10)**.
   **Phải thấy:** "Nội dung đang lưu" có số tiền thật; ô "Nội dung giả" có số tiền gấp 10.
9. 🅰 Bấm **Giả lập gian lận** > xác nhận. **Phải thấy:** "Đã sửa lén khối #N mà không tính lại hash..."; mục "Khối đang bị sửa" có "Khối #N".
10. 🅰 và 🅼 Kiểm tra toàn vẹn > bấm kiểm tra. **Phải thấy:** cả "Máy chủ" và "Trình duyệt" **Phát hiện sai lệch**, dòng "Khối N: nội dung đã bị sửa (hash không khớp)", đúng số N ở bước 9.
11. 🅼 Sổ cái, tìm khối N. **Phải thấy:** câu tiếng Việt hiện số tiền **giả**. Hash vẫn là hash cũ, vì vậy mới bị bắt.
12. 🅰 Công cụ trình diễn > **Khôi phục** > xác nhận. **Phải thấy:** "Đã khôi phục 1 khối về nội dung gốc...". Kiểm tra lại: hai khung **Hợp lệ**.
13. 🅰 Thử bấm một nút **Thử** ở mục trái quy tắc. **Phải thấy:** "Máy chủ từ chối...: Bạn không có quyền làm thao tác này. Chỉ nhân viên MTO mới được làm."

---

## KB14. Giao diện và kết nối

1. 🅼 Bấm nút mặt trời, mặt trăng, màn hình ở thanh trên. **Phải thấy:**
   - Đổi vòng Giao diện sáng, tối, theo hệ thống.
   - Ở giao diện tối, mọi chữ, bảng, nhãn trạng thái, hộp thoại, thông báo góc đều đọc rõ.
2. 🅼 Để giao diện tối, bấm F5. **Phải thấy:** vẫn tối, không chớp trắng.
3. 🅼 Bấm F12, bật chế độ điện thoại (Ctrl+Shift+M), chọn iPhone. **Phải thấy:**
   - Menu thu vào nút ba gạch; ngăn kéo mở, chọn trang thì tự đóng.
   - Bảng cuộn ngang trong khung, trang không bị tràn.
4. 🅺 Tắt wifi khoảng 30 giây. **Phải thấy:** băng vàng "Mất kết nối cập nhật thời gian thực..." có nút **Làm mới**. Bật wifi, bấm **Làm mới**: băng biến mất.
5. Trên link Vercel, đứng ở trang Tiến độ, bấm F5. **Phải thấy:** vẫn mở đúng trang. Gõ `/khong-co-trang-nay`: "Không tìm thấy trang".

---

## KB15. Đối chiếu cuối bằng SQL (tuỳ chọn, người giữ Supabase)

Trong Supabase SQL Editor:

```sql
select seq, event_type, entity, actor_email
from ledger_blocks
order by seq desc
limit 60;
```

Đọc từ dưới lên. Thứ tự phải khớp đúng những gì nhóm vừa làm:
- `shipment_created`, các `fee_upserted`, `stage_upserted`...
- `shipment_duplicated`.
- `document_added` GD0.
- `stage_completed`, `stage_confirmed` GD0.
- ...
- `stage_rejected` GD2.
- ...
- `shipment_delivered`.
- `adjustment_added`.

Các lần "Kiểm tra toàn vẹn", "Thử thao tác trái quy tắc" và "Giả lập gian lận" **không** sinh khối nào.

## Ghi kết quả

| Kịch bản | Người làm | Đạt hết? | Bước lỗi (nếu có) |
| --- | --- | --- | --- |
| KB1 Tài khoản | | | |
| KB2 Tạo lô mẫu | | | |
| KB3 Sửa kế hoạch | | | |
| KB4 Nhân bản | | | |
| KB5 GD0 | | | |
| KB6 GD1 | | | |
| KB7 GD2 | | | |
| KB8 GD3 | | | |
| KB9 GD4 | | | |
| KB10 GD5 | | | |
| KB11 Điều chỉnh | | | |
| KB12 Phạm vi nhìn thấy | | | |
| KB13 Sổ cái và toàn vẹn | | | |
| KB14 Giao diện | | | |
| KB15 SQL | | | |
