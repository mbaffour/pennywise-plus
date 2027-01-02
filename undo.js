'use strict';
// ═══════════════════════════════════════════════════════════════════
// PENNYWISE+ — undo.js   |   Taking back whatever was done last
// ═══════════════════════════════════════════════════════════════════
//
// Everything that is saved goes through DB, so that is where this listens. What one tap or one
// typed line changed is one step: each record as it was before, and as it was after. Undoing a
// step writes the "before" back, and only where nothing else has changed the record since.
//
// The first half knows nothing of the page. Checked by tools/test-undo.mjs.

const Undo = (() => {
  // Written by the app itself, or different on every device.
  const SKIP = ['updatedAt', 'uid'];
  const plain = (v) => (Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, plain(v[k])])) : v);
  const text = (row) => { if (!row) return ''; const r = { ...row }; for (const k of SKIP) delete r[k]; return JSON.stringify(plain(r)); };
  const same = (a, b) => text(a) === text(b);
  const at = (op) => `${op.store}|${op.key}`;

  /** Adds a change to a step. The first "before" and the last "after" of a record are what count. */
  function add(ops, op) {
    const i = ops.findIndex((x) => at(x) === at(op));
    if (i >= 0) { const joined = { ...ops[i], after: op.after }; if (same(joined.before, joined.after)) ops.splice(i, 1); else ops[i] = joined; } else if (!same(op.before, op.after)) ops.push(op);
    return ops;
  }
  /** Whether one step is exactly another one taken back. */
  function inverse(a, b) {
    if (!a.ops.length || a.ops.length !== b.ops.length) return false;
    const by = new Map(b.ops.map((x) => [at(x), x]));
    return a.ops.every((x) => { const y = by.get(at(x)); return y && same(x.before, y.after) && same(x.after, y.before); });
  }
  /** The newer steps that touch the same records, so have to go first. */
  const over = (steps, step) => { const own = new Set(step.ops.map(at)), i = steps.indexOf(step); return steps.slice(i + 1).filter((s) => !s.off && s.ops.some((o) => own.has(at(o)))); };

  /** What a step did, in a few words. */
  function say(ops, { money, cat }) {
    const of = (s) => ops.filter((o) => o.store === s), did = (o) => (!o.before ? 'Added' : !o.after ? 'Deleted' : 'Changed'), row = (o) => o.after || o.before;
    const tx = of('transactions'), goals = of('goals'), cats = of('categories'), budgets = of('budgets'), rules = of('rules'), set = of('settings'), name = (t) => t.vendor || cat(t.categoryId);
    if (cats.length === 1) return `${did(cats[0])} the category ${row(cats[0]).name}`;
    if (goals.length && goals.length <= 2 && tx.length <= 1) {
      const gone = goals.find((o) => !o.after), made = goals.find((o) => !o.before);
      if (gone) return `Deleted ${gone.before.name} from savings`;
      if (made) return `Added ${made.after.name} to savings`;
      const sum = (g) => (g.contributions || []).reduce((s, m) => s + (Number(m.amount) || 0), 0), moved = goals.map((o) => ({ name: o.after.name, by: Math.round((sum(o.after) - sum(o.before)) * 100) / 100, fewer: (o.after.contributions || []).length < (o.before.contributions || []).length }));
      const up = moved.find((m) => m.by > 0), down = moved.find((m) => m.by < 0);
      if (up && down) return `Moved ${money(up.by)} from ${down.name} to ${up.name}`;
      const one = moved[0]; if (goals.length === 1 && one.by) return one.fewer ? `Took a move off ${one.name}` : one.by > 0 ? `Put ${money(one.by)} in ${one.name}` : `Took ${money(-one.by)} out of ${one.name}`;
      if (goals.length === 1) return `Changed ${one.name} in savings`;
    }
    if (tx.length && !goals.length) {
      const ways = new Set(tx.map(did)), word = ways.size === 1 ? [...ways][0] : 'Changed';
      if (tx.length > 1) return tx.length <= 3 && word === 'Added' ? `Added ${tx.map((o) => name(o.after)).join(', ')}` : `${word} ${tx.length} entries`;
      const t = tx[0], cost = `${name(row(t))}, ${money(Math.abs(row(t).amount))}`;
      if (word !== 'Changed') return `${word} ${cost}`;
      const { before: a, after: b } = t;
      return a.amount !== b.amount ? `Changed ${name(b)} from ${money(Math.abs(a.amount))} to ${money(Math.abs(b.amount))}` : a.categoryId !== b.categoryId ? `Moved ${name(b)} to ${cat(b.categoryId)}` : name(a) !== name(b) ? `Renamed ${name(a)} to ${name(b)}` : `Changed ${cost}`;
    }
    if (budgets.length && budgets.length === ops.length) {
      if (budgets.length > 1) return `Changed ${budgets.length} budgets`;
      const b = budgets[0], who = row(b).categoryId == null ? 'Monthly budget' : `${cat(row(b).categoryId)} budget`; return b.after ? `${who} set to ${money(b.after.amount)}` : `${who} removed`;
    }
    if (rules.length && rules.length === ops.length) return rules.length > 1 ? `Changed ${rules.length} rules` : `${did(rules[0])} the rule for ${row(rules[0]).merchantPattern}`;
    if (set.length && set.length === ops.length) { const keys = set.map((o) => o.key); return keys.includes('owed') ? 'Changed who owes who' : keys.includes('challenges') ? 'Changed a challenge' : keys.includes('repeats') ? 'Changed what repeats' : 'Changed the settings'; }
    return `Changed ${ops.length} things at once`;
  }

  return { same, add, inverse, over, say, at };
})();
if (typeof module !== 'undefined') module.exports = Undo;

/* global DB, State, UI, Utils, Icon, Rules, Rank, Router, Debts, Devices */
const Past = {
  KEEP: 40,
  STORES: ['transactions', 'categories', 'budgets', 'goals', 'rules', 'settings'],
  // The rest of the settings are the look, and what the app keeps for itself.
  SETTINGS: new Set(['owed', 'repeats', 'challenges', 'currency', 'savingsGoalRate', 'budgetWarnAt']),
  steps: [], _now: null, _touch: 0, _last: 0, _quiet: 0, _raw: {},

  async install() {
    for (const e of ['pointerdown', 'keydown', 'change', 'drop']) document.addEventListener(e, () => { this._touch++; }, true);
    document.addEventListener('click', e => { if (e.target.closest?.('.toast-undo, [data-undo]')) this._backAt = this._touch; }, true);
    const raw = this._raw = Object.fromEntries(['put', 'delete', 'clear', 'bulkPut', 'apply', 'addAll', 'importAll'].map(k => [k, DB[k].bind(DB)])), keyOf = s => (s === 'settings' ? 'key' : 'id');
    const one = async (store, key, run) => {
      const step = this._step(); if (!step) return run();
      const before = key === undefined ? null : await DB.get(store, key), out = await run(), id = key ?? out;
      this._note(step, [{ store, key: id, before: before || null, after: await DB.get(store, id) || null }]);
      return out;
    };
    const many = async (stores, run) => {
      const step = this._step(); if (!step) return run();
      const read = () => Promise.all(stores.map(async s => new Map((await DB.getAll(s)).map(r => [r[keyOf(s)], r])))), was = await read(), out = await run(), now = await read();
      this._note(step, stores.flatMap((store, i) => [...new Set([...was[i].keys(), ...now[i].keys()])].map(key => ({ store, key, before: was[i].get(key) || null, after: now[i].get(key) || null }))));
      return out;
    };
    DB.put = (store, rec) => one(store, rec[keyOf(store)], () => raw.put(store, rec));
    DB.delete = (store, id) => one(store, id, () => raw.delete(store, id));
    DB.clear = store => many([store], () => raw.clear(store));
    DB.bulkPut = (store, rows) => many([store], () => raw.bulkPut(store, rows));
    DB.apply = ops => many(Object.keys(ops), () => raw.apply(ops));
    DB.addAll = groups => many(Object.keys(groups), () => raw.addAll(groups));
    // A backup replaces everything, so everything is kept for going back.
    DB.importAll = async data => {
      const step = this._step(); if (step) { step.whole = true; step.words = 'Restored a backup'; }
      return many(this.STORES, () => this.quiet(() => raw.importAll(data)));
    };
    await this.load();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.load(); });
    document.querySelectorAll('[data-undo-open]').forEach(b => { b.onclick = () => this.open(); });
  },

  /** What the app does by itself, or takes back in its own way, is not a step. */
  async quiet(run) { this._quiet++; try { return await run(); } finally { this._quiet--; } },

  // One tap is one step, with all that follows from it.
  _step() {
    if (this._quiet || !this._touch) return null;
    if (this._now && (this._now.touch === this._touch || Date.now() - this._last < 400)) return this._now;
    return this._now = { touch: this._touch, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), back: this._backAt === this._touch, ops: [] };
  },
  _note(step, ops) {
    this._last = Date.now();
    for (const op of ops) if (op.store !== 'settings' || step.whole || this.SETTINGS.has(op.key)) Undo.add(step.ops, op);
    if (step.ops.length && !this.steps.includes(step)) this.steps.push(step);
    if (!step.ops.length && this.steps.includes(step)) { this.steps.splice(this.steps.indexOf(step), 1); this._store(step, true); return; }
    if (!step.ops.length) return;
    step.say = step.words || Undo.say(step.ops, { money: n => Utils.fmt(n), cat: id => State.getCat(id).name });
    clearTimeout(step.timer); step.timer = setTimeout(() => this._settle(step), 350);
  },
  // An Undo in a message takes a step back too. Then the two are one step that was undone.
  _settle(step) {
    if (!this.steps.includes(step)) return;
    const other = step.back && this.steps.slice(0, this.steps.indexOf(step)).reverse().find(s => !s.off && Undo.inverse(step, s));
    if (other) { this.steps.splice(this.steps.indexOf(step), 1); this._store(step, true); other.off = Date.now(); this._store(other); } else this._store(step);
    while (this.steps.length > this.KEEP) this._store(this.steps.shift(), true);
  },
  _all() { for (const s of [...this.steps]) if (s.timer) { clearTimeout(s.timer); s.timer = null; this._settle(s); } this._now = null; },

  // Kept in a database of its own, so a backup never holds it, and closing the app does not lose it.
  _open() { return new Promise((res, rej) => { const r = indexedDB.open('PennyWiseUndo', 1); r.onupgradeneeded = () => r.result.createObjectStore('steps', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async _db(mode, run) {
    try { const db = await this._open(); try { return await new Promise((res, rej) => { const tx = db.transaction('steps', mode), r = run(tx.objectStore('steps')); tx.oncomplete = () => res(r?.result); tx.onerror = tx.onabort = () => rej(tx.error); }); } finally { db.close(); } } catch (e) { console.warn('Undo list', e); return null; }
  },
  _store({ timer, touch, ...step }, gone) { return this._db('readwrite', s => (gone ? s.delete(step.id) : s.put(step))); },
  async load() { if (this.steps.some(s => s.timer)) return; const rows = await this._db('readonly', s => s.getAll()); if (rows && !this.steps.some(s => s.timer)) this.steps = rows.sort((a, b) => a.at - b.at); },
  async forget() { this.steps.forEach(s => clearTimeout(s.timer)); this.steps = []; this._now = null; await this._db('readwrite', s => s.clear()); },

  /** Why it cannot be taken back or put back now, or nothing. */
  async stuck(step) {
    const want = step.off ? 'before' : 'after', newer = Undo.over(this.steps, step).length > 0, rows = {};
    for (const o of step.ops) {
      if (step.ops.length > 50 && !rows[o.store]) rows[o.store] = new Map((await DB.getAll(o.store)).map(r => [r.key ?? r.id, r]));
      const now = rows[o.store] ? rows[o.store].get(o.key) : await DB.get(o.store, o.key);
      // A whole backup also held what the app writes for itself.
      if (!(step.whole && o.store === 'settings' && !this.SETTINGS.has(o.key)) && !Undo.same(now, o[want])) return newer ? 'Undo the newer change first' : 'Changed again since';
      if (o.store === 'categories' && !step.off && !o.before) { const used = (await DB.getByIndex('transactions', 'categoryId', o.key)).filter(t => !step.ops.some(x => x.store === 'transactions' && x.key === t.id)); if (used.length) return 'Entries use it now'; }
    }
    return '';
  },

  async flip(step) {
    if (this._busy) return 'Just a moment'; this._busy = true;
    try {
      const why = await this.stuck(step); if (why) return why;
      const ops = {}, when = new Date().toISOString();
      for (const o of step.ops) {
        const to = step.off ? o.after : o.before, list = ops[o.store] ??= { puts: [], drops: [] }, now = await DB.get(o.store, o.key);
        // The time is new, so another device takes it as the last word.
        if (to) list.puts.push({ ...to, ...(now?.uid ? { uid: now.uid } : {}), updatedAt: when }); else list.drops.push(o.key);
      }
      await this._raw.apply(ops);
      if (step.whole) await Devices.forget();
      step.off = step.off ? 0 : Date.now();
      await this._store(step);
      await State.load(); await Rules.refresh(); Rank.schedule();
      document.getElementById('quick-entry-confirm').classList.remove('show');
      document.querySelectorAll('.toast').forEach(t => { if (t.querySelector('.toast-undo')) t.remove(); });   // they speak of what was there before
      Debts.show(); Router._render(Router.current || 'dashboard');
      return '';
    } catch (e) { console.error('Undo', e); return 'That did not work, and nothing was changed'; } finally { this._busy = false; }
  },

  // "Undo" typed, or Ctrl+Z.
  async last(redo = false) {
    this._all();
    const list = redo ? this.steps.filter(s => s.off).sort((a, b) => b.off - a.off) : this.steps.filter(s => !s.off).reverse(), step = list[0];
    if (!step) { UI.toast(redo ? 'There is nothing to put back' : 'There is nothing to undo', 'info'); return; }
    const why = await this.flip(step);
    if (why) UI.toast(`${step.say}: ${why.toLowerCase()}`, 'warning', 5000);
    else UI.toast(`${redo ? 'Put back' : 'Undone'}: ${step.say}`, 'info', 7000, () => this.last(!redo), redo ? 'Undo' : 'Put back');
  },

  async open() { this._all(); await this.load(); document.querySelectorAll('.toast').forEach(t => { if (t.querySelector('.toast-undo')) t.remove(); }); UI.openModal('undo'); await this.draw(); },
  async draw() {
    const box = document.getElementById('undo-list'), steps = [...this.steps].reverse();
    if (!steps.length) { box.innerHTML = '<p class="undo-none">Nothing to undo yet. Whatever you add, change or delete from now on is listed here.</p>'; return; }
    const why = []; for (const s of steps) why.push(await this.stuck(s));
    box.innerHTML = `<ul class="undo-list">${steps.map((s, i) => `<li class="${s.off ? 'off' : ''}"><span><b>${Utils.esc(s.say)}</b><small>${s.off ? 'Undone' : Utils.esc(this._when(s.at))}${why[i] && !s.off ? `. ${why[i]}` : ''}</small></span>${why[i] ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-i="${i}" aria-label="${s.off ? 'Put back' : 'Undo'}: ${Utils.esc(s.say)}">${s.off ? 'Put back' : `${Icon('rotate-ccw')} Undo`}</button>`}</li>`).join('')}</ul>`;
    box.onclick = async e => { const b = e.target.closest('[data-i]'); if (!b) return; b.disabled = true; const bad = await this.flip(steps[b.dataset.i]); if (bad) UI.toast(bad, 'warning'); await this.draw(); };
  },
  _when(at) { const d = new Date(at), day = Utils.dateKey(d), time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); return day === Utils.today() ? `Today, ${time}` : `${Utils.fmtDate(day, 'short')}, ${time}`; },
};
