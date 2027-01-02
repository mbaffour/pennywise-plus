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
const at = (t, today) => { const r = S.read(t, today); return r && `${r.type === 'income' ? '+' : r.refund ? '<' : ''}${r.amount} ${r.rest}${r.date ? ` ${r.date}` : ''}`; };
const said = {
  'rent 900 on the 1st': '900 rent 2027-01-01', 'gas 40 on the 5th': '40 gas 2027-01-05', 'gas 40 on the 9th': '40 gas 2026-12-09', 'dinner on the 5th floor 40': '40 dinner on the 5th floor', 'salary 3000 on the 1st': '+3000 salary 2027-01-01',
  'haircut 30 + 6 tip': '36 haircut', 'haircut 30 and 6 tip': '36 haircut', 'snacks 4+5.50': '9.5 snacks', 'coffee 4.50 x2': '9 coffee', '3 x 4.50 tacos': '13.5 tacos', '2x4 lumber 12': '12 2x4 lumber',
  'i spent twenty dollars on lunch': '20 lunch', 'ten bucks on parking': '10 parking', 'twenty five dollars gas': '25 gas', 'paid a hundred for shoes': '100 shoes', 'ghs 50 waakye': '50 waakye', 'taxi 20 cedis': '20 taxi',
  'rent 900 due on the 28th': '900 rent 2027-01-28', 'rent 900 due the 1st': '900 rent 2027-02-01', 'starbucks 5.25 with card': '5.25 starbucks',
  'bought shoes for 79.99 at target': '79.99 shoes at target', 'paid sam back 20': '20 sam', 'venmo from sam 25': '+25 venmo from sam', 'zelle 40 from ama': '+40 zelle from ama', 'gift from mom 100': '+100 gift from mom', 'gift for mom 100': '100 gift for mom', 'gift from target 30': '30 gift from target', 'deposited check 200': '+200 deposited check', 'interest 2.13': '+2.13 interest', 'credit card interest 20': '20 credit card interest',
};
assert.deepEqual(Object.entries(said).filter(([t, w]) => at(t, T) !== w).map(([t, w]) => `${t}: got "${at(t, T)}", want "${w}"`), []);
assert.equal(line('water 30 electricity 60 internet 50'), '30 water | 60 electricity | 50 internet'); assert.equal(line('size 10 shoes 60 sale 20').includes('|'), false);
assert.equal(line('amazon 23.99 and 14.50'), '23.99 amazon | 14.5 amazon'); assert.equal(line('haircut 30 and 6 tip'), '36 haircut');
const part = (t) => { const r = S.split(t, T); return r && `${r.what} ${r.mine} of ${r.total}, ${r.names.join('+') || r.ways}${r.names.length ? ` ${r.each}` : ''}`; };
const parts = {
  'dinner 48 split with sam': 'Dinner 24 of 48, Sam 24', 'split dinner 50 with sam and ama': 'Dinner 16.68 of 50, Sam+Ama 16.66', 'split pizza 40 with 3 people': 'Pizza 10 of 40, 4', 'split dinner with my roommate 30': 'Dinner 15 of 30, Roommate 15', 'pizza 40 split 4 ways': 'Pizza 10 of 40, 4', 'uber 30 split between 3': 'Uber 10 of 30, 3', 'split 60 groceries with kofi yesterday': 'Groceries 30 of 60, Kofi 30',
  'bought groceries 45 and split with ama': 'Groceries 22.5 of 45, Ama 22.5', 'lunch with sam 20': null, 'split pants 20': null, 'banana split 6': null, 'split with sam': null,
};
assert.deepEqual(Object.entries(parts).filter(([t, w]) => part(t) !== w).map(([t, w]) => `${t}: got "${part(t)}", want "${w}"`), []);
assert.deepEqual(['spend less than 200 on eating out', 'i want to spend under 300 on groceries', 'keep groceries under 250'].map(plan), ['200 1', '300 2', '250 2']);
console.log(`ok ${Object.keys(lines).length} lines, ${Object.keys(plans).length} plans`);
