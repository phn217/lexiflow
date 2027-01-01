# Triển khai

Có ba thứ để đưa lên, thứ nào cũng dùng được một mình:

| | Để làm gì | Chi phí |
| --- | --- | --- |
| [Cloudflare](#máy-chủ-trên-cloudflare) | Bản web, đồng bộ, AI | 0 đồng ở quy mô cá nhân và nhóm nhỏ |
| [GitHub](#github) | Bản web không đồng bộ sẵn, trang tải tiện ích | 0 đồng |
| [Chrome Web Store](#chrome-web-store) | Cài tiện ích bằng một cú bấm | 5 đô, trả một lần |

## Máy chủ trên Cloudflare

Cần một [tài khoản Cloudflare](https://dash.cloudflare.com/sign-up), không cần thẻ thanh toán.

```sh
npm install
npx wrangler login     # mở trình duyệt để đăng nhập
npm run db:create      # tạo cơ sở dữ liệu tên lexiflow, chỉ chạy một lần
npm run deploy         # dựng bản web, tạo bảng, đưa tất cả lên
```

Lệnh cuối in ra địa chỉ dạng `https://lexiflow.<tên-bạn>.workers.dev`. Mở nó ra là bản web, và cũng chính là địa chỉ máy chủ để điền vào tiện ích: Cài đặt, mục Đồng bộ.

Nên đặt ngay mã mời, để chỉ người bạn cho phép mới mở được tài khoản:

```sh
npx wrangler secret put SIGNUP_CODE --config apps/server/wrangler.jsonc
```

Cập nhật bản mới thì kéo mã về rồi chạy lại `npm install` và `npm run deploy`. Bảng mới được thêm tự động, dữ liệu cũ giữ nguyên.

Lấy bản sao lưu toàn bộ cơ sở dữ liệu:

```sh
npx wrangler d1 export lexiflow --remote --output sao-luu.sql --config apps/server/wrangler.jsonc
```

### Bật AI

Chọn một trong ba cách. Đặt mã mời trước khi bật, vì từ lúc này mỗi lượt gọi có thể tốn tiền của bạn.

**Miễn phí, không cần khoá.** Mở `apps/server/wrangler.jsonc`, bỏ hai dấu gạch ở dòng `"ai"` cuối tệp, rồi `npm run deploy`.

**Anthropic.** Lấy khoá ở [platform.claude.com](https://platform.claude.com), rồi:

```sh
npx wrangler secret put ANTHROPIC_API_KEY --config apps/server/wrangler.jsonc
npx wrangler secret put AI_MODEL --config apps/server/wrangler.jsonc    # tuỳ chọn, ví dụ claude-haiku-5-5
```

**Dịch vụ khác nói chuẩn OpenAI.** Đặt `AI_BASE_URL`, `AI_MODEL` và `AI_API_KEY` bằng cùng lệnh đó. Ví dụ địa chỉ của Gemini là `https://generativelanguage.googleapis.com/v1beta/openai`.

Trước khi mở cho người khác, điền khoá vào `apps/server/.dev.vars` rồi chạy `npm run ai:try` và đọc thử tám câu trả lời.

### AI tốn bao nhiêu

Ước tính cho một lượt giải thích từ, khoảng 1.700 token gửi đi và 900 token nhận về, theo giá niêm yết tháng 12 năm 2026:

| Mô hình | Một lượt | Một người dùng 20 lượt mỗi ngày, cả tháng |
| --- | --- | --- |
| Gemma 4 26B trên Cloudflare | khoảng 33 neuron | 0 đồng: gói miễn phí có 10.000 neuron, tức khoảng 300 lượt mỗi ngày |
| `claude-haiku-5-5` | 0,06 cent | 0,4 đô |
| `claude-sonnet-5-6` | 1,2 cent | 7 đô |
| `claude-opus-5-6` (mặc định khi có khoá Anthropic) | 2,5 cent | 15 đô |

Đây là phép tính từ độ dài lời dặn, chưa phải số đo từ hoá đơn thật. Truyện và câu hỏi đọc hiểu dài hơn, tốn gấp hai ba lần.

Hai con số trong `apps/server/wrangler.jsonc` giữ hoá đơn trong tầm tay: mỗi tài khoản 50 lượt một ngày, cả máy chủ 100 lượt một ngày. Dùng Opus hết mức đó thì khoảng 2,5 đô một ngày. Có nhiều người dùng thì nâng con số thứ hai lên, và cân nhắc Haiku.

Hai điều riêng của Opus 5.6: Anthropic giữ dữ liệu gửi đi 30 ngày, và khi bộ lọc an toàn từ chối nhầm thì máy chủ này đã bật sẵn việc tự chuyển sang mô hình khác. Haiku không có bước chuyển đó.

### Gói miễn phí chịu được tới đâu

| Giới hạn mỗi ngày | Khoảng bao nhiêu |
| --- | --- |
| 100.000 lượt gọi `/api` | Khoảng 1.000 người đồng bộ đều đặn. Mở bản web không tính vào đây. |
| 100.000 dòng ghi vào D1 | Khoảng 300 người học chăm, vì mỗi lượt ôn hay từ mới là hai ba dòng. Đây là chỗ chạm trần trước. |
| 500 MB cho cả cơ sở dữ liệu (không tính theo ngày) | Khoảng 200.000 từ kèm câu và lịch sử ôn |

Ba con số bên phải là ước tính. Quá mức trong ngày thì đồng bộ báo lỗi tới 7 giờ sáng hôm sau, còn mọi thứ trên máy người dùng vẫn chạy bình thường. Gói 5 đô một tháng nâng mức ghi lên 50 triệu dòng mỗi tháng.

## GitHub

Ba việc tự động nằm sẵn trong `.github/workflows`:

- `check.yml` chạy toàn bộ kiểm thử mỗi khi có mã mới.
- `pages.yml` đưa bản web lên GitHub Pages. Cần bật một lần ở Settings, Pages, mục Source chọn "GitHub Actions", rồi vào thẻ Actions bấm chạy việc này. Chưa bật thì nó tự bỏ qua.
- `release.yml` dựng `muc-extension.zip` và tạo trang phát hành khi có thẻ `v...`.

Chép dự án sang kho khác thì sửa địa chỉ `repo` trong `packages/core/src/brand.ts`, để màn Cài đặt dẫn đúng tới trang tải tiện ích của kho đó.

Đã có máy chủ Cloudflare thì thêm biến `SERVER_URL` ở Settings, Secrets and variables, Actions, thẻ Variables. Bản web và tiện ích dựng ra sau đó sẽ điền sẵn địa chỉ này.

Phát hành bản mới:

```sh
npm version 0.3.0 --workspaces --include-workspace-root --no-git-tag-version
git commit -a   # dòng đầu ghi "Mực 0.3.0", cách một dòng rồi ghi có gì mới
git tag v0.3.0
git push origin main v0.3.0
```

Phần có gì mới trong lời commit ấy sẽ hiện nguyên trên trang phát hành.

## Chrome Web Store

Cài từ tệp zip bắt người dùng bật chế độ nhà phát triển, nên muốn có nhiều người dùng thì phải lên cửa hàng.

```sh
node apps/extension/build.ts --store --zip
```

1. Đăng ký tài khoản nhà phát triển ở [Chrome Web Store](https://chrome.google.com/webstore/devconsole), phí 5 đô trả một lần.
2. Tải `apps/extension/muc-extension.zip` lên.
3. Phần giải trình quyền: chép bảng trong [PRIVACY.md](PRIVACY.md#quyền-của-tiện-ích). Cần một trang chính sách riêng tư công khai, có thể dùng chính tệp đó trên GitHub.
4. Ảnh minh hoạ: lấy trong `docs/images`, cửa hàng cần cỡ 1280 × 800.

Bản trên cửa hàng có mã tiện ích khác với bản cài từ zip, nên Chrome coi là hai tiện ích và kho từ không tự chuyển sang. Người đang dùng bản zip cần bật đồng bộ, hoặc tải bản sao lưu ở Cài đặt rồi nhập vào bản mới.
