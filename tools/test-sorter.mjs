// node tools/test-sorter.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const S = createRequire(import.meta.url)('../sorter.js');
let n = 0; const test = (name, fn) => { fn(); n++; };
const NAMES = ['Food & Dining', 'Groceries', 'Transport', 'Housing', 'Healthcare', 'Entertainment', 'Shopping', 'Utilities', 'Education', 'Travel', 'Fitness', 'Personal Care', 'Subscriptions', 'Savings', 'Debt', 'Gifts', 'Miscellaneous', 'Income'];
const cats = NAMES.map((name, i) => ({ id: i + 1, name })), defaults = [['HEB', 2], ['Walmart', 7], ['Netflix', 13], ['Apple', 13], ['Shell', 3], ['Uber', 3], ['CVS', 5]].map(([merchantPattern, categoryId]) => ({ merchantPattern, categoryId }));
const ours = defaults.map((r) => ({ ...r, isActive: true })), rule = (merchantPattern, categoryId, isActive = true) => ({ merchantPattern, categoryId, isActive });
const go = (text, more = {}) => { const { rules = [], categories = cats, ...rest } = more; const id = S.pick({ text, vendor: text.replace(/[\d.$]+/g, '').trim(), rules: [...ours, ...rules], defaults, categories, ...rest }); return categories.find((c) => c.id === id)?.name; };

test('everyday words', () => {
  for (const [text, want] of Object.entries({
    '45 gas bill': 'Utilities', '40 gas': 'Transport', '30 business cards': 'Miscellaneous', '25 haircut': 'Personal Care', '15 dog food': 'Miscellaneous', '47.50 groceries': 'Groceries', '12 pizza': 'Food & Dining', '60 electric': 'Utilities',
    '1200 rent': 'Housing', '9 parking': 'Transport', '80 car rental': 'Travel', '18 uber': 'Transport', '22 uber eats': 'Food & Dining', '9 fast food': 'Food & Dining', '30 food': 'Groceries', '4 apples': 'Groceries', '10 apple': 'Subscriptions',
    '12 pineapple': 'Miscellaneous', '15.99 netflix': 'Subscriptions', '30 walmart groceries': 'Groceries', '30 walmart': 'Shopping', '20 heb': 'Groceries', '20 hebrew lessons': 'Miscellaneous', '14 coffee beans': 'Groceries', '4 coffee': 'Food & Dining',
    '20 phone case': 'Shopping', '70 phone': 'Utilities', '300 student loan': 'Debt', '25 gift card': 'Gifts', '35 gym membership': 'Fitness', '15 movie tickets': 'Entertainment', "8 McDonald's": 'Food & Dining', '20 training manual': 'Miscellaneous', '20 cvs': 'Healthcare',
  })) assert.equal(go(text), want, text);
});
test('your own rule beats every built-in word and shop', () => {
  assert.equal(go('15 dog food', { rules: [rule('dog food', 7)] }), 'Shopping'); assert.equal(go('30 walmart', { rules: [rule('walmart', 2)] }), 'Groceries'); assert.equal(go('30 pizza', { rules: [rule('/pizza|pasta/i', 16)] }), 'Gifts');
  assert.equal(go('30 pizza', { rules: [rule('pizza', 16, false)] }), 'Food & Dining', 'switched off'); assert.equal(go('30 pizza', { rules: [rule('pizza', 99)] }), 'Food & Dining', 'its category is gone'); assert.equal(go('30 pizza', { rules: [rule('/(/', 5)] }), 'Food & Dining', 'a broken pattern');
  assert.equal(S.byRule([...ours, rule('walmart', 2)], 'WALMART #123', defaults), 2);
});
test('what you chose last time', () => {
  const t = (vendor, categoryId, date, more) => ({ vendor, categoryId, date, type: 'expense', ...more });
  assert.equal(go('25 haircut', { past: [t('Haircut', 5, '2026-12-01', { catBy: 'you' })] }), 'Healthcare'); assert.equal(go('25 haircut', { past: [t('Haircut', 5, '2026-12-01'), t('haircut', 16, '2026-12-05', { catBy: 'you' })] }), 'Gifts', 'the latest');
  assert.equal(go('25 haircut', { past: [t('Haircut', 17, '2026-12-01')] }), 'Personal Care', 'an old wrong guess'); assert.equal(go('25 haircut', { past: [t('Haircut', 17, '2026-12-01', { catBy: 'you' })] }), 'Miscellaneous', 'chosen on purpose');
  assert.equal(go('25 haircut', { past: [t('Haircut', 3, '2026-12-09', { catBy: 'guess' }), t('Haircut', 5, '2026-12-01', { catBy: 'you' })] }), 'Healthcare', 'a guess does not undo a choice'); assert.equal(go('25 haircut', { past: [t('Haircut', 5, '2026-12-01', { receiptId: 'r' })] }), 'Personal Care');
  assert.equal(go('25 haircut', { past: [t('Haircut', 5, '2026-12-01', { catBy: 'you' })], rules: [rule('haircut', 16)] }), 'Gifts', 'a rule comes first');
});
test('your own categories by name', () => {
  const categories = [...cats, { id: 30, name: 'Pets', isCustom: true }, { id: 31, name: 'Car stuff', isCustom: true }, { id: 32, name: 'Баня', isCustom: true }];
  assert.equal(go('15 pet food', { categories }), 'Pets'); assert.equal(go('60 car wash', { categories }), 'Car stuff'); assert.equal(go('10 баня', { categories }), 'Баня'); assert.equal(go('60 pet', {}), 'Miscellaneous'); assert.equal(go('12 stuff', { categories }), 'Miscellaneous');
  assert.equal(go('12 pizza', { categories: cats.filter((c) => c.id !== 1) }), 'Miscellaneous', 'a removed category is never used');
});
test('income', () => { assert.equal(go('2100 paycheck', { type: 'income' }), 'Income'); assert.equal(go('200 gift income', { type: 'income' }), 'Income'); });
test('nothing to go on', () => { assert.equal(go('12'), 'Miscellaneous'); assert.equal(go('12 zzz'), 'Miscellaneous'); });
console.log(`${n} checks passed`);
