const createLocalAnswer = (message, context = {}) => {
  const text = message.toLocaleLowerCase("ru");
  const orderCount = Number(context.order_count ?? 0);
  const revenue = Number(context.revenue ?? 0);

  if (/(заказ|продаж|выручк|покуп)/u.test(text)) {
    return `По текущим данным оформлено заказов: ${orderCount}; общая сумма: ${revenue.toLocaleString("ru-RU")} руб. Для роста конверсии проверьте переходы от корзины к оформлению и причины отказа на каждом шаге.`;
  }
  if (/(трени|воронк|конверс|отказ|брос|покин)/u.test(text)) {
    return "Для анализа воронки сравните число сессий на этапах «Каталог», «Корзина» и «Оформление заказа». Начните с этапа с наибольшим падением, затем проверьте тепловую карту и повторяющиеся клики в этих сессиях.";
  }
  if (/(ярост|rage|клик|фрустрац|затрудн)/u.test(text)) {
    return "Серии быстрых повторных кликов часто указывают на неработающую кнопку или неясную обратную связь. Отсортируйте сессии по индексу затруднений, откройте карту кликов и проверьте соответствующий элемент интерфейса.";
  }
  return "Я могу помочь оценить выручку и заказы, интерпретировать конверсию воронки, а также найти признаки фрустрации по сериям кликов и тепловым картам. Спросите, например: «Как оценить отказы?»";
};

const createAssistantAnswer = async ({ message, history = [], context = {} }) => {
  const endpoint = process.env.LLM_API_URL;
  const apiKey = process.env.LLM_API_KEY;
  if (Boolean(endpoint) !== Boolean(apiKey)) {
    throw new Error("LLM_API_URL and LLM_API_KEY must be configured together");
  }
  if (!endpoint || !apiKey) {
    return {
      reply: createLocalAnswer(message, context),
      mode: "local",
    };
  }

  const messages = [
    {
      role: "system",
      content:
        "Ты аналитический помощник администратора интернет-магазина. Отвечай по-русски, кратко и практично. Числовые факты бери только из переданных агрегатов и не выдумывай метрики, сессии и причины. Можно объяснять индекс затруднений (0–100) и шаги воронки: корзина, доставка, оплата, подтверждение. Если сессий или заказов нет, так и скажи.",
    },
    ...history.slice(-10),
    {
      role: "user",
      content: `${message}\n\nАгрегированные показатели: ${JSON.stringify(context)}`,
    },
  ];
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || "gpt-4o-mini",
      messages,
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (response.status === 402) {
    return {
      reply:
        "Бесплатная модель принимает один запрос примерно раз в 45 секунд. Подождите немного и отправьте вопрос ещё раз.",
      mode: "provider",
    };
  }
  if (!response.ok) {
    throw new Error(`LLM provider returned HTTP ${response.status}`);
  }
  const data = await response.json();
  const reply = data?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("LLM provider returned an invalid completion");
  }
  return { reply: reply.trim(), mode: "provider" };
};

module.exports = { createAssistantAnswer, createLocalAnswer };
