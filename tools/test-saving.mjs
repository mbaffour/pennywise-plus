import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const Sorter = createRequire(import.meta.url)('../sorter.js');
const pots = ['Bank savings', 'Emergency fund', 'Car'];
const say = (text, list = pots) => { const s = Sorter.saving(text, list); return !s ? '' : s.start ? `start ${s.amount} ${s.name}` : `${s.way > 0 ? 'in' : 'out'} ${s.amount} ${s.pot ?? '?'}${s.note ? ` (${s.note})` : ''}`; };
const cases = {
  'put 100 in bank savings': 'in 100 Bank savings', 'added $1,250.50 to my emergency fund': 'in 1250.5 Emergency fund', 'put 2k in emergency': 'in 2000 Emergency fund', 'took 50 from emergency fund for car repair': 'out 50 Emergency fund (car repair)', 'withdrew 200 out of savings': 'out 200 ?',
  '100 to savings': 'in 100 ?', 'saved 100': 'in 100 ?', 'savings 100': 'in 100 ?', '100 savings': 'in 100 ?', 'moved 40 from car': 'out 40 Car', 'i have 5000 in savings': 'start 5000 Savings', 'have 300 in my vacation fund': 'start 300 Vacation fund',
  // Not savings.
  'put 40 gas in car': '', 'took 20 from mom': '', 'saved 5 on groceries': '', '47.50 groceries': '', 'put 50 in vacation': '', 'car 200': '', 'spent 50 from savings': '', 'used 20 for lunch': '', 'savings account fee 5': '', 'sent 50 to mom': '', 'have 3 pizzas 20': '', '20 from mom': '', 'got 50 in tips': '',
};
assert.deepEqual(Object.entries(cases).filter(([t, w]) => say(t) !== w).map(([t, w]) => `${t}: got "${say(t)}", want "${w}"`), []);
assert.equal(say('save 20', ['Savings', 'Trip']), 'in 20 Savings');
assert.deepEqual(['put 200 in emergency fund', 'take 50 from vacation savings', 'put 100 in index fund', 'put 40 gas in car'].map((t) => Sorter.saving(t, [])?.fresh ?? null), ['Emergency fund', 'Vacation savings', null, null]);
console.log(`ok ${Object.keys(cases).length} sentences about savings`);
