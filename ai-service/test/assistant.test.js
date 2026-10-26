const test = require("node:test");
const assert = require("node:assert/strict");
const { createAssistantAnswer, createLocalAnswer } = require("../src/assistant");

test("local assistant summarizes aggregate order metrics", () => {
  const answer = createLocalAnswer("Сколько заказов и какая выручка?", {
    order_count: 4,
    revenue: 1234.5,
  });

  assert.match(answer, /4/);
  assert.match(answer, /1\s?234,5/);
});

test("local assistant gives funnel guidance for abandonment questions", () => {
  const answer = createLocalAnswer("Как оценить отказы в воронке?");
  assert.match(answer, /этап/);
  assert.match(answer, /тепловую карту/);
});

test("assistant responds with aggregate insights when no external provider is configured", async () => {
  const endpoint = process.env.LLM_API_URL;
  const apiKey = process.env.LLM_API_KEY;
  delete process.env.LLM_API_URL;
  delete process.env.LLM_API_KEY;
  try {
    const result = await createAssistantAnswer({
      message: "Сколько заказов?",
      context: { order_count: 2, revenue: 500 },
    });
    assert.equal(result.mode, "local");
    assert.match(result.reply, /2/);
  } finally {
    if (endpoint !== undefined) process.env.LLM_API_URL = endpoint;
    if (apiKey !== undefined) process.env.LLM_API_KEY = apiKey;
  }
});
