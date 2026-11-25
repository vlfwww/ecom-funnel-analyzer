-- Мягкое удаление: товар из заказа нельзя стереть жёстко (FK RESTRICT)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS products_archived_at_idx ON products (archived_at);
