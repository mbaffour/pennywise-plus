import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../sorter.js'), T = '2027-01-05';
const C = [[1, 'Food & Dining'], [2, 'Groceries'], [3, 'Transport'], [4, 'Housing'], [10, 'Travel'], [17, 'Miscellaneous']].map(([id, name]) => ({ id, name }));
const line = (t) => S.lines(t, T).map((l) => { const r = S.read(l, T); return r ? [r.amount, r.rest, r.date, r.every].filter(Boolean).join(' ') : '-'; }).join(' | ');
const lines = {
  'rent 1200 every month': '1200 rent monthly', 'gym 30 a month': '30 gym monthly', 'phone bill 45 every month on the 12th': '45 phone bill 2027-01-12 monthly', 'rent 1200 on the 1st every month': '1200 rent 2027-01-01 monthly', 'cleaner 60 every friday': '60 cleaner 2027-01-01 weekly',
  'got paid 2000 every 2 weeks': '2000 paycheck biweekly', 'insurance 600 yearly': '600 insurance yearly', 'monthly plan 9': '9 monthly plan', 'every man jack soap 8': '8 every man jack soap',
  'groceries 82.40 and gas 35': '82.4 groceries | 35 gas', 'lunch 12, coffee 4.50, uber 9': '12 lunch | 4.5 coffee | 9 uber', 'tv 1,200 and cable 30': '1200 tv | 30 cable', 'lunch 12 and uber 9 yesterday': '12 lunch 2027-01-04 | 9 uber 2027-01-04',
  'mac and cheese 12': '12 mac and cheese', '3 apples and 2 pears 5': '5 3 apples and 2 pears', 'black and decker drill 60': '60 black and decker drill', 'rent 1,200': '1200 rent', 'split pizza 40 with 2 friends': '40 split pizza with 2 friends', '2 pizzas 24': '24 2 pizzas',
};
assert.deepEqual(Object.entries(lines).filter(([t, w]) => line(t) !== w).map(([t, w]) => `${t}: got "${line(t)}", want "${w}"`), []);
const plan = (t) => { const b = S.budget(t, C); return b ? `${b.amount} ${b.category}` : ''; };
const plans = { 'groceries budget 400': '400 2', 'budget 150 for eating out': '150 1', 'set my food budget to 300': '300 1', 'budget 2200': '2200 null', 'set my budget to 2k': '2000 null', 'my budget is 2000 a month': '2000 null', 'budget for gas 120': '120 3', 'budget hotel 80': '', 'budget airline 120': '', 'budget planner 15': '', 'groceries 40': '' };
assert.deepEqual(Object.entries(plans).filter(([t, w]) => plan(t) !== w).map(([t, w]) => `${t}: got "${plan(t)}", want "${w}"`), []);
assert.deepEqual(['lunch with sam', 'the home depot', 'from mom', 'dinner w/ Ama'].map(S.title), ['Lunch with Sam', 'The Home Depot', 'From Mom', 'Dinner w/ Ama']);
console.log(`ok ${Object.keys(lines).length} lines, ${Object.keys(plans).length} plans`);
