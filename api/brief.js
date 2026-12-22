// Vercel function. Keeps the API key on the server and returns a checked summary.
import '../src/brief.js';
const { RULES, SCHEMA, userMessage, check } = globalThis.WR.brief;
const MODEL = process.env.WORKRADAR_MODEL || 'claude-haiku-5-5';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'No API key is set on the server.' });
  const { time, items } = req.body ?? {};
  if (!Array.isArray(items) || !items.length || items.length > 10 || JSON.stringify(req.body).length > 12000)
    return res.status(400).json({ error: 'Send between 1 and 10 work items.' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, system: RULES,
        messages: [{ role: 'user', content: userMessage(String(time).slice(0, 60), items) }],
        output_config: { format: { type: 'json_schema', schema: SCHEMA } } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) { console.error('Claude API', r.status, await r.text()); return res.status(502).json({ error: 'The AI service did not answer.' }); }
    const data = await r.json();
    if (data.stop_reason !== 'end_turn') return res.status(502).json({ error: 'The AI answer was incomplete.' });
    const text = data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    const brief = check(JSON.parse(text), items.map((i) => i.id));
    return brief ? res.status(200).json(brief) : res.status(502).json({ error: 'The AI answer failed our checks.' });
  } catch (e) { console.error(e); return res.status(502).json({ error: 'The AI service did not answer.' }); }
}
