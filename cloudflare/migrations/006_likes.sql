-- 口コミの「いいね」（v161）。Worker が自分で作るので、通常は実行不要（予備）
CREATE TABLE IF NOT EXISTS likes (
  sub_id     TEXT    NOT NULL,
  liker      TEXT    NOT NULL,
  ip_hash    TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (sub_id, liker)
);
CREATE INDEX IF NOT EXISTS idx_likes_ip ON likes(ip_hash, created_at);
