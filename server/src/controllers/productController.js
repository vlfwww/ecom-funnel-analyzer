import { z } from 'zod';

const imageUrlSchema = z
  .string()
  .max(500_000)
  .refine(
    (v) =>
      v === '' ||
      v.startsWith('/') ||
      v.startsWith('data:image/jpeg;base64,') ||
      v.startsWith('data:image/png;base64,') ||
      v.startsWith('data:image/webp;base64,') ||
      /^https?:\/\//i.test(v),
    { message: 'invalid_image' },
  );

const productSchema = z.object({
  title: z.string().min(1).max(200),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  category: z.string().min(1).max(100),
  image_url: imageUrlSchema.optional(),
  project_id: z.number().int().positive().optional(),
});

export function createProductController({ pool }) {
  return {
    async list(req, res) {
      const q = String(req.query.q || '').trim();
      const category = String(req.query.category || '').trim();
      const sort = String(req.query.sort || 'title');
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
      const offset = (page - 1) * limit;
      const minPrice = req.query.min_price != null ? Number(req.query.min_price) : null;
      const maxPrice = req.query.max_price != null ? Number(req.query.max_price) : null;
      const projectId = req.query.project_id ? Number(req.query.project_id) : null;

      const where = ['archived_at IS NULL'];
      const params = [];
      if (q) {
        params.push(`%${q}%`);
        where.push(`title ILIKE $${params.length}`);
      }
      if (category) {
        params.push(category);
        where.push(`category = $${params.length}`);
      }
      if (minPrice != null && !Number.isNaN(minPrice)) {
        params.push(minPrice);
        where.push(`price >= $${params.length}`);
      }
      if (maxPrice != null && !Number.isNaN(maxPrice)) {
        params.push(maxPrice);
        where.push(`price <= $${params.length}`);
      }
      if (projectId) {
        params.push(projectId);
        where.push(`project_id = $${params.length}`);
      }

      const order =
        sort === 'price_asc' ? 'price ASC' :
        sort === 'price_desc' ? 'price DESC' :
        sort === 'newest' ? 'created_at DESC' :
        'title ASC';

      const whereSql = `WHERE ${where.join(' AND ')}`;
      const countRes = await pool.query(
        `SELECT count(*)::int AS n FROM products ${whereSql}`,
        params,
      );
      const categoriesRes = await pool.query(
        `SELECT DISTINCT category FROM products
         WHERE archived_at IS NULL AND category IS NOT NULL AND category <> ''
         ORDER BY category`,
      );
      params.push(limit, offset);
      const { rows } = await pool.query(
        `SELECT id, project_id, title, price, stock, category, image_url, created_at
         FROM products ${whereSql}
         ORDER BY ${order}
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      return res.json({
        items: rows,
        page,
        limit,
        total: countRes.rows[0].n,
        categories: categoriesRes.rows.map((r) => r.category),
      });
    },

    async getOne(req, res) {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id < 1) {
        return res.status(404).json({ error: 'not_found' });
      }
      const { rows } = await pool.query(
        `SELECT id, project_id, title, price, stock, category, image_url, created_at
         FROM products WHERE id = $1 AND archived_at IS NULL`,
        [id],
      );
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      return res.json({ product: rows[0] });
    },

    async create(req, res) {
      const parsed = productSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const p = parsed.data;
      let projectId = p.project_id;
      if (!projectId) {
        const r = await pool.query('SELECT id FROM projects ORDER BY id LIMIT 1');
        projectId = r.rows[0]?.id;
      }
      if (!projectId) return res.status(400).json({ error: 'no_project' });
      const { rows } = await pool.query(
        `INSERT INTO products (project_id, title, price, stock, category, image_url)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING *`,
        [projectId, p.title, p.price, p.stock, p.category, p.image_url || ''],
      );
      return res.status(201).json({ product: rows[0] });
    },

    async update(req, res) {
      const id = Number(req.params.id);
      const parsed = productSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const fields = parsed.data;
      const keys = Object.keys(fields);
      if (!keys.length) return res.status(422).json({ error: 'empty' });
      const sets = keys.map((k, i) => `${k} = $${i + 2}`);
      const values = keys.map((k) => fields[k]);
      const { rows } = await pool.query(
        `UPDATE products SET ${sets.join(', ')}
         WHERE id = $1 AND archived_at IS NULL
         RETURNING *`,
        [id, ...values],
      );
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      return res.json({ product: rows[0] });
    },

    async remove(req, res) {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id < 1) {
        return res.status(404).json({ error: 'not_found' });
      }

      // Жёсткое удаление, если товар нигде не фигурирует в заказах
      try {
        const { rowCount } = await pool.query(
          'DELETE FROM products WHERE id = $1 AND archived_at IS NULL',
          [id],
        );
        if (rowCount) return res.status(204).end();
      } catch (err) {
        // 23503 = foreign_key_violation (товар есть в order_items)
        if (err?.code !== '23503') throw err;
      }

      // Иначе — архивация: пропадает из каталога, заказы сохраняют ссылку
      const { rowCount } = await pool.query(
        `UPDATE products SET archived_at = NOW()
         WHERE id = $1 AND archived_at IS NULL`,
        [id],
      );
      if (!rowCount) return res.status(404).json({ error: 'not_found' });
      return res.status(204).end();
    },
  };
}
