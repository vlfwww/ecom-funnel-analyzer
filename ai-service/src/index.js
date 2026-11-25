const express = require("express");
const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { scoreSessions } = require("./scoring");
const { createAssistantAnswer } = require("./assistant");

const app = express();
app.use(express.json({ limit: "256kb" }));

app.get("/healthz", (_req, res) => res.json({ status: "ok" }));

app.post("/score", async (req, res) => {
  const sessions = req.body?.sessions;
  if (
    !Array.isArray(sessions) ||
    sessions.length > 200 ||
    !sessions.every(
      (session) =>
        session &&
        typeof session.session_uuid === "string" &&
        Number.isFinite(session.inactivity_ms) &&
        Number.isFinite(session.scroll_count) &&
        Number.isFinite(session.rage_click_count) &&
        session.inactivity_ms >= 0 &&
        session.scroll_count >= 0 &&
        session.rage_click_count >= 0,
    )
  ) {
    return res.status(400).json({ message: "Некорректные признаки сессий" });
  }

  try {
    return res.json({ sessions: await scoreSessions(sessions) });
  } catch (error) {
    console.error("Session scoring failed:", error);
    return res.status(500).json({ message: "Не удалось оценить сессии" });
  }
});

app.post("/assistant", async (req, res) => {
  const { message, history = [], context = {} } = req.body ?? {};
  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 2000 ||
    !Array.isArray(history) ||
    history.length > 10 ||
    !history.every(
      (entry) =>
        entry &&
        ["user", "assistant"].includes(entry.role) &&
        typeof entry.content === "string" &&
        entry.content.length <= 2000,
    ) ||
    !context ||
    typeof context !== "object" ||
    Array.isArray(context) ||
    !Number.isFinite(Number(context.order_count)) ||
    !Number.isFinite(Number(context.revenue))
  ) {
    return res.status(400).json({ message: "Некорректный запрос помощнику" });
  }

  try {
    return res.json(
      await createAssistantAnswer({ message: message.trim(), history, context }),
    );
  } catch (error) {
    console.error("AI assistant completion failed:", error);
    return res.status(502).json({ message: "ИИ-помощник не смог сформировать ответ" });
  }
});

const port = Number(process.env.PORT ?? 5002);
const llmReady = Boolean(process.env.LLM_API_URL) && Boolean(process.env.LLM_API_KEY);
app.listen(port, "0.0.0.0", () => {
  console.log(
    `AI service listening on port ${port}; assistant: ${llmReady ? "model" : "local"}`,
  );
});
