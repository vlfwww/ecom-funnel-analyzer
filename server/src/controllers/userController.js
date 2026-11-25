import { z } from 'zod';

export function createUserController({ pool }) {
  return {
    async list(req, res) {
      const q = String(req.query.q || '').trim();
      const role = req.query.role ? String(req.query.role) : null;
      const params = [];
      const where = [];
      if (q) {
        params.push(`%${q}%`);
        where.push(
          `(login ILIKE $${params.length} OR email ILIKE $${params.length} OR first_name ILIKE $${params.length} OR last_name ILIKE $${params.length})`,
        );
      }
      if (role) {
        params.push(role);
        where.push(`role = $${params.length}`);
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT id, login, role, created_at, first_name, last_name, email, phone, avatar_url
         FROM users ${whereSql} ORDER BY created_at DESC`,
        params,
      );
      return res.json({ users: rows });
    },

    async updateRole(req, res) {
      const id = Number(req.params.id);
      const parsed = z.object({
        role: z.enum(['client', 'analyst', 'admin']),
      }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation' });
      }
      if (id === req.user.id) {
        return res.status(400).json({ error: 'cannot_change_own_role' });
      }
      const { rows } = await pool.query(
        `UPDATE users SET role = $1 WHERE id = $2
         RETURNING id, login, role, created_at, first_name, last_name, email, phone, avatar_url`,
        [parsed.data.role, id],
      );
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      return res.json({ user: rows[0] });
    },
  };
}
