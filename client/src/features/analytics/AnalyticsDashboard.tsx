import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../shared/api";
import { PageSkeleton } from "../../shared/components/PageSkeleton";

interface FunnelRow {
  step_name: string;
  unique_users: string | number;
}

interface SessionRecord {
  session_uuid: string;
  created_at: string;
  last_seen_at: string;
  scroll_count: number | string;
  rage_click_count: number | string;
  inactivity_ms: number | string;
  event_count: number | string;
  friction_score: number;
  p_abandon: number;
}

interface TelemetryEvent {
  type: "mousemove" | "click" | "scroll" | "rage_click";
  x: number;
  y: number;
  timestamp: number;
  viewportWidth: number;
  viewportHeight: number;
}

interface AnalyticsDashboardProps {
  data: FunnelRow[];
}

const errorMessage = async (response: Response) => {
  const body: unknown = await response.json().catch(() => null);
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }
  return `Ошибка сервера (${response.status})`;
};

const stepLabels: Record<string, string> = {
  catalog: "Каталог",
  product: "Карточка товара",
  cart: "Корзина",
  checkout_delivery: "Оформление доставки",
  checkout_payment: "Подтверждение заказа",
  success: "Заказ оформлен",
};

const Heatmap = ({
  imageUrl,
  events,
}: {
  imageUrl: string;
  events: TelemetryEvent[];
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const image = canvas?.previousElementSibling;
    const context = canvas?.getContext("2d");
    if (!(canvas && image instanceof HTMLImageElement && context)) return;

    const draw = () => {
      const width = image.clientWidth;
      const height = image.clientHeight;
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      for (const event of events
        .filter((entry) => entry.type === "click" || entry.type === "rage_click")
        .slice(0, 5000)) {
        const x = (event.x / event.viewportWidth) * width;
        const y = (event.y / event.viewportHeight) * height;
        const radius = event.type === "rage_click" ? 28 : 18;
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, "rgba(239, 68, 68, 0.65)");
        gradient.addColorStop(1, "rgba(239, 68, 68, 0)");
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    draw();
    image.addEventListener("load", draw);
    const observer = new ResizeObserver(draw);
    observer.observe(image);
    return () => {
      image.removeEventListener("load", draw);
      observer.disconnect();
    };
  }, [events, imageUrl]);

  return (
    <div className="relative mx-auto max-h-[70vh] w-fit max-w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <img
        src={imageUrl}
        alt="Снимок страницы для тепловой карты"
        className="block max-h-[70vh] max-w-full object-contain"
      />
      <canvas
        ref={canvasRef}
        aria-label="Тепловая карта кликов"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
};

export const AnalyticsDashboard = ({ data }: AnalyticsDashboardProps) => {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [selectedSession, setSelectedSession] = useState("");
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [sortDescending, setSortDescending] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiFetch("/api/analytics/sessions")
      .then(async (response) => {
        if (!response.ok) throw new Error(await errorMessage(response));
        const result: SessionRecord[] = await response.json();
        if (!mounted) return;
        setSessions(
          result.sort(
            (first, second) => second.friction_score - first.friction_score,
          ),
        );
        setSelectedSession(result[0]?.session_uuid ?? "");
      })
      .catch((requestError: unknown) => {
        console.error("Session analytics request failed:", requestError);
        if (mounted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить аналитику сессий",
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedSession) return;
    let mounted = true;
    apiFetch(
      `/api/analytics/sessions/${encodeURIComponent(selectedSession)}/events`,
    )
      .then(async (response) => {
        if (!response.ok) throw new Error(await errorMessage(response));
        const result: TelemetryEvent[] = await response.json();
        if (mounted) setEvents(result);
      })
      .catch((requestError: unknown) => {
        console.error("Session events request failed:", requestError);
        if (mounted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить события сессии",
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [selectedSession]);

  const cursorEvents = useMemo(
    () => events.filter((event) => event.type === "mousemove"),
    [events],
  );
  const activeSession = sessions.find(
    (session) => session.session_uuid === selectedSession,
  );
  const sortedSessions = useMemo(
    () =>
      [...sessions].sort((first, second) =>
        sortDescending
          ? second.friction_score - first.friction_score
          : first.friction_score - second.friction_score,
      ),
    [sessions, sortDescending],
  );
  const cursorPosition = cursorEvents[playbackIndex];

  useEffect(() => {
    if (!playing || cursorEvents.length === 0) return;
    const timer = window.setInterval(() => {
      setPlaybackIndex((index) => {
        return (index + 1) % cursorEvents.length;
      });
    }, 50);
    return () => window.clearInterval(timer);
  }, [cursorEvents.length, playing]);

  useEffect(
    () => () => {
      if (screenshotUrl.startsWith("blob:")) URL.revokeObjectURL(screenshotUrl);
    },
    [screenshotUrl],
  );

  const maxUsers = Math.max(...data.map((row) => Number(row.unique_users)), 1);

  return (
    <section className="mx-auto my-8 w-full max-w-7xl space-y-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <div>
        <h1 className="mb-7 text-center text-2xl font-bold text-slate-900">
          Аналитика воронки и поведения
        </h1>
        <div className="space-y-4">
          {data.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-6 py-8 text-center text-slate-500">
              Данных по этапам воронки пока нет.
            </p>
          ) : (
            data.map((row) => {
              const percent = Math.round(
                (Number(row.unique_users) / maxUsers) * 100,
              );
              return (
                <div key={row.step_name} className="flex items-center gap-4">
                  <span className="w-44 text-sm font-semibold text-slate-700">
                    {stepLabels[row.step_name] ?? row.step_name}
                  </span>
                  <div className="h-8 flex-1 overflow-hidden rounded-lg bg-slate-100 p-1">
                    <div
                      className="flex h-full items-center rounded-md bg-sky-600 px-3 text-xs font-bold text-white"
                      style={{ width: `${Math.max(percent, 8)}%` }}
                    >
                      {row.unique_users} сесс.
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 pt-7">
        <h2 className="mb-2 text-xl font-bold text-slate-900">
          Сессии по уровню затруднений
        </h2>
        <p className="mb-5 text-sm text-slate-500">
          Оценка от 0 до 100; вероятность отказа рассчитывает модель
          TensorFlow.js.
        </p>
        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}
        {loading ? (
          <PageSkeleton rows={3} />
        ) : sessions.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 px-6 py-8 text-center text-slate-500">
            Данных о сессиях пока нет. После подключения трекера события
            появятся здесь.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Сессия</th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => setSortDescending((current) => !current)}
                      className="font-medium hover:text-sky-700"
                    >
                      Индекс затруднений {sortDescending ? "↓" : "↑"}
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">Вероятность отказа</th>
                  <th className="px-4 py-3 font-medium">Прокрутки</th>
                  <th className="px-4 py-3 font-medium">Серии кликов</th>
                  <th className="px-4 py-3 font-medium">События</th>
                </tr>
              </thead>
              <tbody>
                {sortedSessions.map((session) => (
                  <tr
                    key={session.session_uuid}
                    className={`cursor-pointer border-b border-slate-100 ${
                      session.session_uuid === selectedSession
                        ? "bg-sky-50"
                        : "hover:bg-slate-50"
                    }`}
                    onClick={() => {
                      setEvents([]);
                      setPlaying(false);
                      setPlaybackIndex(0);
                      setSelectedSession(session.session_uuid);
                    }}
                  >
                    <td className="px-4 py-3 font-mono text-xs">
                      {session.session_uuid}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {session.friction_score}/100
                    </td>
                    <td className="px-4 py-3">
                      {(session.p_abandon * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3">{session.scroll_count}</td>
                    <td className="px-4 py-3">{session.rage_click_count}</td>
                    <td className="px-4 py-3">{session.event_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedSession && (
        <div className="grid gap-8 border-t border-slate-200 pt-7 lg:grid-cols-2">
          <div>
            <h2 className="mb-2 text-xl font-bold text-slate-900">
              Тепловая карта кликов
            </h2>
            <label className="mb-4 block text-sm text-slate-600">
              Загрузите снимок страницы того же размера, что и область
              просмотра пользователя.
              <input
                type="file"
                accept="image/*"
                className="mt-2 block w-full text-sm"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setScreenshotUrl(URL.createObjectURL(file));
                }}
              />
            </label>
            {screenshotUrl ? (
              <Heatmap imageUrl={screenshotUrl} events={events} />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Выберите снимок страницы для отображения кликов и серий
                повторных кликов.
              </div>
            )}
          </div>

          <div>
            <h2 className="mb-2 text-xl font-bold text-slate-900">
              Воспроизведение движения курсора
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Перемещения: {cursorEvents.length}. Для воспроизведения выбранной
              сессии нажмите кнопку.
            </p>
            <button
              type="button"
              disabled={cursorEvents.length === 0}
              onClick={() => {
                if (playbackIndex >= cursorEvents.length - 1) {
                  setPlaybackIndex(0);
                }
                setPlaying((current) => !current);
              }}
              className="mb-4 rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {playing ? "Остановить" : "Воспроизвести"}
            </button>
            <div className="relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-400">
                Область просмотра пользователя
              </div>
              {cursorPosition && activeSession && (
                <span
                  aria-label="Положение курсора"
                  className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-500 shadow"
                  style={{
                    left: `${(cursorPosition.x / cursorPosition.viewportWidth) * 100}%`,
                    top: `${(cursorPosition.y / cursorPosition.viewportHeight) * 100}%`,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
