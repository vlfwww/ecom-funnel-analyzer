import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

const createSchema = z.object({
  domain: z.string().min(1).max(255),
});

export function createProjectController({ pool }) {
  return {
    async list(req, res) {
      const { rows } = await pool.query(
        `SELECT id, domain, status, created_at, user_id
         FROM projects
         WHERE ($1::text = 'admin') OR user_id = $2
         ORDER BY created_at DESC`,
        [req.user.role, req.user.id],
      );
      return res.json({ projects: rows });
    },

    async create(req, res) {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const apiKey = `efa-${randomBytes(24).toString('hex')}`;
      const hash = createHash('sha256').update(apiKey).digest('hex');
      const { rows } = await pool.query(
        `INSERT INTO projects (user_id, domain, api_key_hash, status)
         VALUES ($1, $2, $3, 'active')
         RETURNING id, domain, status, created_at`,
        [req.user.id, parsed.data.domain, hash],
      );
      const snippet = `<script src="/tracker.js" data-key="${apiKey}" data-endpoint="/api/v1/collect" async></script>`;
      return res.status(201).json({
        project: rows[0],
        api_key: apiKey,
        tracker_snippet: snippet,
        note: 'Ключ показывается один раз. Сохраните его.',
      });
    },
  };
}
