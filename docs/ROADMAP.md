# Lộ trình

## Đã xong

| Giai đoạn | Có gì |
| --- | --- |
| 1. Vòng lặp cốt lõi | Tra từ và cụm trên trang bất kỳ, lưu kèm câu, kho từ, ôn bằng FSRS, tiến độ, nhập xuất, chạy khi mất mạng |
| 2. Gặp lại từ khi đọc | Nét gạch đổi theo độ nhớ, ôn ngay trên trang, đếm lần gặp lại, dịch câu và chọn nghĩa hợp câu ngay trên máy |
| 3. Đọc sâu | Gỡ bài, đo vốn từ, PDF và phụ đề, câu điền từ, bản đồ từ, cặp dễ nhầm, tổng kết tháng |
| 4. Nhiều máy | Đồng bộ không cần email, ghép máy bằng mã QR, bản web cài được trên điện thoại |
| 5. AI | Giải thích trong câu, viết dễ hơn, câu hỏi về bài, truyện, chấm câu, so sánh hai từ, gia sư |
| 6. Vùng biển | Giao diện mới: mỗi từ là một con mực chìm dần theo độ nhớ, kéo mặt trời là đổi giờ trên biển |

## Giới hạn đang có

- Chọn nghĩa theo câu là phỏng đoán. Nó đúng nhiều với từ thường gặp, và luôn để người học đổi lại, nhưng không thay được AI ở câu khó.
- Nghĩa lấy từ Wiktionary tiếng Việt nên từ hiếm có chỗ cũ hoặc dài dòng. Khoảng 5.600 từ và cụm hay gặp đã được viết lại bằng tay.
- Bộ dịch tại máy chỉ có trong Chrome trên máy tính, từ bản 138. Edge 159 chưa có cặp Anh–Việt.
- Không tra được chữ vẽ bằng canvas, ví dụ Google Docs. Trong trình xem PDF của Chrome phải dùng chuột phải, hoặc mở tệp bằng mục Đọc.
- Chưa thử trên Firefox và Safari.
- Bản ghi đã xoá còn để lại dấu trên máy chủ để các máy khác biết mà xoá theo, chưa có bước dọn sau nhiều tháng.

## Tiếp theo

**0.2, để mở cho người lạ dùng**
- Đưa tiện ích lên Chrome Web Store.
- Mã hoá đầu cuối kho từ: khoá sinh từ khoá khôi phục, máy chủ chỉ thấy chuỗi đã mã hoá.
- Trần dung lượng cho mỗi tài khoản và bước dọn bản ghi đã xoá.
- FSRS tự chỉnh theo từng người khi đã có khoảng 1.000 lượt ôn.

**0.3, học từ video**
- Tra và lưu ngay trên phụ đề YouTube, kèm mốc thời gian để bấm nghe lại đúng câu.
- Bộ từ chia sẻ bằng đường dẫn, xem trước được mà không cần cài gì.

**0.4, thêm ngôn ngữ**
- Tiếng Nhật và tiếng Hàn sang tiếng Việt. Khoá của từ đã có tiền tố ngôn ngữ; việc lớn là tách từ và dựng từ điển.

**Để mắt tới**
- AI chạy ngay trong Chrome. Khi nó hỗ trợ chính thức tiếng Việt thì phần giải thích cũng không cần máy chủ nữa.

## Đường tới sản phẩm trả phí

Phần chạy trên máy miễn phí mãi: nó không tốn gì để vận hành, và là lý do người ta giới thiệu cho nhau. Thứ đáng trả tiền là thứ thật sự tốn tiền: lượt AI, và một máy chủ khỏi phải tự dựng.

| | Miễn phí | Trả phí |
| --- | --- | --- |
| Tra, lưu, ôn, gỡ bài, bản đồ | đủ | đủ |
| Đồng bộ trên máy chủ chung | 2 máy | 20 máy |
| AI | 5 lượt mỗi ngày | 50 lượt mỗi ngày |

Người dùng hết 50 lượt mỗi ngày cả tháng tốn khoảng 1 đô tiền Haiku (ước tính ở [DEPLOY.md](DEPLOY.md#ai-tốn-bao-nhiêu)), nên mức giá 39.000 đến 49.000 đồng một tháng vẫn có lãi. Với Opus thì không: cùng số lượt đó là khoảng 37 đô.

Chỗ nối đã có sẵn: cột `accounts.ai_limit` là hạn mức riêng của từng tài khoản. Còn phải làm: cổng thanh toán trong nước gọi về để đặt cột đó, ngày hết hạn, giới hạn số máy theo gói, và trang quản lý gói.
