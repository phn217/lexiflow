# Kiến trúc

Mực chạy trọn trong trình duyệt. Máy chủ chỉ có hai việc, cả hai đều tuỳ chọn: chuyển bản sao kho từ giữa các máy, và giữ khoá AI thay cho người dùng.

```mermaid
flowchart LR
  subgraph Máy của bạn
    direction TB
    page["Trang web đang đọc<br>khung tra, nét gạch chân"]
    bg["Phần nền của tiện ích"]
    app["Ứng dụng web<br>kho từ, ôn, đọc, bản đồ"]
    db[("IndexedDB<br>từ, câu, lượt ôn")]
    dict["Từ điển offline<br>495 tệp JSON"]
    chrome["Bộ dịch có sẵn trong Chrome"]
    page <--> bg
    bg --> db
    bg --> dict
    bg --> chrome
    app --> db
    app --> dict
  end
  subgraph Cloudflare
    worker["Worker: /api"]
    d1[("D1")]
    worker --> d1
  end
  ai["Anthropic, dịch vụ chuẩn OpenAI<br>hoặc Workers AI"]
  bg -. đồng bộ .-> worker
  app -. đồng bộ, AI .-> worker
  worker -.-> ai
```

Nét đứt là những đường chỉ có khi người dùng tự bật.

## Vì sao chọn bộ công cụ này

**Dữ liệu nằm ở trình duyệt trước, máy chủ sau.** Tra từ phải hiện ngay, đọc trên xe buýt mất sóng vẫn phải lưu được, và người mới không phải đăng ký gì. Lưu ở IndexedDB rồi đồng bộ sau giải quyết cả ba, và khiến chi phí vận hành cho người không đồng bộ bằng 0.

**Một Cloudflare Worker thay cho Next.js và Supabase.** Ứng dụng không cần dựng trang ở máy chủ vì dữ liệu không ở đó, nên một bản web tĩnh cùng vài đường `/api` là đủ. Một Worker phục vụ cả hai, triển khai bằng một lệnh, gói miễn phí không tự ngủ khi vắng khách. Supabase bản miễn phí tạm dừng dự án sau một tuần không ai dùng, và muốn thử trên máy thì cần Docker.

**CSS viết tay thay cho Tailwind.** Khung tra phải nằm trong shadow root, chạy được trên mọi trang lạ và càng nhẹ càng tốt. Màu, chữ, khoảng cách nằm ở `packages/design/tokens.css`, dùng chung cho khung tra, tiện ích và ứng dụng web.

**Ứng dụng web nằm luôn trong tiện ích.** Cùng một mã, cùng một kho dữ liệu, mở không cần mạng. Bản web riêng dành cho điện thoại và người chưa muốn cài tiện ích.

**Gói không cần bước dựng.** Các gói trong `packages/` xuất thẳng tệp `.ts`. Vite, Vitest, Wrangler và Node 22.18 trở lên đều đọc được, nên sửa là thấy, không có thư mục `dist` trung gian.

## Cấu trúc thư mục

```
packages/core/src/
  text/        tách từ, dạng gốc, nhận ra cụm bị tách đôi, chọn nghĩa theo câu, nối dòng PDF
  learn/       FSRS, độ phủ bài đọc, dạng bài ôn, đo vốn từ, cặp dễ nhầm
  library/     thống kê, chủ đề, bản đồ từ, đọc và ghi CSV, Anki
  ai.ts        khuôn dữ liệu vào ra của từng việc AI, dùng chung cho máy chủ và ứng dụng
  sync.ts      giao thức đồng bộ
  brand.ts     tên sản phẩm
packages/dictionary/
  build/       tải dữ liệu mở, lọc, xếp nghĩa, cộng phần biên tập tay
  data/        kết quả, commit sẵn
  src/         tra cứu
packages/store/src/     IndexedDB, lưu, ôn, sao lưu, đồng bộ, gọi AI
packages/popup/src/     khung tra, nét gạch chân, đọc vùng bôi đen, dịch, đọc to
packages/design/        màu, chữ, logo, con mực
apps/extension/src/
  background/  phần nền: nơi duy nhất trong tiện ích chạm vào kho dữ liệu khi duyệt web
  content/     phần chạy trong trang
  pages/       khung mở ra khi bấm biểu tượng
apps/web/src/
  app/         khung ứng dụng, định tuyến, dữ liệu dùng chung
  sea/         vùng biển nằm sau mọi màn hình: nước, trời theo giờ, thuyền, đàn mực
  pages/       mỗi màn hình một thư mục
  ui/          thành phần dùng ở nhiều màn
apps/server/src/
  routes/      tài khoản, đồng bộ, AI
  ai/          ba nhà cung cấp, lời dặn cho từng việc, hạn mức
```

`packages/core` không biết gì về trình duyệt, cơ sở dữ liệu hay mạng, nên kiểm thử được bằng dữ liệu thuần và dùng lại được cho ứng dụng di động sau này.

## Vùng biển

Sau mọi màn hình là cùng một cảnh, dựng một lần trong `apps/web/src/sea/scene.ts`. Có ba lớp canvas: trời, nước và đáy biển vẽ bằng một shader WebGL2; thuyền, mực, cá vẽ bằng canvas 2D; mực loang lúc ôn từ là một mô phỏng chất lỏng nhỏ, chỉ chạy khi cần. Mỗi trang chọn một chỗ đặt máy quay trong `shots.ts`, chuyển trang thì máy quay lướt sang.

Cảnh ngừng vẽ khi thẻ bị ẩn. Khi người dùng tắt chuyển động, hoặc hệ điều hành đặt giảm chuyển động, nó chỉ vẽ lại lúc có gì đổi. `pace.ts` bấm giờ từng khung: máy vẽ không kịp thì nước giảm độ nét, vẫn không kịp thì biển tự đứng yên để trang còn bấm được, máy khoẻ lại thì chạy tiếp. Cửa sổ bị che nên trình duyệt chỉ cho vẽ mỗi giây một khung thì không tính là chậm. Không có WebGL2, hoặc trình duyệt phải giả lập card đồ hoạ, thì `PlainWater` vẽ nền nước đơn giản thay vào, và chỉ vẽ 30 khung mỗi giây.

Con mực vẽ bằng canvas 2D ở `packages/design/src/squid.ts` nên khung tra trên trang web lạ cũng dùng được mà không phải tải ảnh nào.

## Một lần tra từ

1. `content/` đọc vùng chọn và câu chứa nó, gửi cho phần nền.
2. Phần nền tìm trong từ điển. Từ điển chia thành 495 tệp theo hai chữ cái đầu, mỗi lần tra chỉ mở một hai tệp. Nó thử cả cụm trước ("wiped most of it out" ra "wipe out"), rồi mới tới từ đơn ở dạng gốc.
3. Khung tra hiện ngay, xếp nghĩa theo từ loại đoán được từ hai từ bên cạnh.
4. Nếu Chrome có bộ dịch, cả câu được dịch ngay trên máy. Nghĩa nào có mặt trong bản dịch thì được đẩy lên và chọn sẵn.
5. Bấm "Hỏi AI" thì câu mới được gửi tới máy chủ của bạn.
6. Bấm "Lưu từ": phần nền ghi từ và câu, rồi báo cho mọi thẻ đang mở vẽ lại nét gạch.

Khung tra luôn ghi rõ phần nào lấy từ đâu: "Nghĩa: từ điển offline", "Dịch máy, ngay trên máy bạn" (hoặc "gửi qua MyMemory"), và "Giải thích: AI".

## Dữ liệu trên máy

IndexedDB, tên `lexiflow`, khai báo ở `packages/store/src/db.ts`.

| Bảng | Khoá | Nội dung | Đồng bộ |
| --- | --- | --- | --- |
| `words` | `en:<từ dạng gốc>` | từ, nghĩa, từ loại, phiên âm, cấp độ, chủ đề, thẻ, bộ, ghi chú | có |
| `contexts` | băm của từ và câu | câu, bản dịch, dạng chữ đã gặp, tên trang, địa chỉ | có |
| `reviews` | ngẫu nhiên | từ, mức nhớ, dạng bài, giờ, từ bị chọn nhầm | có |
| `encounters` | từ, ngày, máy | số trang có gặp lại từ đó trong ngày | có |
| `settings` | tên | mục tiêu mỗi ngày, vốn từ, trình độ | có |
| `cards` | từ | trạng thái FSRS, tính lại được từ `reviews` | không |
| `docs` | ngẫu nhiên | bài đọc, chỗ đang đọc | không |
| `local` | tên | thẻ truy cập máy chủ, giao diện, trang đã tắt | không |
| `aiCache` | băm của câu hỏi | câu trả lời AI đã nhận, giữ 90 ngày | không |

Khoá của từ tính từ chính chữ của nó, nên hai máy cùng lưu "drought" khi mất mạng vẫn ra một bản ghi. Đó cũng là cách chống trùng.

## Dữ liệu trên máy chủ

D1, khai báo ở `apps/server/migrations/0001_init.sql`.

| Bảng | Cột |
| --- | --- |
| `accounts` | `id`, `recovery_hash`, `rev`, `ai_limit`, `created_at` |
| `devices` | `id`, `account_id`, `token_hash`, `name`, `created_at`, `last_seen` |
| `pairings` | `code_hash`, `account_id`, `expires_at` |
| `records` | `account_id`, `kind`, `id`, `data`, `updated_at`, `deleted`, `rev` |
| `ai_usage` | `scope`, `day`, `used` |
| `ai_cache` | `key`, `value`, `created_at` |

Mọi thứ đồng bộ nằm chung ở `records`, phần nội dung là JSON trong `data`. Máy chủ không cần hiểu bên trong, nên ứng dụng thêm trường mới mà không phải sửa cơ sở dữ liệu. `ai_limit` để trống là theo mức chung, có số là mức riêng, sẵn chỗ cho gói trả phí.

Khoá khôi phục, thẻ truy cập và mã ghép máy chỉ được lưu dưới dạng băm SHA-256. Chúng là chuỗi ngẫu nhiên đủ dài nên không cần thêm muối.

## Đồng bộ

Hai loại dữ liệu, hai cách gộp:

- **Lượt ôn chỉ có thêm.** Mỗi lượt là một bản ghi riêng, không bao giờ sửa. Trạng thái nhớ được tính lại bằng cách chạy lại toàn bộ lịch sử theo thứ tự giờ. Hai máy cùng ôn một từ lúc mất mạng thì cả hai lượt đều được tính, không máy nào đè máy nào. FSRS tắt phần ngẫu nhiên để hai máy luôn ra cùng một lịch.
- **Còn lại thì bản sửa sau thắng.** Bằng giờ nhau thì bản xoá thắng. Trình duyệt và máy chủ dùng cùng một luật, viết ở `incomingWins` và lặp lại trong câu SQL.

Một lượt đồng bộ gồm một lần gọi `POST /api/sync`: gửi tối đa 200 thay đổi kèm mốc đã nhận lần trước, nhận về tối đa 500 thay đổi của máy khác và mốc mới. Mỗi lần có máy gửi lên, `rev` của tài khoản tăng một. Cả lượt nằm trong một giao dịch, nên không máy nào thấy mốc mới mà thiếu dữ liệu của mốc đó.

Tiện ích đồng bộ 3 giây sau khi có thay đổi, lúc mở trình duyệt, và mỗi 30 phút. Khoá Web Locks giữ cho tiện ích và ứng dụng mở cùng lúc không gửi trùng.

## API

Gốc là `/api`. Trừ các đường mở tài khoản, mọi đường đều cần `Authorization: Bearer <thẻ>`. Lỗi luôn có dạng `{ "error": "mã", "message": "câu tiếng Việt cho người dùng" }`.

| Đường | Gửi | Nhận |
| --- | --- | --- |
| `GET /health` | | phiên bản, có cần mã mời không, AI bật hay tắt |
| `POST /accounts` | `device`, `invite?` | `token`, `recoveryKey` |
| `POST /accounts/recover` | `recoveryKey`, `device` | `token` |
| `DELETE /accounts/current` | | xoá tài khoản và mọi bản ghi |
| `POST /pair` | | `code`, `expiresAt` |
| `POST /pair/claim` | `code`, `device` | `token` |
| `GET /devices` | | các máy đã nối |
| `DELETE /devices/:id` | | ngắt một máy, `current` là máy này |
| `POST /sync` | `cursor`, `changes[]` | `cursor`, `changes[]`, `more` |
| `POST /ai/explain` | `term`, `sentence` | nghĩa trong câu, lý do, từ gần nghĩa, ví dụ, cấu trúc câu |
| `POST /ai/compare` | `a`, `b` | khác nhau ở đâu, mẹo, câu thử |
| `POST /ai/simplify` | `passage`, `level` | đoạn viết lại, bản dịch |
| `POST /ai/quiz` | `title`, `passage`, `level` | câu hỏi kèm câu làm chứng |
| `POST /ai/grade` | `term`, `meaning`, `sentence` | nhận xét, câu đã sửa |
| `POST /ai/story` | `words[]`, `level`, `theme` | truyện |
| `POST /ai/chat` | `messages[]`, `learner` | chữ về dần qua SSE |

| Mã lỗi | HTTP | Nghĩa |
| --- | --- | --- |
| `invalid` | 400 | dữ liệu gửi lên sai dạng |
| `unauthorized` | 401 | máy đã bị ngắt |
| `invite` | 403 | sai mã mời |
| `no_account`, `no_pairing`, `not_found` | 404 | không khớp tài khoản, mã ghép, địa chỉ |
| `too_many_devices` | 409 | quá 20 máy |
| `too_large` | 413 | gói gửi lên quá lớn |
| `ai_refused` | 422 | AI từ chối nội dung này |
| `too_fast`, `quota` | 429 | gọi dồn dập, hết lượt AI |
| `ai_setup`, `ai_unusable` | 502 | khoá AI sai, AI trả lời sai khuôn |
| `ai_disabled`, `ai_busy` | 503 | chưa bật AI, nhà cung cấp quá tải |

## AI

`apps/server/src/ai/provider.ts` chọn nhà cung cấp theo khoá đang có: `ANTHROPIC_API_KEY`, rồi `AI_BASE_URL`, rồi Workers AI. Thêm nhà cung cấp mới là thêm một tệp có hai hàm `answer` và `chat`.

Mỗi việc trong `tasks.ts` gồm lời dặn, khuôn dữ liệu trả về và một bước kiểm tra. Máy chủ không tin câu trả lời của mô hình:

- Sai khuôn, hoặc không qua kiểm tra, thì hỏi lại một lần. Vẫn hỏng thì báo lỗi và hoàn lại lượt.
- Câu hỏi đọc hiểu nào có "bằng chứng" không nằm nguyên văn trong bài thì bị bỏ.
- Chữ của người dùng và của trang web được đặt trong thẻ riêng, kèm lời dặn không làm theo mệnh lệnh nằm trong đó.

Lượt AI bị trừ trước khi gọi, trong một câu SQL có điều kiện, nên gọi song song cũng không vượt hạn mức. Ngoài mức cho mỗi tài khoản còn một mức cho cả máy chủ, để hoá đơn luôn có trần.

## Cách tính vài con số

| Con số | Cách tính |
| --- | --- |
| Độ đậm của mực | Công thức quên của FSRS-6, tính tới từng phần lẻ của ngày |
| Tới lượt ôn | Khi độ đậm xuống khoảng 90% |
| Nhớ chắc | Độ bền từ 21 ngày trở lên |
| "Bạn biết khoảng 89% số chữ" | Đếm mọi chữ trong bài, đưa về dạng gốc. Một chữ tính là biết khi đã nhớ chắc, tự đánh dấu biết, hoặc nằm trong số từ phổ biến ước lượng từ bài đo. Tên riêng và chữ ngoài danh sách 20.000 từ gốc không tính. |
| Từ nên học trước | Từ chưa biết, xếp theo số chữ gỡ được trong bài |
| Vốn từ | 40 từ thật chia 8 dải phổ biến và 10 từ bịa; tỉ lệ nhận bừa từ bịa được trừ khỏi tỉ lệ biết |
| Cặp dễ nhầm | Đã từng chọn nhầm khi ôn, hoặc khác nhau một hai chữ cái, hoặc nằm trong danh sách cặp hay lẫn |

## Kiểm thử

| Tầng | Chạy bằng | Có gì |
| --- | --- | --- |
| Luật học, chữ, kho dữ liệu | `npm test` | Vitest, IndexedDB giả lập |
| Máy chủ | `npm test` | Các đường API thật trên D1 và bộ đếm nhịp của Miniflare; hai máy đồng bộ chéo nhau |
| Đầu cuối | `npm run test:e2e` | Playwright mở Chromium có cài tiện ích, trang web mẫu, máy chủ chạy bằng Wrangler và một dịch vụ AI giả |

Không có kiểm thử tự động cho chất lượng câu trả lời của mô hình thật. `npm run ai:try` in cả tám việc ra để người đọc tự đánh giá.
