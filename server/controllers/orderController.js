const pool = require("../config/db");

const getOrders = async (req, res) => {
  try {
    const isPersonal = req.path === "/orders/me";
    const result = await pool.query(
      `SELECT orders.*,
              COALESCE(
                json_agg(
                  json_build_object(
                    'product_id', order_items.product_id,
                    'product_name', order_items.product_name,
                    'quantity', order_items.quantity,
                    'unit_price', order_items.unit_price
                  )
                ) FILTER (WHERE order_items.id IS NOT NULL),
                '[]'::json
              ) AS items
       FROM orders
       LEFT JOIN order_items ON order_items.order_id = orders.id
       ${isPersonal ? "WHERE orders.user_id = $1" : ""}
       GROUP BY orders.id
       ORDER BY orders.created_at DESC`,
      isPersonal ? [req.user.sub] : [],
    );
    return res.json(result.rows);
  } catch (err) {
    console.error("Order list request failed:", err);
    return res.status(500).json({
      success: false,
      message: "Не удалось загрузить список заказов",
    });
  }
};

const updateOrderStatus = async (req, res) => {
  const { status } = req.body ?? {};
  if (
    !/^\d+$/.test(String(req.params.id)) ||
    !["processing", "shipped", "delivered", "cancelled"].includes(status)
  ) {
    return res.status(400).json({ message: "Укажите корректный статус заказа" });
  }
  try {
    const result = await pool.query(
      "UPDATE orders SET status = $1 WHERE id = $2 RETURNING id, status",
      [status, req.params.id],
    );
    if (!result.rowCount) {
      return res.status(404).json({ message: "Заказ не найден" });
    }
    return res.json(result.rows[0]);
  } catch (error) {
    console.error("Order status update failed:", error);
    return res.status(500).json({ message: "Не удалось изменить статус заказа" });
  }
};

const createOrder = async (req, res) => {
  const { sessionUuid, customerName, phone, address, items } = req.body ?? {};
  const requiredTextFields = [customerName, phone, address];
  if (
    typeof sessionUuid !== "string" ||
    !sessionUuid.trim() ||
    sessionUuid.length > 100 ||
    requiredTextFields.some(
      (value) =>
        typeof value !== "string" || !value.trim() || value.trim().length > 500,
    ) ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Проверьте данные покупателя и состав заказа",
    });
  }

  const quantitiesByProductId = new Map();
  for (const item of items) {
    if (
      !item ||
      (typeof item.productId !== "string" &&
        typeof item.productId !== "number") ||
      (typeof item.productId === "number" &&
        !Number.isSafeInteger(item.productId)) ||
      !/^\d+$/.test(String(item.productId)) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Состав заказа содержит некорректный товар или количество",
      });
    }

    const productId = String(item.productId).replace(/^0+(?=\d)/, "");
    if (
      productId.length > 19 ||
      (productId.length === 19 && productId > "9223372036854775807")
    ) {
      return res.status(400).json({
        success: false,
        message: "Состав заказа содержит некорректный товар или количество",
      });
    }
    const quantity =
      (quantitiesByProductId.get(productId) ?? 0) + item.quantity;
    if (quantity > 1000) {
      return res.status(400).json({
        success: false,
        message: "Количество товара в заказе превышает допустимое",
      });
    }
    quantitiesByProductId.set(productId, quantity);
  }

  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO sessions (session_uuid, user_id, user_agent)
       VALUES ($1, $2, $3)
       ON CONFLICT (session_uuid) DO UPDATE
       SET user_id = COALESCE(EXCLUDED.user_id, sessions.user_id),
           user_agent = COALESCE(EXCLUDED.user_agent, sessions.user_agent),
           last_seen_at = NOW()`,
      [
        sessionUuid.trim(),
        req.user?.sub ?? null,
        req.headers?.["user-agent"] ?? null,
      ],
    );
    const productResult = await client.query(
      `SELECT id, name, price
       FROM products
       WHERE id = ANY($1::bigint[])`,
      [[...quantitiesByProductId.keys()]],
    );

    if (productResult.rowCount !== quantitiesByProductId.size) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Один или несколько товаров больше не доступны",
      });
    }

    const productsById = new Map(
      productResult.rows.map((product) => [String(product.id), product]),
    );
    const lineItems = [...quantitiesByProductId].map(
      ([productId, quantity]) => ({
        ...productsById.get(productId),
        quantity,
      }),
    );
    const totalCents = lineItems.reduce((sum, item) => {
      const unitPriceCents = Math.round(Number(item.price) * 100);
      return sum + unitPriceCents * item.quantity;
    }, 0);

    if (!Number.isSafeInteger(totalCents)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Сумма заказа превышает допустимое значение",
      });
    }

    const orderResult = await client.query(
      `INSERT INTO orders
         (session_uuid, user_id, total_amount, customer_name, phone, address)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        sessionUuid.trim(),
        req.user?.sub ?? null,
        totalCents / 100,
        customerName.trim(),
        phone.trim(),
        address.trim(),
      ],
    );
    const order = orderResult.rows[0];

    for (const item of lineItems) {
      await client.query(
        `INSERT INTO order_items
           (order_id, product_id, product_name, quantity, unit_price)
         VALUES ($1, $2, $3, $4, $5)`,
        [order.id, item.id, item.name, item.quantity, item.price],
      );
    }

    await client.query("COMMIT");
    return res.status(201).json({
      ...order,
      items: lineItems.map((item) => ({
        product_id: item.id,
        product_name: item.name,
        quantity: item.quantity,
        unit_price: item.price,
      })),
    });
  } catch (err) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Order transaction rollback failed:", rollbackError);
      }
    }
    console.error("Order creation failed:", err);
    return res.status(500).json({
      success: false,
      message: "Не удалось оформить заказ",
    });
  } finally {
    client?.release();
  }
};

module.exports = { createOrder, getOrders, updateOrderStatus };
