// Keeping devices the same with a file. Run: node tools/test-carry.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const C = createRequire(import.meta.url)('../carry.js'), Repeat = createRequire(import.meta.url)('../repeat.js');
let n = 0, clock = Date.parse('2027-01-05T10:00:00Z'), seed = 1;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAILED', name, '\n', String(e.stack).slice(0, 1400)); process.exitCode = 1; } };
const tick = (ms = 1000) => { clock += ms; return new Date(clock).toISOString(), clock; }, iso = () => new Date(tick()).toISOString();
const clone = (v) => JSON.parse(JSON.stringify(v));
const CATS = [[1, 'Food'], [2, 'Groceries'], [3, 'Transport'], [17, 'Miscellaneous'], [18, 'Income']], RULES = [['Netflix', 3], ['HEB', 2]];

const START = C.startsWith(CATS.map(([id, name]) => ({ id, name, icon: 'x', color: '#000', isCustom: false })), RULES.map(([merchantPattern, categoryId]) => ({ merchantPattern, categoryId })));

/** One device: its stores as the app keeps them, and its own numbers. */
class Device {
  constructor(name) { this.name = name; this.fresh(); }
  fresh() { this.data = { transactions: [], categories: CATS.map(([id, name]) => ({ id, name, icon: 'x', color: '#000', isCustom: false })), budgets: [], goals: [], rules: RULES.map(([merchantPattern, categoryId], i) => ({ id: i + 1, merchantPattern, categoryId, isActive: true, createdAt: iso() })), settings: [] }; this.state = undefined; this.ids = { transactions: 1, categories: 19, budgets: 1, goals: 1, rules: 9 }; return this; }
  put(store, row) { const id = row.id ?? this.ids[store]++; this.ids[store] = Math.max(this.ids[store], id + 1); this.data[store] = [...this.data[store].filter((r) => r.id !== id), { ...clone(row), id, updatedAt: iso() }]; return id; }
  get(store, id) { return this.data[store].find((r) => r.id === id); }
  edit(store, id, patch) { this.put(store, { ...this.get(store, id), ...patch }); }
  drop(store, id) { this.data[store] = this.data[store].filter((r) => r.id !== id); tick(); }
  spend(vendor, amount = 10, more = {}) { return this.put('transactions', { date: '2027-01-05', yearMonth: '2027-01', amount, type: 'expense', categoryId: 1, vendor, tags: [], recurring: false, recurringInterval: null, receiptData: null, createdAt: iso(), ...more }); }
  set(key, value) { this.data.settings = [...this.data.settings.filter((s) => s.key !== key), { key, value, updatedAt: iso() }]; }
  setting(key) { return this.data.settings.find((s) => s.key === key)?.value; }
  make() { C.name(this.data); const p = C.pack(clone(this.data), this.state, this.name, tick(), START); this.state = clone(p.sent()); return p.text; }
  take(text) {
    C.name(this.data); const t = C.take(text, clone(this.data), this.state, this.name, tick(), START);
    for (const s of ['transactions', 'categories', 'budgets', 'goals', 'rules']) { const { puts, drops } = t.ops[s]; this.data[s] = [...this.data[s].filter((r) => !drops.includes(r.id) && !puts.some((p) => p.id === r.id)), ...clone(puts)]; for (const r of this.data[s]) this.ids[s] = Math.max(this.ids[s], r.id + 1); assert.equal(new Set(this.data[s].map((r) => r.id)).size, this.data[s].length, `${s}: one number each`); }
    for (const p of t.ops.settings.puts) this.data.settings = [...this.data.settings.filter((s) => s.key !== p.key), clone(p)];
    this.state = clone(t.state); return t;
  }
  repeat(today) {
    const all = this.data.transactions, { add, state } = Repeat.due(all, today, this.setting('repeats') || {});
    for (const { from, date, id } of add) { const { id: _, uid, ...rest } = from; this.put('transactions', { ...rest, seriesId: id, uid: C.repeatUid(id, date), date, yearMonth: date.slice(0, 7), createdAt: iso() }); }
    this.set('repeats', { ...(this.setting('repeats') || {}), ...state });
  }
  find(vendor) { return this.data.transactions.filter((t) => t.vendor === vendor); }
  cat(name) { return this.data.categories.find((c) => c.name === name); }
}
const pass = (a, b) => b.take(a.make()), both = (a, b) => { pass(a, b); pass(b, a); };
const view = (d) => { C.name(d.data); const o = clone(C.outline(d.data, d.state?.alias)); return o; };
const agree = (...list) => { const [a, ...rest] = list.map(view); for (const b of rest) assert.deepEqual(b, a); return a; };
const A = new Device('A'), B = new Device('B'), D = new Device('D'), fresh = (...l) => l.forEach((d) => d.fresh());

test('an empty phone becomes like the computer', () => {
  A.spend('Cafe'); const pets = A.put('categories', { name: 'Pets', icon: 'p', color: '#111', isCustom: true }); A.spend('Vet', 80, { categoryId: pets }); A.put('budgets', { categoryId: pets, amount: 100, yearMonth: '2027-01' }); A.put('budgets', { categoryId: null, amount: 900, yearMonth: '2027-01' }); A.set('currency', '€'); A.set('theme', 'dark'); B.set('theme', 'light');
  both(A, B); agree(A, B); assert.equal(B.find('Vet')[0].categoryId, B.cat('Pets').id); assert.equal(B.setting('currency'), '€'); assert.equal(B.setting('theme'), 'light'); assert.equal(B.data.budgets.length, 2); assert.equal(B.data.rules.length, 2);
});
test('the same numbers on two devices are different entries', () => {
  fresh(A, B); A.spend('Only A'); B.spend('Only B'); const a = A.put('categories', { name: 'Pets', isCustom: true }), b = B.put('categories', { name: 'Garden', isCustom: true }); assert.equal(a, b); A.spend('Vet', 5, { categoryId: a }); B.spend('Spade', 6, { categoryId: b });
  both(A, B); agree(A, B); for (const d of [A, B]) { assert.equal(d.data.transactions.length, 4); assert.equal(d.find('Vet')[0].categoryId, d.cat('Pets').id); assert.equal(d.find('Spade')[0].categoryId, d.cat('Garden').id); }
  const before = clone(A.data); both(A, B); assert.deepEqual(view(A), C.outline(before, A.state.alias)); assert.equal(pass(A, B).changed, false);
});
test('deleting travels, and a changed one is kept', () => {
  fresh(A, B); const x = A.spend('X'), y = A.spend('Y'); both(A, B); A.drop('transactions', x); pass(A, B); assert.equal(B.find('X').length, 0);
  A.drop('transactions', y); B.edit('transactions', B.find('Y')[0].id, { amount: 12 }); both(A, B); both(A, B); assert.equal(A.find('Y')[0].amount, 12); agree(A, B);
});
test('edits of one entry join, and money and kind stay together', () => {
  fresh(A, B); A.spend('X', 10, { tags: ['home'] }); both(A, B); A.edit('transactions', A.find('X')[0].id, { notes: 'lunch', tags: ['home', 'work'] }); B.edit('transactions', B.find('X')[0].id, { amount: 25, tags: ['fun'] }); both(A, B); const t = A.find('X')[0];
  assert.equal(t.notes, 'lunch'); assert.equal(t.amount, 25); assert.deepEqual([...t.tags].sort(), ['fun', 'work']); agree(A, B);
  A.edit('transactions', A.find('X')[0].id, { amount: 7, type: 'income' }); B.edit('transactions', B.find('X')[0].id, { amount: -3 }); both(A, B); agree(A, B); assert.deepEqual([A.find('X')[0].amount, A.find('X')[0].type], [-3, 'expense']);
});
test('money put in one goal on both devices adds up', () => {
  const add = (d, amount) => { const g = d.data.goals[0]; d.edit('goals', g.id, { currentAmount: g.currentAmount + amount, contributions: [...g.contributions, { date: '2027-01-05', amount, key: String(tick()) }], completedAt: g.currentAmount + amount >= g.targetAmount ? iso() : null }); };
  fresh(A, B); A.put('goals', { name: 'Trip', targetAmount: 200, currentAmount: 40, contributions: [], createdAt: iso(), completedAt: null }); both(A, B); add(A, 50); add(B, 30); add(B, 5); both(A, B); agree(A, B); assert.equal(A.data.goals[0].currentAmount, 125); assert.equal(A.data.goals[0].completedAt, null);
  add(A, 40); add(B, 40); both(A, B); agree(A, B); assert.equal(B.data.goals[0].currentAmount, 205); assert.ok(B.data.goals[0].completedAt, 'reached together');
});
test('a repeating bill added on both devices is there once, and goes on once', () => {
  fresh(A, B); A.spend('Rent', 900, { recurring: true, recurringInterval: 'monthly', seriesId: 's1' }); both(A, B); A.repeat('2027-02-06'); B.repeat('2027-02-07'); assert.equal(B.find('Rent').length, 2); both(A, B); agree(A, B); assert.equal(A.find('Rent').length, 2);
  A.repeat('2027-03-06'); pass(A, B); B.repeat('2027-03-07'); assert.equal(B.find('Rent').length, 3); B.set('repeats', { ...B.setting('repeats'), s1: { ...B.setting('repeats').s1, stopped: true } }); both(A, B); A.repeat('2027-04-08'); assert.equal(A.find('Rent').length, 3, 'stopped there is stopped here');
});
test('savings without a goal add up on both devices, notes and all, and are never "reached"', () => {
  const move = (d, amount, note) => { const g = d.data.goals[0]; d.edit('goals', g.id, { currentAmount: g.currentAmount + amount, contributions: [...g.contributions, { date: '2027-01-05', amount, note, key: String(tick()) }] }); };
  fresh(A, B); A.put('goals', { name: 'Bank savings', targetAmount: 0, currentAmount: 5000, contributions: [], createdAt: iso(), completedAt: null }); both(A, B);
  move(A, -200, 'Car repair'); move(B, 50, 'Gift'); both(A, B); agree(A, B);
  const g = B.data.goals[0]; assert.equal(g.currentAmount, 4850); assert.equal(g.completedAt, null); assert.deepEqual(g.contributions.map((c) => c.note).sort(), ['Car repair', 'Gift']);
});

test('who owes who: both lists are kept, and what was taken off stays off', () => {
  const owe = (d, id, who, amount) => d.set('owed', [...(d.setting('owed') || []), { id, who, amount, note: '', date: '2027-01-05', at: iso() }]), ids = (d) => d.setting('owed').map((r) => r.id).sort().join();
  fresh(A, B); owe(A, 'o1', 'Sam', 20); both(A, B); assert.equal(ids(B), 'o1'); owe(A, 'o2', 'Ama', -5); owe(B, 'o3', 'Sam', -20); both(A, B); agree(A, B); assert.equal(ids(A), 'o1,o2,o3');
  A.set('owed', A.setting('owed').filter((r) => r.id !== 'o2')); both(A, B); agree(A, B); assert.equal(ids(B), 'o1,o3');
});
test('used apart first: the same purchase, goal and bill are one, two coffees stay two', () => {
  for (const order of [0, 1, 2]) {
    fresh(A, B); for (const [d, s] of [[A, 'sa'], [B, 'sb']]) { d.spend('Shop', 31.5); d.spend('Netflix', 15, { recurring: true, recurringInterval: 'monthly', seriesId: s }); d.put('goals', { name: 'Trip', targetAmount: 200, currentAmount: 0, contributions: [], createdAt: iso() }); d.put('categories', { name: d === A ? 'Pets' : 'pets', isCustom: true }); }
    A.spend('Coffee', 3); A.spend('Coffee', 3); B.spend('Coffee', 3); B.spend('Just B', 1);
    if (order === 2) { const a = A.make(), b = B.make(); A.take(b); B.take(a); } else if (order) { pass(B, A); pass(A, B); } else both(A, B);
    both(A, B); agree(A, B); assert.deepEqual(['Shop', 'Netflix', 'Coffee', 'Just B'].map((v) => A.find(v).length), [1, 1, 2, 1]); assert.equal(A.data.goals.length, 1); assert.equal(A.data.categories.filter((c) => /pets/i.test(c.name)).length, 1);
    A.repeat('2027-02-06'); B.repeat('2027-02-06'); both(A, B); agree(A, B); assert.equal(A.find('Netflix').length, 2);
  }
});
test('one that was found to be the same, then changed before the file came back', () => {
  fresh(A, B); A.spend('Shop', 31.5); B.spend('Shop', 31.5); pass(A, B); A.edit('transactions', A.find('Shop')[0].id, { amount: 40 }); pass(B, A); both(A, B); agree(A, B); assert.equal(A.data.transactions.length, 1); assert.equal(A.find('Shop')[0].amount, 40);
});
test('both from one backup do not double', () => { fresh(A, B); A.spend('One'); A.spend('Two'); const copy = clone(A.data); B.data = copy; B.ids = { ...A.ids }; B.spend('Three'); A.drop('transactions', A.find('One')[0].id); both(A, B); agree(A, B); assert.equal(A.find('Two').length, 1); });
test('a deleted category: entries move, one used since stays', () => {
  const remove = (d, name) => { const c = d.cat(name); d.drop('categories', c.id); for (const t of d.data.transactions.filter((x) => x.categoryId === c.id)) d.edit('transactions', t.id, { categoryId: 17 }); };
  fresh(A, B); const pets = A.put('categories', { name: 'Pets', isCustom: true }); A.spend('Vet', 5, { categoryId: pets }); A.put('budgets', { categoryId: pets, amount: 5, yearMonth: '2027-01' }); both(A, B); remove(A, 'Pets'); pass(A, B); assert.equal(B.cat('Pets'), undefined); assert.equal(B.find('Vet')[0].categoryId, 17); both(A, B); agree(A, B);
  const g = A.put('categories', { name: 'Garden', isCustom: true }); assert.ok(g); both(A, B); remove(A, 'Garden'); B.spend('Spade', 9, { categoryId: B.cat('Garden').id }); both(A, B); agree(A, B); assert.equal(A.find('Spade')[0].categoryId, A.cat('Garden').id);
});
test('one that came with the app and was deleted does not come back, unless it is in use', () => {
  fresh(A, B); A.drop('categories', 3); A.data.rules = A.data.rules.filter((r) => r.merchantPattern !== 'Netflix'); pass(A, B); assert.equal(B.cat('Transport'), undefined); assert.equal(B.data.rules.length, 1); both(A, B); agree(A, B);
  fresh(A, B); A.drop('categories', 3); B.spend('Bus', 2, { categoryId: 3 }); both(A, B); agree(A, B); assert.equal(A.find('Bus')[0].categoryId, A.cat('Transport').id);
});
test('a rule or category changed long ago beats an untouched one on a new phone', () => {
  for (const order of [0, 1]) { fresh(A); const c = A.cat('Transport'); c.name = 'Car'; A.data.rules[1].isActive = false; A.data.rules[0].categoryId = 2; fresh(B); if (order) pass(B, A); both(A, B); agree(A, B); for (const d of [A, B]) { assert.ok(d.cat('Car')); assert.equal(d.data.rules.find((r) => r.merchantPattern === 'HEB').isActive, false); assert.equal(d.data.rules.find((r) => r.merchantPattern === 'Netflix').categoryId, 2); } }
});
test('photos come along, and are not kept in the outline', () => { fresh(A, B); const photo = `data:image/jpeg;base64,${'x'.repeat(5000)}`; A.spend('Shop', 5, { receiptData: photo }); pass(A, B); assert.equal(B.find('Shop')[0].receiptData, photo); assert.ok(JSON.stringify(B.state).length < 4000 + 4000); both(A, B); agree(A, B); assert.equal(A.find('Shop')[0].receiptData, photo); });
test('challenges, check-ins and money moves', () => {
  fresh(A, B); const run = { id: 'x:2027-01-01:abc', key: 'x', start: '2027-01-01', marks: ['2027-01-01'] }; A.set('challenges', { runs: [run, { ...run, id: 'y:1' }], moves: { '2027-01-01': { done: true } } }); A.set('gamify', { checkins: ['2027-01-01'], weeklyGoal: 4, seen: { level: 9 } }); both(A, B); assert.equal(B.setting('gamify').seen, undefined); assert.equal(B.setting('gamify').weeklyGoal, 4);
  const mark = (d, m, more = {}) => d.set('challenges', { ...d.setting('challenges'), runs: d.setting('challenges').runs.map((r) => (r.id === run.id ? { ...r, marks: [...r.marks, m], ...more } : r)) });
  mark(A, '2027-01-02'); mark(B, '2027-01-03', { done: '2027-01-05' }); B.set('gamify', { ...B.setting('gamify'), checkins: ['2027-01-01', '2027-01-04'] }); A.set('challenges', { ...A.setting('challenges'), runs: A.setting('challenges').runs.filter((r) => r.id === run.id) }); both(A, B); agree(A, B);
  const [r, ...more] = A.setting('challenges').runs; assert.equal(more.length, 0, 'dropped is dropped'); assert.equal(r.marks.length, 3); assert.equal(r.done, '2027-01-05'); assert.deepEqual(A.setting('gamify').checkins, ['2027-01-01', '2027-01-04']); assert.equal(A.setting('gamify').seen.level, 9);
});
test('files that should not be taken', () => {
  fresh(A, B); A.spend('X'); const own = A.make(), bad = (text) => { try { A.take(text); return 'taken'; } catch (e) { return e.problem; } }, as = (f) => { const d = JSON.parse(own); d.carry.device = 'z'; f(d); return JSON.stringify(d); };
  assert.deepEqual([own, 'hello', '{}', as((d) => { delete d.carry; }), as((d) => { d.carry.v = 9; }), as((d) => { d.carry.knows = 1; }), as((d) => { d.transactions[0].amount = 'x'; }), as((d) => { d.transactions[0].date = '<b>'; })].map(bad), ['own', 'broken', 'broken', 'backup', 'newer', 'broken', 'broken', 'broken']);
});
test('a copied entry gets a name of its own', () => { fresh(A); A.spend('X'); A.make(); A.put('transactions', { ...A.find('X')[0], id: undefined }); C.name(A.data); assert.equal(new Set(A.data.transactions.map((t) => t.uid)).size, 2); });
test('three devices, anything in any order, files lost and late: they end the same', () => {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(rnd() * l.length)], devs = [A, B, D]; let acts = 0;
  for (let round = 1; round <= 400; round++) {
    seed = round * 7919; fresh(...devs); const log = [], drawer = [], apart = rnd() < 0.5; let paid = 0; if (!apart) { A.spend('Rent', 900, { recurring: true, recurringInterval: 'monthly', seriesId: 's1' }); A.put('goals', { name: 'Trip', targetAmount: 500, currentAmount: 0, contributions: [], createdAt: iso() }); pass(A, B); pass(A, D); }
    try {
      for (let i = 0; i < 30; i++) {
        const d = pick(devs), what = pick(['spend', 'spend', 'edit', 'drop', 'cat', 'uncat', 'budget', 'unbudget', 'rule', 'pay', 'repeat', 'check', 'pass', 'pass', 'lost', 'late', 'recat']), other = pick(devs.filter((x) => x !== d)), t = pick(d.data.transactions), own = d.data.categories.filter((c) => c.isCustom); log.push(d.name + what); acts++;
        if (what === 'spend') d.spend(`v${round}-${i}`, i + 1, { categoryId: pick(d.data.categories).id });
        else if (what === 'edit' && t) d.edit('transactions', t.id, pick([{ amount: 50 + i }, { notes: `n${i}` }, { tags: [...t.tags, `t${i}`] }]));
        else if (what === 'recat' && t) d.edit('transactions', t.id, { categoryId: pick(d.data.categories).id });
        else if (what === 'drop' && t) d.drop('transactions', t.id);
        else if (what === 'cat') d.put('categories', { name: `C${i % 6}`, isCustom: true });
        else if (what === 'uncat' && own.length) { const c = pick(own); d.drop('categories', c.id); for (const x of d.data.transactions.filter((y) => y.categoryId === c.id)) d.edit('transactions', x.id, { categoryId: 17 }); }
        else if (what === 'budget') { const c = pick(d.data.categories).id, was = d.data.budgets.find((b) => b.categoryId === c); d.put('budgets', { ...was, categoryId: c, yearMonth: '2027-01', amount: i }); }
        else if (what === 'unbudget' && d.data.budgets.length) d.drop('budgets', pick(d.data.budgets).id);
        else if (what === 'rule') d.put('rules', { merchantPattern: `R${i % 5}-${d.name}${i}`, categoryId: pick(d.data.categories).id, isActive: true, createdAt: iso() });
        else if (what === 'pay' && d.data.goals[0]) { const g = d.data.goals[0]; paid += i; d.edit('goals', g.id, { currentAmount: g.currentAmount + i, contributions: [...g.contributions, { date: '2027-01-05', amount: i, key: `k${i}` }] }); }
        else if (what === 'repeat') d.repeat(pick(['2027-02-06', '2027-03-06']));
        else if (what === 'check') d.set('gamify', { checkins: [...new Set([...(d.setting('gamify')?.checkins || []), `2027-01-${10 + (i % 9)}`])].sort() });
        else if (what === 'pass') pass(d, other); else if (what === 'lost') d.make();
        else if (what === 'late') { const old = pick(drawer.filter((x) => x[0] !== d)); if (old) d.take(old[1]); drawer.push([d, d.make()]); }
      }
      for (let i = 0; i < 3; i++) { pass(A, B); pass(B, D); pass(D, A); } pass(A, B); pass(A, D);
      const end = agree(...devs); if (!apart) assert.equal(Object.values(end.goals)[0].currentAmount, paid, 'every payment, once');
      for (const d of devs) { for (const t of d.data.transactions) assert.ok(d.data.categories.some((c) => c.id === t.categoryId)); const s = d.data.transactions.filter((t) => t.seriesId).map((t) => t.seriesId + t.date); assert.equal(new Set(s).size, s.length, 'a bill twice'); }
    } catch (e) { e.stack = `round ${round} ${apart ? 'apart' : ''}\n${log.join(' ')}\n${e.stack}`; throw e; }
  }
  console.log(`${acts} random acts`);
});
console.log(`${n} checks passed`);
