import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const O = createRequire(import.meta.url)('../owed.js');
const rows = [{ id: 'a', who: 'Sam', amount: 50, date: '2027-01-02' }, { id: 'b', who: 'sam', amount: -10, date: '2027-01-05' }, { id: 'c', who: 'Ama', amount: -15, date: '2027-01-03' }, { id: 'd', who: 'Kofi', amount: 5, date: '2027-01-01' }, { id: 'e', who: 'Kofi', amount: -5, date: '2027-01-02' }, null, { who: '', amount: 3 }];
assert.deepEqual(O.people(rows).map((p) => [p.who, p.amount]), [['Sam', 40], ['Ama', -15]]); assert.deepEqual(O.totals(O.people(rows)), { in: 40, out: 15 });
const said = (t) => { const r = O.read(t, rows); return !r ? '' : r.ask ? `ask ${r.who}`.trim() : r.add !== undefined ? `${r.add} ${r.who}${r.note ? ` (${r.note})` : ''}` : `back ${r.who} ${r.back ?? 'all'}`; };
const cases = {
  'sam owes me 20': '20 Sam', 'Kwame owes me $12.50 for lunch': '12.5 Kwame (lunch)', 'my brother owes me 1,000': '1000 Brother', 'lent mary jane 50': '50 Mary Jane', 'i lent 30 to kojo for gas': '30 Kojo (gas)', 'i owe ama 15': '-15 Ama', 'owe the landlord 200 for rent': '-200 Landlord (rent)', 'borrowed 40 from dad': '-40 Dad',
  'sam paid me back': 'back Sam all', 'sam paid me back 20': 'back Sam 20', 'sam paid me 20': 'back Sam 20', 'got 20 back from sam': 'back Sam 20', 'sam paid 20': 'back Sam 20', 'paid ama back': 'back Ama all', 'paid ama 15': 'back Ama 15', 'gave 5 to ama': 'back Ama 5', 'settled up with ama': 'back Ama all', 'sam and i are even': 'back Sam all',
  'who owes me': 'ask', 'what do i owe?': 'ask', 'how much does sam owe me': 'ask Sam', 'how much do i owe ama?': 'ask Ama',
  // Anyone not on the list, and everything else, is an ordinary entry.
  'mom paid me 20': '', 'paid plumber 80': '', 'paid sam 20': '', 'ama paid me 20': '', 'kofi paid me back 5': '', 'got 20 from mom': '', 'lunch 12': '', 'i owe 20': '', 'paid rent 900': '', 'who owes me 20': '', 'gave mom 50': '',
};
assert.deepEqual(Object.entries(cases).filter(([t, w]) => said(t) !== w).map(([t, w]) => `${t}: got "${said(t)}", want "${w}"`), []);
assert.deepEqual(O.settle(rows, 'sam', null), { who: 'Sam', amount: -40 }); assert.deepEqual(O.settle(rows, 'Ama', 5), { who: 'Ama', amount: 5 }); assert.equal(O.settle(rows, 'Kofi', null), null);
console.log(`ok ${Object.keys(cases).length} ways to say who owes what`);
