import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  Map,
  Play,
  Search,
  Users,
} from "lucide-react";
import { apiFetch } from "../../shared/api";
import { toast } from "sonner";
import { Button, EmptyState, SidePanel, Skeleton, StatusBadge, Tooltip } from "../../shared/ui";

type SessionRow = {
  id: string;
  started_at: string;
  clicks: number;
  rage_clicks: number;
  dead_clicks: number;
  scroll_depth: number;
  idle_ms: number;
  funnel_step: number;
  friction_score: number;
  friction_score_100: number;
  p_abandon: number | null;
  status: string;
  status_label: string;
  is_demo: boolean;
  device_type?: string;
  outcome?: string;
};

type DynamicsPoint = { day: string; sessions: number; avg_friction: number };
type Distribution = { fallback: number; critical: number; problem: number; normal: number };
type AlertRow = {
  id: number;
  session_id: string;
  kind: string;
  message: string;
  p_abandon: number | null;
};

const FEATURE_LABELS: Record<string, string> = {
  clicks_per_min: "Клики / мин",
  rage_clicks: "Повторные клики",
  dead_clicks: "Клики без отклика",
  idle_ratio: "Бездействие",
  scroll_depth: "Глубина прокрутки",
  mouse_path_per_s: "Путь мыши",
  field_revisits: "Повторы полей",
  funnel_step: "Шаг воронки",
};

const FUNNEL_LABELS: Record<number, string> = {
  1: "Корзина",
  2: "Доставка",
  3: "Оплата",
  4: "Подтверждение",
};

const MIN_FS_PRESETS = [
  { value: "0", label: "Все" },
  { value: "50", label: "≥ 50" },
  { value: "70", label: "≥ 70" },
];

function badgeStatus(s: string): "ok" | "warn" | "danger" | "info" | "muted" {
  if (s === "critical") return "danger";
  if (s === "problem" || s === "fallback") return "warn";
  if (s === "normal") return "ok";
  return "muted";
}

function toneForFs(v: number): "ok" | "warn" | "danger" {
  if (v >= 70) return "danger";
  if (v >= 50) return "warn";
  return "ok";
}

function formatIdle(ms: number) {
  if (!ms || ms < 1000) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} с`;
  return `${Math.floor(s / 60)} м ${s % 60} с`;
}

function FrictionMeter({ value, size = 72 }: { value: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const tone = toneForFs(value);
  return (
    <div className={`ax-meter ax-meter-${tone}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <circle className="ax-meter-track" cx={size / 2} cy={size / 2} r={r} />
        <circle
          className="ax-meter-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ax-meter-value tabular">{value}</span>
    </div>
  );
}

function DynamicsChart({ points }: { points: DynamicsPoint[] }) {
  const w = 520;
  const h = 168;
  const pad = { t: 16, r: 12, b: 28, l: 28 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;

  const series = useMemo(() => {
    if (!points.length) return null;
    const maxS = Math.max(...points.map((p) => p.sessions), 1);
    const maxF = Math.max(...points.map((p) => p.avg_friction), 0.01);
    const xs = points.map((_, i) => pad.l + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW));
    const ysSessions = points.map((p) => pad.t + innerH - (p.sessions / maxS) * innerH);
    const ysFriction = points.map((p) => pad.t + innerH - (p.avg_friction / maxF) * innerH);
    const area = [
      `M ${xs[0]} ${pad.t + innerH}`,
      ...xs.map((x, i) => `L ${x} ${ysSessions[i]}`),
      `L ${xs[xs.length - 1]} ${pad.t + innerH}`,
      "Z",
    ].join(" ");
    const lineS = xs.map((x, i) => `${i === 0 ? "M" : "L"} ${x} ${ysSessions[i]}`).join(" ");
    const lineF = xs.map((x, i) => `${i === 0 ? "M" : "L"} ${x} ${ysFriction[i]}`).join(" ");
    const labels = points.map((p, i) => {
      const d = new Date(p.day);
      const show = points.length <= 8 || i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 5) === 0;
      return show
        ? { x: xs[i], text: d.toLocaleDateString("ru-RU", { day: "2-digit", month: "short" }) }
        : null;
    });
    return { area, lineS, lineF, labels, maxS };
  }, [points, innerH, innerW, pad.l, pad.t]);

  if (!series) {
    return <div className="ax-chart-empty muted">Недостаточно точек для графика</div>;
  }

  return (
    <svg className="ax-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Динамика сессий и индекса">
      <defs>
        <linearGradient id="axArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <line
          key={t}
          className="ax-chart-grid"
          x1={pad.l}
          x2={w - pad.r}
          y1={pad.t + innerH * (1 - t)}
          y2={pad.t + innerH * (1 - t)}
        />
      ))}
      <path d={series.area} fill="url(#axArea)" />
      <path d={series.lineS} className="ax-chart-line-sessions" />
      <path d={series.lineF} className="ax-chart-line-friction" />
      {series.labels.map((lab, i) =>
        lab ? (
          <text key={i} className="ax-chart-label" x={lab.x} y={h - 8} textAnchor="middle">
            {lab.text}
          </text>
        ) : null,
      )}
    </svg>
  );
}

function DistributionBars({
  dist,
  active,
  onPick,
}: {
  dist: Distribution;
  active: string;
  onPick: (key: string) => void;
}) {
  const total = Math.max(1, dist.normal + dist.problem + dist.critical + dist.fallback);
  const items = [
    { key: "normal", label: "Норма", n: dist.normal, cls: "is-ok" },
    { key: "problem", label: "Проблема", n: dist.problem, cls: "is-warn" },
    { key: "critical", label: "Критично", n: dist.critical, cls: "is-danger" },
    { key: "fallback", label: "Резерв", n: dist.fallback, cls: "is-muted" },
  ];
  return (
    <div className="ax-dist">
      <div className="ax-dist-stack" aria-hidden>
        {items.map((it) => (
          <span
            key={it.key}
            className={`ax-dist-seg ${it.cls}`}
            style={{ width: `${(it.n / total) * 100}%` }}
            title={`${it.label}: ${it.n}`}
          />
        ))}
      </div>
      <ul className="ax-dist-list">
        {items.map((it) => (
          <li key={it.key}>
            <button
              type="button"
              className={`ax-dist-btn${active === it.key ? " is-active" : ""}`}
              onClick={() => onPick(active === it.key ? "" : it.key)}
            >
              <span className={`ax-dot ${it.cls}`} />
              <span className="ax-dist-label">{it.label}</span>
              <strong className="tabular">{it.n}</strong>
              <span className="muted tabular">{Math.round((it.n / total) * 100)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ImportanceBars({
  importances,
}: {
  importances: Record<string, number> | null | undefined;
}) {
  if (!importances || typeof importances !== "object") {
    return <p className="muted">Вклад признаков недоступен</p>;
  }
  const entries = Object.entries(importances)
    .map(([k, v]) => [k, Math.abs(Number(v) || 0)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const max = Math.max(...entries.map(([, v]) => v), 0.0001);
  return (
    <ul className="ax-imp">
      {entries.map(([k, v]) => (
        <li key={k}>
          <div className="ax-imp-row">
            <span>{FEATURE_LABELS[k] || k}</span>
            <span className="tabular muted">{(v * 100).toFixed(0)}%</span>
          </div>
          <div className="ax-imp-track">
            <span style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AnalyticsPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [kpi, setKpi] = useState<Record<string, number> | null>(null);
  const [dynamics, setDynamics] = useState<DynamicsPoint[]>([]);
  const [distribution, setDistribution] = useState<Distribution | null>(null);
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [minFs, setMinFs] = useState("0");
  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [selected, setSelected] = useState<SessionRow | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [device, setDevice] = useState("");
  const [tick, setTick] = useState(0);
  const [economics, setEconomics] = useState<Record<string, number | string> | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    (async () => {
      const res = await apiFetch("/api/projects");
      if (!res.ok) return;
      const data = await res.json();
      setProjectId(data.projects[0]?.id ?? null);
    })();
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setQ(qDraft.trim()), 280);
    return () => window.clearTimeout(t);
  }, [qDraft]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 8000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!projectId) return;
    const ac = new AbortController();
    const silent = tick > 0;
    (async () => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const summaryParams = new URLSearchParams({ project_id: String(projectId) });
        if (statusFilter) summaryParams.set("status", statusFilter);
        if (device) summaryParams.set("device", device);
        const summary = await apiFetch(`/api/analytics/summary?${summaryParams}`, {
          signal: ac.signal,
        });
        if (!summary.ok) throw new Error("Не удалось загрузить сводку");
        const s = await summary.json();
        if (ac.signal.aborted) return;
        setKpi(s.kpi);
        setDynamics(
          (s.dynamics || []).map((d: DynamicsPoint) => ({
            day: d.day,
            sessions: Number(d.sessions) || 0,
            avg_friction: Number(d.avg_friction) || 0,
          })),
        );
        setDistribution(s.distribution || null);
        const params = new URLSearchParams({
          min_fs: String(Number(minFs) / 100),
          limit: "30",
        });
        if (q) params.set("q", q);
        if (statusFilter) params.set("status", statusFilter);
        if (device) params.set("device", device);
        const sess = await apiFetch(`/api/projects/${projectId}/sessions?${params}`, {
          signal: ac.signal,
        });
        if (!sess.ok) throw new Error("Не удалось загрузить сессии");
        const data = await sess.json();
        if (ac.signal.aborted) return;
        setRows(data.items);
        setTotal(Number(data.total) || data.items.length);
        const econRes = await apiFetch(`/api/analytics/economics?project_id=${projectId}`, { signal: ac.signal });
        if (econRes.ok) {
          const econBody = await econRes.json();
          setEconomics(econBody.economics);
        }
        const alertRes = await apiFetch("/api/alerts", { signal: ac.signal });
        if (alertRes.ok) {
          const alertBody = await alertRes.json();
          setAlerts(alertBody.alerts || []);
        }
      } catch (e) {
        if (ac.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
        setError(e instanceof Error ? e.message : "Ошибка");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [projectId, minFs, q, statusFilter, device, tick]);

  async function openAlert(alert: AlertRow) {
    const res = await apiFetch(`/api/sessions/${alert.session_id}`);
    if (!res.ok) {
      toast.error("Сессия не найдена");
      return;
    }
    const data = await res.json();
    setSelected(data.session as SessionRow);
    setDetail(data.session);
  }

  async function openSession(row: SessionRow) {
    setSelected(row);
    setDetail(null);
    const res = await apiFetch(`/api/sessions/${row.id}`);
    if (res.ok) {
      const data = await res.json();
      setDetail(data.session);
    }
  }

  async function sendFeedback(label: 0 | 1) {
    if (!selected) return;
    setBusy("feedback");
    try {
      const res = await apiFetch(`/api/sessions/${selected.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Не удалось сохранить фидбек");
      const trained = data.training?.trained;
      const rolled = data.training?.rolled_back;
      const labels = Number(data.labels || 0);
      toast.success(
        trained
          ? `Модель дообучена. AUC ${data.training.baseline_auc} → ${data.training.candidate_auc}`
          : rolled
            ? `Новая версия хуже текущей (AUC ${data.training.candidate_auc} против ${data.training.baseline_auc}) и не включена`
            : `Метка сохранена. Для дообучения нужно 8 разных сессий, сейчас ${labels}`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy("");
    }
  }

  async function reprocess() {
    setBusy("reprocess");
    try {
      const res = await apiFetch("/api/scoring/reprocess", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error("Не удалось пересчитать");
      toast.success(`Повторно обработано сессий: ${data.reprocessed ?? 0}`);
      setTick((n) => n + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy("");
    }
  }

  const trend = useMemo(() => {
    if (dynamics.length < 2) return null;
    const last = dynamics[dynamics.length - 1].avg_friction;
    const prev = dynamics[dynamics.length - 2].avg_friction;
    const delta = Math.round((last - prev) * 100);
    return { delta, up: delta > 0 };
  }, [dynamics]);

  const criticalShare = useMemo(() => {
    if (!distribution || !kpi?.sessions) return 0;
    return Math.round((distribution.critical / Math.max(1, kpi.sessions)) * 100);
  }, [distribution, kpi]);

  return (
    <div className="ax">
      <header className="ax-hero">
        <div>
          <p className="ax-kicker">Поведение покупателей</p>
          <h1>Аналитика</h1>
          <p className="muted ax-lead">
            Главный показатель —{" "}
            <Tooltip tip="Индекс затруднений (Friction Score): взвешенная оценка повторных кликов, кликов без отклика и бездействия, 0–100.">
              <strong>средний индекс затруднений</strong>
            </Tooltip>
            . Сессии ранжируются по риску отказа. Сводка обновляется каждые 8 секунд.
          </p>
        </div>
        <div className="ax-hero-aside">
          {kpi ? (
            <>
              <FrictionMeter value={kpi.avg_friction_100 ?? 0} size={88} />
              <div className="ax-hero-meta">
                <span className="muted">Средний индекс</span>
                {trend ? (
                  <span className={`ax-trend ${trend.up ? "is-up" : "is-down"}`}>
                    {trend.up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    {trend.up ? "+" : ""}
                    {trend.delta} к вчера
                  </span>
                ) : (
                  <span className="muted">за выбранный период</span>
                )}
              </div>
            </>
          ) : null}
        </div>
      </header>

      {!projectId ? (
        <EmptyState title="Нет проекта" text="Создайте проект в разделе «Проекты»" />
      ) : loading && !kpi ? (
        <div className="ax-skeleton-grid">
          <Skeleton height={96} />
          <Skeleton height={96} />
          <Skeleton height={96} />
          <Skeleton height={96} />
        </div>
      ) : error ? (
        <EmptyState title="Ошибка загрузки" text={error} />
      ) : (
        <>
          <section className="ax-kpis" aria-label="Ключевые показатели">
            <article className="ax-kpi">
              <div className="ax-kpi-icon"><Users size={18} /></div>
              <div className="ax-kpi-body">
                <span className="ax-kpi-label">Сессии</span>
                <strong className="kpi tabular">{kpi?.sessions ?? 0}</strong>
              </div>
            </article>
            <article className="ax-kpi ax-kpi-accent">
              <div className="ax-kpi-icon"><Activity size={18} /></div>
              <div className="ax-kpi-body">
                <span className="ax-kpi-label">Индекс затруднений</span>
                <strong className="kpi tabular">{kpi?.avg_friction_100 ?? 0}</strong>
                <div className="ax-kpi-bar" aria-hidden>
                  <span style={{ width: `${kpi?.avg_friction_100 ?? 0}%` }} />
                </div>
              </div>
            </article>
            <article className="ax-kpi">
              <div className="ax-kpi-icon is-warn"><Flame size={18} /></div>
              <div className="ax-kpi-body">
                <span className="ax-kpi-label">С фрустрацией</span>
                <strong className="kpi tabular">{kpi?.frustrated ?? 0}</strong>
                <span className="muted tabular">
                  {kpi?.sessions ? Math.round(((kpi.frustrated ?? 0) / kpi.sessions) * 100) : 0}% выборки
                </span>
              </div>
            </article>
            <article className="ax-kpi">
              <div className="ax-kpi-icon is-danger"><AlertTriangle size={18} /></div>
              <div className="ax-kpi-body">
                <span className="ax-kpi-label">Ср. вероятность отказа</span>
                <strong className="kpi tabular">{((kpi?.avg_p_abandon ?? 0) * 100).toFixed(0)}%</strong>
                <span className="muted tabular">критичных · {criticalShare}%</span>
              </div>
            </article>
          </section>

          <section className="ax-viz-grid">
            <div className="ax-card ax-card-chart">
              <div className="ax-card-head">
                <div>
                  <h2>Динамика</h2>
                  <p className="muted">Сессии по дням и средний индекс затруднений</p>
                </div>
                <div className="ax-legend">
                  <span><i className="ax-swatch is-sessions" /> сессии</span>
                  <span><i className="ax-swatch is-friction" /> индекс</span>
                </div>
              </div>
              {dynamics.length ? <DynamicsChart points={dynamics} /> : <div className="ax-chart-empty muted">Нет динамики</div>}
            </div>
            <div className="ax-card">
              <div className="ax-card-head">
                <div>
                  <h2>Распределение</h2>
                  <p className="muted">Статусы UX по сессиям</p>
                </div>
              </div>
              {distribution ? (
                <DistributionBars dist={distribution} active={statusFilter} onPick={setStatusFilter} />
              ) : (
                <div className="ax-chart-empty muted">Нет данных</div>
              )}
            </div>
          </section>

          {economics ? (
            <section className="ax-card ax-econ">
              <div className="ax-card-head">
                <div>
                  <h2>Экономический эффект</h2>
                  <p className="muted">{String(economics.assumption || "")}</p>
                </div>
              </div>
              <div className="ax-econ-grid">
                <div><span className="muted">Выручка</span><strong className="tabular">{Number(economics.revenue || 0).toLocaleString("ru-RU")} Br</strong></div>
                <div><span className="muted">Средний чек</span><strong className="tabular">{Number(economics.average_order || 0).toLocaleString("ru-RU")} Br</strong></div>
                <div><span className="muted">Конверсия</span><strong className="tabular">{Math.round(Number(economics.conversion || 0) * 1000) / 10}%</strong></div>
                <div><span className="muted">Оценка прироста</span><strong className="tabular">{Number(economics.extra_revenue || 0).toLocaleString("ru-RU")} Br</strong></div>
              </div>
            </section>
          ) : null}

          {alerts.length ? (
            <section className="ax-card">
              <div className="ax-card-head"><h2>Автоматические действия</h2></div>
              <ul className="ax-alerts">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="ax-alert" onClick={() => openAlert(a)}>
                      <code>{a.session_id.slice(0, 8)}</code>
                      <span>{a.message}</span>
                      {a.p_abandon != null ? (
                        <strong className="tabular">{Math.round(a.p_abandon * 100)}%</strong>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="ax-toolbar">
            <label className="ax-search">
              <Search size={16} aria-hidden />
              <input
                value={qDraft}
                onChange={(e) => setQDraft(e.target.value)}
                placeholder="Поиск по ID сессии"
                aria-label="Поиск по ID сессии"
              />
            </label>
            <div className="ax-presets" role="group" aria-label="Устройство">
              {[
                { value: "", label: "Все устройства" },
                { value: "desktop", label: "Десктоп" },
                { value: "mobile", label: "Телефон" },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`ax-chip${device === p.value ? " is-active" : ""}`}
                  onClick={() => setDevice(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button type="button" onClick={reprocess} disabled={busy === "reprocess"}>
              {busy === "reprocess" ? "Считаю…" : "Пакетный пересчёт"}
            </Button>
            <div className="ax-presets" role="group" aria-label="Минимальный индекс">
              {MIN_FS_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`ax-chip${minFs === p.value ? " is-active" : ""}`}
                  onClick={() => setMinFs(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="ax-count muted tabular">
              {loading ? "Обновление…" : `${rows.length} из ${total}`}
            </span>
          </section>

          {loading && !rows.length ? (
            <Skeleton height={220} />
          ) : !rows.length ? (
            <EmptyState title="Нет сессий" text="Нет данных по выбранным фильтрам" />
          ) : (
            <div className="ax-table-wrap table-wrap">
              <table className="data ax-table">
                <thead>
                  <tr>
                    <th>Сессия</th>
                    <th>Активность</th>
                    <th>События</th>
                    <th>Повт.</th>
                    <th>Без откл.</th>
                    <th>Индекс</th>
                    <th>P отказа</th>
                    <th>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => {
                    const fs = r.friction_score_100 ?? 0;
                    const tone = toneForFs(fs);
                    return (
                      <tr
                        key={r.id}
                        className="ax-row"
                        style={{ animationDelay: `${Math.min(idx, 12) * 28}ms` }}
                        onClick={() => openSession(r)}
                      >
                        <td>
                          <div className="ax-id">
                            <code>{r.id.slice(0, 8)}</code>
                          </div>
                        </td>
                        <td className="ax-date">{new Date(r.started_at).toLocaleString("ru-RU")}</td>
                        <td className="num">{r.clicks ?? 0}</td>
                        <td className="num">{r.rage_clicks ?? 0}</td>
                        <td className="num">{r.dead_clicks ?? 0}</td>
                        <td>
                          <div className={`ax-fs ax-fs-${tone}`}>
                            <span className="tabular">{r.friction_score_100 ?? "—"}</span>
                            <span className="ax-fs-bar" aria-hidden>
                              <i style={{ width: `${fs}%` }} />
                            </span>
                          </div>
                        </td>
                        <td className="num">
                          {r.p_abandon != null ? `${Math.round(r.p_abandon * 100)}%` : "—"}
                        </td>
                        <td>
                          <StatusBadge status={badgeStatus(r.status)} label={r.status_label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {selected && (
        <SidePanel
          title="Сессия"
          onClose={() => {
            setSelected(null);
            setDetail(null);
          }}
        >
          <div className="ax-detail">
            <p className="ax-detail-id muted">
              <code>{selected.id}</code>
            </p>
            <div className="ax-detail-hero">
              <FrictionMeter value={selected.friction_score_100 ?? 0} size={76} />
              <div>
                <StatusBadge status={badgeStatus(selected.status)} label={selected.status_label} />
                <p className="ax-detail-p">
                  P отказа:{" "}
                  <strong className="tabular">
                    {selected.p_abandon != null ? `${Math.round(selected.p_abandon * 100)}%` : "—"}
                  </strong>
                </p>
                <p className="muted">
                  {new Date(selected.started_at).toLocaleString("ru-RU")}
                </p>
              </div>
            </div>

            <div className="ax-detail-grid">
              <div>
                <span className="muted">Клики</span>
                <strong className="tabular">{selected.clicks ?? 0}</strong>
              </div>
              <div>
                <span className="muted">Повторные</span>
                <strong className="tabular">{selected.rage_clicks ?? 0}</strong>
              </div>
              <div>
                <span className="muted">Без отклика</span>
                <strong className="tabular">{selected.dead_clicks ?? 0}</strong>
              </div>
              <div>
                <span className="muted">Прокрутка</span>
                <strong className="tabular">
                  {selected.scroll_depth != null
                    ? `${Math.round(Number(selected.scroll_depth) * 100)}%`
                    : "—"}
                </strong>
              </div>
              <div>
                <span className="muted">Бездействие</span>
                <strong className="tabular">
                  {formatIdle(Number(detail?.idle_ms ?? selected.idle_ms ?? 0))}
                </strong>
              </div>
              <div>
                <span className="muted">Шаг воронки</span>
                <strong>
                  {FUNNEL_LABELS[Number(detail?.funnel_step ?? selected.funnel_step)] ||
                    String(detail?.funnel_step ?? selected.funnel_step ?? "—")}
                </strong>
              </div>
            </div>

            <h3>Вклад признаков</h3>
            <ImportanceBars
              importances={
                detail?.importances && typeof detail.importances === "object"
                  ? (detail.importances as Record<string, number>)
                  : null
              }
            />

            <h3>Фидбек для дообучения</h3>
            <div className="ax-detail-actions">
              <Button type="button" onClick={() => sendFeedback(1)} disabled={busy === "feedback"}>
                Отказ подтверждён
              </Button>
              <Button type="button" onClick={() => sendFeedback(0)} disabled={busy === "feedback"}>
                Заказ состоялся
              </Button>
            </div>

            <div className="ax-detail-actions">
              <Link to={`/admin-panel/heatmap/${selected.id}`}>
                <Button type="button" variant="primary">
                  <Map size={15} /> Тепловая карта
                </Button>
              </Link>
              <Link to={`/admin-panel/heatmap/${selected.id}?play=1`}>
                <Button type="button">
                  <Play size={15} /> Воспроизвести
                </Button>
              </Link>
            </div>
          </div>
        </SidePanel>
      )}
    </div>
  );
}
