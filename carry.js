'use strict';
// ═══════════════════════════════════════════════════════════════════
// PENNYWISE+ — carry.js   |   Keeping devices the same with a file, and no server
// ═══════════════════════════════════════════════════════════════════
//
// The file is an ordinary backup with a few words about where it came from. Each device
// keeps the outline of the last files it sent and took in. An outline the other side knows
// too shows what each has changed since, so an entry deleted there is deleted here, and is
// not taken for one it has never seen.
//
// Records are numbered 1, 2, 3 on every device, so a number means nothing elsewhere. Each
// gets a `uid` that stays with it, and here everything is called by that. Nothing in this
// half touches the page or the database. Checked by tools/test-carry.mjs.

const Carry = (() => {
  const KIND = 1, SNAPS = 6, KNOWS = 60, GONE = 4000, MISC = 'c:17';
  const STORES = ['categories', 'transactions', 'budgets', 'goals', 'rules', 'settings'];
  const TABLES = ['categories', 'transactions', 'budgets', 'goals', 'rules', 'repeats', 'runs', 'moves', 'checkins', 'owed', 'prefs'];
  // What belongs to the person. The look, and what was celebrated already, belong to the device.
  const PREFS = ['currency', 'savingsGoalRate', 'budgetWarnAt', 'budgetsCarried'], GAME = ['enabled', 'weeklyGoal'];

  class CarryError extends Error { constructor(problem) { super(problem); this.problem = problem; } }
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const list = (v) => (Array.isArray(v) ? v : []).filter(isObj);
  const low = (s) => String(s ?? '').trim().toLowerCase();
  const cents = (n) => Math.round(n * 100) / 100;
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b & 31).toString(32)).join('');
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
  }
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
  const words = (v) => JSON.stringify(sorted(v));
  // Photos are large, so the outline holds only a mark of them.
  function mark(text) { let h = 5381, g = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h = (h * 33) ^ c; g = (g * 31 + c) | 0; } return `photo:${text.length}:${(h >>> 0).toString(36)}${(g >>> 0).toString(36)}`; }

  // ── Names ──
  // Made from the record where possible, so two devices that began from one backup agree.
  function name(data) {
    const fresh = { categories: [], transactions: [], goals: [] };
    const each = (store, make) => {
      const taken = new Set();
      for (const row of [...data[store]].sort((a, b) => a.id - b.id)) {
        let uid = row.uid && !taken.has(row.uid) ? row.uid : make(row);
        while (taken.has(uid) || (uid !== row.uid && data[store].some((r) => r.uid === uid))) uid = `${make(row)}~${newId()}`;
        taken.add(uid);
        if (uid !== row.uid) fresh[store].push(Object.assign(row, { uid }));
      }
    };
    each('categories', (c) => (c.id <= 18 && !c.isCustom ? `c:${c.id}` : `c:${low(c.name)}`));
    each('transactions', (t) => (t.seriesId ? repeatUid(t.seriesId, t.date) : `t:${t.createdAt || `${t.date}:${t.amount}:${low(t.vendor)}`}:${t.id}`));
    each('goals', (g) => `g:${g.createdAt || low(g.name)}:${g.id}`);
    return fresh;
  }
  // An entry a repeating bill added by itself has the same name wherever it was added.
  const repeatUid = (seriesId, date) => `r:${seriesId}:${date}`;

  const setting = (data, key) => data.settings.find((s) => s.key === key);

  // ── Outline: { table: { uid: row } }, with nothing in it that only one device understands ──
  function outline(data, alias = {}, photos = new Map()) {
    const as = (uid) => { let u = uid; for (let i = 0; alias[u] && i < 20; i++) u = alias[u]; return u; };
    const out = Object.fromEntries(TABLES.map((t) => [t, {}]));
    const add = (table, key, row) => { if (!Object.hasOwn(out[table], key)) out[table][key] = clone(row); };
    const cat = new Map(data.categories.map((c) => [c.id, as(c.uid)])), strip = ({ id, uid, ...row }) => row, seriesOf = (id) => as(`s:${id}`).slice(2);
    for (const c of data.categories) add('categories', as(c.uid), strip(c));
    for (const t of data.transactions) {
      const row = { ...strip(t), categoryId: cat.get(t.categoryId) || MISC };
      if (row.seriesId) row.seriesId = seriesOf(row.seriesId);
      if (typeof row.receiptData === 'string') { const m = mark(row.receiptData); photos.set(m, row.receiptData); row.receiptData = m; }
      add('transactions', as(t.uid), row);
    }
    // A budget or a rule for a category that is gone says nothing to anyone else.
    for (const b of data.budgets) { const c = b.categoryId == null ? '' : cat.get(b.categoryId); if (c !== undefined) add('budgets', `${b.yearMonth}|${c}`, { ...strip(b), categoryId: c || null }); }
    for (const r of data.rules) { const c = cat.get(r.categoryId); if (c) add('rules', low(r.merchantPattern), { ...strip(r), categoryId: c }); }
    for (const g of data.goals) add('goals', as(g.uid), strip(g));
    for (const [id, r] of Object.entries(setting(data, 'repeats')?.value || {})) if (isObj(r)) { const k = seriesOf(id); if (out.repeats[k]) out.repeats[k] = { ...out.repeats[k], ...r, last: [out.repeats[k].last || '', r.last || ''].sort().pop() }; else add('repeats', k, r); }
    const ch = setting(data, 'challenges')?.value, game = setting(data, 'gamify');
    for (const r of list(ch?.runs)) if (r.id) add('runs', r.id, r);
    for (const [day, m] of Object.entries(isObj(ch?.moves) ? ch.moves : {})) if (isObj(m)) add('moves', day, m);
    for (const day of Array.isArray(game?.value?.checkins) ? game.value.checkins : []) add('checkins', day, { day });
    for (const r of list(setting(data, 'owed')?.value)) if (r?.id) add('owed', r.id, r);
    for (const key of PREFS) { const s = setting(data, key); if (s && s.value !== undefined) add('prefs', key, { value: s.value, ...(s.updatedAt ? { updatedAt: s.updatedAt } : {}) }); }
    for (const key of GAME) if (game?.value?.[key] !== undefined) add('prefs', `game:${key}`, { value: game.value[key] });
    return out;
  }

  /** The same outline under the names both sides use now. */
  function renamed(o, alias) {
    if (!o || !Object.keys(alias).length) return o;
    const as = (uid) => { let u = uid; for (let i = 0; alias[u] && i < 20; i++) u = alias[u]; return u; }, out = Object.fromEntries(TABLES.map((t) => [t, {}]));
    for (const table of TABLES) for (const [uid, was] of Object.entries(o[table] || {})) {
      const row = { ...was }; let key = ['categories', 'transactions', 'goals'].includes(table) ? as(uid) : table === 'repeats' ? as(`s:${uid}`).slice(2) : uid;
      if (row.categoryId) row.categoryId = as(row.categoryId);
      if (table === 'transactions' && row.seriesId) row.seriesId = as(`s:${row.seriesId}`).slice(2);
      if (table === 'budgets') key = `${row.yearMonth}|${row.categoryId || ''}`;
      if (!out[table][key]) out[table][key] = row;
      else if (table === 'repeats') out[table][key] = { ...out[table][key], ...row, last: [out[table][key].last || '', row.last || ''].sort().pop() };
    }
    return out;
  }

  // ── Joining ──
  const time = (row) => String(row?.updatedAt ?? row?.createdAt ?? '');
  // The same answer on both devices, whichever of them asks.
  const newer = (mine, theirs) => (time(mine) === time(theirs) ? words(mine) > words(theirs) : time(mine) > time(theirs));
  function joinList(base, mine, theirs) {
    const has = (l, x) => l.some((y) => same(x, y));
    return [...theirs.filter((x) => has(mine, x) || !has(base, x)), ...mine.filter((x) => !has(theirs, x) && !has(base, x))].sort((a, b) => (words(a) < words(b) ? -1 : 1));
  }
  const LISTS = ['tags', 'contributions', 'marks'];
  // Fields that only make sense together.
  const TOGETHER = [['amount', 'type'], ['date', 'yearMonth'], ['recurring', 'recurringInterval', 'seriesId'], ['categoryId', 'catBy']];
  const sumOf = (l) => list(l).reduce((s, m) => s + (Number(m.amount) || 0), 0);

  function joinRow(table, base, mine, theirs) {
    if (same(mine, theirs) || same(theirs, base)) return mine;
    if (same(mine, base)) return theirs;
    // Changed on one side and deleted on the other: an entry too many is easier to put right than one too few.
    if (!mine || !theirs) return mine ?? theirs;
    const from = base ?? {}, mineWins = newer(mine, theirs), out = {}, done = new Set(['updatedAt']);
    const pick = (keys) => {
      const of = (row) => keys.map((k) => row[k]), won = same(of(mine), of(theirs)) || same(of(from), of(mine)) ? theirs : same(of(from), of(theirs)) ? mine : mineWins ? mine : theirs;
      for (const k of keys) { done.add(k); if (won[k] !== undefined) out[k] = won[k]; }
    };
    if (table === 'transactions') TOGETHER.forEach(pick);
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      if (done.has(k)) continue;
      if (LISTS.includes(k) && Array.isArray(mine[k]) && Array.isArray(theirs[k]) && !same(mine[k], theirs[k])) out[k] = joinList(Array.isArray(from[k]) ? from[k] : [], mine[k], theirs[k]);
      else pick([k]);
    }
    const at = [mine.updatedAt, theirs.updatedAt].filter(Boolean).sort().pop(); if (at) out.updatedAt = at;
    if (table === 'goals') {
      // What was there before any payment, and then every payment either side wrote down.
      const start = (g) => cents((g.currentAmount || 0) - sumOf(g.contributions)), [b, m, t] = [base && start(base), start(mine), start(theirs)];
      const begin = m === t || b === m ? t : b === t ? m : mineWins ? m : t;
      out.currentAmount = Math.max(0, cents(begin + sumOf(out.contributions)));
      out.completedAt = out.targetAmount > 0 && out.currentAmount >= out.targetAmount ? [mine.completedAt, theirs.completedAt].filter(Boolean).sort()[0] || at || null : null;
    }
    if (table === 'repeats') out.last = [mine.last || '', theirs.last || ''].sort().pop() || undefined;
    if (table === 'runs' && (mine.done || theirs.done)) out.done = [mine.done, theirs.done].filter(Boolean).sort()[0];
    if (table === 'moves') for (const k of ['done', 'other']) if (mine[k] || theirs[k]) out[k] = true;
    if (table === 'prefs' && !base && mine.updatedAt === undefined && theirs.updatedAt === undefined) out.value = mineWins ? mine.value : theirs.value;
    return out;
  }

  /** Two devices that were used apart: the same purchase, goal or bill written on both is one. Only ever one for one. */
  function match(mine, theirs) {
    const alias = {}, pair = (a, b) => { if (a !== b) alias[a > b ? a : b] = a > b ? b : a; };
    const groups = (table, key) => [mine, theirs].map((o, i) => {
      const other = i ? mine : theirs, by = new Map();
      for (const uid of Object.keys(o[table]).sort()) if (!Object.hasOwn(other[table], uid)) { const k = key(o[table][uid]); if (k) by.set(k, [...(by.get(k) || []), uid]); }
      return by;
    });
    const both = (table, key) => { const [a, b] = groups(table, key); for (const [k, uids] of a) (b.get(k) || []).slice(0, uids.length).forEach((uid, i) => pair(uids[i], uid)); };
    both('categories', (c) => low(c.name));
    both('goals', (g) => `${low(g.name)}|${g.targetAmount}`);
    const cat = (uid) => alias[uid] || uid;
    both('transactions', (t) => `${t.date}|${t.type}|${t.amount}|${low(t.vendor) || cat(t.categoryId)}`);
    const bills = (o) => { const by = new Map(); for (const t of Object.values(o.transactions)) if (t.seriesId && t.recurring) { const was = by.get(t.seriesId); if (!was || t.date > was.date) by.set(t.seriesId, t); } return [...by].sort(([a], [b]) => (a < b ? -1 : 1)); };
    const left = bills(theirs).filter(([id]) => !bills(mine).some(([x]) => x === id)), like = (t) => `${low(t.vendor) || cat(t.categoryId)}|${t.type}|${t.amount}|${t.recurringInterval}`;
    for (const [id, t] of bills(mine)) { const i = left.findIndex(([x, o]) => x !== id && like(o) === like(t)); if (i >= 0) pair(`s:${id}`, `s:${left.splice(i, 1)[0][0]}`); }
    return alias;
  }

  /** What the outlines kept here have and this device no longer has was deleted. */
  function missing(now, known, snaps, at) {
    const out = { ...known };
    for (const t of TABLES) {
      for (const s of snaps) for (const uid of Object.keys(s.rows[t] || {})) if (!Object.hasOwn(now[t], uid)) out[`${t}|${uid}`] ??= at;
      for (const uid of Object.keys(now[t])) delete out[`${t}|${uid}`];
    }
    return Object.fromEntries(Object.entries(out).sort(([, a], [, b]) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, GONE));
  }

  // As the app came with it, so it says nothing against one the person has changed.
  const plain = ({ createdAt, updatedAt, ...row }) => row;

  function joinAll(snap, mine, theirs, goneHere, goneThere, defaults) {
    const base = snap?.rows, since = snap ? new Date(snap.at).toISOString() : '', out = {};
    for (const t of TABLES) {
      out[t] = {};
      for (const uid of new Set([...Object.keys(mine[t]), ...Object.keys(theirs[t])])) {
        const a = mine[t][uid] ?? null, b = theirs[t][uid] ?? null, from = base?.[t]?.[uid] ?? null;
        // Nothing known to both has it. Then the lists of what was deleted tell a deleted one from a new one.
        const dropped = !from && (!a || !b) && (a ? goneThere : goneHere)[`${t}|${uid}`];
        const first = !from && a && b && defaults[`${t}|${uid}`], untouched = (row) => same(plain(row), first);
        const next = first && untouched(a) !== untouched(b) ? (untouched(a) ? b : a) : first && untouched(a) ? (time(a) <= time(b) ? a : b) : dropped && dropped > since && dropped > time(a ?? b) ? null : joinRow(t, from, a, b);
        if (next) out[t][uid] = next;
      }
    }
    // Deleted there, and used here since: the category stays.
    for (const row of Object.values(out.transactions)) {
      const c = row.categoryId;
      if (!out.categories[c]) { const was = mine.categories[c] ?? theirs.categories[c] ?? base?.categories?.[c]; if (was) out.categories[c] = was; else row.categoryId = MISC; }
    }
    for (const t of ['budgets', 'rules']) for (const [uid, row] of Object.entries(out[t])) if (row.categoryId && !out.categories[row.categoryId]) delete out[t][uid];
    return out;
  }

  /** From the joined outline to what has to be written here: { store: { puts, drops } }. */
  function changes(data, alias, out, photos) {
    const as = (uid) => { let u = uid; for (let i = 0; alias[u] && i < 20; i++) u = alias[u]; return u; };
    const ops = Object.fromEntries(STORES.map((s) => [s, { puts: [], drops: [] }])), catId = new Map();
    const store = (table, keyOf, back) => {
      const own = new Map(); let next = data[table].reduce((m, r) => Math.max(m, Number(r.id) || 0), table === 'categories' ? Math.max(18, ...[...data.budgets, ...data.rules, ...data.transactions].map((r) => Number(r.categoryId) || 0)) : 0) + 1;   // never the number of a deleted one that something still points to
      
      for (const row of data[table]) { const k = keyOf(row); if (k === undefined) continue; if (own.has(k)) ops[table].drops.push(row.id); else own.set(k, row); }
      for (const [uid, row] of own) if (!Object.hasOwn(out[table], uid)) ops[table].drops.push(row.id);
      for (const [uid, row] of Object.entries(out[table])) {
        const was = own.get(uid), fixed = /^c:(\d+)$/.exec(uid), free = fixed && table === 'categories' && Number(fixed[1]) <= 18 && !data[table].some((r) => r.id === Number(fixed[1]));
        const id = was?.id ?? (free ? Number(fixed[1]) : next++), full = back({ ...row, id }, uid);
        if (table === 'categories') catId.set(uid, id);
        if (!same(full, was)) ops[table].puts.push(full);
      }
    };
    const withUid = (row, uid) => ({ ...row, uid }), cat = new Map(data.categories.map((c) => [c.id, as(c.uid)]));
    store('categories', (c) => as(c.uid), withUid);
    store('goals', (g) => as(g.uid), withUid);
    store('transactions', (t) => as(t.uid), (row, uid) => ({ ...row, uid, categoryId: catId.get(row.categoryId) ?? 17, ...(typeof row.receiptData === 'string' ? { receiptData: photos.get(row.receiptData) ?? null } : {}) }));
    store('budgets', (b) => { const c = b.categoryId == null ? '' : cat.get(b.categoryId); return c === undefined ? undefined : `${b.yearMonth}|${c}`; }, (row) => ({ ...row, categoryId: row.categoryId ? catId.get(row.categoryId) : null }));
    // A rule whose category is gone stays as it is, unless the category came back.
    store('rules', (r) => (cat.get(r.categoryId) || Object.hasOwn(out.rules, low(r.merchantPattern)) ? low(r.merchantPattern) : undefined), (row) => ({ ...row, categoryId: catId.get(row.categoryId) }));
    const put = (key, value, updatedAt) => { const was = setting(data, key); if (!same(was?.value, value)) ops.settings.puts.push({ key, value, ...(updatedAt ? { updatedAt } : {}) }); };
    const some = (o) => Object.keys(o).length > 0, byDay = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
    for (const key of PREFS) if (out.prefs[key]) put(key, out.prefs[key].value, out.prefs[key].updatedAt);
    if (some(out.repeats) || setting(data, 'repeats')) put('repeats', out.repeats);
    if (some(out.owed) || setting(data, 'owed')) put('owed', Object.values(out.owed).sort((a, b) => (`${a.at}${a.id}` < `${b.at}${b.id}` ? -1 : 1)));
    if (some(out.runs) || some(out.moves) || setting(data, 'challenges')) put('challenges', { ...setting(data, 'challenges')?.value, runs: Object.values(out.runs).sort((a, b) => (`${a.start}${a.id}` < `${b.start}${b.id}` ? -1 : 1)), moves: byDay(out.moves) });
    const game = setting(data, 'gamify')?.value, next = { ...game, ...Object.fromEntries(GAME.filter((k) => out.prefs[`game:${k}`]).map((k) => [k, out.prefs[`game:${k}`].value])), ...(some(out.checkins) || game?.checkins ? { checkins: Object.keys(out.checkins).sort().slice(-500) } : {}) };
    if (some(next)) put('gamify', next);
    return ops;
  }

  // ── The file ──
  function read(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new CarryError('broken'); }
    if (!isObj(data) || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) throw new CarryError('broken');
    if (!data.carry) throw new CarryError('backup');
    const c = data.carry;
    if (Number(c.v) > KIND) throw new CarryError('newer');
    if (![c.device, c.id].every((w) => typeof w === 'string' && w) || !Array.isArray(c.knows)) throw new CarryError('broken');
    for (const s of STORES) data[s] = list(data[s]);
    const ok = data.transactions.every((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Number.isFinite(t.amount) && ['expense', 'income'].includes(t.type) && typeof t.uid === 'string') && data.categories.every((x) => typeof x.uid === 'string' && typeof x.name === 'string')
      && data.goals.every((g) => typeof g.uid === 'string') && data.budgets.every((b) => /^\d{4}-\d{2}$/.test(b.yearMonth) && Number.isFinite(b.amount)) && data.rules.every((r) => typeof r.merchantPattern === 'string');
    if (!ok) throw new CarryError('broken');
    c.gone = isObj(c.gone) ? c.gone : {}; c.alias = isObj(c.alias) ? c.alias : {};
    return data;
  }

  const begin = (state, device) => ({ device: newId(), knows: [], gone: {}, alias: {}, snaps: [], ...state, name: device });
  const keep = (state, id, at, rows, knows = []) => ({ ...state, knows: [...new Set([id, ...state.knows, ...knows])].slice(0, KNOWS), snaps: [{ file: id, at: Math.max(at, (state.snaps[0]?.at ?? 0) + 1), rows }, ...state.snaps].slice(0, SNAPS) });
  const goneNamed = (gone, alias) => Object.fromEntries(Object.entries(gone).map(([k, at]) => { const i = k.indexOf('|'), t = k.slice(0, i), uid = k.slice(i + 1); return [t === 'repeats' ? `${t}|${(alias[`s:${uid}`] || `s:${uid}`).slice(2)}` : `${t}|${alias[uid] || uid}`, at]; }));

  /** `data` is everything here, with names. Returns the text to send, and the state to keep once it is on its way. */
  function pack(data, state, device, now = Date.now(), defaults = {}) {
    let own = begin(state, device);
    const rows = outline(data, own.alias), at = new Date(now).toISOString(), id = newId();
    own = { ...own, gone: missing(rows, own.gone, own.snaps, at) };
    // A category or rule that came with the app and is not here was deleted. Weak: one that was touched elsewhere stays.
    for (const key of Object.keys(defaults)) if (!Object.hasOwn(rows[key.slice(0, key.indexOf('|'))], key.slice(key.indexOf('|') + 1))) own.gone[key] ??= '0';
    const carry = { v: KIND, app: 'pennywise-plus', device: own.device, name: device, id, knows: [id, ...own.knows], gone: own.gone, alias: own.alias };
    return { text: JSON.stringify({ ...data, carry }), state: own, sent: (latest = own) => keep({ ...latest, sentAt: at }, id, now, rows) };
  }

  /** Joins a file with what is here. Changes nothing itself: says what to write, and the state to keep after it. */
  function take(text, data, state, device, now = Date.now(), defaults = {}) {
    const file = read(text), { carry } = file;
    let own = begin(state, device);
    if (carry.device === own.device) throw new CarryError('own');
    const at = new Date(now).toISOString(), photos = new Map(), known = new Set(carry.knows), met = own.knows.some((id) => known.has(id));
    let alias = { ...carry.alias, ...own.alias }, mine = outline(data, alias, photos), theirs = outline(file, alias, photos);
    if (!met) { const found = match(mine, theirs); if (Object.keys(found).length) { alias = { ...alias, ...found }; mine = outline(data, alias, photos); theirs = outline(file, alias, photos); } }
    const snaps = own.snaps.map((s) => ({ ...s, rows: renamed(s.rows, alias) })), base = snaps.find((s) => known.has(s.file));
    const gone = missing(mine, goneNamed(own.gone, alias), snaps, at), there = goneNamed(carry.gone, alias);
    const out = joinAll(base, mine, theirs, gone, there, defaults);
    own = keep({ ...own, alias, snaps, gone: missing(out, { ...there, ...gone }, [], at), tookAt: at, tookFrom: String(carry.name ?? '').slice(0, 40) }, carry.id, now, theirs, carry.knows);
    const added = Object.keys(out.transactions).filter((uid) => !mine.transactions[uid]).length, removed = Object.keys(mine.transactions).filter((uid) => !out.transactions[uid]).length;
    const ops = changes(data, alias, out, photos), changed = Object.values(ops).some((o) => o.puts.length || o.drops.length);
    return { ops, state: own, from: own.tookFrom, added, removed, changed };
  }

  function deviceName(agent) {
    const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox|FxiOS/.test(agent) ? 'Firefox' : /Chrome|CriOS/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : 'Browser';
    const kind = /iPhone/.test(agent) ? 'iPhone' : /iPad/.test(agent) ? 'iPad' : /Android/.test(agent) ? 'Android' : /Mac/.test(agent) ? 'Mac' : /Windows/.test(agent) ? 'Windows' : /CrOS/.test(agent) ? 'Chromebook' : /Linux/.test(agent) ? 'Linux' : 'Device';
    return `${kind}, ${browser}`;
  }
  /** What the app starts with, by name. */
  const startsWith = (categories, rules) => Object.fromEntries([...categories.map(({ id, ...c }) => [`categories|c:${id}`, c]), ...rules.map((r) => [`rules|${low(r.merchantPattern)}`, { ...r, categoryId: `c:${r.categoryId}`, isActive: true }])]);
  return { startsWith, STORES, CarryError, name, repeatUid, outline, pack, take, read, deviceName, same };
})();
if (typeof module !== 'undefined') module.exports = Carry;
