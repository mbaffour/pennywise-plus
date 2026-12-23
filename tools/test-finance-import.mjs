// node tools/test-finance-import.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const F = createRequire(import.meta.url)('../finance-import.js');
let n = 0; const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const T = '2026-12-23';
const CATS = [[1, 'Food & Dining'], [2, 'Groceries'], [3, 'Transport'], [4, 'Housing'], [5, 'Healthcare'], [7, 'Shopping'], [13, 'Subscriptions'], [17, 'Miscellaneous'], [18, 'Income']].map(([id, name]) => ({ id, name }));
const empty = () => ({ categories: CATS, transactions: [], budgets: [], goals: [], rules: [{ id: 4, merchantPattern: 'Walmart', categoryId: 7 }], checkins: [] });
const tx = (o) => ({ id: 'a', date: '2026-12-01', amount: 10, type: 'expense', category: 'Groceries', merchant: 'HEB', recurring: 'none', needWant: 'need', ...o });
const after = (now, p) => ({ ...now, categories: [...now.categories, ...p.categories], transactions: [...now.transactions, ...p.transactions], budgets: [...now.budgets, ...p.budgets], goals: [...now.goals, ...p.goals], rules: [...now.rules.filter((r) => !p.changedRules.some((c) => c.id === r.id)), ...p.changedRules, ...p.rules], checkins: [...now.checkins, ...p.checkins] });

const full = { transactions: [
  tx({}), tx({ id: 'b', category: 'Gas', merchant: 'Shell', paymentMethod: 'Credit' }), tx({ id: 'c', category: 'Pets', merchant: 'Vet', paymentMethod: 'Apple Pay', notes: 'Shots' }),
  tx({ id: 'd', type: 'income', category: 'School/Work', merchant: 'Stipend', amount: 2200, paymentMethod: 'Direct Deposit' }), tx({ id: 'e', category: 'Subscriptions', merchant: 'Netflix', recurring: 'monthly' }),
], categories: ['Groceries', 'Pets', 'Hobbies'], monthlyBudget: 900, budgets: { Gas: 50, Transportation: 60, Pets: 20 }, budgetHistory: { '2026-11': { overall: 800, cats: {} }, bad: {} },
goals: [{ id: 'g', name: 'Trip', target: 500, current: 500, deadline: '', contributions: [{ date: '2026-12-02', amount: 500 }] }],
rules: [{ text: 'HEB', category: 'Groceries', field: 'merchant' }, { text: 'Walmart', category: 'Groceries', field: 'merchant' }, { text: 'Vet', category: 'Pets', field: 'any' }, { text: 'gift', category: 'Gifts', field: 'notes' }], checkins: ['2026-12-05'] };

test('entries keep their amount, day, category and details', () => {
  const p = F.plan(full, empty(), T), by = Object.fromEntries(p.transactions.map((t) => [t.financeId, t]));
  assert.equal(p.transactions.length, 5); assert.equal(by.a.categoryId, 2); assert.equal(by.a.needsWants, 'needs'); assert.equal(by.a.yearMonth, '2026-12');
  assert.deepEqual([by.b.categoryId, by.b.subcategory, by.b.paymentMethod], [3, 'Gas', 'credit']);
  assert.equal(p.categories.find((c) => c.id === by.c.categoryId).name, 'Pets'); assert.equal(by.c.notes, 'Shots\nPaid with Apple Pay');
  assert.deepEqual([by.d.categoryId, by.d.subcategory, by.d.paymentMethod], [18, 'School/Work', 'bank']);
});
test('a repeating entry never makes new ones by itself', () => { const t = F.plan(full, empty(), T).transactions.find((x) => x.financeId === 'e'); assert.equal(t.recurring, true); assert.equal(t.recurringInterval, null); });
test('budgets: two old categories that share one here are added up', () => {
  const p = F.plan(full, empty(), T), at = (ym, id) => p.budgets.find((b) => b.yearMonth === ym && b.categoryId === id)?.amount;
  assert.equal(at('2026-12', 3), 110); assert.equal(at('2026-12', null), 900); assert.equal(at('2026-11', null), 800);
});
test('a limit already set here stays', () => { const now = empty(); now.budgets = [{ id: 1, yearMonth: '2026-12', categoryId: null, amount: 1 }]; const p = F.plan(full, now, T); assert.equal(p.keptBudgets, 1); assert.ok(!p.budgets.some((b) => b.yearMonth === '2026-12' && b.categoryId === null)); });
test('goals, rules, categories and check-ins', () => {
  const p = F.plan(full, empty(), T);
  assert.equal(p.goals[0].targetAmount, 500); assert.ok(p.goals[0].completedAt); assert.deepEqual(p.rules.map((r) => r.merchantPattern), ['Vet']); assert.equal(p.notesRules, 1);
  assert.deepEqual(p.categories.map((c) => c.name), ['Pets', 'Hobbies']); assert.deepEqual(p.checkins, ['2026-12-05']);
});
test('a built-in rule the person changed is changed here too', () => { const p = F.plan({ ...full, rules: [{ text: 'Walmart', category: 'Shopping', field: 'merchant' }, { text: 'Walmart', category: 'Pets' }] }, empty(), T); assert.equal(p.changedRules.length, 1); assert.equal(p.changedRules[0].id, 4); });
test('bringing it in twice adds nothing', () => { const now = after(empty(), F.plan(full, empty(), T)), p = F.plan(full, now, T); assert.equal(p.count, 0); assert.equal(p.already, 6); });
test('later entries come over on their own', () => { const now = after(empty(), F.plan(full, empty(), T)); const p = F.plan({ ...full, transactions: [...full.transactions, tx({ id: 'z', merchant: 'New' })] }, now, T); assert.equal(p.transactions.length, 1); });
test('two equal coffees both count, one already typed in here does not', () => {
  const two = { transactions: [tx({ id: '1' }), tx({ id: '2' })], budgets: {} };
  assert.equal(F.plan(two, empty(), T).transactions.length, 2);
  const now = empty(); now.transactions = [{ id: 9, date: '2026-12-01', type: 'expense', amount: 10, vendor: 'heb' }];
  assert.equal(F.plan(two, now, T).transactions.length, 1);
});
test('old records without ids are still recognised', () => { const raw = { transactions: [tx({ id: undefined }), tx({ id: undefined })], budgets: {} }; const now = after(empty(), F.plan(raw, empty(), T)); assert.equal(now.transactions.length, 2); assert.equal(F.plan(raw, now, T).count, 0); });
test('sample data is left out, with its limits', () => {
  const p = F.plan({ transactions: [tx({ sample: true })], monthlyBudget: 1400, budgets: { Groceries: 250, 'Eating Out': 40, Gas: 120, Subscriptions: 50 }, goals: [{ name: 'x', target: 5, sample: true }] }, empty(), T);
  assert.equal(p.count, 0); assert.equal(p.samples, 2);
});
test('damaged records are counted, never guessed', () => { const p = F.plan({ transactions: [tx({ date: '2026-02-31' }), tx({ amount: 'x' }), null, 5], budgets: {}, goals: [{ name: 'No target' }] }, empty(), T); assert.equal(p.count, 0); assert.equal(p.unread, 3); });
test('tells its backups from ours', () => {
  assert.ok(F.isFinance(full)); assert.ok(F.isFinance({ transactions: [], budgets: {} }));
  assert.ok(!F.isFinance({ transactions: [], budgets: [], settings: [] })); assert.ok(!F.isFinance({ transactions: [{ categoryId: 2 }] })); assert.ok(!F.isFinance(null)); assert.ok(!F.isFinance([]));
});
test('reads the browser, and survives damage', () => {
  const s = (o) => ({ getItem: (k) => o[k] ?? null });
  assert.equal(F.read(s({})), null); assert.equal(F.read(s({ pennywise_plus_state_v2: '{oops' })), null);
  assert.ok(F.read(s({ pennywise_plus_state_v2: '{oops', pennywise_plus_state_v1: JSON.stringify(full) })));
});
test('says what will happen in plain words', () => assert.equal(F.summary(F.plan(full, empty(), T)), '5 entries, budgets for 2 months, 1 savings goal, 1 rule, 2 categories and 1 check-in'));
console.log(`${n} checks passed`);
