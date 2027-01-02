// node tools/test-ask.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const need = createRequire(import.meta.url), Ask = need('../ask.js'), Sorter = need('../sorter.js');
const today = '2027-03-17', cats = [[1, 'Food & Dining'], [2, 'Groceries'], [3, 'Transport'], [4, 'Housing'], [7, 'Shopping'], [13, 'Subscriptions']].map(([id, name]) => ({ id, name }));
const t = (date, amount, vendor, categoryId, more = {}) => ({ date, amount, vendor, categoryId, type: 'expense', tags: [], notes: '', items: [], createdAt: date, ...more });
const all = [
  t('2027-01-05', 60, 'H-E-B', 2), t('2027-01-20', 30, 'Uber', 3), t('2027-02-01', 1200, 'Rent', 4), t('2027-02-10', 40, 'H-E-B', 2), t('2027-02-14', 80, 'Olive Garden', 1, { tags: ['date'] }),
  t('2027-03-01', 1200, 'Rent', 4), t('2027-03-05', 12.5, 'Chipotle', 1), t('2027-03-15', 4.75, 'Coffee', 1), t('2027-03-16', 5.25, 'Coffee', 1),
  t('2027-03-16', 50, 'H-E-B', 2, { items: [{ name: 'Milk', amount: 4 }, { name: 'Steak', amount: 46 }] }),
  t('2027-03-01', 3000, 'Paycheck', 18, { type: 'income' }), t('2027-02-01', 3000, 'Paycheck', 18, { type: 'income' }),
];
const data = {
  all, categories: cats, budgets: [{ categoryId: 1, amount: 100 }, { categoryId: null, amount: 2000 }], today, sort: Sorter.byWord,
  money: (n) => `$${n.toFixed(2)}`, day: (d) => d.slice(5), ago: (d) => (d === '2027-03-16' ? 'Yesterday' : d), plan: { budget: 2000, left: 727.5, due: 50, days: 15 },
};
const says = (q, d = data) => { const r = Ask.read(q, today, '2027-03-14'); return r ? Ask.answer(r, d).title : null; }, bad = [];
const cases = {
  'how much did I spend on food last month?': '$80.00 on Food & Dining last month',
  'how much have i spent this month': '$1272.50 this month',
  'how much did i spend': '$1272.50 this month',
  'food this month?': '$22.50 on Food & Dining this month',
  'what did I spend on groceries in january': '$60.00 on Groceries in January',
  'spent on uber this year': '$30.00 on Uber this year',
  'how much did I spend yesterday': '$55.25 yesterday',
  'total spending last week': 'Nothing spent last week',
  'how much did I spend this week on coffee': '$10.00 on Coffee this week',
  'how much is my rent': '$1200.00 on Rent this month',
  'how much did I spend at H-E-B in the last 60 days': '$90.00 on H-E-B in the last 60 days',
  'spending in february': '$1320.00 in February',
  'how much on milk?': '$4.00 on milk this month',
  'how much on dates in february': '$80.00 on dates in February',
  'how much did eating out cost me': '$22.50 on Food & Dining this month',
  'uber last month?': 'Nothing spent on Uber last month',
  'when did I last go to H-E-B?': 'Yesterday: $50.00 at H-E-B',
  'when did i last take an uber': '2027-01-20: $30.00 at Uber',
  'last chipotle': '2027-03-05: $12.50 at Chipotle',
  'how many times did I buy coffee this month': '2 times on Coffee this month',
  'how often do i get coffee': '2 times on Coffee this month',
  'average groceries per month': '$50.00 a month on Groceries',
  'average spending': '$705.00 a month',
  'biggest purchase this month': '$1200.00 at Rent',
  'biggest grocery trip': '$60.00 at H-E-B',
  'most expensive thing in february': '$1200.00 at Rent',
  'how much did I make last month': '$3000.00 came in last month',
  'how much did i save this month': '$1727.50 kept this month',
  'how much did i save in january': 'No income added in January',
  'how much do I have left': '$677.50 left this month after $50.00 of bills',
  'what can i spend': '$677.50 left this month after $50.00 of bills',
  'how much is left for food': '$77.50 left for Food & Dining',
  'how much left for groceries?': 'No budget for Groceries',
  'can I afford 100?': 'Yes, it fits your budget',
  'can i afford a $1,000 tv': "Not within this month's budget",
  'how much did I spend on dentists': 'Nothing here about “dentists”',
  'when did I last see grandma?': 'Nothing here about “grandma”',
  // Entries stay entries.
  '47.50 groceries': null, 'netflix 15.99': null, 'coffee 4 yesterday': null, 'spent 20 on lunch': null, 'last minute gift 30': null, 'average joes 12': null, 'salary 3000': null, 'groceries': null,
  'paid rent 1200': null, 'biggest loser 5.99': null, 'total wine 32': null, 'what a burger 9.50': null,
};
for (const [q, want] of Object.entries(cases)) if (says(q) !== want) bad.push(`${q}: got ${says(q)}, want ${want}`);
assert.deepEqual(bad, []);
assert.equal(says('can I afford 20?', { ...data, plan: null }), 'Yes, $1727.50 is left of what came in this month'); assert.equal(says('can I afford 2000?', { ...data, plan: null }), 'That is more than what is left this month');
const less = { ...data, all: [...all, t('2027-03-17', -10, 'H-E-B', 2)] };   // a refund
assert.equal(says('groceries this month?', less), '$40.00 on Groceries this month'); assert.equal(says('how many times did i go to H-E-B this month', less), '1 time on H-E-B this month'); assert.equal(says('when did I last go to H-E-B?', less), 'Yesterday: $50.00 at H-E-B');
assert.match(Ask.answer(Ask.read('can i afford 1000', today, today), data).note, /\$677\.50 left after \$50\.00 of bills, so it is \$322\.50 too much/);
const more = { 'did i pay rent?': 'Yes, 03-01: $1200.00', 'have i paid uber': 'Not this month', 'did i buy milk yesterday': 'Yes, 03-16: $4.00', 'what did i buy yesterday': '2 things yesterday, $55.25', 'top categories': 'Housing: $1200.00 this month', 'where did my money go last month?': 'Housing: $1200.00 last month', 'am i overspending': '$677.50 left this month after $50.00 of bills', 'where does my money go': 'Housing: $1200.00 this month', 'am i overspending?': '$677.50 left this month after $50.00 of bills' };
assert.deepEqual(Object.entries(more).filter(([q, w]) => says(q) !== w).map(([q, w]) => `${q}: got ${says(q)}, want ${w}`), []);
assert.equal(says('can I afford 20?', { ...data, plan: null, all: data.all.filter((x) => x.type === 'expense') }), 'Set a monthly budget first');
console.log(`${Object.keys(cases).length} questions checked`);
