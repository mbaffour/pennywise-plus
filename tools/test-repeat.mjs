// node tools/test-repeat.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const R = createRequire(import.meta.url)('../repeat.js');
let n = 0; const test = (name, fn) => { fn(); n++; };
const t = (date, more = {}) => ({ date, vendor: 'Rent', type: 'expense', amount: 1200, categoryId: 4, recurring: true, recurringInterval: 'monthly', seriesId: 'r', ...more });
const days = (all, today, state) => R.due(all, today, state).add.map((a) => a.date).join();

test('each kind comes round on its own day', () => {
  assert.equal(days([t('2027-01-05')], '2027-02-04'), ''); assert.equal(days([t('2027-01-05')], '2027-02-05'), '2027-02-05'); assert.equal(days([t('2027-01-05')], '2027-02-20'), '2027-02-05', 'its day, not the day the app was opened');
  assert.equal(days([t('2027-01-01', { recurringInterval: 'weekly' })], '2027-01-15'), '2027-01-08,2027-01-15'); assert.equal(days([t('2027-01-01', { recurringInterval: 'biweekly' })], '2027-01-30'), '2027-01-15,2027-01-29');
  assert.equal(days([t('2026-03-01', { recurringInterval: 'yearly' })], '2027-03-01'), '2027-03-01'); assert.equal(days([t('2028-02-29', { recurringInterval: 'yearly' })], '2029-03-01'), '2029-02-28');
});
test('the 31st, and clocks that change', () => {
  assert.equal(days([t('2027-01-31')], '2027-05-31'), '2027-02-28,2027-03-31,2027-04-30,2027-05-31');
  assert.equal(days([t('2027-01-31'), t('2027-02-28')], '2027-03-31', { r: { last: '2027-02-28' } }), '2027-03-31'); assert.equal(days([t('2027-02-28')], '2027-03-31'), '2027-03-28');
  assert.equal(days([t('2027-03-10', { recurringInterval: 'weekly' })], '2027-03-31'), '2027-03-17,2027-03-24,2027-03-31');
});
test('once, however often the app is opened', () => {
  const all = [t('2027-01-05')], first = R.due(all, '2027-02-06'); assert.deepEqual(first.state, { r: { last: '2027-02-05' } });
  all.push(t('2027-02-05')); assert.equal(days(all, '2027-02-06', first.state), '');
});
test('a deleted copy is skipped, and the next one comes', () => { assert.equal(days([t('2027-01-05')], '2027-02-10', { r: { last: '2027-02-05' } }), ''); assert.equal(days([t('2027-01-05')], '2027-03-05', { r: { last: '2027-02-05' } }), '2027-03-05'); });
test('stopped is stopped, whichever entries remain', () => { assert.equal(days([t('2027-01-05'), t('2027-02-05', { recurring: false })], '2027-04-05', { r: { last: '2027-02-05', stopped: true } }), ''); });
test('the latest price is the one that goes on', () => { assert.equal(R.due([t('2027-01-05'), t('2027-02-05', { amount: 1250 })], '2027-03-05').add[0].from.amount, 1250); });
test('typed in by hand is not added again', () => { assert.equal(days([t('2027-01-05'), t('2027-02-03', { recurring: false, seriesId: undefined })], '2027-02-06'), ''); assert.equal(days([t('2027-01-05'), t('2027-02-03', { recurring: false, seriesId: undefined, amount: 9 })], '2027-02-06'), '2027-02-05'); });
test('entries from before series are sorted into bills', () => {
  const old = (date, more) => t(date, { seriesId: undefined, ...more }), sizes = (all) => R.unnamed(all).map((l) => l.length).sort().join();
  assert.equal(sizes([old('2026-11-05'), old('2026-12-05', { amount: 1250 })]), '2', 'a new price is the same bill');
  assert.equal(sizes([old('2026-11-05', { vendor: 'Apple', amount: 3 }), old('2026-11-09', { vendor: 'Apple', amount: 10 }), old('2026-12-05', { vendor: 'Apple', amount: 3 })]), '1,2');
  assert.equal(sizes([old('2026-12-05'), old('2026-12-05', { vendor: 'Gym' }), t('2026-12-01')]), '1,1');
});
test('an old entry goes on from this month, without inventing the months between', () => {
  const go = (date, every, today) => days([t(date, { recurringInterval: every })], today, { r: { last: R.before(date, every, `${today.slice(0, 7)}-01`) } });
  assert.equal(go('2026-09-05', 'monthly', '2027-01-10'), '2027-01-05'); assert.equal(go('2026-08-31', 'monthly', '2027-02-28'), '2027-02-28'); assert.equal(go('2026-12-29', 'weekly', '2027-01-13'), '2027-01-05,2027-01-12'); assert.equal(go('2027-01-05', 'monthly', '2027-01-10'), '');
});
test('what is coming up', () => {
  const list = R.upcoming([t('2027-01-05'), t('2027-01-06', { vendor: 'Gym', amount: 10, recurringInterval: 'weekly', seriesId: 'g' }), t('2027-01-20', { vendor: 'Trip', recurring: false, seriesId: undefined, amount: 90 })], '2027-01-08', 30);
  assert.equal(list.map((x) => `${x.entry.vendor} ${x.date.slice(5)}`).join(), 'Gym 01-13,Trip 01-20,Gym 01-20,Gym 01-27,Gym 02-03,Rent 02-05');
});
console.log(`${n} checks passed`);
