// Screens, actions and saved state. Ranking lives in engine.js; the AI summary lives in brief.js.
(() => {
  const { engine: E, people, items, events, sampleBrief, brief: B } = globalThis.WR;
  const $ = (s, r = document) => r.querySelector(s), main = $('#main');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const KEY = 'workradar-v1', fresh = () => ({ day: today.getTime(), time: '0,10:30', scene: 'normal', owner: {}, done: {}, snooze: {}, log: [] });
  let S = fresh(), brief = null, busy = false, all = [], now = 0, query = '', F = { level: 'all', source: 'all', status: 'open' }, undo = null, toastT, menuFrom = null;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.day === S.day) S = { ...S, ...s }; } catch { /* storage can be blocked */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* keep working in memory */ } };
  const find = (id) => all.find((i) => i.id === id), open = () => all.filter((i) => i.status === 'open');
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const LEVEL = { now: 'Act now', today: 'Today', later: 'Later' };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function compute() {
    const [d, t] = S.time.split(','); now = E.at([+d, t], today);
    all = S.scene === 'empty' ? [] : E.build(items, S, now, today);
  }
  const signature = () => JSON.stringify([S.time, S.scene, S.owner, S.done, S.snooze]);
  const pristine = () => S.time === '0,10:30' && S.scene !== 'empty' && ![S.owner, S.done, S.snooze].some((o) => Object.keys(o).length);
  const rulesBrief = (note) => ({ ...B.fallback(all), kind: 'rules', sig: signature(), at: now, note });
  function currentBrief() {
    if (pristine() && (!brief || brief.kind !== 'live')) brief = { ...sampleBrief, kind: 'sample', sig: signature(), at: now };
    if (!brief || (brief.kind === 'rules' && brief.sig !== signature())) brief = rulesBrief(brief?.note);
    return brief;
  }

  // ---- AI summary: Claude inside a Claude preview, otherwise our own server function, otherwise rules
  async function askAI() {
    const facts = B.facts(open()), time = E.clock(now);
    if (!facts.length) return null;
    if (window.claude?.use) {
      const sample = await window.claude.use('sample').catch(() => null);
      if (sample) return B.check(await sample.json(`${B.RULES}\n\n${B.userMessage(time, facts)}`, { cache: false }), facts.map((f) => f.id));
    }
    const r = await fetch('api/brief', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ time, items: facts }) });
    return r.ok ? B.check(await r.json(), facts.map((f) => f.id)) : null;
  }
  async function refreshBrief() {
    if (busy) return; busy = true; const sig = signature(), t = now; render();
    let b = null; try { b = await askAI(); } catch (e) { console.warn('AI summary unavailable', e); }
    busy = false;
    if (sig === signature()) {
      if (b) brief = { ...b, kind: 'live', sig, at: t };
      else if (pristine()) toast('AI is not connected here, so the summary hasn’t changed.');
      else brief = rulesBrief('AI is not connected here, so this summary uses the ranking rules.');
    }
    render();
  }

  // ---- Pieces
  const statusTag = (i) => i.status === 'done' ? '<span class="tag">Done</span>' : i.status === 'snoozed' ? `<span class="tag">Snoozed until ${esc(when(i.snoozedTill))}</span>` : S.owner[i.id] ? '<span class="tag">Assigned by you</span>' : '';
  const staleTag = (i) => S.scene === 'stale' && i.source === 'GitHub' ? '<span class="tag hot">May be out of date</span>' : '';
  const when = (t) => (E.dayDiff(t, now) === 0 ? E.clock(t) : E.dayDiff(t, now) === 1 ? `tomorrow ${E.clock(t)}` : new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }));
  const hl = (text, q) => { const w = (q || '').split(/\s+/).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return w.length ? String(text).split(new RegExp(`(${w.join('|')})`, 'gi')).map((p, i) => (i % 2 ? `<mark>${esc(p)}</mark>` : esc(p))).join('') : esc(text); };
  const buttons = (i, big) => i.status === 'done' ? `<button class="btn" data-act="reopen" data-id="${i.id}">Reopen</button>`
    : `<button class="btn" data-act="assign" data-id="${i.id}" aria-haspopup="true" aria-label="Assign: ${esc(i.title)}">Assign</button>${i.status === 'snoozed' ? `<button class="btn" data-act="wake" data-id="${i.id}">Wake now</button>` : `<button class="btn" data-act="snooze" data-id="${i.id}" aria-haspopup="true" aria-label="Snooze: ${esc(i.title)}">Snooze</button>`}<button class="btn${big ? ' main' : ''}" data-act="done" data-id="${i.id}" aria-label="Mark done: ${esc(i.title)}">${big ? 'Mark done' : 'Done'}</button>`;
  const row = (i, o = {}) => { const [a, ...b] = i.reason.split(' · ');
    return `<li class="row ${i.level}"><div><h3>${o.score ? `<span class="score" title="Priority score out of 100">${i.total}</span>` : ''}<a href="#item-${i.id}">${hl(i.title, o.q)}</a>${statusTag(i)}${staleTag(i)}</h3><p class="why"><b>${esc(a)}</b>${b.length ? ` · ${esc(b.join(' · '))}` : ''}</p><p class="meta">${esc(i.source)} · ${esc(i.id)} · ${i.owner ? esc(E.name(i.owner)) : 'Unassigned'}</p></div>${o.plain ? '' : `<div class="acts">${buttons(i)}</div>`}</li>`; };
  const EMPTY = '<svg viewBox="0 0 110 110" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".55"><circle cx="55" cy="55" r="52"/><circle cx="55" cy="55" r="34"/><circle cx="55" cy="55" r="16"/><path d="M55 55 92 18"/></svg>';
  const none = (h, p, act = '') => `<div class="none">${EMPTY}<h2>${h}</h2><p>${p}</p>${act ? `<div class="acts">${act}</div>` : ''}</div>`;

  function radar() {
    const cx = 280, cy = 270, R = { now: [26, 66], today: [88, 138], later: [156, 200] };
    const slots = [...people.map((p) => p.id), null], step = (Math.PI * 2) / slots.length, stuck = new Set(E.blocked(all).map((b) => b.who));
    const xy = (a, r) => [cx + Math.sin(a) * r, cy - Math.cos(a) * r].map((n) => +n.toFixed(1));
    const names = slots.map((id, k) => { const [x, y] = xy(k * step, 236); const s = stuck.has(id);
      return `<text class="nm" x="${x}" y="${y}">${id ? esc(E.first(id)) : 'No owner'}</text>${s ? `<text class="bl" x="${x}" y="${y + 20}">Blocked</text>` : ''}`; }).join('');
    const dots = slots.map((id, k) => { const mine = open().filter((i) => i.owner === id);
      return ['later', 'today', 'now'].map((lv) => { const g = mine.filter((i) => i.level === lv), [a, b] = R[lv];
        return g.map((i, n) => { const spread = lv === 'now' ? .62 : lv === 'today' ? .4 : .26, [x, y] = xy(k * step + (n - (g.length - 1) / 2) * spread, (a + b) / 2 + 6);
          return `<a class="${lv}" href="#item-${i.id}" aria-label="${esc(`${i.title}. ${LEVEL[lv]}. ${id ? E.name(id) : 'No owner'}`)}"><title>${esc(i.title)}</title>${lv === 'now' ? `<circle class="p" cx="${x}" cy="${y}" r="9"/>` : ''}<circle cx="${x}" cy="${y}" r="${lv === 'now' ? 10 : lv === 'today' ? 8 : 6}"/><circle class="hit" cx="${x}" cy="${y}" r="17"/></a>`; }).join(''); }).join(''); }).join('');
    return `<div class="radar"><svg viewBox="0 0 560 545" role="group" aria-label="Radar of open work by person. Closer to the centre means more urgent."><circle class="disc" cx="${cx}" cy="${cy}" r="210"/><circle class="core" cx="${cx}" cy="${cy}" r="76"/><circle class="ring" cx="${cx}" cy="${cy}" r="76"/><circle class="ring" cx="${cx}" cy="${cy}" r="147"/><circle class="ring" cx="${cx}" cy="${cy}" r="210"/><text x="${cx}" y="${cy + 5}">Act now</text><text x="${cx + 44}" y="${cy - 118}">Today</text><text x="${cx + 70}" y="${cy - 170}">Later</text>${names}${dots}</svg><p>Each dot is an open item. Closer to the centre means more urgent.</p></div>`;
  }
  function log() {
    const base = S.scene === 'empty' ? [] : events.map((e) => ({ ...e, t: E.at(e.at, today) })).filter((e) => e.t <= now && E.dayDiff(e.t, now) === 0);
    const mine = S.log.filter((l) => l.t <= now && E.dayDiff(l.t, now) === 0).map((l) => ({ ...l, mine: true }));
    return [...base, ...mine].sort((a, b) => b.t - a.t || (b.n ?? 0) - (a.n ?? 0));
  }

  // ---- Screens
  function screenToday() {
    const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), stamp = `<p class="mute">${date}, ${E.clock(now)} · Checkout team</p>`;
    if (!open().length && !E.blocked(all).length) return `<h1 class="page">Today</h1>${stamp}<div style="margin-top:24px">${none('You’re all clear', 'Nothing is open and nobody is blocked. New work will appear here as soon as it arrives.', '<a class="btn" href="#feed">See done and snoozed work</a>')}</div>`;
    const b = currentBrief(), old = b.sig !== signature(), hot = open().filter((i) => i.level === 'now'), work = E.topWork(all), ev = log();
    const by = { live: `Written by Claude at ${E.clock(b.at)}`, sample: 'Written by Claude in advance for this demo data', rules: b.note || 'Built from the ranking rules, without AI' }[b.kind];
    const stuck = Object.entries(Object.groupBy ? Object.groupBy(E.blocked(all), (x) => x.who) : E.blocked(all).reduce((o, x) => ((o[x.who] ??= []).push(x), o), {}));
    return `<section class="hero" aria-label="Summary"><div>${stamp}<h1>${esc(b.headline)}</h1><ul class="points">${b.points.map((p) => `<li><p>${esc(p.text)}</p><p class="chips">${p.ids.map((id) => { const i = find(id); return `<a href="#item-${esc(id)}">${esc(id)}${i && i.status !== 'open' ? ` (${i.status})` : ''}</a>`; }).join('')}</p></li>`).join('')}</ul>
      <div class="by"><span>${esc(by)}${old ? '. Things have changed since.' : ''}</span><button class="link small" data-act="brief" ${busy ? 'disabled' : ''}>${busy ? 'Writing…' : old ? 'Update summary' : 'Rewrite with AI'}</button></div></div>${radar()}</section>
      <section class="sec"><header><h2>Needs your attention</h2><span class="mute">${plural(hot.length, 'item')}</span><a href="#feed">Open priority feed</a></header>${hot.length ? `<ul class="rows">${hot.map((i) => row(i)).join('')}</ul>` : '<p class="mute">Nothing urgent. The next items are in today’s top work.</p>'}</section>
      <div class="two"><section class="sec"><header><h2>Who is blocked</h2><span class="mute">${stuck.length ? plural(stuck.length, 'person').replace('persons', 'people') : ''}</span></header>${stuck.length ? `<ul class="rows people">${stuck.map(([who, bs]) => `<li><span class="av" aria-hidden="true">${E.name(who).split(' ').map((w) => w[0]).join('')}</span><div>${bs.map((x) => `<p><b>${esc(E.name(who))}</b> can’t finish <a href="#item-${x.on}">${esc(find(x.on)?.title ?? x.on)}</a></p><p class="why">Waiting ${E.span(now - x.by.since)} for: <a href="#item-${x.by.id}">${esc(x.by.title)}</a>${x.by.owner ? ` (${esc(E.first(x.by.owner))})` : ' (no owner)'}${statusTag(x.by)}</p>`).join('')}</div></li>`).join('')}</ul>` : '<p class="mute">Nobody is blocked.</p>'}</section>
      <section class="sec"><header><h2>Top work today</h2></header>${work.length ? `<ul class="rows">${work.map((i) => row(i, { plain: true })).join('')}</ul>` : '<p class="mute">No planned work is left for today.</p>'}</section></div>
      <section class="sec"><header><h2>What happened today</h2></header>${ev.length ? `<ol class="log">${ev.map((e) => `<li class="${e.mine ? 'mine' : ''}"><time>${E.clock(e.t)}</time><p>${e.who ? `<b>${esc(E.first(e.who))}</b> ` : ''}${e.id ? `<a href="#item-${e.id}">${esc(e.text)}</a>` : esc(e.text)}</p></li>`).join('')}</ol>` : '<p class="mute">Nothing has happened yet today.</p>'}</section>`;
  }
  function screenFeed() {
    const n = (s) => all.filter((i) => i.status === s).length, src = ['Slack', 'Jira', 'GitHub', 'Email'];
    const shown = all.filter((i) => i.status === F.status && (F.level === 'all' || i.level === F.level) && (F.source === 'all' || i.source === F.source));
    const pill = (k, v, t) => `<button class="pill" data-act="filter" data-k="${k}" data-v="${v}" aria-pressed="${F[k] === v}">${t}</button>`;
    const body = shown.length ? Object.keys(LEVEL).map((lv) => { const g = shown.filter((i) => i.level === lv); return g.length ? `<h2 class="group">${LEVEL[lv]} <span class="mute small">${g.length}</span></h2><ul class="rows">${g.map((i) => row(i, { score: true })).join('')}</ul>` : ''; }).join('')
      : F.level === 'all' && F.source === 'all' ? none({ open: 'You’re all clear', snoozed: 'Nothing is snoozed', done: 'Nothing marked done yet' }[F.status], { open: 'No open work right now.', snoozed: 'Snoozed items wait here and return to the feed at the time you pick.', done: 'Items you finish will be listed here. You can reopen them.' }[F.status])
        : none('No items match these filters', 'Try another tool or level.', '<button class="btn" data-act="clear">Clear filters</button>');
    return `<h1 class="page">Priority feed</h1><p class="mute">Everything from Slack, Jira, GitHub and email in one order. Open an item to see how its score is worked out.</p>
      <div class="filters"><fieldset><legend>Show</legend>${pill('status', 'open', `Open ${n('open')}`)}${pill('status', 'snoozed', `Snoozed ${n('snoozed')}`)}${pill('status', 'done', `Done ${n('done')}`)}</fieldset><fieldset><legend>Level</legend>${pill('level', 'all', 'All')}${Object.entries(LEVEL).map(([k, v]) => pill('level', k, v)).join('')}</fieldset><fieldset><legend>Tool</legend>${pill('source', 'all', 'All')}${src.map((s) => pill('source', s, s)).join('')}</fieldset></div>${body}`;
  }
  function results() {
    const r = E.search(all, query);
    if (!query.trim()) return '<p class="mute">Search titles, messages, people, tools and item numbers, including done and snoozed work.</p>';
    return r.length ? `<p class="mute" style="margin-bottom:10px" role="status">${plural(r.length, 'result')}, most urgent first</p><ul class="rows">${r.map((i) => row(i, { q: query })).join('')}</ul>` : none(`Nothing found for “${esc(query.trim())}”`, 'Check the spelling, or try a person’s name, a tool or an item number.', '<button class="btn" data-act="try" data-q="">Clear search</button>');
  }
  const screenSearch = () => `<h1 class="page">Search</h1><div class="find"><label for="q" class="mute">Find any work item</label><input id="q" type="search" autocomplete="off" placeholder="For example: refund" value="${esc(query)}"></div><div class="tries">${['blocked', 'unassigned', 'refund', 'Meera'].map((q) => `<button class="pill" data-act="try" data-q="${q}">${q}</button>`).join('')}</div><div id="results">${results()}</div>`;
  function screenItem(id) {
    const i = find(id);
    if (!i) return `<a class="back" href="#feed">Back to priority feed</a>${none('We can’t find this item', 'It may not have arrived yet at this time of day, or the link is wrong.', '<a class="btn" href="#feed">Open priority feed</a>')}`;
    const rel = [...new Set([...i.related, ...i.blocks.map((b) => b.on)])].map(find).filter(Boolean), acts = S.log.filter((l) => l.id === id).slice().reverse();
    return `<a class="back" href="#feed">Back to priority feed</a><div class="detail ${i.level}"><div><p class="mute">${esc(i.source)} · ${esc(i.where)} · ${esc(i.id)}${staleTag(i)}</p><h1>${esc(i.title)}</h1><p class="why"><b>${esc(i.reason)}</b>${statusTag(i)}</p><div class="bar">${buttons(i, true)}</div>
      <section><h2>What we know</h2><p class="body">${esc(i.body)}</p></section><section class="next"><h2>Suggested next step</h2><p>${esc(i.next)}</p></section>
      ${i.blocks.length && i.status !== 'done' ? `<section><h2>Who this blocks</h2><ul>${i.blocks.map((b) => `<li>${esc(E.name(b.who))}, on <a href="#item-${b.on}">${esc(find(b.on)?.title ?? b.on)}</a></li>`).join('')}</ul></section>` : ''}
      ${rel.length ? `<section><h2>Related work</h2><ul class="rows">${rel.map((r) => row(r, { plain: true })).join('')}</ul></section>` : ''}</div>
      <aside class="facts" aria-label="Item facts"><dl><dt>Owner</dt><dd>${i.owner ? esc(E.name(i.owner)) : 'Unassigned'}</dd><dt>Due</dt><dd>${esc(cap(E.dueText(i.due, now).replace(/^Due /, '')))}</dd><dt>Open for</dt><dd>${E.span(now - i.since)}</dd></dl>
      <div class="calc"><h2>Priority ${i.total} of 100</h2><p class="mute small">${LEVEL[i.level]}. Worked out by fixed rules, not by AI.</p><ul>${i.parts.map((p) => `<li><div class="h"><span>${p.label}</span><b>${p.points} of ${p.max}</b></div><div class="b"><i style="width:${(p.points / p.max) * 100}%"></i></div><p class="mute small">${esc(p.why)}</p></li>`).join('')}</ul></div>
      ${acts.length ? `<div class="calc"><h2>Your actions</h2><ul>${acts.map((l) => `<li>${E.clock(l.t)} ${esc(l.text)}</li>`).join('')}</ul></div>` : ''}</aside></div>`;
  }
  const route = () => { const h = location.hash.slice(1); return h.startsWith('item-') ? ['item', h.slice(5)] : ['feed', 'search'].includes(h) ? [h] : ['today']; };
  function render() {
    compute(); const [r, id] = route();
    const offline = S.scene === 'offline';
    $('#banner').innerHTML = S.scene === 'stale' ? '<span>GitHub hasn’t synced since 08:12. Items from GitHub may be out of date.</span><button class="link" data-act="retry">Try again</button>' : offline && S.peek ? '<span>You’re looking at the last saved view. Nothing has updated since 08:12.</span><button class="link" data-act="retry">Try again</button>' : '';
    main.innerHTML = offline && !S.peek ? `<h1 class="page">Today</h1>${none('We can’t reach your tools', 'Slack, Jira, GitHub and email are all failing to connect. Your own actions are safe.', '<button class="btn main" data-act="retry">Try again</button><button class="btn" data-act="peek">Show last saved view</button>')}` : { today: screenToday, feed: screenFeed, search: screenSearch, item: () => screenItem(id) }[r]();
    document.title = `${{ today: 'Today', feed: 'Priority feed', search: 'Search', item: find(id)?.title ?? 'Item' }[r]} · WorkRadar`;
    document.querySelectorAll('.top nav a').forEach((a) => { if (a.hash === `#${r === 'item' ? 'feed' : r}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#d-time').value = S.time; $('#d-scene').value = S.scene;
  }

  // ---- Actions
  function toast(text, canUndo) {
    clearTimeout(toastT); const t = $('#toast'); t.innerHTML = `<div><span>${esc(text)}</span>${canUndo ? '<button class="link" data-act="undo">Undo</button>' : ''}</div>`;
    toastT = setTimeout(() => { t.innerHTML = ''; }, 7000);
  }
  function change(id, fn, text, message) {
    undo = JSON.stringify(S); fn(); S.log = [...S.log, { t: now, n: S.log.length, id, text }]; save(); closeMenu(); render(); toast(message, true); main.focus({ preventScroll: true });
  }
  function closeMenu(refocus) { $('#menu').hidden = true; if (refocus) menuFrom?.focus(); menuFrom = null; }
  function openMenu(btn, html) {
    const m = $('#menu'); m.innerHTML = html; m.hidden = false; menuFrom = btn; const r = btn.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - m.offsetWidth - 8)) + scrollX}px`;
    const below = r.bottom + 6 + m.offsetHeight < innerHeight; m.style.top = `${(below ? r.bottom + 6 : Math.max(8, r.top - m.offsetHeight - 6)) + scrollY}px`; m.querySelector('button')?.focus({ preventScroll: true });
  }
  const ACT = {
    assign(b, i) { openMenu(b, `<p>Assign to</p>${people.map((p) => `<button data-act="give" data-id="${i.id}" data-who="${p.id}">${esc(p.name)}${i.owner === p.id ? ' (owner now)' : ''}<span>${open().filter((x) => x.owner === p.id).length} open</span></button>`).join('')}`); },
    give(b, i) { const w = b.dataset.who, n = w === 'you' ? 'you' : E.name(w); change(i.id, () => { S.owner = { ...S.owner, [i.id]: w }; }, `You assigned ${i.id} to ${n}`, `Assigned to ${n}`); },
    snooze(b, i) { const o = [[now + E.HOUR, 'For 1 hour'], [E.at([0, '15:00'], new Date(now)), 'This afternoon'], [E.at([1, '09:30'], new Date(now)), 'Tomorrow morning']].filter(([t], k) => t > now && (k !== 1 || t - now > E.HOUR));
      openMenu(b, `<p>${i.blocks.length ? `${E.list(i.blocks.map((x) => E.first(x.who)))} will stay blocked while this is snoozed.` : i.due && i.due < E.at([1, '09:30'], new Date(now)) ? `Careful: ${E.dueText(i.due, now).toLowerCase()}.` : 'Hide until'}</p>${o.map(([t, l]) => `<button data-act="sleep" data-id="${i.id}" data-t="${t}">${l}<span>${esc(when(t))}</span></button>`).join('')}`); },
    sleep(b, i) { const t = +b.dataset.t; change(i.id, () => { S.snooze = { ...S.snooze, [i.id]: t }; }, `You snoozed ${i.id} until ${when(t)}`, `Snoozed until ${when(t)}`); },
    wake(b, i) { change(i.id, () => { const { [i.id]: _, ...r } = S.snooze; S.snooze = r; }, `You brought back ${i.id}`, 'Back in your feed'); },
    done(b, i) { const n = i.blocks.length; change(i.id, () => { S.done = { ...S.done, [i.id]: now }; }, `You marked ${i.id} done`, n ? `Done. ${E.list(i.blocks.map((x) => E.first(x.who)))} can continue.` : 'Marked done'); },
    reopen(b, i) { change(i.id, () => { const { [i.id]: _, ...r } = S.done; S.done = r; }, `You reopened ${i.id}`, 'Reopened'); },
    undo() { if (undo) { S = JSON.parse(undo); undo = null; save(); render(); toast('Undone'); } },
    brief: refreshBrief,
    filter(b) { F = { ...F, [b.dataset.k]: b.dataset.v }; render(); $(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`)?.focus(); },
    clear() { F = { ...F, level: 'all', source: 'all' }; render(); },
    try(b) { query = b.dataset.q; render(); $('#q').focus(); },
    retry(b) { b.disabled = true; b.textContent = 'Connecting…'; setTimeout(() => { S.scene = 'normal'; delete S.peek; save(); render(); toast('Connected. Everything is up to date.'); }, 700); },
    peek() { S.peek = true; render(); },
    reset() { S = fresh(); brief = null; undo = null; F = { level: 'all', source: 'all', status: 'open' }; query = ''; save(); location.hash = '#today'; render(); $('.demo').open = false; toast('Demo reset'); },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!$('#menu').hidden && !e.target.closest('#menu') && b !== menuFrom) closeMenu();
    if (!e.target.closest('.demo')) $('.demo').open = false;
    if (!b) return; if (b === menuFrom) return closeMenu(true);
    ACT[b.dataset.act]?.(b, b.dataset.id ? find(b.dataset.id) : null);
  });
  document.addEventListener('keydown', (e) => {
    const m = $('#menu');
    if (e.key === 'Escape') { if (!m.hidden) closeMenu(true); $('.demo').open = false; }
    if (!m.hidden && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const l = [...m.querySelectorAll('button')], k = l.indexOf(document.activeElement); l.at((k + (e.key === 'ArrowDown' ? 1 : -1)) % l.length).focus(); }
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); location.hash = '#search'; setTimeout(() => $('#q')?.focus()); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { query = e.target.value; $('#results').innerHTML = results(); } });
  $('#d-time').addEventListener('change', (e) => { S.time = e.target.value; save(); render(); });
  $('#d-scene').addEventListener('change', (e) => { S.scene = e.target.value; delete S.peek; save(); render(); });
  addEventListener('hashchange', () => { if (location.hash === '#main') return; closeMenu(); render(); scrollTo(0, 0); main.focus({ preventScroll: true }); if (location.hash === '#search') $('#q')?.focus(); });
  render();
})();
