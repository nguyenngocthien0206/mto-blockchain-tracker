# Ý tưởng blockchain nằm ở đâu trong app

Tài liệu này giải thích cho cả nhóm: app "giả lập blockchain" nghĩa là gì, phần đó nằm ở chỗ nào trong code, vì sao nó có ích cho việc quản lý một lô hàng đa phương thức, và nó khác blockchain thật ở đâu. Đọc xong, mỗi người trả lời được các câu hỏi thường gặp ở cuối bài.

## 1. Bài toán: ai làm gì, khi nào, và ai trả tiền khi nào

Trong vận tải đa phương thức, MTO ký một hợp đồng và chịu trách nhiệm cho cả chặng: xếp hàng ở Shanghai, chạy biển về Cát Lái, thông quan, lấy D/O, chở bộ về Tây Ninh. Khách hàng chỉ nhìn thấy kết quả cuối, còn ở giữa có rất nhiều mốc mà hai bên dễ hiểu khác nhau:

- Hàng lên tàu ngày 07 hay 08? Trễ một ngày là lỗi của ai?
- Khách đã đồng ý bảng local charges chưa, hay MTO tự thêm sau?
- Cước biển đến hạn trả lúc hàng lên tàu, hay lúc hàng tới cảng?

Với email, file Excel hay chứng từ giấy, ai giữ file thì người đó sửa được, và khi tranh chấp thì phải ngồi đối chiếu từng bản. Chi phí ở đây không nằm ở phần mềm mà nằm ở **niềm tin**: thời gian của nhân viên đi xác minh, quan hệ với khách hàng bị căng, tiền bị giữ lại vì chưa rõ đã đến hạn hay chưa.

App giải bài toán này bằng ba ý tưởng mượn từ blockchain, không cần chạy một mạng blockchain thật:

1. **Sổ cái chỉ ghi thêm, các trang nối nhau bằng hash**: không ai sửa lén được mà không bị phát hiện.
2. **Hai bên cùng xác nhận rồi mới khoá**: một mốc chỉ "thật" khi cả MTO lẫn khách hàng đồng ý.
3. **Ai cũng tự kiểm chứng được**: khách hàng không phải tin máy chủ của MTO, trình duyệt của họ tự tính lại.

Về mặt quản lý, ba ý này biến từng giai đoạn thành một **điểm nghiệm thu nhỏ**: có người chịu trách nhiệm (ai báo hoàn thành, ai xác nhận), có thời điểm, có chứng từ kèm theo, và tiền chỉ đến hạn khi điểm nghiệm thu đó đã khoá. MTO thu tiền theo tiến độ thật, khách hàng chỉ trả cho phần việc mình đã xác nhận, và khi có tranh chấp thì cả hai mở cùng một sổ cái.

## 2. Một khối là gì

Mỗi thao tác làm thay đổi dữ liệu (tạo lô, tải chứng từ, báo hoàn thành, xác nhận, xác nhận thanh toán...) ghi thêm đúng **một khối** vào bảng `ledger_blocks`. Một khối có 7 trường được đem băm:

| Trường | Ví dụ | Ý nghĩa |
| --- | --- | --- |
| `seq` | `31` | Số thứ tự, liên tục từ 1 |
| `recorded_at` | `2025-11-08T03:00:00.000Z` | Thời điểm ghi (giờ UTC) |
| `event_type` | `payment_confirmed` | Loại sự kiện (19 loại) |
| `entity` | `LH-2611-001 GD1` | Đối tượng: mã lô, mã giai đoạn |
| `content` | `{"amount": 2425, "currency": "USD", ...}` | Nội dung chi tiết, dạng JSON |
| `actor_email` | `mto@...` | Ai làm |
| `prev_hash` | `9f3c...` (64 ký tự) | Hash của khối ngay trước |

Từ 7 trường đó, app nối thành một chuỗi theo đúng thứ tự, ngăn bằng dấu `|`, rồi tính **SHA-256** để ra `hash` của khối:

```text
seq | recorded_at | event_type | entity | content | actor_email | prev_hash
```

SHA-256 có hai tính chất quan trọng:

- **Một chiều**: từ hash không suy ngược ra được nội dung.
- **Đổi một chút là đổi hết**: ví dụ có thật trong bộ test của app, khối số 1 với nội dung `"new_role": "mto"` có hash `2d8d6b23de5ec30e...`. Chỉ đổi một từ thành `"new_role": "admin"` thì hash thành `a28d94451368d6c6...`. Không ai đoán được hash mới, nên không ai "chỉnh cho khớp" được.

## 3. Chuỗi: vì sao sửa một khối là lộ

Mỗi khối mang theo hash của khối trước (`prev_hash`). Các khối nối thành chuỗi:

```text
Khối 1                Khối 2                Khối 3
prev_hash = 000...0   prev_hash = hash(1)   prev_hash = hash(2)
hash = hash(1)  --->  hash = hash(2)  --->  hash = hash(3)
```

Giả sử ai đó vào thẳng cơ sở dữ liệu sửa số tiền trong khối 2:

| Cách sửa | Điều xảy ra | App báo |
| --- | --- | --- |
| Sửa nội dung, để nguyên hash | Tính lại hash khối 2 không còn ra giá trị đang lưu | "Khối 2: nội dung đã bị sửa (hash không khớp)" |
| Sửa nội dung và tính lại hash khối 2 | Khối 2 tự khớp, nhưng `prev_hash` của khối 3 vẫn là hash cũ | "Khối 3: không khớp hash của khối trước (chuỗi bị đứt)" |
| Xoá hoặc chèn một khối | Số thứ tự không còn liên tục, liên kết cũng đứt | "Khối ở vị trí n: số thứ tự sai" |
| Xoá khối cuối cùng | Chuỗi vẫn liền, nhưng ngắn hơn "đầu chuỗi" đã lưu ở lần kiểm tra trước | "Khối cuối có thể đã bị xoá" |

Muốn sửa mà không lộ, kẻ gian phải tính lại hash cho khối đó **và mọi khối phía sau**, đồng thời sửa luôn "đầu chuỗi" đã lưu. Mục 6 nói rõ giới hạn này.

## 4. Đối chiếu: khái niệm blockchain và chỗ nó nằm trong app

| Khái niệm blockchain | Trong app | Nằm ở đâu trong code |
| --- | --- | --- |
| Khối (block) | Một dòng của bảng `ledger_blocks` | `supabase/migrations/0001_tables.sql` |
| Hash của khối | SHA-256 của 7 trường nối bằng `\|` | Hàm `ledger_hash` trong `0002_helpers_and_ledger.sql`; `canonicalString`, `sha256Hex` trong `src/lib/ledger.ts` (hai bên phải giống hệt nhau, có bộ hash mẫu dùng chung để kiểm) |
| Chuỗi (chain) | `prev_hash` của khối sau bằng `hash` của khối trước | Hàm `append_ledger` (`0002`) |
| Không sửa được (immutability) | Không ai có quyền `update` hay `delete` bảng sổ cái; mọi ghi đều qua `append_ledger`, khoá cố định để không ai chen ngang thứ tự | RLS và quyền trong `0004_rls.sql`, `0010_function_grants.sql` |
| Đồng thuận (consensus) | MTO báo hoàn thành, khách hàng xác nhận và khoá; khách từ chối thì quay lại, lý do được ghi | RPC `complete_stage`, `confirm_stage`, `reject_stage` (`0006`); trang Tiến độ |
| Hợp đồng thông minh (smart contract) | 15 quy tắc R1 đến R15 chạy trong Postgres: phí chỉ đến hạn khi giai đoạn khoá, không báo hoàn thành khi thiếu chứng từ, khoá GD0 là đóng băng kế hoạch và biểu phí... | Các RPC trong `0005`, `0006`; 193 test trong `supabase/tests.sql` |
| Ai cũng kiểm chứng được | Máy chủ kiểm toàn chuỗi; trình duyệt của từng người tự tính lại bằng Web Crypto | `verify_ledger`, `run_integrity_check` (`0002`, `0007`); `verifyChain` (`src/lib/ledger.ts`); trang Kiểm tra toàn vẹn |
| Dấu vân tay tài liệu | Hash SHA-256 của từng trang chứng từ được ghi vào khối `document_added`; nút "Kiểm tra file" tải lại file, tính lại, so với sổ cái | `src/lib/fileHash.ts`, `src/lib/documents.ts`; trang Chứng từ |
| Sửa sai thì ghi thêm, không xoá | Giai đoạn đã khoá chỉ thêm được "điều chỉnh", là một khối mới | RPC `add_adjustment` |

Điểm quan trọng nhất: **quy tắc nằm trong cơ sở dữ liệu, không nằm ở giao diện**. Giao diện chỉ khoá nút cho dễ dùng. Trang Công cụ trình diễn có mục "Thử thao tác trái quy tắc" gọi thẳng các hàm của máy chủ để chứng minh: bỏ qua giao diện thì máy chủ vẫn từ chối.

## 5. Một lô hàng đi qua sổ cái như thế nào

Lấy lô A56FX30735 trong kịch bản demo:

1. MTO tạo lô: khối `shipment_created` ghi tóm tắt kế hoạch 6 giai đoạn và 10 khoản phí.
2. Tải Commercial Invoice, Packing List: mỗi chứng từ một khối `document_added`, kèm hash từng trang.
3. MTO báo hoàn thành GD0: khối `stage_completed`. Khách hàng khoá GD0: khối `stage_confirmed` chứa **toàn bộ** thông tin lô, container, kế hoạch và biểu phí tại thời điểm chốt. Từ đây, ai muốn cãi "tôi chưa đồng ý biểu phí này" thì sổ cái có bằng chứng ngược lại.
4. GD1 khoá: cước biển và bảo hiểm đến hạn. MTO xác nhận đã nhận tiền: khối `payment_confirmed` có số tiền, tiền tệ, đơn vị thu.
5. Khách từ chối GD2 vì thiếu bảng local charges: khối `stage_rejected` lưu lý do. MTO bổ sung, báo lại, khách khoá. Cả lần từ chối lẫn lần khoá đều còn trong sổ.
6. Khoá GD5: khối `shipment_delivered`, lô chuyển "Đã giao hàng".

Mỗi bước có người, thời điểm và nội dung; không bước nào sửa được sau khi đã ghi.

## 6. Khác blockchain thật ở đâu (nói thẳng khi được hỏi)

Đề bài ghi rõ "không cần blockchain thật". App là một **sổ cái có chuỗi hash nằm trong một cơ sở dữ liệu**, không phải mạng phân tán:

- **Chỉ có một bản sổ, do một bên giữ.** Blockchain thật có hàng nghìn máy cùng giữ một bản và phải đồng thuận mới ghi được khối mới. Ở đây chỉ có một cơ sở dữ liệu Supabase.
- **Người có toàn quyền quản trị cơ sở dữ liệu vẫn có thể viết lại** cả một đoạn chuỗi và tính lại mọi hash phía sau. Khi đó lần kiểm tra sau sẽ báo vì "đầu chuỗi" đã lưu không còn khớp (thông báo "Khối cuối có thể đã bị xoá"). Nhưng người đó cũng có thể sửa luôn lịch sử kiểm tra. Vì vậy app **phát hiện được sửa lén thông thường và sửa lén vụng**, chứ không chống được một quản trị viên quyết tâm xoá dấu vết.
- **Không có token, không tốn phí giao dịch, không có ví.** Thanh toán chỉ là xác nhận "đã nhận tiền", không chuyển tiền thật.

Muốn mạnh hơn thì làm thêm, ngoài phạm vi bài tập:
- Định kỳ gửi hash đầu chuỗi cho khách hàng qua email, hoặc in lên hoá đơn, để họ giữ một bản ở ngoài hệ thống.
- Mỗi bên ký số khi xác nhận.
- Ghi hash đầu chuỗi lên một blockchain công khai vài ngày một lần.

Về quản lý, đây là lựa chọn hợp lý cho một MTO vừa và nhỏ. Thứ cần giải quyết là tranh chấp hằng ngày giữa hai bên đã có hợp đồng, nên một sổ cái kiểm chứng được, rẻ, chạy trên công nghệ quen thuộc giải quyết 90% vấn đề. Blockchain thật đáng đầu tư khi có nhiều bên không tin nhau cùng tham gia (hãng tàu, hải quan, ngân hàng, bảo hiểm) và không bên nào muốn để bên kia giữ sổ.

## 7. Cách cho lớp thấy

Theo `docs/DEMO.md`, bước 8 và 9:

1. **Sổ cái:** rê chuột lên một khối. Ô "Hash khối trước" của nó cùng màu với ô "Hash" của khối ngay dưới, cho thấy chuỗi nối nhau.
2. **Kiểm tra toàn vẹn:** cả "Máy chủ" và "Trình duyệt" đều xanh.
3. **Giả lập gian lận** (tài khoản admin): sửa số tiền trong khối thanh toán cước biển thành gấp 10, không tính lại hash.
4. **Kiểm tra lại:** cả hai phía đỏ, đúng khối vừa sửa. Nhấn mạnh rằng trình duyệt của khách hàng tự phát hiện, không cần tin máy chủ.
5. **Khôi phục**, kiểm tra lại: xanh.

## 8. Câu hỏi thường gặp

**Sao không dùng blockchain thật (Ethereum...)?**
Đề bài không yêu cầu, và chi phí, độ phức tạp không đáng cho bài toán hai bên. Ba ý tưởng cốt lõi (chuỗi hash, xác nhận hai bên, tự kiểm chứng) đã có đủ.

**Hash có giải mã được không?**
Không. SHA-256 là hàm một chiều; app chỉ tính lại rồi so sánh.

**Nếu sửa cả nội dung lẫn hash thì sao?**
Khối kế tiếp sẽ báo "chuỗi bị đứt". Muốn giấu phải sửa mọi khối phía sau, và khi đó đầu chuỗi đã lưu sẽ lệch.

**Khách hàng chỉ thấy khối của lô mình thì kiểm tra kiểu gì?**
Trình duyệt của khách kiểm hash từng khối họ thấy, và liên kết giữa các khối liền nhau. Phần còn lại do máy chủ kiểm toàn chuỗi. Trang Kiểm tra toàn vẹn ghi rõ điều này.

**Đã khoá mà nhập sai thì làm sao?**
Không sửa được. Thêm một "điều chỉnh": đó là khối mới, ghi rõ nội dung cũ, nội dung mới, lý do và ai đề nghị. Giống cách kế toán không tẩy xoá sổ mà ghi bút toán điều chỉnh.

**Nút "Giả lập gian lận" có phải lỗ hổng không?**
Đó là công cụ trình diễn, chỉ admin dùng được, và có ghi rõ trên giao diện. Nó đóng vai một người có quyền quản trị cơ sở dữ liệu sửa lén, để cho thấy việc sửa lén bị phát hiện.
