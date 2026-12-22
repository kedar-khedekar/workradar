import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/data.js'; import '../src/engine.js'; import '../src/brief.js';
const { engine: E, items, sampleBrief, brief: B } = globalThis.WR;
const today = new Date(2026, 11, 22), none = () => ({ owner: {}, done: {}, snooze: {} });
const t = (h, d = 0) => E.at([d, h], today), ids = (a) => a.map((i) => i.id);

test('the outage is first and exactly three items need the manager at 10:30', () => {
  const all = E.build(items, none(), t('10:30'), today);
  assert.deepEqual(ids(all.filter((i) => i.level === 'now')), ['INC-208', 'PR-1841', 'EM-77']);
});
test('every score is the sum of its parts and stays within 100', () => {
  for (const h of ['10:30', '15:00']) for (const i of E.build(items, none(), t(h), today)) {
    assert.equal(i.total, i.parts.reduce((s, p) => s + p.points, 0)); assert.ok(i.total <= 100);
    for (const p of i.parts) assert.ok(p.points <= p.max);
  }
});
test('a missed deadline raises the score', () => {
  const at = (h) => E.build(items, none(), t(h), today).find((i) => i.id === 'EM-77');
  assert.ok(at('15:00').total > at('10:30').total); assert.match(at('15:00').reason, /Overdue by 2 hours/);
});
test('finishing the review unblocks Dev and Farah; snoozing it does not', () => {
  const who = (a) => E.blocked(E.build(items, a, t('10:30'), today)).map((b) => b.who).sort();
  assert.deepEqual(who(none()), ['dev', 'farah', 'meera']);
  assert.deepEqual(who({ ...none(), done: { 'PR-1841': 1 } }), ['meera']);
  assert.deepEqual(who({ ...none(), snooze: { 'PR-1841': t('15:00') } }), ['dev', 'farah', 'meera']);
});
test('a snoozed item comes back at its time', () => {
  const a = { ...none(), snooze: { 'EM-83': t('15:00') } }, st = (h) => E.build(items, a, t(h), today).find((i) => i.id === 'EM-83').status;
  assert.equal(st('10:30'), 'snoozed'); assert.equal(st('15:00'), 'open');
});
test('top work never repeats an urgent item', () => {
  const all = E.build(items, none(), t('10:30'), today); assert.ok(E.topWork(all).every((i) => i.level !== 'now')); assert.equal(E.topWork(all).length, 4);
});
test('search matches people, sources and state', () => {
  const all = E.build(items, none(), t('10:30'), today);
  assert.deepEqual(ids(E.search(all, 'blocked')).sort(), ['CHK-412', 'PR-1841']);
  assert.ok(ids(E.search(all, 'email bank')).includes('EM-77')); assert.equal(E.search(all, 'zzzz').length, 0); assert.equal(E.search(all, '  ').length, 0);
});
test('AI answers that cite unknown items are dropped', () => {
  const known = ids(items);
  assert.ok(B.check(sampleBrief, known));
  assert.equal(B.check({ headline: 'x', points: [{ text: 'made up', ids: ['FAKE-1'] }] }, known), null);
  assert.equal(B.check({ headline: 'x', points: [{ text: 'no source', ids: [] }] }, known), null);
  assert.equal(B.check('not json', known), null);
});
test('the server function handles success, bad output and a missing key', async () => {
  const { default: handler } = await import('../api/brief.js'); const realFetch = globalThis.fetch;
  const call = async (body, method = 'POST') => { const out = {}; const res = { status: (s) => ((out.status = s), res), json: (j) => ((out.body = j), out) }; await handler({ method, body }, res); return out; };
  const good = { time: '10:30', items: [{ id: 'A-1' }] }; const say = (o, stop = 'end_turn') => { globalThis.fetch = async (u, r) => { say.sent = { u, r }; return { ok: true, json: async () => ({ stop_reason: stop, content: [{ type: 'text', text: JSON.stringify(o) }] }) }; }; };
  delete process.env.ANTHROPIC_API_KEY; assert.equal((await call(good)).status, 503);
  process.env.ANTHROPIC_API_KEY = 'test'; say({ headline: 'Hi', points: [{ text: 'Do it', ids: ['A-1'] }] });
  assert.equal((await call(good)).status, 200); assert.equal(say.sent.r.headers.authorization, 'Bearer test');
  assert.equal((await call({ items: [] })).status, 400); assert.equal((await call(good, 'GET')).status, 405);
  say({ headline: 'Hi', points: [{ text: 'x', ids: ['B-9'] }] }); assert.equal((await call(good)).status, 502);
  say({}, 'max_tokens'); assert.equal((await call(good)).status, 502); globalThis.fetch = realFetch; delete process.env.ANTHROPIC_API_KEY;
});
