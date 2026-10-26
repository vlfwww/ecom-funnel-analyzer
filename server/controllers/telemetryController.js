const pool = require("../config/db");

const allowedEventTypes = new Set([
  "mousemove",
  "click",
  "scroll",
  "rage_click",
]);

const acceptTelemetry = async (req, res) => {
  const { sessionUuid, events } = req.body ?? {};
  if (
    typeof sessionUuid !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(sessionUuid) ||
    !Array.isArray(events) ||
    events.length === 0 ||
    events.length > 2000
  ) {
    return res.status(400).json({
      success: false,
      message: "Некорректный пакет телеметрии",
    });
  }

  const validEvents = events.every(
    (event) =>
      event &&
      typeof event === "object" &&
      allowedEventTypes.has(event.type) &&
      Number.isFinite(event.x) &&
      Number.isFinite(event.y) &&
      Number.isSafeInteger(event.timestamp) &&
      event.timestamp > 0 &&
      Number.isFinite(event.viewportWidth) &&
      event.viewportWidth > 0 &&
      Number.isFinite(event.viewportHeight) &&
      event.viewportHeight > 0 &&
      event.viewportWidth <= 10000 &&
      event.viewportHeight <= 10000 &&
      event.x >= 0 &&
      event.y >= 0 &&
      event.x <= 10000 &&
      event.y <= 100000
  );
  if (!validEvents) {
    return res.status(400).json({
      success: false,
      message: "Пакет содержит некорректное событие",
    });
  }
  const sanitizedEvents = events.map((event) => ({
    type: event.type,
    x: event.x,
    y: event.y,
    timestamp: event.timestamp,
    viewportWidth: event.viewportWidth,
    viewportHeight: event.viewportHeight,
  }));

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO sessions (session_uuid, user_agent)
         VALUES ($1, $2)
         ON CONFLICT (session_uuid) DO UPDATE
         SET user_agent = COALESCE(EXCLUDED.user_agent, sessions.user_agent),
             last_seen_at = NOW()`,
        [sessionUuid, req.headers["user-agent"] ?? null],
      );
      await client.query(
        `INSERT INTO telemetry (session_uuid, events)
         VALUES ($1, $2::jsonb)`,
        [sessionUuid, JSON.stringify(sanitizedEvents)],
      );
      await client.query("COMMIT");
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Telemetry transaction rollback failed:", rollbackError);
      }
      throw error;
    } finally {
      client.release();
    }

    return res.status(202).json({ success: true, accepted: events.length });
  } catch (error) {
    console.error("Telemetry ingestion failed:", error);
    return res.status(500).json({
      success: false,
      message: "Не удалось сохранить телеметрию",
    });
  }
};

module.exports = { acceptTelemetry };
