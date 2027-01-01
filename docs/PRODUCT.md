# Sản phẩm

Tài liệu này ghi lại vì sao Mực được làm như hiện nay: ý tưởng gốc được giữ gì, sửa gì, thêm gì, và người dùng đi qua những bước nào. Phần kỹ thuật ở [ARCHITECTURE.md](ARCHITECTURE.md).

## Nhìn lại ý tưởng gốc

Vòng lặp "chọn từ, lưu kèm câu, ôn lại" là đúng, và đặt nó ngay trong trình duyệt cũng đúng, vì người học đã ngồi sẵn ở đó. Nhưng làm y như bản mô tả thì có năm chỗ dễ gãy.

**Lưu nhiều, ôn ít.** Phần lớn người dùng sổ từ điện tử lưu hàng trăm từ rồi không mở lại. Nhắc bằng thông báo không giải quyết được, vì ôn là việc phải tự ép mình làm. Mực đưa việc ôn tới chỗ người ta vốn đang ở: từ sắp quên tự lộ ra trên trang đang đọc, và hỏi lại ngay tại đó trong hai lần bấm.

**Chỉ dịch thôi thì không ai đổi công cụ.** Google Dịch và nhiều tiện ích khác đã làm việc đó. Điều chưa ai làm tử tế cho người Việt là trả lời câu "bài này có vừa sức mình không, và học trước mấy từ thì đọc được". Đó là phần Gỡ bài.

**Gọi AI cho mỗi lần tra thì vừa chậm vừa tốn.** Một người đọc chăm tra vài chục từ một ngày. Mực tra bằng từ điển trong máy trước, rồi bộ dịch có sẵn trong Chrome, và chỉ gọi AI khi người dùng bấm hỏi. Ba tầng này luôn được ghi tên rõ trên màn hình.

**Tính năng nhiều nhưng rời.** Bản đồ, truyện, tổng kết tháng, gia sư dễ thành bốn ứng dụng dán vào nhau. Ở đây tất cả cùng quay quanh một con số: xác suất bạn còn nhớ một từ. Con mực bơi nông hay sâu, nét gạch trên trang, truyện, bài tập, bản đồ đều đọc từ con số đó.

**Đòi quyền đọc mọi trang ngay lúc cài.** Đó là lý do người ta gỡ tiện ích. Mực cài vào không hiện cảnh báo nào, chỉ chạm vào trang khi được bấm, và xin quyền rộng hơn sau, khi người dùng đã thấy nó có ích.

Bản mô tả gợi ý Next.js, Tailwind và Supabase, kèm câu "chọn cách đơn giản hơn nếu bớt được chi phí". Mực không dùng ba thứ đó; lý do nằm ở [ARCHITECTURE.md](ARCHITECTURE.md#vì-sao-chọn-bộ-công-cụ-này).

## Giả định

- Người dùng đầu tiên là sinh viên và người đi làm Việt Nam, trình độ khoảng A2 đến C1, đọc tiếng Anh trên máy tính là chính, ôn trên điện thoại.
- Họ không muốn tạo thêm một tài khoản nữa, và ngại đưa email hay lịch sử đọc cho một công cụ mới.
- Tiếng Anh sang tiếng Việt trước. Dữ liệu và mã đã tách theo ngôn ngữ ở khoá của từ (`en:give up`) để sau này thêm được.
- Cấp độ CEFR lấy từ danh sách CEFR-J và Octanove; từ ngoài danh sách thì đoán theo độ phổ biến và ghi "khoảng".
- Ngưỡng 95% và 98% của Gỡ bài lấy từ nghiên cứu về độ phủ từ vựng (Laufer 2010, Nation 2006). Con số "bạn biết khoảng 89%" là ước lượng từ bài đo và từ đã lưu, không phải phép đo chính xác.
- Có thể không bao giờ có máy chủ. Mọi việc cốt lõi phải chạy trọn trên một máy.

## Tên và hình ảnh

LexiFlow nghe chung chung và không gợi gì với người Việt, nên chỉ giữ làm tên mã. Tên đề xuất là **Mực**, vừa là mực để viết, vừa là con mực. Câu đi kèm là "Gần mực thì nhớ". Tên nằm ở đúng một chỗ, `packages/core/src/brand.ts`, đổi ở đó là đổi khắp nơi.

Cả ứng dụng là một vùng biển, mỗi từ là một con mực. Quên dần thì nó bạc màu và chìm xuống, ôn xong thì được kéo lên gần mặt nước.

| Trạng thái | Con mực | Nét gạch trên trang web | Nghĩa |
| --- | --- | --- | --- |
| Mới lưu | xanh ngọc | chấm | chưa ôn lần nào |
| Đang học | cam | đứt | mới ôn vài lần, sẽ hỏi lại sớm |
| Đang chìm | cam bạc dần theo độ nhớ | lượn sóng, đỏ san hô | tới lượt ôn |
| Nhớ chắc | đỏ | liền, mảnh | độ bền từ 21 ngày trở lên |

Nét gạch khác nhau cả về hình lẫn màu, nên người mù màu vẫn phân biệt được. Trong ứng dụng, trạng thái luôn có chữ đi kèm.

Mỗi trang là một chỗ đứng khác nhau trong cùng vùng biển đó: Hôm nay ở mặt nước cạnh thuyền câu, Ôn từ ở dưới sâu, Bản đồ là tấm lưới, Cài đặt ở đáy. Trời để sẵn lúc hoàng hôn, kéo mặt trời là đổi giờ, hoặc cho chạy theo giờ thật; trời tối thì các khung cũng tối theo. Ai thấy rối mắt thì tắt chuyển động trong Cài đặt. Máy đã đặt giảm chuyển động thì biển đứng yên sẵn, máy không vẽ nổi nước bằng card đồ hoạ thì có nền vẽ thường thay vào.

Chữ tiếng Anh dùng Literata (vẽ để đọc sách), chữ giao diện dùng Signika, tiêu đề dùng Phudu. Cả ba đều có đủ dấu tiếng Việt và nằm sẵn trong bản dựng, không tải từ đâu về.

## Những tính năng thêm vào

| Tính năng | Vì sao | Cần AI? |
| --- | --- | --- |
| **Nét gạch đổi theo độ nhớ.** Smart Highlight không tô theo nhãn "đã lưu" mà theo xác suất còn nhớ, tính lại nửa tiếng một lần. | Nhìn trang là biết từ nào sắp mất. | Không |
| **Ôn ngay trên trang đang đọc.** Rê vào từ đang chìm thì bị hỏi trước, trả lời xong là tính một lượt ôn thật. | Có sẵn ngữ cảnh mới, không phải mở ứng dụng. | Không |
| **Gỡ bài.** Tính phần trăm số chữ đã biết, xếp từ lạ theo số chữ gỡ được, cho biết cần học trước mấy từ để đạt 95% hoặc 98%. | Trả lời câu hỏi người đọc thật sự có. | Không |
| **Chọn nghĩa theo câu mà không cần AI.** So bản dịch cả câu (Chrome dịch tại máy) với từng nghĩa trong từ điển. | Miễn phí, tức thì, câu không rời khỏi máy. | Không |
| **Cặp dễ nhầm.** Ghi lại lần bạn chọn nhầm khi ôn, gộp với các cặp nhìn giống nhau, rồi cho so sánh. | Lỗi thật của chính bạn đáng học hơn danh sách chung. | Chỉ phần giải thích sâu |
| **Đo vốn từ 1 phút,** có trộn từ bịa để trừ phần đoán bừa. Kết quả chỉ ra những từ hay gặp mà bạn còn thiếu, lưu được ngay. | Gỡ bài cần biết xuất phát điểm. | Không |
| **Điền từ vào chính câu đã gặp.** Không dùng câu mẫu. | Gợi lại đúng lúc đã đọc. | Không |
| **Trình đọc riêng** cho PDF, phụ đề, văn bản, và chữ chia sẻ từ điện thoại. | Tiện ích Chrome không chạy trên điện thoại và trong tệp PDF. | Không |
| **Đồng bộ không cần email.** Một khoá khôi phục và mã QR để ghép máy. | Người học ngại tạo thêm tài khoản, và máy chủ không cần biết bạn là ai. | Không |
| **Câu hỏi đọc hiểu kèm câu làm chứng.** Máy chủ bỏ câu hỏi nào mà bằng chứng không có trong bài. | Chặn AI bịa. | Có |
| **Chấm câu bạn tự đặt** với từ vừa học, sửa ít nhất có thể. | Nhớ nghĩa chưa phải là dùng được. | Có |
| **Tấm ảnh tổng kết tháng** vẽ từ những từ bạn đã nhớ chắc, để chia sẻ. | Một cách để bạn bè thấy và hỏi về Mực. | Không |

## Luồng sử dụng

**Lần đầu mở.** Màn đầu là một đoạn văn thật và câu "Bấm vào một từ bạn chưa chắc nghĩa". Bấm, thấy nghĩa, lưu, rồi mới tới các bước tuỳ chọn: đo vốn từ, cho chạy trên mọi trang, tải bộ dịch, mở một bài của mình, mang từ cũ vào.

**Tra và lưu.** Bấm đúp vào từ (hoặc bôi đen rồi bấm nút nhỏ, hoặc Alt+M, hoặc chuột phải). Khung tra hiện nghĩa, chọn sẵn nghĩa hợp câu. Bấm "Lưu từ" là xong: từ, nghĩa đã chọn, câu, tên trang, địa chỉ, giờ. Từ đã có thì câu mới được thêm vào từ cũ chứ không tạo bản trùng.

**Gặp lại.** Trang nào có từ đã lưu thì từ đó được gạch chân. Từ đang chìm thì rê vào là bị hỏi. Con số trên biểu tượng Mực là số từ đang chìm.

**Ôn hằng ngày.** Mở Hôm nay, bấm "Kéo N từ lên". Dạng bài tự khó dần theo độ nhớ: mới thì lật thẻ, đang học thì chọn hoặc điền, nhớ chắc thì phải tự gõ ra. Trả lời nhầm có thể hoàn tác.

**Gỡ một bài dài.** Bấm biểu tượng Mực, chọn "Đọc trang này trong Mực". Xem phần trăm đã biết, lưu vài từ nên học trước, đọc, làm câu hỏi về bài.

**Dùng thêm máy khác.** Cài đặt, Đồng bộ, "Bật đồng bộ", cất khoá khôi phục. Rồi "Thêm máy khác" và quét mã QR bằng điện thoại. Hai máy cùng ôn khi mất mạng thì gộp lại vẫn đúng.

**Mất máy.** Nhập khoá khôi phục trên máy mới, rồi ngắt máy cũ từ xa.

## Lúc chờ, lúc lỗi, lúc trống

| Tình huống | Màn hình làm gì |
| --- | --- |
| Đang tra | Ba vạch chờ đúng chỗ nghĩa sẽ hiện. |
| Từ không có trong từ điển | Nói rõ từ điển không có, mở sẵn ô tự ghi nghĩa và nút dịch cả câu. |
| Kho trống | Cho bấm thử ngay vào một đoạn văn thật. |
| Không có gì cần ôn | Nói rõ là chưa từ nào chìm, gợi ý đọc một bài. |
| Mất mạng | Tra, lưu, ôn, đọc vẫn chạy. Đồng bộ tự làm lại sau. |
| Chưa có AI | Nút AI không hiện hoặc nói cần gì, kèm cách làm không cần AI. |
| Hết lượt AI | Nói hết lượt hôm nay và phần nào vẫn dùng được. |
| AI trả lời sai khuôn | Máy chủ hỏi lại một lần, vẫn hỏng thì báo và hoàn lại lượt. |
| Trang Chrome cấm tiện ích | Khung công cụ nói rõ và chỉ cách tra bằng chuột phải. |
| Một màn hình hỏng | Chỉ màn đó báo lỗi, dữ liệu và các màn khác vẫn dùng được. |
| Xoá nhầm | Mọi lần xoá từ, câu, bài đều có "Hoàn tác". |

## Đối chiếu với bản mô tả

| Yêu cầu | Ở đâu | Kiểm thử tự động |
| --- | --- | --- |
| Chọn từ, cụm, câu; khung tra gọn | `packages/popup`, `apps/extension/src/content` | `e2e/extension.spec.ts` |
| Lưu kèm nghĩa, câu, tên trang, địa chỉ, giờ | `packages/store/src/library.ts` | `packages/store/test`, `e2e/extension.spec.ts` |
| Phát âm, từ loại, dạng gốc, ví dụ, chống trùng | `packages/dictionary`, `packages/core/src/text` | `packages/dictionary/test`, `packages/core/test/text.test.ts` |
| Thành ngữ, cụm động từ, nhiều ngữ cảnh | `packages/core/src/text/phrases.ts` | `packages/dictionary/test` |
| Lưu khi mất mạng, đồng bộ, ít quyền | `packages/store/src/sync.ts`, `apps/server` | `apps/server/test`, `e2e/sync.spec.ts` |
| Kho từ, lọc, sửa, nhập xuất | `apps/web/src/pages/library` | `apps/web/test`, `e2e/web.spec.ts` |
| Lật thẻ, điền từ, trắc nghiệm, FSRS | `packages/core/src/learn`, `apps/web/src/pages/review` | `packages/core/test/learn.test.ts` |
| Bảng tiến độ, lịch học, chủ đề mạnh yếu | `apps/web/src/pages/today` | `e2e/extension.spec.ts` |
| Giải thích AI, gần nghĩa, ví dụ, cấu trúc câu | `apps/server/src/ai`, `apps/web/src/ui/Explanation.tsx` | `apps/server/test/ai.test.ts`, `e2e/ai.spec.ts` |
| Smart Highlight | `packages/popup/src/highlighter.ts` | `e2e/extension.spec.ts` |
| Knowledge Graph | `packages/core/src/library/graph.ts`, `apps/web/src/pages/graph` | `packages/core/test/library.test.ts` |
| Daily Story, Reading Assistant, gia sư | `apps/web/src/pages/tutor`, `apps/web/src/pages/reader` | `e2e/ai.spec.ts` |
| Vocabulary Gap, Reading Wrapped | `packages/core/src/learn/coverage.ts`, `apps/web/src/pages/recap` | `packages/core/test` |
| Chạy được khi không có AI | cả ứng dụng | `e2e/ai.spec.ts` (bài "chưa nối AI") |
| Phụ đề trực tiếp, đa ngôn ngữ, bộ từ chung, thu phí | chưa làm, xem [ROADMAP.md](ROADMAP.md) | |
