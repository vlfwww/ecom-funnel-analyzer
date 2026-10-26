const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateFrictionScore } = require("../src/friction");
const { scoreSessions } = require("../src/scoring");

test("friction score uses the specified weighted sum", () => {
  assert.equal(
    calculateFrictionScore({
      inactivity_ms: 600000,
      scroll_count: 100,
      rage_click_count: 10,
    }),
    100,
  );
  assert.equal(
    calculateFrictionScore({
      inactivity_ms: 0,
      scroll_count: 0,
      rage_click_count: 0,
    }),
    0,
  );
});

test("TensorFlow.js classifier returns an abandonment probability", async () => {
  const [calm, frustrated] = await scoreSessions([
    {
      session_uuid: "calm",
      inactivity_ms: 0,
      scroll_count: 0,
      rage_click_count: 0,
    },
    {
      session_uuid: "frustrated",
      inactivity_ms: 600000,
      scroll_count: 100,
      rage_click_count: 10,
    },
  ]);
  assert.equal(calm.friction_score, 0);
  assert.equal(frustrated.friction_score, 100);
  assert.ok(calm.p_abandon >= 0 && calm.p_abandon <= 1);
  assert.ok(frustrated.p_abandon > calm.p_abandon);
});
