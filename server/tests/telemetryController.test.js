const test = require("node:test");
const assert = require("node:assert/strict");

const pool = require("../config/db");
const { acceptTelemetry } = require("../controllers/telemetryController");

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

test("stores validated telemetry batches as JSON", async () => {
  const originalConnect = pool.connect;
  const queries = [];
  let released = false;
  pool.connect = async () => ({
    async query(statement, params) {
      queries.push({ statement, params });
      return { rowCount: 1, rows: [] };
    },
    release() {
      released = true;
    },
  });

  const events = [
    {
      type: "click",
      x: 20,
      y: 30,
      value: "sensitive",
      timestamp: Date.now(),
      viewportWidth: 1280,
      viewportHeight: 720,
    },
  ];
  try {
    const res = createResponse();
    await acceptTelemetry(
      {
        body: { sessionUuid: "session_1", events },
        headers: { "user-agent": "test-agent" },
      },
      res,
    );

    assert.equal(res.statusCode, 202);
    assert.equal(res.body.accepted, 1);
    const storedEvents = JSON.parse(
      queries.find(({ statement }) => statement.includes("INSERT INTO telemetry"))
        .params[1],
    );
    assert.equal(storedEvents[0].type, "click");
    assert.equal("value" in storedEvents[0], false);
    assert.equal(released, true);
  } finally {
    pool.connect = originalConnect;
  }
});

test("rejects telemetry containing input values or invalid coordinates", async () => {
  const originalConnect = pool.connect;
  let connected = false;
  pool.connect = async () => {
    connected = true;
    throw new Error("Unexpected database connection");
  };

  try {
    const res = createResponse();
    await acceptTelemetry(
      {
        body: {
          sessionUuid: "session_1",
          events: [
            {
              type: "input",
              value: "private",
              x: -1,
              y: 30,
              timestamp: Date.now(),
              viewportWidth: 1280,
              viewportHeight: 720,
            },
          ],
        },
        headers: {},
      },
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.equal(connected, false);
  } finally {
    pool.connect = originalConnect;
  }
});
