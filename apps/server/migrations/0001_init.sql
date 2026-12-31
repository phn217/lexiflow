-- Tài khoản ẩn danh: không email, không tên. Chỉ lưu bản băm của khoá khôi phục.
CREATE TABLE accounts (
  id            TEXT    PRIMARY KEY,
  recovery_hash TEXT    NOT NULL UNIQUE,
  rev           INTEGER NOT NULL DEFAULT 0, -- tăng một đơn vị mỗi lần có máy gửi thay đổi lên
  ai_limit      INTEGER,                    -- NULL: theo mức chung; có số: mức riêng của tài khoản này
  created_at    INTEGER NOT NULL
);

CREATE TABLE devices (
  id         TEXT    PRIMARY KEY,
  account_id TEXT    NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT    NOT NULL UNIQUE,
  name       TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL
);
CREATE INDEX devices_by_account ON devices(account_id);

-- Mã ghép máy dùng một lần, sống 10 phút.
CREATE TABLE pairings (
  code_hash  TEXT    PRIMARY KEY,
  account_id TEXT    NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX pairings_by_account ON pairings(account_id);

-- Mọi thứ được đồng bộ nằm chung một bảng: từ, câu, lượt ôn, lần gặp lại, cài đặt.
-- Máy chủ không cần hiểu bên trong `data`, nên ứng dụng thêm trường mới không phải sửa cơ sở dữ liệu.
CREATE TABLE records (
  account_id TEXT    NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL,
  id         TEXT    NOT NULL,
  data       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  rev        INTEGER NOT NULL,
  PRIMARY KEY (account_id, kind, id)
) WITHOUT ROWID;
CREATE INDEX records_by_rev ON records(account_id, rev);

-- Đếm lượt AI theo ngày. scope là mã tài khoản, hoặc '*' cho tổng cả máy chủ.
CREATE TABLE ai_usage (
  scope TEXT    NOT NULL,
  day   TEXT    NOT NULL,
  used  INTEGER NOT NULL,
  PRIMARY KEY (scope, day)
) WITHOUT ROWID;

-- Đáp án dùng chung cho câu hỏi không chứa chữ riêng của ai (ví dụ so sánh hai từ).
CREATE TABLE ai_cache (
  key        TEXT    PRIMARY KEY,
  value      TEXT    NOT NULL,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
