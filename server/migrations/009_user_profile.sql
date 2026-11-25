-- Профиль пользователя: персональные данные и аватар
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_name VARCHAR(64),
  ADD COLUMN IF NOT EXISTS last_name VARCHAR(64),
  ADD COLUMN IF NOT EXISTS email VARCHAR(128),
  ADD COLUMN IF NOT EXISTS phone VARCHAR(32),
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Для существующих аккаунтов login уже является e-mail
UPDATE users SET email = login WHERE email IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_uidx ON users (email)
  WHERE email IS NOT NULL;
