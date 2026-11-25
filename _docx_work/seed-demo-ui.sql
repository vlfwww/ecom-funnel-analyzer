DELETE FROM projects WHERE id = 3 AND NOT EXISTS (SELECT 1 FROM sessions WHERE project_id = 3);

INSERT INTO orders (user_id, session_id, customer_name, phone, address, total, status)
SELECT 1, s.id, 'Ivan Petrov', '+375291112233', 'Minsk', 10380, 'confirmed'
FROM sessions s WHERE s.project_id = 1
ORDER BY started_at DESC
LIMIT 1;

INSERT INTO orders (user_id, session_id, customer_name, phone, address, total, status)
SELECT 1, s.id, 'Anna Smirnova', '+375297778899', 'Minsk', 24990, 'new'
FROM sessions s WHERE s.project_id = 1
ORDER BY started_at DESC
OFFSET 1 LIMIT 1;

INSERT INTO orders (user_id, session_id, customer_name, phone, address, total, status)
SELECT 1, s.id, 'Petr Ivanov', '+375293334455', 'Grodno', 7890, 'shipped'
FROM sessions s WHERE s.project_id = 1
ORDER BY started_at DESC
OFFSET 2 LIMIT 1;

INSERT INTO order_items (order_id, product_id, title, price, quantity)
SELECT o.id, p.id, p.title, p.price, 1
FROM orders o
CROSS JOIN LATERAL (
  SELECT id, title, price FROM products ORDER BY id LIMIT 1
) p
WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id);

INSERT INTO order_status_history (order_id, status, changed_by)
SELECT id, status, 3 FROM orders
WHERE NOT EXISTS (SELECT 1 FROM order_status_history h WHERE h.order_id = orders.id);

SELECT 'projects' AS t, count(*) FROM projects
UNION ALL SELECT 'orders', count(*) FROM orders
UNION ALL SELECT 'sessions', count(*) FROM sessions;
