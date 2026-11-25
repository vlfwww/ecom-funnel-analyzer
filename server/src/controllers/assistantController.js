import { z } from 'zod';

const STEP_NAMES = {
  1: 'Корзина',
  2: 'Доставка',
  3: 'Оплата',
  4: 'Подтверждение',
};

function detectIntent(message) {
  const t = message.toLocaleLowerCase('ru');
  if (/(тепло|карт|heatmap)/u.test(t)) return 'heatmap';
  if (/(что означа|индекс затрудн|friction|фрустрац|как читать|что такое)/u.test(t)) return 'explain_fs';
  if (/(шаг|воронк|отказ|брос|покин|конверс|где теря)/u.test(t)) return 'funnel';
  if (/(проблем|худш|топ|сесси|rage|ярост|dead|повторн)/u.test(t)) return 'problems';
  if (/(что делать|рекоменд|улучш|как исправ|совет|приоритет)/u.test(t)) return 'advice';
  return 'overview';
}

function fmtPct(n) {
  return `${Math.round(Number(n) * 100)}`;
}

function aiServiceUrl() {
  return (process.env.AI_SERVICE_URL || 'http://127.0.0.1:5002').replace(/\/$/, '');
}

async function completeWithAiService({ message, history, context }) {
  const response = await fetch(`${aiServiceUrl()}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, context }),
    signal: AbortSignal.timeout(50_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data.reply !== 'string') {
    throw new Error(data?.message || `AI service HTTP ${response.status}`);
  }
  return data;
}

/**
 * Модель подменяет локальный разбор только когда ИИ-сервис вернул mode=provider.
 * Без LLM_API_URL/LLM_API_KEY и при недоступном сервисе остаётся разбор агрегатов.
 */
async function resolveReply(localReply, request) {
  try {
    const ai = await completeWithAiService(request);
    if (ai.mode === 'provider' && ai.reply.trim()) {
      return { reply: ai.reply.trim(), mode: 'provider' };
    }
    return { reply: localReply, mode: 'local' };
  } catch (error) {
    console.error('AI assistant service unavailable:', error.message);
    return { reply: localReply, mode: 'fallback' };
  }
}

/**
 * ИИ-помощник: агрегаты из БД уходят в ai-service.
 * Если языковая модель не настроена, ответ собирается по этим агрегатам здесь.
 */
export function createAssistantController({ pool }) {
  return {
    async chat(req, res) {
      const parsed = z.object({
        message: z.string().min(1).max(2000),
        project_id: z.number().int().positive().optional(),
        history: z.array(z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(2000),
        })).max(10).optional(),
      }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({ error: 'validation' });
      }
      const { message, project_id: projectId, history = [] } = parsed.data;
      const params = [];
      const where = projectId
        ? (params.push(projectId), 's.project_id = $1')
        : '1=1';

      const [top, funnel, kpi, outcomes, orderStats] = await Promise.all([
        pool.query(
          `SELECT s.id, sr.friction_score, sr.p_abandon, sr.status,
                  sf.rage_clicks, sf.dead_clicks, sf.funnel_step, s.is_demo, s.outcome
           FROM sessions s
           JOIN scoring_results sr ON sr.session_id = s.id
           LEFT JOIN session_features sf ON sf.session_id = s.id
           WHERE ${where}
           ORDER BY sr.friction_score DESC NULLS LAST
           LIMIT 5`,
          params,
        ),
        pool.query(
          `SELECT sf.funnel_step, count(*)::int AS n,
                  count(*) FILTER (WHERE s.outcome <> 'ordered')::int AS abandoned,
                  count(*) FILTER (WHERE s.outcome = 'ordered')::int AS ordered
           FROM sessions s
           JOIN session_features sf ON sf.session_id = s.id
           WHERE ${where}
           GROUP BY sf.funnel_step
           ORDER BY abandoned DESC, n DESC`,
          params,
        ),
        pool.query(
          `SELECT count(*)::int AS sessions,
                  COALESCE(AVG(sr.friction_score),0)::float AS avg_fs,
                  count(*) FILTER (WHERE COALESCE(sr.friction_score,0) >= 0.7)::int AS critical,
                  count(*) FILTER (WHERE COALESCE(sr.friction_score,0) >= 0.5 AND COALESCE(sr.friction_score,0) < 0.7)::int AS problem,
                  count(*) FILTER (WHERE sr.status = 'fallback')::int AS fallback,
                  count(*) FILTER (WHERE s.is_demo)::int AS demo
           FROM sessions s
           LEFT JOIN scoring_results sr ON sr.session_id = s.id
           WHERE ${where}`,
          params,
        ),
        pool.query(
          `SELECT
             count(*) FILTER (WHERE s.outcome = 'ordered')::int AS ordered,
             count(*) FILTER (WHERE s.outcome = 'abandoned')::int AS abandoned,
             count(*) FILTER (WHERE s.outcome = 'active')::int AS active
           FROM sessions s
           WHERE ${where}`,
          params,
        ),
        pool.query(
          `SELECT count(*)::int AS order_count,
                  COALESCE(SUM(o.total), 0)::float AS revenue
           FROM orders o
           JOIN sessions s ON s.id = o.session_id
           WHERE ${where}`,
          params,
        ),
      ]);

      const k = kpi.rows[0];
      const o = outcomes.rows[0];
      const orders = orderStats.rows[0] || { order_count: 0, revenue: 0 };
      const worstStep = funnel.rows[0];
      const intent = detectIntent(message);
      const lines = [];

      const snapshot = {
        sessions: k.sessions,
        avg_fs_100: Math.round(k.avg_fs * 100),
        critical: k.critical,
        problem: k.problem,
        abandoned: o.abandoned,
        worst_step: worstStep
          ? {
              step: worstStep.funnel_step,
              label: STEP_NAMES[worstStep.funnel_step] || String(worstStep.funnel_step),
              abandoned: worstStep.abandoned,
              total: worstStep.n,
            }
          : null,
      };

      const context = {
        order_count: Number(orders.order_count) || 0,
        revenue: Number(orders.revenue) || 0,
        sessions: k.sessions,
        avg_friction_100: snapshot.avg_fs_100,
        critical: k.critical,
        problem: k.problem,
        fallback_scores: k.fallback,
        demo_sessions: k.demo,
        outcomes: {
          ordered: o.ordered,
          abandoned: o.abandoned,
          active: o.active,
        },
        worst_step: snapshot.worst_step,
        funnel: funnel.rows.map((row) => ({
          step: row.funnel_step,
          label: STEP_NAMES[row.funnel_step] || String(row.funnel_step),
          sessions: row.n,
          abandoned: row.abandoned,
          ordered: row.ordered,
        })),
        top_sessions: top.rows.map((session) => ({
          id: session.id,
          friction_100: Math.round(Number(session.friction_score) * 100),
          funnel_step: STEP_NAMES[session.funnel_step] || session.funnel_step || null,
          rage_clicks: session.rage_clicks ?? 0,
          dead_clicks: session.dead_clicks ?? 0,
          is_demo: Boolean(session.is_demo),
        })),
      };
      const aiRequest = { message, history, context };

      if (k.sessions === 0) {
        const { reply, mode } = await resolveReply(
          'В выборке пока нет сессий. Запустите трекер на витрине или загрузите демонстрационные данные (seed), затем повторите вопрос.',
          aiRequest,
        );
        return res.json({
          reply,
          mode,
          intent,
          snapshot,
          sources: { top_sessions: 0, funnel_steps: 0 },
          sessions: [],
        });
      }

      if (intent === 'explain_fs') {
        lines.push(
          'Индекс затруднений (Friction Score) — оценка «трения» в оформлении заказа по поведению в сессии.',
        );
        lines.push(
          'Считается из повторных кликов, кликов без отклика и доли бездействия; в БД хранится 0…1, в интерфейсе показывается 0…100.',
        );
        lines.push(
          'Ориентиры: ниже 50 — норма; 50–69 — зона внимания; 70 и выше — критично, стоит открыть тепловую карту сессии.',
        );
        lines.push(
          `Сейчас по выборке (${k.sessions} сессий): средний индекс ${snapshot.avg_fs_100}/100; критичных ≥70: ${k.critical}; проблемных 50–69: ${k.problem}.`,
        );
      } else if (intent === 'funnel') {
        lines.push('Разбивка по шагам воронки (по доступным признакам сессий):');
        const ordered = [...funnel.rows].sort((a, b) => a.funnel_step - b.funnel_step);
        for (const row of ordered) {
          const label = STEP_NAMES[row.funnel_step] || row.funnel_step;
          const rate = row.n ? Math.round((row.abandoned / row.n) * 100) : 0;
          lines.push(
            `• ${label}: ${row.n} сессий, отказов ${row.abandoned} (${rate}%), заказов ${row.ordered}`,
          );
        }
        if (worstStep) {
          lines.push(
            `Наибольшее число отказов — на шаге «${STEP_NAMES[worstStep.funnel_step] || worstStep.funnel_step}» (${worstStep.abandoned} из ${worstStep.n}).`,
          );
          lines.push(
            'Практика: откройте тепловую карту сессий с высоким индексом на этом шаге и проверьте кликабельность кнопок и ясность полей.',
          );
        }
        lines.push(
          `Итоги исходов: оформлено ${o.ordered}, брошено ${o.abandoned}, ещё активны ${o.active}.`,
        );
      } else if (intent === 'problems') {
        lines.push(
          `Топ сессий по индексу затруднений (всего в выборке ${k.sessions}, средний ${snapshot.avg_fs_100}/100):`,
        );
        if (!top.rows.length) {
          lines.push('Проблемных сессий с результатами скоринга пока нет.');
        } else {
          for (const s of top.rows) {
            const step = STEP_NAMES[s.funnel_step] || s.funnel_step || '—';
            lines.push(
              `• ${s.id.slice(0, 8)}… — индекс ${fmtPct(s.friction_score)}/100, шаг «${step}», повторные клики ${s.rage_clicks ?? 0}, без отклика ${s.dead_clicks ?? 0}${s.is_demo ? ' [демо]' : ''}`,
            );
          }
          lines.push(
            'Откройте сессию в аналитике или тепловой карте, чтобы увидеть, куда пользователи кликали без результата.',
          );
        }
      } else if (intent === 'heatmap') {
        lines.push(
          'Тепловая карта строится по кликам выбранной сессии (агрегаты координат из телеметрии).',
        );
        lines.push(
          'Путь: Аналитика → проблемная сессия → «Тепловая карта», либо раздел «Тепловая карта» в меню кабинета.',
        );
        if (top.rows[0]) {
          const s = top.rows[0];
          lines.push(
            `Кандидат для просмотра: сессия ${s.id.slice(0, 8)}… с индексом ${fmtPct(s.friction_score)}/100 (повторные клики ${s.rage_clicks ?? 0}).`,
          );
        }
      } else if (intent === 'advice') {
        lines.push('Рекомендации только из текущих агрегатов (без внешних догадок):');
        if (worstStep) {
          lines.push(
            `1. Приоритет: шаг «${STEP_NAMES[worstStep.funnel_step] || worstStep.funnel_step}» — ${worstStep.abandoned} отказов из ${worstStep.n}.`,
          );
        }
        if (k.critical > 0) {
          lines.push(
            `2. Разберите ${k.critical} критичных сессий (индекс ≥ 70): ищите серии повторных кликов и «мёртвые» зоны на карте.`,
          );
        } else {
          lines.push('2. Критичных сессий (≥ 70) сейчас нет — следите за динамикой среднего индекса.');
        }
        if (k.fallback > 0) {
          lines.push(
            `3. Резервных расчётов скоринга: ${k.fallback}. Проверьте доступность ML-сервиса, если доля растёт.`,
          );
        } else {
          lines.push('3. Все оценки скоринга получены без резервного режима — ML-контур отвечает.');
        }
        lines.push(
          `Сводка: сессий ${k.sessions}, средний индекс ${snapshot.avg_fs_100}/100, заказов ${o.ordered}, отказов ${o.abandoned}.`,
        );
      } else {
        lines.push('Краткий обзор по доступным агрегатам аналитики:');
        lines.push(
          `• Сессий: ${k.sessions} (демо: ${k.demo}); средний индекс затруднений: ${snapshot.avg_fs_100}/100`,
        );
        lines.push(
          `• Критичных (≥70): ${k.critical}; проблемных (50–69): ${k.problem}; резервных расчётов: ${k.fallback}`,
        );
        lines.push(
          `• Исходы: заказы ${o.ordered}, отказы ${o.abandoned}, активные ${o.active}`,
        );
        if (worstStep) {
          lines.push(
            `• Узкое место воронки: «${STEP_NAMES[worstStep.funnel_step] || worstStep.funnel_step}» — ${worstStep.abandoned} отказов из ${worstStep.n}`,
          );
        }
        lines.push(
          'Можете спросить про проблемные сессии, шаги воронки, индекс затруднений, тепловую карту или рекомендации.',
        );
      }

      if (k.demo > 0 && intent !== 'overview') {
        lines.push(`В выборке есть демонстрационные данные (${k.demo} сессий).`);
      }

      const sessions = top.rows.map((s) => ({
        id: s.id,
        friction_100: Math.round(Number(s.friction_score) * 100),
        funnel_step: s.funnel_step,
        rage_clicks: s.rage_clicks ?? 0,
        dead_clicks: s.dead_clicks ?? 0,
        is_demo: Boolean(s.is_demo),
      }));

      const { reply, mode } = await resolveReply(lines.join('\n'), aiRequest);

      return res.json({
        reply,
        mode,
        intent,
        snapshot,
        sources: {
          top_sessions: top.rows.length,
          funnel_steps: funnel.rows.length,
        },
        sessions: intent === 'problems' || intent === 'heatmap' ? sessions : undefined,
      });
    },
  };
}
