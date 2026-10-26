ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users (id) ON DELETE SET NULL;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'processing'
  CHECK (status IN ('processing', 'shipped', 'delivered', 'cancelled'));

UPDATE orders
SET user_id = sessions.user_id
FROM sessions
WHERE orders.session_uuid = sessions.session_uuid
  AND orders.user_id IS NULL
  AND sessions.user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders (user_id);
