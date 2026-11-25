import bcrypt from 'bcrypt';
import { z } from 'zod';
import { signToken } from '../middleware/auth.js';

const credsSchema = z.object({
  login: z.string().email().max(64),
  password: z.string().min(8).max(72),
});

const PROFILE_COLUMNS = `
  id, login, role, created_at,
  first_name, last_name, email, phone, address, avatar_url
`;

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    login: row.login,
    role: row.role,
    created_at: row.created_at,
    first_name: row.first_name || '',
    last_name: row.last_name || '',
    email: row.email || row.login,
    phone: row.phone || '',
    address: row.address || '',
    avatar_url: row.avatar_url || '',
  };
}

const optionalText = (max) =>
  z
    .string()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v == null ? undefined : String(v).trim()));

const profileSchema = z.object({
  first_name: optionalText(64),
  last_name: optionalText(64),
  email: z
    .string()
    .email()
    .max(128)
    .optional()
    .nullable()
    .transform((v) => (v == null ? undefined : String(v).trim().toLowerCase())),
  phone: optionalText(32),
  address: optionalText(500),
  avatar_url: z
    .string()
    .max(400_000)
    .optional()
    .nullable()
    .refine(
      (v) =>
        v == null ||
        v === '' ||
        v.startsWith('data:image/jpeg;base64,') ||
        v.startsWith('data:image/png;base64,') ||
        v.startsWith('data:image/webp;base64,') ||
        /^https?:\/\//i.test(v),
      { message: 'invalid_avatar' },
    )
    .transform((v) => (v == null ? undefined : v)),
});

export function createAuthController({ pool }) {
  return {
    async register(req, res) {
      const parsed = credsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const { login, password } = parsed.data;
      const hash = await bcrypt.hash(password, 12);
      const email = login.toLowerCase();
      try {
        const { rows } = await pool.query(
          `INSERT INTO users (login, password_hash, role, email)
           VALUES ($1, $2, 'client', $3)
           RETURNING ${PROFILE_COLUMNS}`,
          [email, hash, email],
        );
        const user = publicUser(rows[0]);
        const token = signToken(user);
        return res.status(201).json({ token, user });
      } catch (err) {
        if (err.code === '23505') {
          return res.status(409).json({ error: 'login_taken' });
        }
        throw err;
      }
    },

    async login(req, res) {
      const parsed = credsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      const { login, password } = parsed.data;
      const { rows } = await pool.query(
        `SELECT password_hash, ${PROFILE_COLUMNS} FROM users WHERE login = $1`,
        [login.toLowerCase()],
      );
      const row = rows[0];
      if (!row) return res.status(401).json({ error: 'unauthorized' });
      const ok = await bcrypt.compare(password, row.password_hash);
      if (!ok) return res.status(401).json({ error: 'unauthorized' });
      const user = publicUser(row);
      const token = signToken(user);
      return res.json({ token, user });
    },

    async me(req, res) {
      const { rows } = await pool.query(
        `SELECT ${PROFILE_COLUMNS} FROM users WHERE id = $1`,
        [req.user.id],
      );
      if (!rows[0]) return res.status(401).json({ error: 'unauthorized' });
      return res.json({ user: publicUser(rows[0]) });
    },

    async updateProfile(req, res) {
      const parsed = profileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const data = parsed.data;
      const fields = [];
      const values = [];
      const push = (col, val) => {
        values.push(val);
        fields.push(`${col} = $${values.length}`);
      };

      if (data.first_name !== undefined) push('first_name', data.first_name || null);
      if (data.last_name !== undefined) push('last_name', data.last_name || null);
      if (data.phone !== undefined) push('phone', data.phone || null);
      if (data.address !== undefined) push('address', data.address || null);
      if (data.avatar_url !== undefined) push('avatar_url', data.avatar_url || null);

      if (data.email !== undefined) {
        // e-mail профиля = логин для входа
        push('email', data.email);
        push('login', data.email);
      }

      if (!fields.length) {
        return res.status(422).json({ error: 'validation', details: { formErrors: ['empty'] } });
      }

      values.push(req.user.id);
      try {
        const { rows } = await pool.query(
          `UPDATE users SET ${fields.join(', ')}
           WHERE id = $${values.length}
           RETURNING ${PROFILE_COLUMNS}`,
          values,
        );
        if (!rows[0]) return res.status(401).json({ error: 'unauthorized' });
        return res.json({ user: publicUser(rows[0]) });
      } catch (err) {
        if (err.code === '23505') {
          return res.status(409).json({ error: 'email_taken' });
        }
        throw err;
      }
    },

    async changePassword(req, res) {
      const schema = z
        .object({
          currentPassword: z.string().min(1),
          newPassword: z.string().min(8).max(72),
          confirmPassword: z.string().min(1).optional(),
        })
        .refine(
          (v) => v.confirmPassword == null || v.confirmPassword === v.newPassword,
          { message: 'password_mismatch', path: ['confirmPassword'] },
        );
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const { rows } = await pool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id],
      );
      if (!rows[0]) return res.status(401).json({ error: 'unauthorized' });
      const ok = await bcrypt.compare(parsed.data.currentPassword, rows[0].password_hash);
      if (!ok) return res.status(401).json({ error: 'unauthorized' });
      const hash = await bcrypt.hash(parsed.data.newPassword, 12);
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
      return res.json({ ok: true });
    },
  };
}
