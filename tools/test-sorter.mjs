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
test('the amount, the day and the direction', () => {
  const T = '2026-12-30'; // a Wednesday
  const bad = [], says = (text) => { const r = S.read(text, T); return r ? [r.refund ? 'back' : r.type === 'income' ? 'in' : 'out', r.amount, r.rest || '-', r.date?.slice(5), r.pay, r.tags[0] && `#${r.tags[0]}`].filter(Boolean).join(' ') : 'none'; };
  for (const [text, want] of Object.entries({
    '47.50 groceries': 'out 47.5 groceries', '2 pizzas 24': 'out 24 2 pizzas', '24 2 pizzas': 'out 24 2 pizzas', 'lunch with 3 friends 45': 'out 45 lunch with 3 friends', '45 lunch with 3 friends': 'out 45 lunch with 3 friends', '7 eleven 12.50': 'out 12.5 7 eleven', '12.50 7 eleven': 'out 12.5 7 eleven', 'iphone 15 case 20': 'out 20 iphone 15 case',
    '20% tip 5': 'out 5 20% tip', '3x coffee 12': 'out 12 3x coffee', '$1,200 rent': 'out 1200 rent', '1,200.50 rent': 'out 1200.5 rent', '£12 lunch': 'out 12 lunch', '12 dollars lunch': 'out 12 lunch', '20$ lunch for 2': 'out 20 lunch for 2', 'lunch 12.': 'out 12 lunch', '-20 lunch': 'out 20 lunch', '1200': 'out 1200 -', 'lunch': 'none', '0 lunch': 'none', '.99 app': 'out 0.99 app',
    'spent 40 on gas': 'out 40 gas', 'paid mom 50': 'out 50 mom', 'uber 18 cash': 'out 18 uber cash', 'shirt size 12 30': 'out 30 shirt size 12', '401k 200': 'out 200 401k', 'credit card payment 200': 'out 200 credit card payment', 'laptop 1.2k': 'out 1200 laptop', '10k race 40': 'out 40 10k race', 'lunch 12 #work': 'out 12 lunch #work',
    'gas 40 yesterday': 'out 40 gas 12-29', 'yesterday lunch 12': 'out 12 lunch 12-29', '12/28 groceries 60': 'out 60 groceries 12-28', 'groceries 60 on 12/28': 'out 60 groceries 12-28', 'dec 24 gifts 80': 'out 80 gifts 12-24', 'gifts 80 24 dec': 'out 80 gifts 12-24', 'jan 5 gym 30': 'out 30 gym 01-05', 'gas 40 monday': 'out 40 gas 12-28', '40 gas on monday': 'out 40 gas 12-28', 'gas 40 last wednesday': 'out 40 gas 12-23', 'monday gas 40': 'out 40 gas 12-28', '30 ruby tuesday': 'out 30 ruby tuesday', '1/2 chicken 8': 'out 8 1/2 chicken', 'may 30': 'out 30 may', '13/45 lunch 9': 'out 9 13/45 lunch',
    'got paid 2100': 'in 2100 paycheck', 'i got paid 500 for tutoring': 'in 500 tutoring', '20 from mom': 'in 20 from mom', 'mom sent me 50': 'in 50 from mom', 'got 50 from dad': 'in 50 from dad', 'made 80 babysitting': 'in 80 babysitting', 'stipend 1500': 'in 1500 stipend', '40 shoes from target': 'out 40 shoes from target', 'paid mom 20': 'out 20 mom', 'lunch with dad 15': 'out 15 lunch with dad', '20 refund': 'back 20 refund', 'refund 20 amazon': 'back 20 amazon', 'amazon refund 20.50': 'back 20.5 amazon', 'refund from target 12': 'back 12 target', 'returned shoes 40 yesterday': 'back 40 shoes 12-29', 'return flight 120': 'out 120 return flight', 'returned check fee 30': 'out 30 returned check fee', 'sold bike 150': 'in 150 sold bike', '5k bonus': 'in 5000 bonus', '+50 from mom': 'in 50 from mom', 'income tax 300': 'out 300 income tax', 'tax refund 800': 'in 800 tax refund',
  })) if (says(text) !== want) bad.push(`${text}: got ${says(text)}, want ${want}`);
  assert.deepEqual(bad, []); assert.equal(S.read('jan 5 gym 30', T).date, '2026-01-05'); assert.equal(S.read('12/31 lunch 9', T).date, '2025-12-31');
});
console.log(`${n} checks passed`);
