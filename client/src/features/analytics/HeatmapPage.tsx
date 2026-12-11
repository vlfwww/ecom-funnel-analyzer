import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Flame,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  Image as ImageIcon,
} from "lucide-react";
import { apiFetch } from "../../shared/api";
import { Button, EmptyState } from "../../shared/ui";

type Ev = { type: string; ts: number; x: number; y: number; target: string };
type PageMeta = { docW: number; docH: number; url?: string };
type Point = { x: number; y: number; value: number };
type Mode = "heat" | "clicks" | "shot";

const DEFAULT_PAGE: PageMeta = { docW: 1440, docH: 2000 };
const PAGE_PRESETS = ["/", "/catalog", "/cart", "/checkout", "/orders", "/profile"];
const PAGE_SHOTS = {
  "/": "/heatmaps/real/home.png",
  "/catalog": "/heatmaps/real/catalog.png",
  "/cart": "/heatmaps/real/cart.png",
  "/checkout": "/heatmaps/real/checkout.png",
  "/orders": "/heatmaps/real/orders.png",
  "/profile": "/heatmaps/real/profile.png",
};
const CANVAS_W = 1200;
const CANVAS_H = 675;

/** Thermal LUT: cold → hot */
function heatColor(t: number, alpha: number): string {
  const v = Math.max(0, Math.min(1, t));
  let r: number;
  let g: number;
  let b: number;
  if (v < 0.25) {
    const k = v / 0.25;
    r = 20;
    g = Math.round(40 + 80 * k);
    b = Math.round(160 + 60 * k);
  } else if (v < 0.5) {
    const k = (v - 0.25) / 0.25;
    r = Math.round(20 + 20 * k);
    g = Math.round(120 + 100 * k);
    b = Math.round(220 - 180 * k);
  } else if (v < 0.75) {
    const k = (v - 0.5) / 0.25;
    r = Math.round(40 + 200 * k);
    g = Math.round(220 - 40 * k);
    b = Math.round(40 - 20 * k);
  } else {
    const k = (v - 0.75) / 0.25;
    r = Math.round(240 + 15 * k);
    g = Math.round(180 - 140 * k);
    b = Math.round(20 + 20 * k);
  }
  return `rgba(${r},${g},${b},${alpha})`;
}

function formatMs(ms: number) {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} с`;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function eventLabel(type: string) {
  if (type === "rage_click") return "Повторные клики";
  if (type === "dead_click") return "Без отклика";
  if (type === "mousemove") return "Движение";
  if (type === "scroll") return "Прокрутка";
  if (type === "pageview") return "Просмотр";
  if (type === "click") return "Клик";
  return type;
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#1a2420");
  g.addColorStop(0.45, "#15201c");
  g.addColorStop(1, "#101814");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(61,181,156,0.05)";
  ctx.lineWidth = 1;
  for (let x = 40; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 40; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawHeatLayer(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  w: number,
  h: number,
  opacity: number,
) {
  if (!points.length) return;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return;

  for (const p of points) {
    const x = Math.min(1, Math.max(0, p.x)) * w;
    const y = Math.min(1, Math.max(0, p.y)) * h;
    const radius = Math.max(42, w * 0.05) + p.value * w * 0.035;
    const g = octx.createRadialGradient(x, y, 0, x, y, radius);
    const a = 0.62 + p.value * 0.38;
    g.addColorStop(0, heatColor(0.92, a));
    g.addColorStop(0.38, heatColor(0.62 + p.value * 0.3, a * 0.72));
    g.addColorStop(0.72, heatColor(0.28, a * 0.28));
    g.addColorStop(1, heatColor(0.08, 0));
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(x, y, radius, 0, Math.PI * 2);
    octx.fill();
  }

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(off, 0, 0);
  ctx.restore();
}

function drawClicks(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  w: number,
  h: number,
  opacity: number,
) {
  for (const p of points) {
    const x = Math.min(1, Math.max(0, p.x)) * w;
    const y = Math.min(1, Math.max(0, p.y)) * h;
    const r = 3 + p.value * 5;
    ctx.beginPath();
    ctx.fillStyle = heatColor(0.55 + p.value * 0.45, opacity * 0.9);
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.strokeStyle = `rgba(255,255,255,${0.25 * opacity})`;
    ctx.lineWidth = 1;
    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function HeatmapPage() {
  const { sessionId } = useParams();
  const [params] = useSearchParams();
  const play = params.get("play") === "1";
  const [projectId, setProjectId] = useState<number | null>(null);
  const [pageUrl, setPageUrl] = useState("/checkout");
  const [customPage, setCustomPage] = useState("");
  const [points, setPoints] = useState<Point[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta>(DEFAULT_PAGE);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [shotImage, setShotImage] = useState<HTMLImageElement | null>(null);
  const [empty, setEmpty] = useState(false);
  const [events, setEvents] = useState<Ev[]>([]);
  const [mode, setMode] = useState<Mode>("heat");
  const [opacity, setOpacity] = useState(0.78);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [t, setT] = useState(0);
  const [pulse, setPulse] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const showPlayer = Boolean(play || sessionId);

  useEffect(() => {
    (async () => {
      const res = await apiFetch("/api/projects");
      if (!res.ok) return;
      const data = await res.json();
      setProjectId(data.projects[0]?.id ?? null);
    })();
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    (async () => {
      const res = await apiFetch(`/api/projects/${projectId}/heatmap?page=${encodeURIComponent(pageUrl)}`);
      if (!res.ok || cancelled) return;
      const data = await res.json();
      setPoints(data.points || []);
      setEmpty(Boolean(data.empty));
      setScreenshot(data.screenshot || PAGE_SHOTS[pageUrl as keyof typeof PAGE_SHOTS] || null);
      const page = data.page || {};
      setPageMeta({
        docW: Number(page.docW) || DEFAULT_PAGE.docW,
        docH: Number(page.docH) || DEFAULT_PAGE.docH,
        url: page.url || pageUrl,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, pageUrl]);

  useEffect(() => {
    if (!screenshot) {
      setShotImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setShotImage(img);
    img.onerror = () => setShotImage(null);
    img.src = screenshot;
  }, [screenshot]);

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      const res = await apiFetch(`/api/sessions/${sessionId}/events`);
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events || []);
      if (play) {
        setT(0);
        setPlaying(true);
      }
    })();
  }, [sessionId, play]);

  const maxT = useMemo(() => events.reduce((m, e) => Math.max(m, e.ts || 0), 0), [events]);

  const hotspots = useMemo(() => {
    const strong = points.filter((p) => p.value >= 0.7).length;
    const avg = points.length ? points.reduce((s, p) => s + p.value, 0) / points.length : 0;
    return { strong, avg };
  }, [points]);

  const anomalies = useMemo(
    () => events.filter((e) => e.type === "rage_click" || e.type === "dead_click"),
    [events],
  );

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setT((prev) => {
        const next = prev + dt * speed;
        if (next >= maxT) {
          setPlaying(false);
          return maxT;
        }
        return next;
      });
      setPulse((p) => p + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, maxT]);

  useEffect(() => {
    if (playing) return;
    const id = requestAnimationFrame(() => setPulse((p) => p + 16));
    return () => cancelAnimationFrame(id);
  }, [playing, points, mode, t]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const docW = pageMeta.docW || DEFAULT_PAGE.docW;
    const docH = pageMeta.docH || DEFAULT_PAGE.docH;

    const maxW = 1200;
    const maxH = 920;
    if (shotImage) {
      const fit = Math.min(maxW / shotImage.naturalWidth, maxH / shotImage.naturalHeight, 1);
      canvas.width = Math.max(1, Math.round(shotImage.naturalWidth * fit));
      canvas.height = Math.max(1, Math.round(shotImage.naturalHeight * fit));
    } else if (canvas.width !== CANVAS_W || canvas.height !== CANVAS_H) {
      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;
    }
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    if (shotImage) {
      ctx.drawImage(shotImage, 0, 0, w, h);
      ctx.fillStyle = "rgba(8,12,10,0.08)";
      ctx.fillRect(0, 0, w, h);
    } else {
      drawBackdrop(ctx, w, h);
    }

    if (mode === "heat") drawHeatLayer(ctx, points, w, h, opacity);
    if (mode === "clicks") drawClicks(ctx, points, w, h, opacity);

    if (showPlayer) {
      const path = events.filter(
        (e) =>
          (e.ts || 0) <= t &&
          e.x != null &&
          e.y != null &&
          (e.type === "mousemove" || e.type === "click" || e.type === "rage_click"),
      );
      if (path.length) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(125,166,219,0.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        path.forEach((e, i) => {
          const x = (Number(e.x) / docW) * w;
          const y = (Number(e.y) / docH) * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        ctx.strokeStyle = "rgba(125,166,219,0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        path.forEach((e, i) => {
          const x = (Number(e.x) / docW) * w;
          const y = (Number(e.y) / docH) * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        const last = path[path.length - 1];
        const lx = (Number(last.x) / docW) * w;
        const ly = (Number(last.y) / docH) * h;
        const breathe = 1 + Math.sin(pulse / 180) * 0.15;
        const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 22 * breathe);
        glow.addColorStop(0, "rgba(229,124,119,0.55)");
        glow.addColorStop(1, "rgba(229,124,119,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, 22 * breathe, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#E57C77";
        ctx.beginPath();
        ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }, [points, mode, opacity, pageUrl, pageMeta, shotImage, events, t, showPlayer, pulse]);

  function applyPage(next: string) {
    const value = next.trim() || "/";
    setPageUrl(value.startsWith("/") ? value : `/${value}`);
    setCustomPage("");
  }

  const progress = maxT > 0 ? Math.min(1, t / maxT) : 0;

  return (
    <div className="hm">
      <header className="hm-hero">
        <div>
          <p className="hm-kicker">Поведение на странице</p>
          <h1>Тепловая карта</h1>
          <p className="muted hm-lead">
            Где кликают, где застревают и как двигается курсор — поверх реального маршрута.
          </p>
        </div>
        <div className="hm-stats">
          <div className="hm-stat">
            <span className="hm-stat-label">Кликов</span>
            <span className="hm-stat-value tabular">{points.length}</span>
          </div>
          <div className="hm-stat">
            <span className="hm-stat-label">Горячие зоны</span>
            <span className="hm-stat-value tabular">{hotspots.strong}</span>
          </div>
          <div className="hm-stat">
            <span className="hm-stat-label">Интенсивность</span>
            <span className="hm-stat-value tabular">{Math.round(hotspots.avg * 100)}%</span>
          </div>
        </div>
      </header>

      <div className="hm-toolbar">
        <div className="hm-presets" role="tablist" aria-label="Страница">
          {PAGE_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={pageUrl === p}
              className={`hm-chip${pageUrl === p ? " is-active" : ""}`}
              onClick={() => applyPage(p)}
            >
              {p === "/" ? "Главная" : p}
            </button>
          ))}
        </div>
        <form
          className="hm-page-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (customPage.trim()) applyPage(customPage);
          }}
        >
          <input
            value={customPage}
            onChange={(e) => setCustomPage(e.target.value)}
            placeholder="Свой путь, напр. /catalog/3"
            aria-label="Свой путь страницы"
          />
          <Button type="submit" variant="primary">Открыть</Button>
        </form>
      </div>

      <div className="hm-controls">
        <div className="hm-modes" role="tablist" aria-label="Режим">
          <button
            type="button"
            className={`hm-mode${mode === "heat" ? " is-active" : ""}`}
            onClick={() => setMode("heat")}
          >
            <Flame size={15} /> Тепло
          </button>
          <button
            type="button"
            className={`hm-mode${mode === "clicks" ? " is-active" : ""}`}
            onClick={() => setMode("clicks")}
          >
            <MousePointer2 size={15} /> Клики
          </button>
          <button
            type="button"
            className={`hm-mode${mode === "shot" ? " is-active" : ""}`}
            onClick={() => setMode("shot")}
          >
            <ImageIcon size={15} /> Снимок
          </button>
        </div>
        <label className="hm-opacity">
          <span>Плотность</span>
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </label>
        <div className="hm-legend" aria-hidden>
          <span>холодно</span>
          <div className="hm-legend-bar" />
          <span>горячо</span>
        </div>
      </div>

      {empty ? (
        <EmptyState
          title="Пока пусто на этом маршруте"
          text="Откройте магазин, покликайте на странице или выберите /checkout — там есть демо-данные."
        />
      ) : null}

      <div className="hm-stage">
        <div className="hm-stage-frame">
          <div className="hm-stage-top">
            <span className="hm-dots" aria-hidden>
              <i /><i /><i />
            </span>
            <span className="hm-url tabular">{pageUrl}</span>
            <span className="hm-meta muted">{pageMeta.docW}×{pageMeta.docH}</span>
          </div>
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="hm-canvas"
            aria-label="Тепловая карта кликов"
          />
        </div>
      </div>

      {showPlayer ? (
        <section className="hm-player panel">
          <div className="hm-player-head">
            <div>
              <h3>Плеер сессии</h3>
              <p className="muted">
                {sessionId ? `Сессия ${sessionId.slice(0, 8)}…` : "Воспроизведение"} · {events.length} событий
              </p>
            </div>
            <div className="hm-player-actions">
              <Button type="button" variant="primary" onClick={() => setPlaying(true)} disabled={playing || !events.length}>
                <Play size={15} /> Старт
              </Button>
              <Button type="button" onClick={() => setPlaying(false)} disabled={!playing}>
                <Pause size={15} /> Пауза
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setT(0);
                  setPlaying(false);
                }}
              >
                <RotateCcw size={15} /> Сначала
              </Button>
              <div className="hm-speeds">
                {[1, 2, 4].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`hm-chip${speed === s ? " is-active" : ""}`}
                    onClick={() => setSpeed(s)}
                  >
                    ×{s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="hm-timeline">
            <div className="hm-timeline-track">
              <div className="hm-timeline-fill" style={{ width: `${progress * 100}%` }} />
              {anomalies.map((a, i) => (
                <span
                  key={`${a.ts}-${i}`}
                  className={`hm-marker hm-marker-${a.type === "rage_click" ? "rage" : "dead"}`}
                  style={{ left: `${maxT ? (a.ts / maxT) * 100 : 0}%` }}
                  title={`${eventLabel(a.type)} · ${formatMs(a.ts)}`}
                />
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={maxT || 1}
              value={t}
              onChange={(e) => {
                setPlaying(false);
                setT(Number(e.target.value));
              }}
              aria-label="Положение на таймлайне"
            />
            <div className="hm-timeline-labels muted">
              <span>{formatMs(t)}</span>
              <span>{formatMs(maxT)}</span>
            </div>
          </div>

          <div className="hm-anomaly-row">
            {anomalies.length ? (
              anomalies.slice(0, 8).map((a, i) => (
                <button
                  key={`${a.ts}-${i}`}
                  type="button"
                  className={`hm-anomaly ${a.type === "rage_click" ? "is-rage" : "is-dead"}`}
                  onClick={() => {
                    setPlaying(false);
                    setT(a.ts);
                  }}
                >
                  {eventLabel(a.type)} · {formatMs(a.ts)}
                </button>
              ))
            ) : (
              <span className="muted">Аномалий в этой сессии нет</span>
            )}
          </div>

          <div className="hm-events table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>t</th>
                  <th>Тип</th>
                  <th>Цель</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 200).map((e, i) => (
                  <tr
                    key={i}
                    className={e.ts <= t ? "hm-event-passed" : "hm-event-ahead"}
                    onClick={() => {
                      setPlaying(false);
                      setT(e.ts);
                    }}
                  >
                    <td className="num">{Math.round(e.ts)}</td>
                    <td>{eventLabel(e.type)}</td>
                    <td>{e.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
