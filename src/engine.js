// Ranking rules. No AI here: the same input always gives the same order, and every score can be explained.
(() => {
  const WR = (globalThis.WR ??= {});
  const MIN = 60000, HOUR = 60 * MIN;
  const IMPACT = {
    production: [50, 'Customers are affected right now'],
    customer: [26, 'Affects customers or partners'],
    release: [20, 'Affects the release'],
    internal: [5, 'Internal work'],
  };
  const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const at = ([day, time], today) => {
    const [h, m] = time.split(':').map(Number), x = midnight(today);
    x.setDate(x.getDate() + day); x.setHours(h, m);
    return x.getTime();
  };
  const span = (ms) => {
    const m = Math.round(ms / MIN);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    if (h < 48) return h === 1 ? '1 hour' : `${h} hours`;
    return `${Math.floor(h / 24)} days`;
  };
  const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dayDiff = (a, b) => Math.round((midnight(a) - midnight(b)) / (24 * HOUR));
  const dueText = (due, now) => {
    if (due == null) return 'No deadline';
    if (due < now) return `Overdue by ${span(now - due)}`;
    const d = dayDiff(due, now);
    if (due - now < MIN) return 'Due now';
    if (d === 0) return due - now < HOUR ? `Due in ${span(due - now)}` : `Due today ${clock(due)}`;
    if (d === 1) return `Due tomorrow ${clock(due)}`;
    return `Due ${new Date(due).toLocaleDateString('en-GB', { weekday: 'long' })} ${clock(due)}`;
  };
  const name = (id) => WR.people.find((p) => p.id === id)?.name ?? 'No owner';
  const first = (id) => name(id).split(' ')[0];
  const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

  // Score out of 100 = impact (max 50) + deadline (22) + people blocked (16) + waiting time (12)
  function score(item, now, today) {
    const due = item.due && at(item.due, today), since = at(item.since, today), parts = [];
    const add = (label, points, max, why) => parts.push({ label, points, max, why });
    const [ip, iw] = IMPACT[item.impact];
    add('Impact', ip, 50, iw);
    let d = 0;
    if (due) d = due < now ? 22 : due - now <= 3 * HOUR ? 20 : dayDiff(due, now) === 0 ? 14 : dayDiff(due, now) === 1 ? 7 : 2;
    add('Deadline', d, 22, dueText(due, now));
    const n = item.blocks.length;
    add('People blocked', Math.min(16, n * 8), 16, n ? `${list(item.blocks.map((b) => first(b.who)))} can’t continue` : 'Nobody is blocked');
    const w = now - since;
    add('Waiting time', w >= 48 * HOUR ? 12 : w >= 24 * HOUR ? 8 : w >= 4 * HOUR ? 4 : 0, 12, `Open for ${span(Math.max(w, 0))}`);
    const total = parts.reduce((s, p) => s + p.points, 0);
    return { total, parts, level: total >= 50 ? 'now' : total >= 30 ? 'today' : 'later', due, since };
  }
  // One line a manager can read without knowing the formula
  function reason(it) {
    const r = [];
    if (it.impact === 'production') r.push('Customers affected now');
    if (it.blocks.length) r.push(`Blocks ${list(it.blocks.map((b) => first(b.who)))}`);
    if (it.due) r.push(dueText(it.due, it.now));
    if (it.status === 'open' && !it.owner) r.push('No owner');
    if (it.now - it.since >= 24 * HOUR) r.push(`Waiting ${span(it.now - it.since)}`);
    return r.length ? r.join(' · ') : 'No deadline';
  }
  // Applies the manager's own actions to the raw items and returns them ranked
  function build(items, actions, now, today) {
    return items.filter((i) => at(i.since, today) <= now).map((raw) => {
      const s = score(raw, now, today), snoozedTill = actions.snooze[raw.id];
      const it = { ...raw, ...s, now, owner: raw.id in actions.owner ? actions.owner[raw.id] : raw.owner,
        status: actions.done[raw.id] ? 'done' : snoozedTill > now ? 'snoozed' : 'open', snoozedTill };
      it.reason = reason(it);
      return it;
    }).sort((a, b) => b.total - a.total || (a.due ?? Infinity) - (b.due ?? Infinity) || a.id.localeCompare(b.id));
  }
  // A snoozed blocker still blocks people, so only "done" clears a block
  const blocked = (all) => all.filter((i) => i.status !== 'done').flatMap((i) => i.blocks.map((b) => ({ ...b, by: i })));
  const topWork = (all, n = 4) => all.filter((i) => i.kind === 'work' && i.status === 'open' && i.level !== 'now').slice(0, n);
  function search(all, q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return all.filter((i) => {
      const hay = [i.id, i.title, i.body, i.source, i.where, name(i.owner), i.status, i.owner ? '' : 'unassigned',
        i.blocks.length && i.status !== 'done' ? `blocked blocker ${i.blocks.map((b) => name(b.who)).join(' ')}` : '', i.due && i.due < i.now ? 'overdue' : ''].join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }
  WR.engine = { at, span, clock, dayDiff, dueText, name, first, list, score, build, blocked, topWork, search, HOUR };
})();
