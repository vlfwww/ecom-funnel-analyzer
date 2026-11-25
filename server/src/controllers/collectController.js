import { createHash } from 'node:crypto';
import { validateBatch, checkBodySize, MAX_BODY_BYTES } from '../schema.js';

function originHost(origin) {
  if (!origin) return null;
  try {
    return new URL(origin).hostname;
  } catch {
    return null;
  }
}

function domainMatches(projectDomain, host) {
  if (!host || !projectDomain) return false;
  const d = projectDomain.toLowerCase().replace(/^https?:\/\//, '').split(':')[0].split('/')[0];
  const h = host.toLowerCase();
  if (d === 'localhost') return h === 'localhost' || h === '127.0.0.1';
  return h === d || h.endsWith(`.${d}`);
}

export function createCollectController({ pool }) {
  return {
    async collect(req, res) {
      const raw = JSON.stringify(req.body ?? {});
      if (!checkBodySize(raw)) {
        return res.status(413).json({ error: 'payload_too_large', max: MAX_BODY_BYTES });
      }

      const apiKey = req.get('x-project-key');
      if (!apiKey) return res.status(401).json({ error: 'unauthorized' });
      const hash = createHash('sha256').update(apiKey).digest('hex');
      const { rows: projects } = await pool.query(
        `SELECT id, domain, status FROM projects WHERE api_key_hash = $1`,
        [hash],
      );
      const project = projects[0];
      if (!project || project.status !== 'active') {
        return res.status(401).json({ error: 'unauthorized' });
      }

      const origin = req.get('origin');
      if (!origin || !domainMatches(project.domain, originHost(origin))) {
        return res.status(403).json({ error: 'origin_forbidden' });
      }

      const validation = validateBatch(req.body);
      if (!validation.ok) {
        return res.status(422).json({ error: 'validation', details: validation.errors });
      }
      if ((req.body.events || []).some((e) => e.type === 'input' && e.value !== '***')) {
        return res.status(422).json({ error: 'unmasked_input' });
      }

      const { sessionId, seq, page, events } = req.body;
      const ua = req.get('user-agent') || '';
      const device = /mobile|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop';

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO sessions (id, project_id, user_agent, device_type)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO UPDATE SET user_agent = COALESCE(sessions.user_agent, EXCLUDED.user_agent)`,
          [sessionId, project.id, ua, device],
        );

        const insert = await client.query(
          `INSERT INTO telemetry_batches (session_id, seq, payload)
           VALUES ($1, $2, $3::jsonb)
           ON CONFLICT (session_id, seq) DO NOTHING
           RETURNING id`,
          [sessionId, seq, JSON.stringify({ sessionId, seq, page, events })],
        );

        if (insert.rowCount > 0) {
          await client.query(
            `INSERT INTO scoring_jobs (session_id, state, attempts, next_attempt_at)
             VALUES ($1, 'pending', 0, NOW())
             ON CONFLICT (session_id) DO UPDATE
               SET state = 'pending', next_attempt_at = LEAST(scoring_jobs.next_attempt_at, NOW())`,
            [sessionId],
          );
        }
        await client.query('COMMIT');
        return res.status(202).json({ accepted: true, duplicate: insert.rowCount === 0 });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
