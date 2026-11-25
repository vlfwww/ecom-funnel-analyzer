import { z } from 'zod';

const placeSchema = z.object({
  sessionId: z.string().uuid(),
  customer_name: z.string().min(1).max(200),
  phone: z.string().min(5).max(40),
  address: z.string().min(5).max(500),
  items: z.array(z.object({
    product_id: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().positive(),
  })).min(1),
});

export function createOrderController({ pool }) {
  return {
    async place(req, res) {
      const parsed = placeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation', details: parsed.error.flatten() });
      }
      const data = parsed.data;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const proj = await client.query('SELECT id FROM projects ORDER BY id LIMIT 1');
        if (!proj.rows[0]) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'no_project' });
        }
        await client.query(
          `INSERT INTO sessions (id, project_id, outcome, user_id, ended_at)
           VALUES ($1, $2, 'ordered', $3, NOW())
           ON CONFLICT (id) DO UPDATE
             SET outcome = 'ordered', ended_at = NOW(),
                 user_id = COALESCE($3, sessions.user_id)`,
          [data.sessionId, proj.rows[0].id, req.user.id],
        );

        let total = 0;
        const lines = [];
        for (const item of data.items) {
          const { rows } = await client.query(
            `SELECT id, title, price, stock FROM products
             WHERE id = $1 AND archived_at IS NULL
             FOR UPDATE`,
            [item.product_id],
          );
          const product = rows[0];
          if (!product) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'product_not_found', product_id: item.product_id });
          }
          if (product.stock < item.quantity) {
            await client.query('ROLLBACK');
            return res.status(409).json({
              error: 'insufficient_stock',
              product_id: product.id,
              title: product.title,
              available: product.stock,
            });
          }
          await client.query(
            'UPDATE products SET stock = stock - $1 WHERE id = $2',
            [item.quantity, product.id],
          );
          const unit = Number(product.price);
          total += unit * item.quantity;
          lines.push({ product_id: product.id, quantity: item.quantity, unit_price: unit });
        }

        const { rows: orderRows } = await client.query(
          `INSERT INTO orders (session_id, user_id, total, status, customer_name, phone, address)
           VALUES ($1, $2, $3, 'new', $4, $5, $6)
           RETURNING *`,
          [data.sessionId, req.user.id, total, data.customer_name, data.phone, data.address],
        );
        const order = orderRows[0];
        for (const line of lines) {
          await client.query(
            `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
             VALUES ($1, $2, $3, $4)`,
            [order.id, line.product_id, line.quantity, line.unit_price],
          );
        }
        await client.query(
          `INSERT INTO order_status_history (order_id, status, changed_by)
           VALUES ($1, 'new', $2)`,
          [order.id, req.user.id],
        );
        await client.query('COMMIT');
        return res.status(201).json({ order: { ...order, items: lines } });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async myOrders(req, res) {
      const status = req.query.status ? String(req.query.status) : null;
      const sort = req.query.sort === 'asc' ? 'ASC' : 'DESC';
      const params = [req.user.id];
      let where = 'WHERE o.user_id = $1';
      if (status) {
        params.push(status);
        where += ` AND o.status = $${params.length}`;
      }
      const { rows } = await pool.query(
        `SELECT o.*, COALESCE(json_agg(json_build_object(
            'product_id', oi.product_id, 'quantity', oi.quantity, 'unit_price', oi.unit_price,
            'title', p.title, 'image_url', p.image_url
          ) ORDER BY oi.product_id) FILTER (WHERE oi.product_id IS NOT NULL), '[]') AS items
         FROM orders o
         LEFT JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN products p ON p.id = oi.product_id
         ${where}
         GROUP BY o.id
         ORDER BY o.created_at ${sort}`,
        params,
      );
      return res.json({ orders: rows });
    },

    async listAll(req, res) {
      const q = String(req.query.q || '').trim();
      const status = req.query.status ? String(req.query.status) : null;
      const params = [];
      const where = [];
      if (q) {
        params.push(`%${q}%`);
        where.push(`(o.customer_name ILIKE $${params.length} OR o.id::text ILIKE $${params.length})`);
      }
      if (status) {
        params.push(status);
        where.push(`o.status = $${params.length}`);
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT o.*, u.login AS user_login,
           COALESCE(json_agg(json_build_object(
             'product_id', oi.product_id, 'quantity', oi.quantity, 'unit_price', oi.unit_price,
             'title', p.title, 'image_url', p.image_url
           ) ORDER BY oi.product_id) FILTER (WHERE oi.product_id IS NOT NULL), '[]') AS items
         FROM orders o
         LEFT JOIN users u ON u.id = o.user_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN products p ON p.id = oi.product_id
         ${whereSql}
         GROUP BY o.id, u.login
         ORDER BY o.created_at DESC
         LIMIT 200`,
        params,
      );
      const sum = rows.reduce((s, r) => s + Number(r.total), 0);
      return res.json({ orders: rows, sales_total: sum });
    },

    async getOne(req, res) {
      const id = Number(req.params.id);
      const { rows } = await pool.query(
        `SELECT o.*, u.login AS user_login
         FROM orders o
         LEFT JOIN users u ON u.id = o.user_id
         WHERE o.id = $1`,
        [id],
      );
      if (!rows[0]) return res.status(404).json({ error: 'not_found' });
      if (req.user.role === 'client' && rows[0].user_id !== req.user.id) {
        return res.status(403).json({ error: 'forbidden' });
      }
      const items = await pool.query(
        `SELECT oi.*, p.title, p.image_url FROM order_items oi
         JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1`,
        [id],
      );
      const history = await pool.query(
        `SELECT h.*, u.login AS changed_by_login
         FROM order_status_history h
         LEFT JOIN users u ON u.id = h.changed_by
         WHERE h.order_id = $1 ORDER BY h.changed_at`,
        [id],
      );
      return res.json({ order: rows[0], items: items.rows, history: history.rows });
    },

    async updateStatus(req, res) {
      const id = Number(req.params.id);
      const status = String(req.body?.status || '');
      const allowed = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
      if (!allowed.includes(status)) {
        return res.status(422).json({ error: 'invalid_status' });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
          [status, id],
        );
        if (!rows[0]) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'not_found' });
        }
        await client.query(
          `INSERT INTO order_status_history (order_id, status, changed_by)
           VALUES ($1, $2, $3)`,
          [id, status, req.user.id],
        );
        await client.query('COMMIT');
        return res.json({ order: rows[0] });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
