const test = require("node:test");
const assert = require("node:assert/strict");

const pool = require("../config/db");
const { createOrder } = require("../controllers/orderController");

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("creates an order with database prices and item snapshots", async () => {
  const originalConnect = pool.connect;
  const queries = [];
  let released = false;
  pool.connect = async () => ({
    async query(statement, params) {
      queries.push({ statement, params });
      if (statement.includes("SELECT id, name, price")) {
        return {
          rowCount: 1,
          rows: [{ id: "3", name: "Widget", price: "10.50" }],
        };
      }
      if (statement.includes("INSERT INTO orders")) {
        return {
          rows: [
            {
              id: 12,
              session_uuid: "session-1",
              total_amount: "21.00",
            },
          ],
        };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {
      released = true;
    },
  });

  try {
    const res = createResponse();
    await createOrder(
      {
        body: {
          sessionUuid: "session-1",
          totalAmount: 0,
          customerName: " Customer ",
          phone: "123",
          address: " Address ",
          items: [{ productId: "3", quantity: 2 }],
        },
        headers: { "user-agent": "test-agent" },
        user: { sub: "7" },
      },
      res,
    );

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.total_amount, "21.00");
    assert.deepEqual(res.body.items, [
      {
        product_id: "3",
        product_name: "Widget",
        quantity: 2,
        unit_price: "10.50",
      },
    ]);
    const orderInsert = queries.find(({ statement }) =>
      statement.includes("INSERT INTO orders"),
    );
    assert.equal(orderInsert.params[1], "7");
    assert.equal(orderInsert.params[2], 21);
    assert.equal(orderInsert.params[3], "Customer");
    assert.equal(released, true);
  } finally {
    pool.connect = originalConnect;
  }
});

test("rejects an invalid cart without opening a database connection", async () => {
  const originalConnect = pool.connect;
  let connected = false;
  pool.connect = async () => {
    connected = true;
    throw new Error("Unexpected database connection");
  };

  try {
    const res = createResponse();
    await createOrder({ body: { items: [] } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(connected, false);
  } finally {
    pool.connect = originalConnect;
  }
});
