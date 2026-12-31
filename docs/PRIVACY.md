# Quyền riêng tư

Mặc định, không chữ nào bạn đọc hay lưu rời khỏi máy. Mực không có mã theo dõi, không đếm lượt dùng, không quảng cáo.

## Chữ nào đi đâu

| Khi nào | Gửi gì | Tới đâu | Mặc định |
| --- | --- | --- | --- |
| Tra từ, lưu, ôn, gỡ bài, bản đồ | không gửi gì | | bật |
| Dịch cả câu bằng Chrome | không gửi gì; Chrome tải mô hình dịch từ Google một lần | | hỏi trước khi tải |
| Bấm nút loa | không gửi gì nếu máy có giọng đọc tiếng Anh; nếu không, từ cần đọc | Google hoặc Microsoft, tuỳ trình duyệt | Cài đặt báo rõ khi máy bạn thuộc trường hợp sau |
| Dịch cả câu qua mạng | câu đang tra | MyMemory | tắt |
| Đồng bộ | kho từ: từ, nghĩa, câu, tên và địa chỉ trang đã lưu, lượt ôn, số lần gặp lại, mục tiêu học | máy chủ bạn chọn | tắt |
| Hỏi AI về một từ | từ đó và câu chứa nó | máy chủ của bạn, rồi nhà cung cấp AI | tắt |
| Viết dễ hơn, câu hỏi về bài | đoạn bạn bấm, hoặc tối đa 8.000 ký tự của bài | như trên | tắt |
| Viết truyện, chấm câu, gia sư | từ được chọn, câu bạn viết, cuộc trò chuyện, tối đa 25 từ đang học kèm nghĩa | như trên | tắt |

Mực không bao giờ tự gửi trang web hay bài đọc cho AI. Phần câu hỏi đọc hiểu là nơi gửi nhiều chữ nhất, và chỉ khi bạn bấm nút trong bài đó.

Bài đọc, tệp PDF, khoá đồng bộ và câu trả lời AI đã nhận chỉ nằm trên máy, không bao giờ được đồng bộ.

## Máy chủ đồng bộ biết gì về bạn

Không có email, tên hay mật khẩu. Tài khoản là một mã ngẫu nhiên. Tên máy là câu chung chung như "Tiện ích Chrome trên Windows".

Nhưng **người dựng máy chủ đọc được kho từ của bạn**: từ, câu, địa chỉ trang đã lưu. Dữ liệu được mã hoá trên đường truyền và trong ổ đĩa của Cloudflare, chưa được mã hoá đầu cuối. Vì vậy hãy dùng máy chủ của mình hoặc của người mình tin. Mã hoá đầu cuối nằm trong [lộ trình](ROADMAP.md) và làm được mà không phải đổi cơ sở dữ liệu, vì máy chủ vốn không cần hiểu nội dung bản ghi.

Khoá khôi phục, thẻ truy cập và mã ghép máy chỉ được lưu ở dạng băm, nên ai chép được cơ sở dữ liệu cũng không đăng nhập được bằng nó. Địa chỉ mạng chỉ dùng để đếm nhịp gọi trong một phút, không ghi lại.

Máy chủ không ghi lại câu bạn hỏi AI. Hai loại câu trả lời được giữ chung 90 ngày để đỡ tốn, vì không chứa chữ riêng của ai: so sánh hai từ, và giải thích một từ không kèm câu. Nhà cung cấp AI có quy định lưu trữ riêng, xem điều khoản của họ.

Xoá tài khoản trong Cài đặt là xoá hẳn mọi bản ghi trên máy chủ. Từ trên từng máy vẫn còn.

## Quyền của tiện ích

Lúc cài, Chrome không hiện cảnh báo nào.

| Quyền | Để làm gì |
| --- | --- |
| `activeTab` | Đọc trang bạn vừa bấm vào biểu tượng Mực, và chỉ trang đó |
| `scripting` | Đưa khung tra vào trang |
| `contextMenus` | Dòng "Tra bằng Mực" khi bấm chuột phải |
| `storage`, `unlimitedStorage` | Báo cho các thẻ đang mở biết kho từ vừa đổi; để Chrome không tự xoá kho từ khi máy đầy |
| `alarms` | Nửa tiếng tính lại từ nào đang phai |
| Mọi trang web (**tuỳ chọn**) | Bấm đúp là tra được ngay và gạch chân từ đã lưu, khỏi bấm biểu tượng ở từng trang |

Quyền trên mọi trang chỉ được xin khi bạn bấm nút, và thu hồi được trong Cài đặt. Kể cả khi có quyền đó:

- Trang web chỉ nhận mặt chữ và trạng thái của từ đã lưu để gạch chân, không nhận nghĩa, câu hay địa chỉ.
- Khung tra nằm trong shadow root đóng, trang không đọc được nội dung bên trong.
- Tiện ích không để lộ tệp nào cho trang, nên trang không dò được bạn có cài Mực qua đường đó.
- Trang nào bạn tắt thì Mực không đưa mã vào trang đó nữa.
- Cửa sổ ẩn danh: Mực không chạy trừ khi bạn cho phép trong Chrome. Khi đó từ bạn lưu không kèm tên và địa chỉ trang, và Mực không đếm số lần gặp lại.

Một giới hạn cần biết: nét gạch chân vẽ bằng CSS Custom Highlight, và mã của chính trang web có thể đọc được những chỗ đang được tô. Trang nào cố tình dò thì đoán được vài từ bạn đang học trong số các từ có trên trang đó. Tắt "Gạch chân từ đã lưu" hoặc tắt Mực ở trang đó là hết.

## Các lớp bảo vệ khác

- Khoá AI chỉ nằm trên máy chủ, đặt bằng `wrangler secret`, không bao giờ xuống trình duyệt hay vào git.
- Bản web chặn mọi mã không phải của nó bằng Content-Security-Policy. Phần kết nối để ngỏ `https:` vì mỗi người tự chọn máy chủ.
- Nội dung từ trang web, từ điển và AI luôn được chèn như chữ, không như mã HTML.
- Tệp CSV xuất ra được chặn công thức ẩn, để mở bằng Excel không chạy lệnh lạ.
- Chữ chia sẻ từ ứng dụng khác trên điện thoại được mở từ bản đã lưu trong máy, không đi qua nơi đặt trang web.
