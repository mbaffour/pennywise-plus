// Money challenges, bingo and the move of the day:  node tools/test-challenge.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const C = createRequire(import.meta.url)('../challenge.js'), G = createRequire(import.meta.url)('../gamify.js');
let n = 0; const ok = (what, fn) => { fn(); n++; console.log('ok', what); };
const T = '2026-12-16', back = (k) => C.add(T, -k);      // a Wednesday
const t = (date, amount = 10, more = {}) => ({ date, createdAt: `${date}T12:00:00`, amount, type: 'expense', categoryId: 2, ...more });
const f = (transactions = [], more = {}) => C.facts({ transactions, goals: [], checkins: [], today: T, ...more });
const run = (key, start, marks = [], more = {}) => ({ id: `${key}:${start}:a`, key, start, marks, ...more });
const cats = Array.from({ length: 18 }, (_, i) => ({ id: i + 1 }));
const icons = readFileSync(new URL('../icons.js', import.meta.url), 'utf8').match(/ICON_NAMES = (\[.*?\]);/)[1];

ok('the lists are sound', () => {
  assert.ok(C.IDEAS.length >= 50, C.IDEAS.length);
  for (const k of ['key', 'title']) assert.equal(new Set(C.IDEAS.map(i => i[k])).size, C.IDEAS.length);
  for (const i of C.IDEAS) {
    assert.ok(C.GROUPS.includes(i.group), i.key); assert.ok(JSON.parse(icons).includes(i.icon), `${i.icon} in ${i.key}`); assert.ok(i.goal > 0 && /[.”]$/.test(i.text), i.key); assert.ok(C.worth(i) >= 40 && C.worth(i) <= 300);
    if (i.list && i.list.length < 12) assert.equal(new Set(i.list).size, i.list.length); if (i.cells) { assert.equal(new Set(i.cells).size, 16); assert.ok(i.cells.every(c => c.length <= 26), i.key); }
  }
  assert.equal(new Set(C.MOVES).size, C.MOVES.length); assert.equal(C.MOVES.length % 2, 0);
});
ok('the sums in the texts are right', () => { for (const i of C.IDEAS) { const said = i.text.match(/adds up to \{(\d+)\}/); if (said) assert.equal(i.list.reduce((s, x) => s + Number(x.match(/\{(\d+)\}/)[1]), 0), Number(said[1]), i.key); } });
ok('amounts are written in the person’s own money', () => assert.equal(C.money('Put {5} aside', v => `€${v}`), 'Put €5 aside'));
ok('one tick a day, and gaps cost nothing', () => { const s = C.state(run('subs5', back(9), [back(9), back(4)]), f()); assert.equal(s.value, 2); assert.equal(s.today, false); assert.equal(s.task, s.idea.list[2]); });
ok('one ticked today shows what today was, and the last finishes it', () => { const s = C.state(run('subs5', back(1), [back(1), T]), f()); assert.equal(s.task, s.idea.list[1]); assert.equal(C.state(run('bag3', back(2), [back(2), back(1), T]), f()).ready, true); });
ok('a weekly one counts weeks, Monday to Sunday', () => { const s = C.state(run('weeks52', back(20), [back(9), back(8), back(2), T]), f()); assert.equal(s.value, 2); assert.equal(s.today, true); assert.equal(s.task, 'Put {2} aside'); assert.equal(C.state(run('weeks52', back(20), [back(3)]), f()).today, false); });
ok('a quiet day needs a record, no buying, and to be over', () => {
  const r = run('quiet3', back(3));
  assert.equal(C.state(r, f()).value, 0);                                                     // silence is not saving
  assert.equal(C.state(r, f([], { checkins: [back(3), back(2), T] })).value, 2);              // today is not over
  assert.equal(C.state(r, f([t(back(3)), t(back(2), 900, { type: 'income' })])).value, 1);
  assert.equal(C.state(r, f([t(back(2), -5)])).value, 1);                                     // money back is not buying
});
ok('a bill that repeats is not buying, and says nothing about the day', () => { const rent = t(back(2), 900, { recurring: true }); assert.equal(C.state(run('quiet3', back(3)), f([rent])).value, 0); assert.equal(C.state(run('quiet3', back(3)), f([rent], { checkins: [back(2)] })).value, 1); });
ok('without one category, others are fine', () => { const s = C.state(run('eat5', back(3)), f([t(back(3)), t(back(2), 9, { categoryId: 1 }), t(back(1))])); assert.equal(s.value, 2); assert.equal(s.soFar, true); assert.equal(C.state(run('eat5', back(3)), f([t(T, 9, { categoryId: '1' })])).soFar, false); });
ok('an entry for another day counts where the money went', () => assert.equal(C.state(run('quiet3', back(3)), f([{ ...t(back(2)), createdAt: `${back(1)}T09:00:00` }])).value, 1));
ok('beating last week', () => {
  const r = run('beat7', back(7)), before = [t(back(10), 100)], now = [t(back(6), 30), t(back(4), 30), t(back(1), 20)];
  const won = C.state(r, f([...before, ...now])); assert.equal(won.limit, 90); assert.equal(won.ready, true); assert.equal(won.over, false); assert.equal(won.value, 7);
  const lost = C.state(r, f([...before, ...now, t(back(1), 20)])); assert.equal(lost.ready, false); assert.equal(lost.over, true);
  const silent = C.state(r, f([...before, now[0]])); assert.equal(silent.ready, false); assert.equal(silent.short, true);
  const going = C.state(run('beat7', back(2)), f([t(back(5), 100), t(back(1), 40)])); assert.equal(going.ready, false); assert.equal(going.over, false); assert.equal(going.left, 50); assert.equal(going.value, 2);
  assert.equal(C.state(run('beat7', back(7)), f([...before, ...now, t(T, 500)])).ready, true);      // today is after it
});
ok('deposits, records and tags', () => {
  const goals = [{ contributions: [{ date: back(2), amount: 5 }, { date: back(2), amount: 5 }, { date: T, amount: 1 }, { date: back(1), amount: -5 }] }];
  const s = C.state(run('drop5', back(3)), f([], { goals })); assert.equal(s.value, 2); assert.equal(s.today, true);
  assert.equal(C.state(run('log7', back(3)), f([t(back(9)), t(back(1)), t(back(1))], { checkins: [T] })).value, 2);
  assert.equal(C.state(run('tag20', back(3)), f(Array.from({ length: 25 }, () => t(back(1), 5, { needsWants: 'needs' })))).ready, true);
});
ok('bingo: any line wins, and every card is mixed anew', () => {
  const id = run('bingo-save', T).id, order = C.cardOrder(id); assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i)); assert.notDeepEqual(order, C.cardOrder('x'));
  const s = (places) => C.state(run('bingo-save', T, places.map(p => `${order[p]}@${T}`)), f());
  for (const line of [[0, 1, 2, 3], [2, 6, 10, 14], [0, 5, 10, 15], [3, 6, 9, 12]]) assert.equal(s(line).ready, true);
  assert.equal(s([0, 1, 2, 4, 5, 6]).ready, false); assert.equal(s([0, 1, 2]).value, 3);
});
ok('only what can be done is offered', () => {
  const keys = C.choices([run('bag3', T), run('cash4', back(9), [], { done: back(2) })], f(), cats.slice(1)).map(i => i.key);
  assert.ok(!keys.includes('bag3') && keys.includes('cash4') && !keys.includes('eat5') && keys.includes('shop10') && !keys.includes('beat7'));
  assert.ok(C.choices([], f([t(back(1)), t(back(3)), t(back(5))]), cats).some(i => i.key === 'beat7'));
});
ok('the picks are of different kinds and change by day', () => { const p = C.picked([], f(), cats); assert.equal(new Set(p.map(i => i.group)).size, 6); assert.notDeepEqual(p, C.picked([], { ...f(), today: back(1) }, cats)); });
ok('no move comes back before all have been', () => { const s = new Set(C.MOVES.map((_, i) => C.moveOn(C.add(T, i)))); assert.equal(s.size, C.MOVES.length); for (let i = 0; i < 40; i++) assert.notEqual(C.moveOn(C.add(T, i)), C.moveOn(C.add(T, i), true)); });
ok('three a week are paid, all are counted, and a move a day', () => {
  const runs = ['bag3', 'cash4', 'wait3', 'list3', 'ask5'].map((k, i) => run(k, back(20), [], { done: i < 4 ? back(1) : back(8) }));
  const e = C.earned([...runs, run('sell5', T)], { [T]: { done: true }, [back(1)]: { other: true } }); assert.equal(e.finished, 5); assert.equal(e.xp, 3 * 40 + 50 + 10);
  const d = G.compute({ today: T, challenges: e }); assert.equal(d.xp, e.xp); assert.equal(d.badges.find(b => b.id === 'challenges').tier, 2); assert.equal(G.compute({ today: T }).xp, 0);
});
ok('a no-spend day is one somebody knows about', () => {
  const q = (transactions, checkins = []) => C.quietDays({ transactions, checkins, goals: [], today: T }, back(30), T);
  assert.equal(q([]), 0);
  assert.equal(q([t(back(20)), t(back(5))]), 0);                                     // two weeks of silence
  assert.equal(q([t(back(9)), t(back(5))]), 3);                                      // a few days between two that are known
  assert.equal(q([t(back(9)), t(back(4))]), 0);
  assert.equal(q([t(back(2))]), 0); assert.equal(q([t(back(2))], [back(1), T]), 2); // checked in counts, today too
  assert.equal(q([t(back(2), 900, { recurring: true })], [back(2)]), 0);             // money did go out
  assert.equal(q([t(back(2), -20)]), 1);
});
ok('one from a newer version is left alone', () => assert.equal(C.state(run('later', T), f()), null));
console.log(`${n} checks passed`);
