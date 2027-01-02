import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const U = createRequire(import.meta.url)('../undo.js');
const op = (store, key, before, after) => ({ store, key, before, after }), t = (x = {}) => ({ id: 1, vendor: 'Lunch', amount: 12, categoryId: 1, ...x }), g = (name, ...a) => ({ id: name, name, contributions: a.map((amount) => ({ amount })) });
// The time of a change and a device's own name for it say nothing about what it is.
assert(U.same(t({ updatedAt: 'a', uid: 'x' }), t({ updatedAt: 'b' }))); assert(!U.same(t(), t({ amount: 13 }))); assert(U.same({ a: 1, b: [{ c: 1, d: 2 }] }, { b: [{ d: 2, c: 1 }], a: 1 })); assert(U.same(undefined, null));
// Two changes to one record are one, and a change that came back is none.
const ops = U.add(U.add([], op('goals', 1, g('A'), g('A', 5))), op('goals', 1, g('A', 5), g('A', 5, 6)));
assert.equal(ops.length, 1); assert.equal(ops[0].after.contributions.length, 2); assert.equal(U.add(ops, op('goals', 1, g('A', 5, 6), g('A'))).length, 0); assert.equal(U.add([], op('goals', 1, g('A'), g('A'))).length, 0);
const a = { ops: [op('transactions', 1, null, t())] }, b = { ops: [op('transactions', 1, t({ updatedAt: 'z' }), null)] }, c = { ops: [op('transactions', 1, t(), t({ amount: 15 }))] };
assert(U.inverse(b, a)); assert(!U.inverse(c, a)); assert.deepEqual(U.over([a, c], a), [c]); assert.deepEqual(U.over([a, { ...c, off: 1 }], a), []);
const say = (...o) => U.say(o, { money: (n) => `$${n}`, cat: (id) => ({ 1: 'Food', 2: 'Groceries' })[id] });
const T = 'transactions';
assert.deepEqual([
  say(op(T, 1, null, t())), say(op(T, 1, t({ vendor: '' }), null)), say(op(T, 1, t(), t({ amount: 15 }))), say(op(T, 1, t(), t({ categoryId: 2 }))), say(op(T, 1, t(), t({ vendor: 'Brunch' }))), say(op(T, 1, t(), t({ notes: 'x' }))), say(...[1, 2, 3, 4].map((i) => op(T, i, null, t({ id: i })))),
  say(op('goals', 1, g('Trip', 5), g('Trip', 5, 50))), say(op('goals', 1, g('Trip', 5), g('Trip', 5, -3))), say(op('goals', 1, g('Trip', 5, 7), g('Trip', 5))), say(op('goals', 1, g('Bank'), g('Bank', -20)), op('goals', 2, g('Trip'), g('Trip', 20))), say(op('goals', 1, g('Trip'), null), op('goals', 2, g('Bank'), g('Bank', 9))), say(op('goals', 1, null, g('Trip', 9))),
  say(op('budgets', 1, null, { categoryId: 2, amount: 400 })), say(op('budgets', 1, { categoryId: null, amount: 400 }, null)), say(op('categories', 30, { name: 'Pets' }, null), op(T, 1, t(), t({ categoryId: 17 }))), say(op('settings', 'owed', null, { value: [] })), say(op('rules', 1, null, { merchantPattern: 'Shell' })),
], ['Added Lunch, $12', 'Deleted Food, $12', 'Changed Lunch from $12 to $15', 'Moved Lunch to Groceries', 'Renamed Lunch to Brunch', 'Changed Lunch, $12', 'Added 4 entries',
  'Put $50 in Trip', 'Took $3 out of Trip', 'Took a move off Trip', 'Moved $20 from Bank to Trip', 'Deleted Trip from savings', 'Added Trip to savings',
  'Groceries budget set to $400', 'Monthly budget removed', 'Deleted the category Pets', 'Changed who owes who', 'Added the rule for Shell']);
console.log('ok undo: steps, what they are called, and what takes them back');
