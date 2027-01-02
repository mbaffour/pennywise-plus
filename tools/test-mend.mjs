import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), S = need('../sorter.js'), A = need('../ask.js'), T = '2027-01-20';
const said = (t) => { const f = S.fix(t); return f ? [f.do, f.what || '(last)', f.to && `to ${f.to}`, f.amount, f.was && `was ${f.was}`].filter(Boolean).join(' ') : ''; };
const fixes = {
  'change lunch to 15': 'amount lunch 15', 'change lunch from 12 to 15': 'amount lunch 15 was 12', 'make it 15': 'amount (last) 15', 'make that $15.50': 'amount (last) 15.5', 'no that was 45': 'amount (last) 45', 'actually 45': 'amount (last) 45', 'no, 45': 'amount (last) 45', 'oops lunch was 15': 'amount lunch 15',
  'lunch was 15 not 12': 'amount lunch 15 was 12', 'lunch should be 15': 'amount lunch 15', 'set rent to 1,250': 'amount rent 1250', 'delete lunch': 'delete lunch', 'remove the starbucks entry': 'delete starbucks', 'delete last one': 'delete (last)', 'cancel netflix': 'stop netflix', 'stop paying for hulu': 'stop hulu', 'netflix cancelled': 'stop netflix', 'cancelled my gym': 'stop gym', 'find kroger': 'find kroger', 'show me groceries': 'find groceries',
  'rename coffee to latte': 'name coffee to latte', 'change shoes to sneakers': 'name shoes to sneakers', 'move chips to groceries': 'move chips to groceries', 'put lunch under the food category': 'move lunch to food', 'rent is now 950': 'price rent 950', 'netflix went up to 18': 'price netflix 18',
  // New entries stay entries.
  'put 100 in savings': '', 'move 50 to savings': '', 'rent is 950': '', 'put gas in car 40': '',
  'lunch was 15': '', 'dinner 45': '', 'lunch 12': '', 'cancelled flight fee 50': '', 'show tickets 40': '', 'make up 20': '', 'stop and shop 34': '', 'bus stop snack 3': '', 'change 5': '', 'no frills 30': '', 'salary': '',
};
assert.deepEqual(Object.entries(fixes).filter(([t, w]) => said(t) !== w).map(([t, w]) => `${t}: got "${said(t)}", want "${w}"`), []);
const reads = { '1200rent': '1200 rent', '$12lunch': '12 lunch', 'rent: 1200': '1200 rent', 'got 20 back from amazon': '20 amazon refund', 'sam paid me back 20': '20 from sam', 'withdrew 40 cash': '40 cash withdrawal', 'atm 40': '40 cash withdrawal', '5k run fee 30': '30 5k run fee', '1st street cafe 9': '9 1st street cafe' };
const read = (t) => { const r = S.read(t, T); return r ? `${r.amount} ${r.rest}${r.refund ? ' refund' : ''}` : ''; };
assert.deepEqual(Object.entries(reads).filter(([t, w]) => read(t) !== w).map(([t, w]) => `${t}: got "${read(t)}", want "${w}"`), []);
const all = [['2027-01-10', 30, 'Kroger', 2], ['2027-01-15', 50, 'Kroger', 2], ['2027-01-19', 20, 'Lunch', 1]].map(([date, amount, vendor, categoryId]) => ({ date, amount, vendor, categoryId, type: 'expense', createdAt: date }));
const data = { all, categories: [{ id: 1, name: 'Food & Dining' }, { id: 2, name: 'Groceries' }], sort: () => null, today: T, money: (n) => `$${n.toFixed(2)}`, day: (d) => d, ago: (d) => d, budgets: [], plan: null };
const ask = (t) => { const q = A.read(t, T, '2027-01-17'); return q ? A.answer(q, data).title : ''; };
assert.equal(ask('kroger this month'), '$80.00 on Kroger this month'); assert.equal(ask('biggest expense'), '$50.00 at Kroger'); assert.equal(ask('average per day'), '$9.09 a day this month');
assert.equal(ask('groceries'), ''); assert.equal(A.read('rent this month', T, '2027-01-17').loose, true); assert.equal(ask('lunch 12 today'), '');
assert.match(A.answer(A.read('average per day', T, '2027-01-17'), data).note, /over 11 days/);
const when = (t) => { const r = S.read(t, T); return `${r.amount} ${r.rest} ${r.date}`; };
assert.deepEqual(['coffee 4 three days ago', 'gas 30 2 days ago', 'shoes 60 a week ago', '12 lunch 2 weeks ago'].map(when), ['4 coffee 2027-01-17', '30 gas 2027-01-18', '60 shoes 2027-01-13', '12 lunch 2027-01-06']);
assert.deepEqual(['chips', 'snack', 'chocolate'].map(S.byWord), [1, 1, 1]);
// What went to savings is not left to spend.
const pay = [...all, { date: '2027-01-02', amount: 500, vendor: 'Salary', categoryId: 18, type: 'income', createdAt: '2027-01-02' }], left = (saved) => A.answer(A.read('how am i doing', T, '2027-01-17'), { ...data, all: pay, saved }).title;
assert.deepEqual([left(0), left(150), left(-50)].map((t) => t.split(' ')[0]), ['$400.00', '$250.00', '$450.00']);
// An expense can say which savings paid for it.
const src = (t, pots = ['Savings', 'Emergency fund']) => { const r = S.source(t, pots); return r && `${r.text}|${r.pot}`; };
assert.deepEqual(['car repair 400 from emergency fund', 'spent 50 from my savings on shoes', 'gift 50 from mom', 'dinner 48 with sam', '400 from savings'].map((t) => src(t)), ['car repair 400|Emergency fund', '50 shoes|Savings', null, null, null]);
assert.equal(src('shoes 50 from savings', ['Bank', 'Cash at home']), 'shoes 50|null');
assert.deepEqual(S.transfer('move 1,200 from bank to my trip fund', ['Bank savings', 'Trip']), { from: 'Bank savings', to: 'Trip', amount: 1200 });
assert.deepEqual(['move 20 from bank to mom', 'took 50 from trip for the car', 'put 20 in trip'].map((t) => S.transfer(t, ['Bank savings', 'Trip'])), [null, null, null]);
console.log(`ok ${Object.keys(fixes).length + Object.keys(reads).length} ways to fix or find an entry`);
