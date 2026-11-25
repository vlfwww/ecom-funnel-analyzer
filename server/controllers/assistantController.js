const pool = require("../config/db");

const askAssistant = async (req, res) => {
  const { message, history = [] } = req.body ?? {};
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
    )
  ) {
    return res.status(400).json({ message: "Некорректный запрос к помощнику" });
  }

  try {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS order_count,
              COALESCE(SUM(total_amount), 0)::float AS revenue
       FROM orders`,
    );
    const aiResponse = await fetch(
      `${process.env.AI_SERVICE_URL || "http://127.0.0.1:5002"}/assistant`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          history,
          context: result.rows[0],
        }),
        signal: AbortSignal.timeout(25_000),
      },
    );
    const response = await aiResponse.json().catch(() => null);
    if (!aiResponse.ok) {
      throw new Error(`AI service returned HTTP ${aiResponse.status}`);
    }
    if (!response || typeof response.reply !== "string") {
      throw new Error("AI service returned an invalid response");
    }
    return res.json(response);
  } catch (error) {
    console.error("Admin AI assistant request failed:", error);
    return res.status(502).json({
      message: "ИИ-помощник временно недоступен. Проверьте настройки ИИ-сервиса.",
    });
  }
};

module.exports = { askAssistant };
