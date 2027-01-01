'use strict';
// challenge.js   |   Money challenges, bingo cards and a small money move each day.
// The first half is pure and runs in Node (tools/test-challenge.mjs). The second half draws the page.
//
// A record holds only when it began and what was ticked. Anything the entries can answer is worked out
// from them, so nothing drifts. Challenges are about habits and small choices. None asks anyone to skip
// a bill, a meal or medicine, and none pays more for having or spending more.

const Challenge = (() => {
  const MOST = 5, MOVE_XP = 10, PAID_A_WEEK = 3, SIDE = 4;
  const GROUPS = ['Quick', 'Bingo', 'Spend less', 'Save up', 'Clean up', 'Food', 'Fun for free', 'Know your money'];

  // {5} in a text is an amount, written in the person's own currency.
  const climb = (n, words) => Array.from({ length: n }, (_, i) => words(i + 1));
  const day = (key, title, text, icon, group, goal, list) => ({ key, title, text, icon, group, goal: list ? list.length : goal, list });
  const week = (key, title, text, icon, group, goal, list) => ({ ...day(key, title, text, icon, group, goal, list), every: 'week' });
  const auto = (key, title, text, icon, group, goal, count, more = {}) => ({ key, title, text, icon, group, goal, count, ...more });
  const bingo = (key, title, text, icon, cells) => ({ key, title, text, icon, group: 'Bingo', goal: SIDE, cells });

  const IDEAS = [
    // Quick
    day('wait3', 'Sleep on it', 'Want something? Write it down and decide tomorrow.', 'moon', 'Quick', 3),
    day('cash4', 'Cash only', 'Pay for the small things with coins and notes.', 'banknote', 'Quick', 4),
    day('bag3', 'Bring your own', 'Carry your own bag, bottle or cup.', 'shopping-bag', 'Quick', 3),
    day('ask5', 'Ask once', 'Ask for a discount, a code or a better deal. “No” still counts.', 'circle-help', 'Quick', 5),
    day('hours5', 'Price it in hours', 'Before you buy, work out how many hours of work it costs.', 'hourglass', 'Quick', 5),
    day('list3', 'Stick to the list', 'Shop with a list and buy only what is on it.', 'list-checks', 'Quick', 3),

    // Spend less. Most of these the entries tick.
    auto('quiet3', 'Three quiet days', 'Three days with nothing bought.', 'sparkles', 'Spend less', 3, 'quiet'),
    auto('quiet7', 'A quiet week of days', 'Seven days with nothing bought, in any order.', 'sparkles', 'Spend less', 7, 'quiet'),
    auto('quiet15', 'Half a month of quiet', 'Fifteen days with nothing bought, however long it takes.', 'sparkles', 'Spend less', 15, 'quiet'),
    auto('eat5', 'Kitchen hero', 'Five days without spending on {cat}.', 'house', 'Spend less', 5, 'without', { cat: 1 }),
    auto('eat14', 'Kitchen legend', 'Fourteen days without spending on {cat}.', 'crown', 'Spend less', 14, 'without', { cat: 1 }),
    auto('shop10', 'Window shopper', 'Ten days without spending on {cat}.', 'shopping-bag', 'Spend less', 10, 'without', { cat: 7 }),
    auto('shop30', 'Enough already', 'Thirty days without spending on {cat}.', 'shield-check', 'Spend less', 30, 'without', { cat: 7 }),
    auto('fun7', 'Free fun', 'Seven days without spending on {cat}.', 'star', 'Spend less', 7, 'without', { cat: 6 }),
    auto('beat7', 'Beat last week', 'Spend a tenth less than in the seven days before.', 'trending-down', 'Spend less', 7, 'under', { share: 0.9 }),
    auto('beat14', 'Two lighter weeks', 'Spend a tenth less than in the fourteen days before.', 'trending-down', 'Spend less', 14, 'under', { share: 0.9 }),
    day('needs7', 'Need or want', 'Say “need” or “want” out loud before you pay.', 'tag', 'Spend less', 7),
    day('carts7', 'Leave the cart', 'Leave anything online in the cart for a day.', 'hourglass', 'Spend less', 7),

    // Save up
    week('weeks52', 'The 52-week climb', 'One more each week, for a whole year.', 'trending-up', 'Save up', 52, climb(52, (n) => `Put {${n}} aside`)),
    week('weeks12', 'Twelve-week climb', 'Five more each week. It adds up to {390}.', 'trending-up', 'Save up', 12, climb(12, (n) => `Put {${n * 5}} aside`)),
    day('climb14', 'Two-week climb', 'One more each day. It adds up to {105}.', 'coins', 'Save up', 14, climb(14, (n) => `Put {${n}} aside`)),
    day('climb30', 'Thirty-day climb', 'One more each day. It adds up to {465}.', 'coins', 'Save up', 30, climb(30, (n) => `Put {${n}} aside`)),
    day('jar10', 'Coin jar', 'Empty your pockets into a jar every evening.', 'piggy-bank', 'Save up', 10),
    day('round7', 'Round up', 'Round something you bought up, and save the difference.', 'circle-dollar-sign', 'Save up', 7),
    day('dice7', 'Roll to save', 'Roll a dice. Put that much aside.', 'coins', 'Save up', 7),
    auto('drop5', 'Five drops', 'Add money to a savings goal on five days. Any amount.', 'target', 'Save up', 5, 'deposit'),
    auto('drop12', 'Steady drip', 'Add money to a savings goal on twelve days. Any amount.', 'target', 'Save up', 12, 'deposit'),
    week('weekly8', 'Pay yourself first', 'Save something before you spend anything.', 'hand-coins', 'Save up', 8),

    // Clean up
    day('subs5', 'Subscription hunt', 'Five small steps to pay for only what you use.', 'repeat', 'Clean up', 5, ['List every subscription you pay for', 'Mark the ones you used this month', 'Cancel one', 'Look for a cheaper plan for another', 'Put the next renewal dates in your calendar']),
    day('fix7', 'Money spring clean', 'One small job a day.', 'sparkles', 'Clean up', 7, ['Find your latest bank fees', 'Check one bill for mistakes', 'Compare the price of one bill', 'Return something you do not use', 'Use up a gift card', 'Unsubscribe from five shops', 'Check what a friend still owes you, or you them']),
    day('sell5', 'Sell five things', 'Put up one thing for sale each day.', 'tag', 'Clean up', 5),
    day('bills4', 'Four phone calls', 'One call a day to ask for a better price.', 'bell', 'Clean up', 4, ['Your phone or internet', 'An insurance', 'A bank fee or card fee', 'A membership']),
    day('papers5', 'Paper chase', 'Get the papers in order, a little each day.', 'folder-open', 'Clean up', 5, ['Put them all in one pile', 'Throw out what you do not need', 'File what you do', 'Write down what is due and when', 'Take a photo of the important ones']),

    // Food
    day('pantry7', 'Eat the pantry', 'Cook something from what is already at home.', 'house', 'Food', 7),
    day('lunch5', 'Packed lunch', 'Bring your own lunch.', 'shopping-bag', 'Food', 5),
    day('coffee7', 'Home barista', 'Make your coffee or tea yourself.', 'zap', 'Food', 7),
    day('waste7', 'Nothing wasted', 'Eat or freeze it before it goes off.', 'snowflake', 'Food', 7),
    day('copy4', 'Copy the takeaway', 'Make your favourite order at home, four times.', 'copy', 'Food', 4),

    // Fun for free
    day('free7', 'Seven free things', 'One fun thing a day that costs nothing.', 'star', 'Fun for free', 7, ['Walk somewhere new', 'Borrow a book, a film or a game', 'Cook with someone', 'Visit a free museum, park or market', 'Play cards or a board game', 'Learn a song, a trick or a recipe', 'Call someone you miss']),
    day('swap4', 'Swap, do not buy', 'Borrow, lend or swap four things.', 'repeat', 'Fun for free', 4),
    week('date4', 'Cheap dates', 'An outing each week that costs next to nothing.', 'sun', 'Fun for free', 4),
    day('gifts5', 'Made, not bought', 'Five small gifts that cost only time.', 'gem', 'Fun for free', 5, ['Write a proper letter', 'Cook for someone', 'Send an old photo', 'Help with a job', 'Make something by hand']),

    // Know your money
    auto('log7', 'Seven days of records', 'Write down your money on seven days.', 'calendar-check', 'Know your money', 7, 'logged'),
    auto('log30', 'Thirty days of records', 'Write down your money on thirty days.', 'calendar-days', 'Know your money', 30, 'logged'),
    auto('tag20', 'Need or want, twenty times', 'Tag twenty entries as a need or a want.', 'tag', 'Know your money', 20, 'tagged'),
    day('guess5', 'Guess the total', 'Guess what you spent today, then check.', 'search', 'Know your money', 5),
    day('learn7', 'Money words', 'Learn one a day, well enough to explain it.', 'lightbulb', 'Know your money', 7, ['Compound interest', 'Inflation', 'Net and gross pay', 'An emergency fund', 'A credit score', 'An index fund', 'A sinking fund']),
    week('check4', 'Money date', 'Ten quiet minutes a week with your numbers and a good drink.', 'chart-line', 'Know your money', 4),

    // Bingo
    bingo('bingo-save', 'Thrifty bingo', 'Sixteen small wins. Four in a row wins.', 'coins', ['Used a coupon', 'Ate the leftovers', 'Walked instead', 'Brought my lunch', 'Returned something', 'Said “not today”', 'Bought used', 'Fixed it myself', 'Left the cart', 'Borrowed it', 'Used a gift card', 'Made the coffee', 'Put coins in a jar', 'Cancelled a trial', 'Found a cheaper one', 'Had a free evening']),
    bingo('bingo-home', 'Use it up bingo', 'For a fuller home and a fuller wallet. Four in a row wins.', 'house', ['Finished a bottle', 'Cooked from tins', 'Ate from the freezer', 'Mended clothes', 'Read a book I own', 'Wore the odd thing', 'Used a candle', 'Finished a jar', 'Played an old game', 'Used the good cups', 'Made soup', 'Reused a box', 'Wrapped with paper I had', 'Used a spice I forgot', 'Found it at home', 'Gave something away']),
    bingo('bingo-brave', 'Brave money bingo', 'Small courage about money. Four in a row wins.', 'zap', ['Checked my balance', 'Opened that letter', 'Asked for a discount', 'Called the bank', 'Asked about pay', 'Said it is too dear', 'Split a bill fairly', 'Asked for it back', 'Read the small print', 'Made a budget', 'Set a saving rule', 'Talked about money', 'Cancelled something', 'Compared two prices', 'Paid one off early', 'Asked a silly question']),
    bingo('bingo-free', 'Free weekend bingo', 'Plenty to do, nothing to pay. Four in a row wins.', 'sun', ['Watched the sunset', 'Had a picnic', 'Went to the library', 'Walked a new street', 'Called a friend', 'Had a film night', 'Played outside', 'Baked something', 'Took ten photos', 'Visited family', 'Did a puzzle', 'Sang along loudly', 'Tidied a drawer', 'Went to a market', 'Had a long bath', 'Slept in']),
  ];

  // One small thing for the day. Minutes, not money.
  const MOVES = [
    'Check your bank balance', 'Find one subscription you forgot', 'Put one coin in a jar', 'Unsubscribe from a shop’s emails', 'Look up the price of something you bought last year', 'Write down one thing you are glad you bought', 'Find a gift card and put it in your wallet', 'Plan tomorrow’s lunch', 'Delete one shopping app, even for a week',
    'Move the smallest amount you can into savings', 'Name your next savings goal', 'Ask someone for their best money tip', 'Check when your next bill is due', 'Look for a coupon before you buy', 'Write down the last thing you regret buying', 'Turn off a light nobody is using', 'Remove a saved card from a shop', 'Compare the price per kilo of two things',
    'Find something to sell', 'Read one page about money', 'Check one receipt line by line', 'Make a drink at home instead', 'Write a list before you shop', 'Count the coins in your home', 'Look up what your bank charges', 'Set a reminder for a yearly bill', 'Find out what your hour is worth after tax',
    'Put back one thing in the shop', 'Tidy your wallet', 'Take the stairs past the shop', 'Borrow something instead', 'Write down three free things you love', 'Check what is in the freezer', 'Say “I will think about it” once', 'Look at last month’s biggest category', 'Guess this week’s total, then check it',
    'Find the oldest thing you still use', 'Mend one small thing', 'Thank someone who taught you about money', 'Pick a day next week to buy nothing', 'Search for a free event near you', 'Round up your last purchase and save the rest', 'Read the return policy of something new', 'Turn off one-click buying', 'Plan one meal from leftovers',
    'Write your future self a money note', 'Look up one word your bank uses', 'Set a limit for this weekend', 'Share a ride, a tool or a meal', 'Check if you are owed a refund', 'Give a little, if you can', 'Choose water with your meal', 'Describe your perfect cheap day', 'Write down what you would do with a small windfall',
    'Look for a cheaper plan for one thing', 'Give something a second life', 'Wait one day with one purchase', 'Write down what “enough” means to you', 'Put your savings goal where you can see it', 'Tell someone about your goal',
  ];

  // ── Days ──
  const pad = (n) => String(n).padStart(2, '0');
  const toDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const add = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const weekOf = (k) => add(k, -((toDate(k).getDay() + 6) % 7));
  const dayOf = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : Number.isFinite(Date.parse(v)) ? keyOf(new Date(v)) : null);
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };

  const ideaOf = (key) => IDEAS.find((i) => i.key === key);
  const worth = (i) => i.cells ? 60 : i.every === 'week' ? Math.min(300, i.goal * 15) : Math.min(200, Math.max(40, i.goal * 10));
  const lengthOf = (i) => i.cells ? 'Four in a row' : i.count === 'tagged' ? `${i.goal} entries` : i.count === 'under' ? `The next ${i.goal} days` : `${i.goal} ${i.every || 'day'}s`;

  // ── Bingo: a tick is "7@2027-01-01", the square and the day ──
  const dayOfMark = (m) => m.slice(m.indexOf('@') + 1), squareOf = (m) => Number(m.slice(0, m.indexOf('@')));
  const cardOrder = (id) => Array.from({ length: SIDE * SIDE }, (_, i) => i).sort((a, b) => hash(`${id}:${a}`) - hash(`${id}:${b}`) || a - b);
  const LINES = (() => { const l = [0, 1, 2, 3]; return [...l.map(r => l.map(c => r * SIDE + c)), ...l.map(c => l.map(r => r * SIDE + c)), l.map(i => i * SIDE + i), l.map(i => i * SIDE + SIDE - 1 - i)]; })();

  // ── What the entries say. Gone through once, however many challenges ask. ──
  // A day counts as known when something was written down on it or for it, or the person said there was nothing.
  // Not writing anything down must never look like not spending anything.
  function facts(snap) {
    const made = new Set(snap.checkins || []), known = new Set(made), bought = new Map(), tagged = new Map(), spent = new Map(), deposits = new Set();
    for (const t of snap.transactions || []) {
      const on = dayOf(t.createdAt) || t.date; if (on) made.add(on);
      if (!t.recurring) { if (on) known.add(on); if (t.date) known.add(t.date); }     // a bill that adds itself tells nothing about the day
      if (on && (t.needsWants === 'needs' || t.needsWants === 'wants')) tagged.set(on, (tagged.get(on) || 0) + 1);
      if (t.type !== 'expense' || !t.date || t.recurring) continue;     // rent is not a choice made that day
      spent.set(t.date, (spent.get(t.date) || 0) + (Number(t.amount) || 0));
      if (Number(t.amount) > 0) { if (!bought.has(t.date)) bought.set(t.date, new Set()); bought.get(t.date).add(Number(t.categoryId)); }
    }
    for (const g of snap.goals || []) for (const c of Array.isArray(g.contributions) ? g.contributions : []) { const on = dayOf(c?.date); if (on && Number(c.amount) > 0) { deposits.add(on); made.add(on); known.add(on); } }
    return { made, known, bought, tagged, spent, deposits, today: snap.today };
  }
  // Days from `from` to `to` with nothing spent, as far as anyone can tell: something was written
  // down that day, or a few days at most lie between two days that were. Other days are unknown.
  function quietDays(snap, from, to) {
    const f = facts(snap), out = new Set(snap.transactions.filter(t => t.type === 'expense' && Number(t.amount) > 0).map(t => t.date)), near = [1, 2, 3];
    const settled = (k) => f.known.has(k) || (k < f.today && near.some(a => f.known.has(add(k, -a)) && near.some(b => a + b <= 4 && f.known.has(add(k, b)))));
    let n = 0; for (let k = from; k <= to && k <= f.today; k = add(k, 1)) if (!out.has(k) && settled(k)) n++;
    return n;
  }
  const sumDays = (map, from, to) => { let s = 0; for (const [k, v] of map) if (k >= from && k <= to) s += v; return s; };

  // Where one stands. `run` is { id, key, start, marks, done? }.
  function state(run, f) {
    const idea = ideaOf(run.key); if (!idea) return null;      // from a newer version
    const today = f.today, marks = run.marks || [];
    const base = { run, idea, xp: worth(idea), goal: idea.goal, over: false, ready: false, today: false, byEntries: !!idea.count, task: idea.text, unit: `${idea.every || 'day'}s` };
    if (idea.cells) {
      const on = new Set(marks.map(squareOf)), order = cardOrder(run.id), lit = order.map(s => on.has(s)), best = Math.max(...LINES.map(l => l.filter(p => lit[p]).length));
      const won = new Set(LINES.filter(l => l.every(p => lit[p])).flat());
      return { ...base, unit: 'in a row', value: best, ready: best >= SIDE, card: order.map((s, p) => ({ square: s, text: idea.cells[s], on: lit[p], line: won.has(p) })) };
    }
    if (idea.count === 'under') {
      const before = sumDays(f.spent, add(run.start, -idea.goal), add(run.start, -1)), limit = Math.max(0, before * idea.share), ends = add(run.start, idea.goal - 1);
      const spent = Math.max(0, sumDays(f.spent, run.start, ends < today ? ends : today)), finished = today > ends, need = Math.ceil(idea.goal * 3 / 7);
      let days = 0; for (let k = run.start; k <= ends && k <= today; k = add(k, 1)) if (f.known.has(k)) days++;
      const broke = spent > limit;
      return { ...base, value: Math.min(idea.goal, Math.round((toDate(today) - toDate(run.start)) / 864e5) + (finished ? 1 : 0)), ready: finished && !broke && days >= need, over: broke || (finished && days < need), short: finished && !broke && days < need, need, spent, limit, left: limit - spent, ends };
    }
    if (idea.count) {
      let value = 0, now = false;
      for (let k = run.start; k <= today; k = add(k, 1)) {
        let hit = 0;
        // A day is quiet only once it is over.
        if (idea.count === 'quiet') hit = k < today && f.known.has(k) && !f.bought.has(k) ? 1 : 0;
        else if (idea.count === 'without') hit = k < today && f.known.has(k) && !f.bought.get(k)?.has(idea.cat) ? 1 : 0;
        else if (idea.count === 'deposit') hit = f.deposits.has(k) ? 1 : 0;
        else if (idea.count === 'logged') hit = f.made.has(k) ? 1 : 0;
        else if (idea.count === 'tagged') hit = f.tagged.get(k) || 0;
        value += hit; if (k === today && hit) now = true;
      }
      const soFar = idea.count === 'quiet' ? !f.bought.has(today) : idea.count === 'without' ? !f.bought.get(today)?.has(idea.cat) : null;
      return { ...base, unit: idea.count === 'tagged' ? 'entries' : 'days', value: Math.min(idea.goal, value), ready: value >= idea.goal, today: now, soFar, known: f.known.has(today) };
    }
    const span = idea.every === 'week' ? weekOf : (k) => k, now = span(today), all = [...new Set(marks.map(span))].filter(k => k <= now).sort(), on = all.includes(now);
    const step = Math.min(idea.goal - 1, on ? all.indexOf(now) : all.length);
    return { ...base, value: Math.min(idea.goal, all.length), ready: all.length >= idea.goal, today: on, step, task: idea.list ? idea.list[step] : idea.text };
  }

  const open = (runs) => (runs || []).filter(r => !r.done), finished = (runs) => (runs || []).filter(r => r.done).sort((a, b) => b.done.localeCompare(a.done));
  /** What can be taken on: nothing going on already, nothing the records could never answer. */
  function choices(runs, f, categories) {
    const going = new Set(open(runs).map(r => r.key)), cats = new Set((categories || []).map(c => Number(c.id))), t = f.today;
    return IDEAS.filter(i => !going.has(i.key) && (i.count !== 'without' || cats.has(i.cat))
      && (i.count !== 'under' || (sumDays(f.spent, add(t, -i.goal), add(t, -1)) > 0 && [...f.known].filter(k => k >= add(t, -i.goal) && k < t).length >= Math.ceil(i.goal * 3 / 7))));
  }
  /** Six to look at first: other ones each day, of different kinds, and new ones before old ones. */
  function picked(runs, f, categories, n = 6) {
    const had = new Set(finished(runs).map(r => r.key)), kinds = new Set();
    const all = choices(runs, f, categories).sort((a, b) => had.has(a.key) - had.has(b.key) || hash(`${f.today}:${a.key}`) - hash(`${f.today}:${b.key}`));
    const first = all.filter(i => !kinds.has(i.group) && kinds.add(i.group));
    return [...first, ...all.filter(i => !first.includes(i))].slice(0, n);
  }
  const dayNo = (k) => Math.round(Date.UTC(...k.split('-').map((v, i) => Number(v) - (i === 1))) / 864e5);
  /** Goes through them all before one comes again. */
  const moveOn = (k, other = false) => MOVES[(dayNo(k) * 37 + (other ? MOVES.length / 2 : 0)) % MOVES.length];

  /** What they are worth to the rank: three finished a week at most, and one move a day. Ticks are cheap, records are not. */
  function earned(runs, moves) {
    const week = new Map(), out = { finished: 0, xp: 0 };
    for (const r of finished(runs).reverse()) {
      const idea = ideaOf(r.key), w = weekOf(r.done), n = week.get(w) || 0; out.finished++;
      if (idea && n < PAID_A_WEEK) { week.set(w, n + 1); out.xp += worth(idea); }
    }
    out.xp += Object.values(moves || {}).filter(m => m && m.done).length * MOVE_XP;
    return out;
  }
  const money = (text, fmt) => text.replace(/\{(\d+)\}/g, (_, n) => fmt(Number(n)));
  return { IDEAS, GROUPS, MOVES, MOST, MOVE_XP, PAID_A_WEEK, ideaOf, worth, lengthOf, cardOrder, facts, quietDays, state, open, finished, choices, picked, moveOn, earned, money, dayOfMark, add, weekOf };
})();
if (typeof module !== 'undefined') module.exports = Challenge;

// ── The page, and the card on Home ─────────────────────────────────
const Challenges = {
  group: '', _busy: false,

  // A backup can hold anything, so only records that look like ours get through.
  data() {
    const c = State.getSetting('challenges', null), key = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
    const runs = (Array.isArray(c?.runs) ? c.runs : []).filter(r => r && /^[\w:-]+$/.test(r.id) && typeof r.key === 'string' && key(r.start) && (!r.done || key(r.done)))
      .map(r => ({ ...r, marks: (Array.isArray(r.marks) ? r.marks : []).filter(m => /^(\d+@)?\d{4}-\d{2}-\d{2}$/.test(m)) }));
    return { runs, moves: c?.moves && typeof c.moves === 'object' ? c.moves : {} };
  },
  async save(patch) { await State.setSetting('challenges', { ...this.data(), ...patch }); },
  async snap() { const [transactions, goals] = await Promise.all([DB.getAll('transactions'), DB.getAll('goals')]); return { transactions, goals, checkins: Rank.prefs().checkins || [], today: Utils.today() }; },
  async facts() { return Challenge.facts(await this.snap()); },
  async quietDays(from, to) { return Challenge.quietDays(await this.snap(), from, to); },
  between(from, to) { return this.data().runs.filter(r => r.done && r.done >= from && r.done <= to).map(r => ({ run: r, idea: Challenge.ideaOf(r.key) })).filter(r => r.idea).sort((a, b) => a.run.done.localeCompare(b.run.done)); },

  // One thing at a time, so a double tap does not do it twice.
  async act(job) {
    if (this._busy) return; this._busy = true;
    try { await job(); } finally { this._busy = false; }
    await Rank.check();      // which draws this page or Home again
  },
  async refresh() { if (Router.current === 'challenges') await Views.Challenges.render(); if (Router.current === 'dashboard') await this.home(); },

  fmt: (n) => Utils.fmt(n).replace(/[.,]00(?=\D*$)/, ''),
  text(t, idea) { return Utils.esc(Challenge.money(t.replace('{cat}', idea?.cat ? State.getCat(idea.cat).name : ''), this.fmt)); },

  start(key) {
    return this.act(async () => {
      const { runs } = this.data(), today = Utils.today(), idea = Challenge.ideaOf(key);
      if (Challenge.open(runs).length >= Challenge.MOST) { UI.toast(`${Challenge.MOST} at once is plenty. Finish or drop one first.`, 'warning'); return; }
      if (Challenge.open(runs).some(r => r.key === key)) return;
      await this.save({ runs: [...runs, { id: `${key}:${today}:${Math.random().toString(36).slice(2, 8)}`, key, start: today, marks: [] }] });
      UI.closeModal('challenge');
      UI.toast(`${idea.title} is on. ${idea.count ? 'Your entries count from today.' : idea.every ? 'This week counts.' : 'Today counts.'}`, 'success');
    });
  },
  patch(id, change) { const { runs } = this.data(); return this.save({ runs: runs.map(r => r.id === id && !r.done ? { ...r, ...change(r) } : r) }); },
  tick(id, on, back = 0) {
    return this.act(async () => {
      const run = this.data().runs.find(r => r.id === id), idea = run && Challenge.ideaOf(run.key); if (!idea) return;
      const k = Challenge.add(Utils.today(), -back), span = idea.every === 'week' ? Challenge.weekOf : (x) => x;
      await this.patch(id, r => { const rest = (r.marks || []).filter(m => span(m) !== span(k)); return { marks: on ? [...rest, k].sort() : rest }; });
      if (on) Fun.flip();
    });
  },
  square(id, s, on) { return this.act(() => this.patch(id, r => { const rest = (r.marks || []).filter(m => !m.startsWith(`${s}@`)); return { marks: on ? [...rest, `${s}@${Utils.today()}`] : rest }; })); },
  finish(id) {
    return this.act(async () => {
      const run = this.data().runs.find(r => r.id === id); if (!run || run.done) return;
      await this.patch(id, () => ({ done: Utils.today() }));
      Fun.rain(22);
      UI.toast(`${Challenge.ideaOf(run.key).title}. Done!`, 'success');
    });
  },
  drop(id) {
    return this.act(async () => {
      const { runs } = this.data(), run = runs.find(r => r.id === id); if (!run) return;
      await this.save({ runs: runs.filter(r => r !== run) });
      UI.toast(`${Challenge.ideaOf(run.key).title} dropped`, 'info', 6000, () => this.act(async () => { const now = this.data().runs; if (!now.some(r => r.id === run.id)) await this.save({ runs: [...now, run] }); }));
    });
  },
  again(id) { return this.act(async () => { const { runs } = this.data(), today = Utils.today(); await this.save({ runs: runs.map(r => r.id === id ? { id: `${r.key}:${today}:${Math.random().toString(36).slice(2, 8)}`, key: r.key, start: today, marks: [] } : r) }); UI.toast('A fresh start, from today', 'success'); }); },

  move() { const k = Utils.today(), m = this.data().moves[k] || {}; return { k, done: !!m.done, other: !!m.other, text: Challenge.moveOn(k, !!m.other) }; },
  // Moves that were only looked at are dropped after a month. Done ones are kept: the rank counts them.
  setMove(change) { return this.act(async () => { const k = Utils.today(), old = Challenge.add(k, -31), { moves } = this.data(), kept = Object.fromEntries(Object.entries(moves).filter(([d, m]) => m.done || d > old)); await this.save({ moves: { ...kept, [k]: { ...kept[k], ...change } } }); if (change.done) Fun.flip(); }); },

  // ── Pieces ──
  moveRow() {
    const m = this.move(), xp = Rank.enabled();
    return `<div class="quest ch-move${m.done ? ' done' : ''}"><span class="quest-icon">${Icon(m.done ? 'check' : 'zap')}</span>
      <span class="quest-body"><b>${Utils.esc(m.text)}</b><small>Money move of the day${xp && !m.done ? ` · +${Challenge.MOVE_XP} XP` : ''}</small></span>
      <span class="ch-side">${m.done ? '<span class="quest-xp">Done</span>' : `${m.other ? '' : `<button class="btn-icon" data-ch="other" aria-label="Another move" title="Another move">${Icon('repeat')}</button>`}<button class="btn btn-secondary btn-sm" data-ch="move" aria-label="Done: ${Utils.esc(m.text)}">Did it</button>`}</span></div>`;
  },
  // One line on how it goes, the same on Home and on the page.
  words(s) {
    const n = (v) => v.toLocaleString('en-US');
    if (s.ready) return 'Finished. Well done.';
    if (s.idea.count === 'under') return s.short ? `It ended with records on fewer than ${s.need} days, so it cannot be judged.` : s.over ? `${Utils.fmt(s.spent)} spent, over the ${Utils.fmt(s.limit)} this needed.` : `${Utils.fmt(s.left)} left of ${Utils.fmt(s.limit)}, until ${Utils.fmtDate(s.ends, 'short')}`;
    if (s.byEntries || s.card) return `${n(s.value)} of ${n(s.goal)} ${s.unit}`;
    return Challenge.money(s.task, this.fmt);
  },
  tickButton(s, small) {
    const what = s.idea.every ? 'this week' : 'today';
    return `<button class="btn btn-secondary${small ? ' btn-sm' : ''} ch-tick" data-ch="tick" data-id="${s.run.id}" aria-pressed="${s.today}" aria-label="${Utils.esc(s.idea.title)}, done ${what}">${s.today ? `${Icon('check')} Done${small ? '' : ` ${what}`}` : small ? 'Done?' : `Done ${what}?`}</button>`;
  },
  finishButton(s, small) { return `<button class="btn btn-primary${small ? ' btn-sm' : ''}" data-ch="finish" data-id="${s.run.id}" aria-label="Finish ${Utils.esc(s.idea.title)}">${small ? 'Finish' : 'Finish it'}</button>`; },

  card(s, f) {
    const { idea, run } = s, id = run.id, yesterday = Challenge.add(f.today, -1), xp = Rank.enabled();
    const missed = !s.card && !s.byEntries && !idea.every && !s.ready && run.start <= yesterday && !(run.marks || []).includes(yesterday);
    const dots = s.goal <= 15 && idea.count !== 'under' && !s.card;
    const note = idea.count === 'under' ? this.words(s) : s.byEntries ? (s.ready ? '' : s.soFar === null ? (s.today ? 'Today counts.' : idea.count === 'deposit' ? 'Add to a goal and it ticks itself.' : 'Your entries tick this by themselves.') : !s.soFar ? 'Not today. Tomorrow is another day.' : s.known ? 'So far so good. Today counts once it is over.' : 'Nothing bought? Say so, or today cannot count.') : '';
    return `<article class="card ch-card${s.ready ? ' ready' : ''}${s.card ? ' wide' : ''}" data-run="${id}">
      <header><span class="stat-icon">${Icon(idea.icon)}</span><div><h3>${Utils.esc(idea.title)}</h3><small>${s.value} of ${s.goal} ${s.unit}${xp ? ` · ${s.xp} XP` : ''}</small></div></header>
      ${s.card ? `<div class="ch-bingo" role="group" aria-label="${Utils.esc(idea.title)} card">${s.card.map(c => `<button data-ch="square" data-id="${id}" data-square="${c.square}" aria-pressed="${c.on}" class="${c.line ? 'line' : ''}">${Utils.esc(c.text)}</button>`).join('')}</div>`
        : `<p class="ch-task">${s.ready ? 'All of it done.' : this.text(s.task, idea)}</p>${dots ? `<div class="ch-dots" role="img" aria-label="${s.value} of ${s.goal} done">${Array.from({ length: s.goal }, (_, i) => `<i class="${i < s.value ? 'on' : ''}"></i>`).join('')}</div>` : `<span class="quest-bar ch-bar"><i style="width:${Math.round(s.value / s.goal * 100)}%"></i></span>`}`}
      ${note ? `<p class="muted ch-note">${Utils.esc(note)}</p>` : ''}
      <footer>${s.ready ? this.finishButton(s) : s.over ? `<button class="btn btn-secondary" data-ch="again" data-id="${id}">${Icon('rotate-ccw')} Try again</button>` : s.card || s.byEntries ? (s.soFar && !s.known ? `<button class="btn btn-secondary" data-ch="checkin">${Icon('calendar-check')} Nothing to log today</button>` : '') : this.tickButton(s)}
        ${missed ? `<button class="btn btn-ghost btn-sm" data-ch="yesterday" data-id="${id}">Yesterday too</button>` : ''}
        <button class="btn btn-ghost btn-sm ch-drop" data-ch="drop" data-id="${id}" aria-label="Drop ${Utils.esc(idea.title)}">Drop</button></footer>
    </article>`;
  },

  about(key) {
    const i = Challenge.ideaOf(key), list = i.list || i.cells, xp = Rank.enabled();
    const how = i.cells ? 'Tap a square when you have done it. A row, a column or a diagonal wins. There is no hurry.'
      : i.count === 'under' ? 'Your entries count by themselves, so keep writing things down. Repeating bills are left out.'
      : i.count === 'quiet' || i.count === 'without' ? 'A day counts once it is over and you wrote something down, or tapped “Nothing to log today”. The days need not be in a row, and repeating bills are left out.'
      : i.count ? 'Your entries tick it by themselves. The days need not be in a row.'
      : `Tick it once a ${i.every || 'day'}. Missing one costs nothing. It waits for you.`;
    const total = i.list && /\{\d+\}/.test(i.list[0]) ? i.list.reduce((s, t) => s + Number(t.match(/\{(\d+)\}/)[1]), 0) : 0;
    document.getElementById('modal-challenge-title').textContent = i.title;
    document.getElementById('modal-challenge-body').innerHTML = `<p>${this.text(i.text, i)}</p><p class="muted">${how}</p>${total ? `<p class="muted">${this.fmt(total)} put aside by the end. PennyWise+ counts the ticks; the money stays where you keep it.</p>` : ''}
      ${list ? `<ol class="ch-list${i.cells ? ' squares' : ''}">${list.map(t => `<li>${this.text(t, i)}</li>`).join('')}</ol>` : ''}<p class="muted">${Challenge.lengthOf(i)}${xp ? ` · ${Challenge.worth(i)} XP` : ''}</p>`;
    const go = document.getElementById('btn-challenge-start'); go.onclick = () => this.start(key);
    UI.openModal('challenge'); go.focus();
  },

  async home() {
    const el = document.getElementById('home-challenges'); if (!el) return;
    const f = await this.facts(), list = Challenge.open(this.data().runs).map(r => Challenge.state(r, f)).filter(Boolean), some = list.length > 0 || f.known.size > 0;
    el.classList.toggle('hidden', !some); if (!some) return;
    el.innerHTML = `<div class="card-header"><h2 class="card-title">Challenges</h2><button class="btn btn-ghost btn-sm" onclick="App.navigate('challenges')">${list.length ? 'See all' : 'Pick one'} ${Icon('arrow-right')}</button></div>
      <div class="rw-quests">${list.map(s => `<div class="quest${s.today && !s.ready ? ' done' : ''}"><span class="quest-icon">${Icon(s.idea.icon)}</span><span class="quest-body"><b>${Utils.esc(s.idea.title)}</b><small>${Utils.esc(this.words(s))}</small></span>
        <span class="ch-side">${s.ready ? this.finishButton(s, true) : s.card || s.byEntries ? '' : this.tickButton(s, true)}</span></div>`).join('')}${this.moveRow()}</div>`;
  },

  click(e) {
    const b = e.target.closest?.('[data-ch]'); if (!b) return;
    const id = b.dataset.id, on = b.getAttribute('aria-pressed') !== 'true';
    ({ move: () => this.setMove({ done: true }), other: () => this.setMove({ other: true }), tick: () => this.tick(id, on), yesterday: () => this.tick(id, true, 1), square: () => this.square(id, Number(b.dataset.square), on), finish: () => this.finish(id),
      drop: () => this.drop(id), again: () => this.again(id), checkin: () => Rank.checkIn(), about: () => this.about(b.dataset.key), group: () => { this.group = b.dataset.group; return Views.Challenges.render(); }, surprise: () => this.surprise() })[b.dataset.ch]?.();
  },
  async surprise() {
    const { runs } = this.data();
    if (Challenge.open(runs).length >= Challenge.MOST) { UI.toast(`${Challenge.MOST} at once is plenty. Finish or drop one first.`, 'warning'); return; }
    const free = Challenge.choices(runs, await this.facts(), State.categories);
    this.about(free[Math.floor(Math.random() * free.length)].key);
  },
};
if (typeof document !== 'undefined') document.addEventListener('click', (e) => Challenges.click(e));
