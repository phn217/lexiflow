<img src="packages/design/logo.svg" width="64" alt="">

# Mực

Gần mực thì nhớ. Mực là tiện ích Chrome kèm ứng dụng web để học từ vựng tiếng Anh từ chính những trang bạn đang đọc.

Bấm đúp vào một từ, Mực cho nghĩa hợp với câu đó. Lưu lại thì từ đi kèm nguyên câu, tên trang và địa chỉ. Từ nào sắp quên thì nét gạch chân của nó trên trang web đổi dạng, rê chuột vào là được hỏi lại ngay tại chỗ.

Trong ứng dụng, mỗi từ là một con mực. Quên dần thì nó bạc màu và chìm xuống, ôn xong thì được kéo lên. Trời để sẵn lúc hoàng hôn, kéo mặt trời thì sang sáng sớm, trưa hay đêm, hoặc cho chạy theo giờ thật.

Cài xong là dùng được ngay: từ điển, lịch ôn và kho từ đều nằm trên máy bạn. Đồng bộ giữa các máy và AI là phần thêm, bật khi nào muốn.

Tên mã của dự án là LexiFlow. [English summary](#in-english) ở cuối trang.

![Bấm đúp vào "wiped" trong câu "the heat had wiped most of it out", Mực nhận ra cụm "wipe out" và hiện nghĩa](docs/images/lookup.jpg)

## Làm được gì

### Tra và gặp lại từ trên trang đang đọc

Tra từ, cụm động từ và thành ngữ, kể cả khi cụm bị tách đôi như trong ảnh. Từ điển 85.000 từ và 14.900 cụm nằm sẵn trong máy. Chrome tự dịch cả câu ngay trên máy bạn, và Mực dựa vào bản dịch đó để chọn nghĩa hợp câu. Từ đã lưu được gạch chân ở mọi trang sau này, mỗi nét cho biết bạn còn nhớ nó tới đâu.

![Rê chuột vào "give up" đang chìm, Mực hỏi lại nghĩa trước khi cho xem](docs/images/review-on-page.jpg)

### Ôn đúng lúc sắp quên

Lịch ôn tính bằng FSRS. Có bốn dạng bài: lật thẻ, chọn nghĩa, điền vào chính câu bạn đã gặp, gõ lại từ. Màn Hôm nay thả các từ xuống biển theo độ nhớ, con nào nằm sâu nhất thì cần kéo lên trước.

![Màn Hôm nay: thuyền câu lúc hoàng hôn, bên dưới là 25 từ đang chìm ở các độ sâu khác nhau](docs/images/today.jpg)

### Gỡ bài trước khi đọc

Dán bài, mở PDF hay phụ đề, hoặc bấm một nút trên trang đang xem. Mực cho biết bạn đã biết bao nhiêu phần trăm số chữ và cần học trước mấy từ thì đọc trôi.

![Bài đọc, bên phải là mực nước cho biết bài vừa sức tới đâu và các từ nên học trước](docs/images/coverage.jpg)

### Kho từ

Tìm không cần gõ dấu, lọc theo chủ đề, cấp độ, từ loại, nguồn, ngày và độ nhớ. Sửa nghĩa, thẻ, bộ từ, sửa nhiều từ một lúc. Nhập CSV, xuất CSV, Anki hoặc bản sao lưu đầy đủ.

![Kho từ, bên phải là từ "adapt" với biểu đồ độ nhớ qua từng lần ôn](docs/images/library.jpg)

### Bản đồ từ

Nối các từ cùng họ, cùng bài đọc, cùng chủ đề, và những cặp bạn từng chọn nhầm.

![Bản đồ từ lúc trời tối là một tấm lưới, "adapt" buộc dây đỏ với "adopt" vì dễ nhầm](docs/images/map.jpg)

### Khi bật AI

Giải thích từ đúng trong câu đang đọc, phân tích cấu trúc câu, viết lại đoạn khó cho vừa trình độ, đặt câu hỏi đọc hiểu kèm câu làm chứng, viết truyện từ những từ sắp quên, chấm câu bạn đặt, so sánh hai từ dễ nhầm, và một gia sư để trò chuyện. Chưa có AI thì mọi việc trên, trừ trò chuyện, đều có cách làm thay ngay trên máy. Khung tra luôn ghi rõ nghĩa lấy từ từ điển, từ máy dịch hay từ AI.

### Trên điện thoại

Bản web cài được lên màn hình chính và nhận chữ chia sẻ từ ứng dụng khác. Tải từ điển về một lần trong Cài đặt là tra được cả khi mất mạng.

<img src="docs/images/phone-today.jpg" width="260" alt="Màn Hôm nay trên điện thoại"> <img src="docs/images/phone-review.jpg" width="260" alt="Ôn từ trên điện thoại">

## Cài tiện ích

Cần Chrome hoặc Edge từ bản 123. Brave và Cốc Cốc dùng chung nhân nên cài y như vậy, nhưng chưa được thử.

1. Tải `muc-extension.zip` ở [trang phát hành](../../releases/latest) rồi giải nén vào một chỗ cố định. Xoá thư mục này thì tiện ích cũng mất.
2. Mở `chrome://extensions` và bật "Chế độ dành cho nhà phát triển" ở góc phải.
3. Bấm "Tải tiện ích đã giải nén", chọn thư mục vừa giải nén.
4. Ghim biểu tượng Mực lên thanh công cụ. Bấm vào nó và chọn "Luôn bật trên mọi trang" để từ giờ bấm đúp là tra được ngay.

Có bản mới thì giải nén đè lên thư mục cũ, rồi bấm nút tải lại ở `chrome://extensions`. Kho từ vẫn còn nguyên.

Bộ dịch cả câu ngay trên máy cần Chrome 138 trở lên và tải một lần khi bạn bấm "Dịch cả câu" lần đầu. Edge 159 chưa có cặp Anh–Việt. Trình duyệt không có bộ dịch này thì mọi thứ khác vẫn chạy.

## Chạy từ mã nguồn

Cần Node 22.18 trở lên.

```sh
git clone https://github.com/phn217/lexiflow.git
cd lexiflow
npm install
npm run dev               # ứng dụng web ở http://localhost:5173
npm run build:extension   # dựng tiện ích vào apps/extension/dist
```

Nạp tiện ích tự dựng y như trên, ở bước 3 chọn thư mục `apps/extension/dist`.

Trên Windows nên để dự án ở đường dẫn ngắn như `D:\lexiflow`. Nằm quá sâu thì cơ sở dữ liệu chạy thử của máy chủ báo lỗi `SQLITE_CANTOPEN`, vì Windows giới hạn đường dẫn 260 ký tự.

Muốn thử đồng bộ và AI ngay trên máy:

```sh
npm run build:web
npm run dev:server        # máy chủ kèm bản web ở http://localhost:8787
```

Rồi vào Cài đặt, mục Đồng bộ, điền `http://localhost:8787`.

## Biến môi trường

Không biến nào bắt buộc. Để trống hết thì đồng bộ vẫn chạy, chỉ các nút AI không hiện. Chạy thử trên máy thì chép `apps/server/.dev.vars.example` thành `apps/server/.dev.vars` rồi điền vào đó.

| Biến | Dùng để |
| --- | --- |
| `ANTHROPIC_API_KEY` | Bật AI bằng Anthropic. Có biến này thì hai cách dưới bị bỏ qua. |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | Bật AI bằng dịch vụ bất kỳ nói chuẩn OpenAI: OpenAI, Gemini, Groq, OpenRouter, hoặc Ollama trên máy bạn. |
| dòng `"ai"` trong `apps/server/wrangler.jsonc` | Bật AI miễn phí của Cloudflare, không cần khoá. |
| `AI_MODEL` | Đổi mô hình. Để trống thì Anthropic dùng `claude-opus-5-6`, Cloudflare dùng `@cf/google/gemma-4-26b-a4b-it`. |
| `AI_DAILY_LIMIT`, `AI_TOTAL_DAILY_LIMIT` | Số lượt AI một ngày cho mỗi tài khoản (50) và cho cả máy chủ (100). |
| `SIGNUP_CODE` | Mã mời. Đặt rồi thì chỉ người biết mã mới mở được tài khoản đồng bộ. |
| `VITE_SERVER_URL` | Điền sẵn địa chỉ máy chủ vào ứng dụng lúc dựng, cho bản phát hành của riêng bạn. |

Điền khoá xong, `npm run ai:try` gọi thử đủ tám việc AI và in câu trả lời ra màn hình để bạn tự đánh giá.

## Triển khai

Cả bản web, đồng bộ và AI nằm trong một Cloudflare Worker, gói miễn phí là đủ cho cá nhân và nhóm nhỏ.

```sh
npx wrangler login
npm run db:create
npm run deploy
```

Từng bước chi tiết, cách đặt khoá AI, chi phí, GitHub Pages và Chrome Web Store ở [docs/DEPLOY.md](docs/DEPLOY.md).

## Kiểm thử

```sh
npm run typecheck
npm test                          # lõi, kho dữ liệu, từ điển, máy chủ
npx playwright install chromium   # một lần
npm run test:e2e                  # chạy tiện ích thật trong Chromium, từ chọn từ tới thấy tiến độ
```

`npm run screenshots` chụp lại các ảnh trong trang này từ dữ liệu mẫu.

## Sửa một nghĩa trong từ điển

Thấy nghĩa sai hay thiếu thì thêm một dòng vào `packages/dictionary/build/supplement.txt`, cụm từ thì vào `phrases.txt` cùng chỗ. Cú pháp ghi ở đầu tệp, ví dụ `stove | n:bếp, bếp lò`. Rồi chạy:

```sh
npm run build:dictionary
```

Lần đầu lệnh này tải khoảng 180 MB dữ liệu nguồn về `packages/dictionary/.cache`. Dựng xong thì xoá thư mục đó cũng được.

## Cấu trúc

```
apps/
  extension/   tiện ích Chrome: phần nền, phần chạy trong trang, khung công cụ
  web/         ứng dụng web, cũng được đóng gói vào trong tiện ích
  server/      máy chủ đồng bộ và AI trên Cloudflare Workers
packages/
  core/        luật học: FSRS, độ phủ, dạng bài, tách từ, cặp dễ nhầm. Không đụng tới trình duyệt
  dictionary/  từ điển Anh–Việt offline và công cụ dựng nó
  store/       kho dữ liệu IndexedDB, đồng bộ, sao lưu
  popup/       khung tra từ và nét gạch chân, dùng chung cho mọi nơi
  design/      màu, chữ, logo, con mực
e2e/           kiểm thử đầu cuối và công cụ chụp ảnh
docs/          tài liệu
```

## Tài liệu

- [PRODUCT.md](docs/PRODUCT.md): đánh giá ý tưởng, giả định, tính năng mới thêm, luồng sử dụng
- [ARCHITECTURE.md](docs/ARCHITECTURE.md): kiến trúc, cơ sở dữ liệu, API, cách đồng bộ và cách tính
- [PRIVACY.md](docs/PRIVACY.md): dữ liệu nào đi đâu, từng quyền của tiện ích để làm gì
- [DEPLOY.md](docs/DEPLOY.md): triển khai, chi phí, phát hành
- [ROADMAP.md](docs/ROADMAP.md): đã xong gì, tiếp theo là gì, đường tới sản phẩm trả phí

## Giấy phép

Mã nguồn theo giấy phép [MIT](LICENSE). Dữ liệu từ điển dựng từ Wiktionary và vài nguồn mở khác, theo CC BY-SA 4.0, xem [LICENSE-DATA.md](packages/dictionary/LICENSE-DATA.md).

## In English

Mực ("ink", codename LexiFlow) is a Chrome extension and web app that helps Vietnamese speakers learn English vocabulary from the pages they already read. Double-click a word to get the meaning that fits the sentence, save it with its context, and see on every page which saved words you are starting to forget. In the app each word is a squid: it pales and sinks as you forget it, and a review pulls it back up. Reviews are scheduled with FSRS and can happen right on the page.

It is local-first: an 85,000-word dictionary, sentence translation and the review schedule all run on your device. Sync (anonymous, no email) and AI features are optional and run on one Cloudflare Worker that you host, on the free plan if you like. AI keys stay on the server.

Install the zip from [Releases](../../releases/latest) through `chrome://extensions`, or run `npm install && npm run build:extension` and load `apps/extension/dist`. The interface and the docs are in Vietnamese. Code is MIT; dictionary data is CC BY-SA 4.0.
