// The facts behind the headlines and the month story:  node tools/test-fun.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../fun.js');
const t = (date, amount, vendor = '', categoryId = 1, type = 'expense') => ({ date, amount, vendor, categoryId, type });
let n = 0; const ok = (what, fn) => { fn(); n++; console.log('ok', what); };

ok('one visit is not a regular', () => assert.equal(F.regular([t('2026-12-01', 5, 'HEB')]), null));
ok('spelling in another case is the same place', () => assert.deepEqual(F.regular([t('2026-12-01', 5, 'HEB'), t('2026-12-02', 7, 'heb '), t('2026-12-02', 90, 'Shell')]), { name: 'HEB', times: 2, total: 12 }));
ok('income is never a regular or a biggest buy', () => { const l = [t('2026-12-01', 900, 'Payroll', 1, 'income'), t('2026-12-08', 900, 'Payroll', 1, 'income'), t('2026-12-02', 4, 'Shell')]; assert.equal(F.regular(l), null); assert.equal(F.biggest(l).vendor, 'Shell'); });
ok('a weekday needs three weeks', () => assert.equal(F.weekday([t('2026-12-04', 50)], '2026-12-01', '2026-12-14'), null));
ok('a weekday that stands out is named', () => { const l = []; for (let d = '2026-11-01'; d <= '2026-11-28'; d = F.add(d, 1)) l.push(t(d, F.day(d).getDay() === 5 ? 40 : 10)); const w = F.weekday(l, '2026-11-01', '2026-11-28'); assert.equal(w.name, 'Friday'); assert.equal(w.avg, 40); assert.equal(w.rest, 10); });
ok('an even week names no day', () => { const l = []; for (let d = '2026-11-01'; d <= '2026-11-28'; d = F.add(d, 1)) l.push(t(d, 10)); assert.equal(F.weekday(l, '2026-11-01', '2026-11-28'), null); });
ok('rent does not make its weekday the big spending day', () => { const l = [{ ...t('2026-11-06', 900), recurring: true }]; for (let d = '2026-11-01'; d <= '2026-11-28'; d = F.add(d, 1)) l.push(t(d, 10)); assert.equal(F.weekday(l, '2026-11-01', '2026-11-28'), null); });
ok('day sums hold over a clock change', () => assert.equal(F.days('2026-03-01', '2026-03-31'), 31));
ok('the biggest fall is found, also when a category stops', () => assert.deepEqual(F.drop([t('2026-12-01', 50, '', 1)], [t('2026-11-01', 60, '', 1), t('2026-11-02', 30, '', 2)]), { id: 2, less: 30 }));
ok('no fall, no claim', () => assert.equal(F.drop([t('2026-12-01', 50)], [t('2026-11-01', 20)]), null));
console.log(`\n${n} checks passed`);
