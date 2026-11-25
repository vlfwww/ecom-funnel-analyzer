import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  Bot,
  Flame,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../../shared/api";
import { Button } from "../../shared/ui";
import { AssistantMarkdown } from "./AssistantMarkdown";

type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  sessions?: Array<{
    id: string;
    friction_100: number;
    funnel_step: number | null;
    rage_clicks: number;
    dead_clicks: number;
    is_demo: boolean;
  }>;
};

type Snapshot = {
  sessions: number;
  avg_fs_100: number;
  critical: number;
  problem: number;
  abandoned: number;
  worst_step: { label: string; abandoned: number; total: number } | null;
};

const STARTERS = [
  "Какие сессии самые проблемные?",
  "На каком шаге воронки больше отказов?",
  "Что означает высокий индекс затруднений?",
  "Что делать в первую очередь?",
  "Как открыть тепловую карту?",
];

const STEP_LABELS: Record<number, string> = {
  1: "Корзина",
  2: "Доставка",
  3: "Оплата",
  4: "Подтверждение",
};

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatLines(text: string) {
  return text.split("\n").filter(Boolean);
}

export function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Спросите про сессии, воронку, индекс затруднений, тепловую карту или рекомендации. Ответ опирается на агрегаты из базы.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [mode, setMode] = useState<"provider" | "local" | "fallback" | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((m) => [...m, { id: uid(), role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      let res: Response;
      try {
        res = await apiFetch("/api/assistant", {
          method: "POST",
          body: JSON.stringify({
            message: trimmed,
            history: messages.slice(-10).map((item) => ({
              role: item.role,
              content: item.text.slice(0, 2000),
            })),
          }),
        });
      } catch {
        throw new Error(
          "Нет связи с API (http://localhost:5000). Запустите сервер: cd server → npm start",
        );
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Сессия истекла — выйдите и войдите снова");
        }
        if (data?.error === "validation") {
          throw new Error("Слишком короткий или длинный вопрос");
        }
        throw new Error(data?.message || data?.error || `Ошибка API (${res.status})`);
      }
      if (typeof data.reply !== "string") {
        throw new Error("Получен некорректный ответ");
      }
      if (data.snapshot) setSnapshot(data.snapshot as Snapshot);
      if (data.mode === "provider" || data.mode === "local" || data.mode === "fallback") {
        setMode(data.mode);
      }
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: "assistant",
          text: data.reply,
          sessions: Array.isArray(data.sessions) ? data.sessions : undefined,
        },
      ]);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Ошибка";
      toast.error("Не удалось получить ответ", { description: message });
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: "assistant",
          text: `Не удалось ответить: ${message}`,
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  return (
    <div className="assistant-page">
      <header className="assistant-hero">
        <div className="assistant-hero-glow" aria-hidden />
        <div className="assistant-hero-row">
          <div className="assistant-hero-icon" aria-hidden>
            <Sparkles size={22} />
          </div>
          <div className="assistant-hero-copy">
            <h1>ИИ-помощник</h1>
            <p>
              {mode === "provider"
                ? "Последний ответ дала языковая модель по агрегатам из базы."
                : mode === "fallback"
                  ? "ИИ-сервис не ответил, показан разбор по агрегатам базы."
                  : mode === "local"
                    ? "Языковая модель не настроена: ответ собран по агрегатам базы."
                    : "Спросите про сессии, воронку или индекс затруднений."}
            </p>
          </div>
        </div>

        {snapshot ? (
          <div className="assistant-kpi-strip" aria-label="Сводка по выборке">
            <div className="assistant-kpi">
              <span className="muted">Сессий</span>
              <strong className="tabular">{snapshot.sessions}</strong>
            </div>
            <div className="assistant-kpi">
              <span className="muted">Ср. индекс</span>
              <strong className="tabular">{snapshot.avg_fs_100}</strong>
            </div>
            <div className="assistant-kpi">
              <span className="muted">Критичных</span>
              <strong className="tabular">{snapshot.critical}</strong>
            </div>
            <div className="assistant-kpi">
              <span className="muted">Узкое место</span>
              <strong>
                {snapshot.worst_step
                  ? `${snapshot.worst_step.label} · ${snapshot.worst_step.abandoned}/${snapshot.worst_step.total}`
                  : "—"}
              </strong>
            </div>
          </div>
        ) : (
          <div className="assistant-kpi-strip assistant-kpi-strip--hint">
            <Flame size={16} />
            <span className="muted">
              Задайте вопрос — сводка по выборке появится здесь после первого ответа.
            </span>
          </div>
        )}
      </header>

      <section className="assistant-chat" aria-label="Диалог с помощником">
        <div className="assistant-messages" ref={scrollerRef} aria-live="polite">
          {messages.map((m) => (
            <article
              key={m.id}
              className={`assistant-bubble assistant-bubble--${m.role}`}
            >
              <div className="assistant-bubble-avatar" aria-hidden>
                {m.role === "assistant" ? <Bot size={16} /> : <span>Вы</span>}
              </div>
              <div className="assistant-bubble-body">
                <div className="assistant-bubble-text">
                  {m.role === "assistant" ? (
                    <AssistantMarkdown text={m.text} />
                  ) : (
                    formatLines(m.text).map((line, i) => (
                      <p key={`${m.id}-${i}`}>{line}</p>
                    ))
                  )}
                </div>
                {m.sessions && m.sessions.length > 0 ? (
                  <ul className="assistant-session-chips">
                    {m.sessions.slice(0, 5).map((s) => (
                      <li key={s.id}>
                        <Link
                          to={`/admin-panel/heatmap/${encodeURIComponent(s.id)}`}
                          className="assistant-session-chip"
                        >
                          <span className="tabular">{s.id.slice(0, 8)}</span>
                          <span className={`assistant-fs tone-${s.friction_100 >= 70 ? "danger" : s.friction_100 >= 50 ? "warn" : "ok"}`}>
                            {s.friction_100}
                          </span>
                          <span className="muted">
                            {s.funnel_step ? STEP_LABELS[s.funnel_step] || s.funnel_step : "—"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </article>
          ))}

          {loading ? (
            <div className="assistant-bubble assistant-bubble--assistant assistant-typing">
              <div className="assistant-bubble-avatar" aria-hidden>
                <Loader2 size={16} className="assistant-spin" />
              </div>
              <div className="assistant-bubble-body">
                <div className="assistant-typing-dots" aria-label="Формирую ответ">
                  <span /><span /><span />
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="assistant-composer-wrap">
          <div className="assistant-starters" aria-label="Быстрые вопросы">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                className="assistant-starter"
                disabled={loading}
                onClick={() => void send(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <form className="assistant-composer" onSubmit={onSubmit}>
            <label className="sr-only" htmlFor="assistant-input">
              Вопрос по аналитике
            </label>
            <textarea
              id="assistant-input"
              ref={inputRef}
              rows={1}
              maxLength={2000}
              value={input}
              disabled={loading}
              placeholder="Вопрос по аналитике или выберите подсказку…"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <Button
              type="submit"
              variant="primary"
              className="assistant-send"
              disabled={loading || !input.trim()}
              aria-label="Отправить"
            >
              {loading ? <Loader2 size={18} className="assistant-spin" /> : <ArrowUp size={18} />}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
