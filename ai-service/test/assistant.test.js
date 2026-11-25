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

test("assistant calls the configured provider and returns its reply", async () => {
  const endpoint = process.env.LLM_API_URL;
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  process.env.LLM_API_URL = "http://llm.test/v1/chat/completions";
  process.env.LLM_API_KEY = "test-key";
  process.env.LLM_MODEL = "test-model";
  const originalFetch = global.fetch;
  let payload;
  global.fetch = async (_url, init) => {
    payload = JSON.parse(init.body);
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "  Разберите шаг оплаты.  " } }] }),
    };
  };
  try {
    const result = await createAssistantAnswer({
      message: "Где узкое место?",
      history: [{ role: "user", content: "Что с воронкой?" }],
      context: { order_count: 1, revenue: 10, sessions: 3 },
    });
    assert.equal(result.mode, "provider");
    assert.equal(result.reply, "Разберите шаг оплаты.");
    assert.equal(payload.model, "test-model");
    assert.match(payload.messages.at(-1).content, /"sessions":3/);
  } finally {
    global.fetch = originalFetch;
    if (endpoint === undefined) delete process.env.LLM_API_URL;
    else process.env.LLM_API_URL = endpoint;
    if (apiKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = apiKey;
    if (model === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = model;
  }
});

test("assistant explains the public rate limit instead of failing", async () => {
  const endpoint = process.env.LLM_API_URL;
  const apiKey = process.env.LLM_API_KEY;
  process.env.LLM_API_URL = "http://llm.test/v1/chat/completions";
  process.env.LLM_API_KEY = "public";
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false,
    status: 402,
    json: async () => ({ error: { message: "rate limit" } }),
  });
  try {
    const result = await createAssistantAnswer({
      message: "Что с воронкой?",
      context: { order_count: 1, revenue: 10 },
    });
    assert.equal(result.mode, "provider");
    assert.match(result.reply, /45 секунд/);
  } finally {
    global.fetch = originalFetch;
    if (endpoint === undefined) delete process.env.LLM_API_URL;
    else process.env.LLM_API_URL = endpoint;
    if (apiKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = apiKey;
  }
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
