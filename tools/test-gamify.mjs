// Checks for gamify.js — run with `node tools/test-gamify.mjs`. No dependencies.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const G = require('../gamify.js');
const { addDays } = G._util;

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const tx = (createdDay, over = {}) => ({ date: createdDay, createdAt: `${createdDay}T15:00:00`, amount: 10, type: 'expense', categoryId: 2, ...over });
const snap = (over = {}) => ({ transactions: [], goals: [], budgets: [], rules: [], defaultRulePatterns: ['HEB'], checkins: [], weeklyGoal: 3, today: '2026-12-23', ...over });

test('empty data is level 1 with nothing earned', () => {
  const r = G.compute(snap());
  assert.equal(r.xp, 0); assert.equal(r.level, 1); assert.equal(r.rank.name, 'Penny');
  assert.equal(r.daily.current, 0); assert.equal(r.quests.length, 3); assert.equal(r.hasActivity, false);
});

test('level curve: 60·(L−1)²', () => {
  assert.equal(G.levelFor(0).level, 1); assert.equal(G.levelFor(59).level, 1);
  assert.equal(G.levelFor(60).level, 2); assert.equal(G.levelFor(240).level, 3);
  assert.equal(G.rankFor(5).name, 'Nickel'); assert.equal(G.rankFor(60).name, 'Platinum');
});

test('per-day caps: 100 entries in one day earn what 15 do', () => {
  const a = G.compute(snap({ transactions: Array.from({ length: 15 }, () => tx('2026-12-22')) }));
  const b = G.compute(snap({ transactions: Array.from({ length: 100 }, () => tx('2026-12-22')) }));
  assert.equal(a.ledger.daily, b.ledger.daily);
  assert.equal(a.ledger.daily, 15 * 5 + 10);
});

test('XP never depends on amounts', () => {
  const small = G.compute(snap({ transactions: [tx('2026-12-20', { type: 'income', amount: 5 })] }));
  const big = G.compute(snap({ transactions: [tx('2026-12-20', { type: 'income', amount: 500000 })] }));
  assert.equal(small.xp, big.xp);
});

test('daily streak counts consecutive days, today pending never breaks it', () => {
  const t = [];
  for (let i = 1; i <= 5; i++) t.push(tx(addDays('2026-12-23', -i)));
  const r = G.compute(snap({ transactions: t }));
  assert.equal(r.daily.current, 5); assert.equal(r.todayDone, false);
});

test('a freeze covers one missed day after 7 in a row', () => {
  const t = [];
  for (let i = 3; i <= 9; i++) t.push(tx(addDays('2026-12-23', -i)));   // 7 days
  t.push(tx(addDays('2026-12-23', -1)));                                  // gap at -2
  const r = G.compute(snap({ transactions: t }));
  assert.equal(r.daily.frozen.length, 1); assert.equal(r.daily.current, 8);
});

test('a "nothing to log" check-in keeps the day lit', () => {
  const r = G.compute(snap({ checkins: ['2026-12-23'] }));
  assert.equal(r.todayDone, true); assert.equal(r.daily.current, 1); assert.equal(r.checkedInToday, true);
});

test('under budget only counts for a finished, tracked month', () => {
  const budgets = [{ yearMonth: '2026-11', categoryId: null, amount: 1000 }];
  const tracked = Array.from({ length: 8 }, (_, i) => tx(`2026-11-${String(i + 1).padStart(2, '0')}`));
  const untracked = [tx('2026-11-02')];
  const a = G.compute(snap({ budgets, transactions: tracked }));
  const b = G.compute(snap({ budgets, transactions: untracked }));
  assert.equal(a.totals.under, 1); assert.equal(b.totals.under, 0);
  const c = G.compute(snap({ budgets: [{ yearMonth: '2026-12', categoryId: null, amount: 1000 }], transactions: tracked }));
  assert.equal(c.totals.under, 0, 'December is not finished on Dec 23');
});

test('goal contributions and a reached goal', () => {
  const goals = [{ createdAt: '2026-12-01T10:00:00', targetAmount: 100, currentAmount: 100,
                   contributions: [{ date: '2026-12-01', amount: 50 }, { date: '2026-12-05', amount: 50 }] }];
  const r = G.compute(snap({ goals }));
  assert.equal(r.totals.saver, 2); assert.equal(r.totals.goals, 1);
  assert.ok(r.badges.find((b) => b.id === 'goals').tier >= 1);
});

test('default rules are not counted as rules you wrote', () => {
  const rules = [{ merchantPattern: 'HEB', createdAt: '2026-12-01T00:00:00' }, { merchantPattern: 'Costco', createdAt: '2026-12-02T00:00:00' }];
  assert.equal(G.compute(snap({ rules })).totals.rules, 1);
});

test('quests are stable for a week and one per slot', () => {
  const a = G.questsFor('2026-12-21'), b = G.questsFor('2026-12-21');
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((id) => G.QUESTS[id].slot), ['habit', 'plan', 'bonus']);
});

test('no-spend quest needs logging, so not logging cannot win it', () => {
  const id = 'nospend';
  const q = G.QUESTS[id];
  assert.equal(q.test({ logDays: 0, noSpend: 7 }), false);
  assert.equal(q.test({ logDays: 3, noSpend: 2 }), true);
});

test('titles: ranks and silver+ tiers', () => {
  assert.equal(G.titleFor('rank:0'), 'Penny');
  assert.equal(G.titleFor('badge:saver:4'), 'Vault Builder');
  assert.equal(G.titleFor('badge:saver:1'), null);
  assert.equal(G.titleFor('<script>'), null);
});

test('flame stages follow the current streak', () => {
  assert.deepEqual([0, 6, 7, 29, 30, 99, 100].map((n) => G.flameFor(n).id), ['kindled', 'kindled', 'roaring', 'roaring', 'blue', 'blue', 'eternal']);
  assert.equal(G.flameFor(100).next, null);
});

test('closest reward is the one with the most progress, and names its title', () => {
  const r = G.compute(snap({ transactions: Array.from({ length: 95 }, () => tx('2026-12-20')) }));
  assert.equal(r.nextUp.name, 'Silver Bookkeeper');
  assert.equal(r.nextUp.left, 5);
  assert.equal(r.nextUp.title, 'Record Keeper');
});

test('a realistic month lands in the expected levels', () => {
  const t = [];
  for (let i = 1; i <= 28; i++) {
    const day = addDays('2026-12-23', -i);
    for (let j = 0; j < 4; j++) t.push(tx(day, { needsWants: j % 2 ? 'needs' : 'wants' }));
  }
  const r = G.compute(snap({ transactions: t, budgets: [{ yearMonth: '2026-12', categoryId: null, amount: 3000 }] }));
  assert.ok(r.level >= 5 && r.level <= 10, `level ${r.level} (xp ${r.xp})`);
  console.log('   four weeks of steady logging →', r.xp, 'XP, level', r.level, r.rank.name, '· streak', r.daily.current);
});

console.log(`\n${n} checks passed`);
