'use strict';
// ═══════════════════════════════════════════════════════════════════
// PENNYWISE+ — finance-import.js   |   Brings PennyWise+ Finance records in
// ═══════════════════════════════════════════════════════════════════
//
// Both apps are served from the same address, so on one browser the other
// app's records can be read straight from its localStorage. A backup file from
// it works too. Nothing here writes: plan() says what would be added, and
// app.js saves it in one go. The other app's data is never changed.

const FinanceImport = (() => {
  const KEYS = ['pennywise_plus_state_v2', 'pennywise_plus_state_v1'];
  const MISC = 17, INCOME = 18;
  // Its categories → ours. Anything else is matched by name, or created.
  const CATEGORY = {
    'rent/housing': 4, groceries: 2, 'eating out': 1, transportation: 3, gas: 3, utilities: 8, subscriptions: 13, fitness: 11, health: 5,
    'school/work': 9, shopping: 7, entertainment: 6, travel: 10, gifts: 16, savings: 14, debt: 15, miscellaneous: MISC,
  };
  const COLORS = ['#5b9bd5', '#e0845c', '#8b6fb8', '#52b788', '#d4a843', '#c47db8', '#7ab3c4', '#e8735a'];
  // The rules it starts with. Only ones the person wrote or changed are brought over.
  const SEEDS = {
    heb: 'Groceries', walmart: 'Groceries', kroger: 'Groceries', spotify: 'Subscriptions', netflix: 'Subscriptions', amazon: 'Shopping', uber: 'Transportation', lyft: 'Transportation',
    shell: 'Gas', chevron: 'Gas', exxon: 'Gas', 'chick-fil-a': 'Eating Out', "mcdonald's": 'Eating Out', starbucks: 'Eating Out',
  };
  // The limits its sample data sets, which carry no mark of their own.
  const SAMPLE = { overall: 1400, cats: { Groceries: 250, 'Eating Out': 40, Gas: 120, Subscriptions: 50 } };

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const list = (v) => (Array.isArray(v) ? v : []).filter(isObj);
  const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
  const norm = (v) => text(v).toLowerCase();
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const cents = (n) => Math.round(n * 100) / 100;
  const isDay = (v) => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(`${v}T12:00:00Z`); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v; };
  const stamp = (v, day) => (Number.isFinite(Date.parse(v)) ? v : `${day}T12:00:00`);

  // Its backups and ours are both .json files with a list of transactions, but only ours lists budgets one by one.
  function isFinance(raw) {
    if (!isObj(raw) || !Array.isArray(raw.transactions) || Array.isArray(raw.budgets) || Array.isArray(raw.settings)) return false;
    return isObj(raw.budgets) || 'monthlyBudget' in raw || list(raw.transactions).some((t) => typeof t.category === 'string' && !('categoryId' in t));
  }

  function read(storage) {
    for (const key of KEYS) {
      try { const raw = JSON.parse(storage.getItem(key)); if (isFinance(raw)) return raw; } catch { /* missing or damaged: try the older one */ }
    }
    return null;
  }

  function payment(v) {
    const p = norm(v);
    if (!p) return ['other', ''];
    if (/debit/.test(p)) return ['debit', '']; if (/credit/.test(p)) return ['credit', '']; if (/^cash$/.test(p)) return ['cash', ''];
    if (/bank|transfer|deposit|\bach\b/.test(p)) return ['bank', '']; if (/^card$/.test(p)) return ['card', ''];
    return ['other', p === 'other' ? '' : text(v)];
  }

  // now: { categories, transactions, budgets, goals, rules, checkins } as they stand in this app
  function plan(raw, now, today) {
    const out = { categories: [], transactions: [], budgets: [], goals: [], rules: [], changedRules: [], checkins: [], already: 0, samples: 0, unread: 0, repeating: 0, keptBudgets: 0, notesRules: 0 };
    const cats = [...now.categories];
    let nextId = Math.max(1000, ...cats.map((c) => Number(c.id) || 0)) + 1;
    const known = (name) => cats.find((c) => norm(c.name) === norm(name)) || (Object.hasOwn(CATEGORY, norm(name)) && cats.find((c) => c.id === CATEGORY[norm(name)])) || null;
    const catId = (name) => {
      const clean = text(name).slice(0, 60) || 'Miscellaneous', hit = known(clean);
      if (hit) return hit.id;
      const made = { id: nextId++, name: clean, icon: '📦', color: COLORS[out.categories.length % COLORS.length], isCustom: true };
      cats.push(made); out.categories.push(made); return made.id;
    };

    // ── Entries. One already brought over, or already typed in here, is not added twice.
    const same = (t) => [t.date, t.type, Number(t.amount || 0).toFixed(2), norm(t.vendor)].join('|');
    const brought = new Set(now.transactions.map((t) => t.financeId).filter(Boolean)), typed = new Map(), seen = new Map();
    for (const t of now.transactions) if (!t.financeId) typed.set(same(t), (typed.get(same(t)) || 0) + 1);
    let hasSample = false;
    for (const t of list(raw.transactions)) {
      if (t.sample) { out.samples++; hasSample = true; continue; }
      const amount = cents(Math.abs(Number(t.amount) || 0)), date = text(t.date).slice(0, 10);
      if (!amount || !isDay(date)) { out.unread++; continue; }
      const type = t.type === 'income' ? 'income' : 'expense', vendor = text(t.merchant || t.description);
      const key = same({ date, type, amount, vendor }), nth = (seen.get(key) || 0) + 1; seen.set(key, nth);
      const financeId = text(t.id) || `${key}#${nth}`;
      if (brought.has(financeId)) { out.already++; continue; }
      if (typed.get(key)) { typed.set(key, typed.get(key) - 1); out.already++; continue; }
      brought.add(financeId);
      const name = text(t.category), builtIn = !name || Object.hasOwn(CATEGORY, norm(name));
      // Our income has a category of its own; the old name is kept beside it.
      const toIncome = type === 'income' && builtIn && cats.some((c) => c.id === INCOME);
      const kept = toIncome && norm(name) !== 'miscellaneous' ? name : norm(name) === 'gas' ? 'Gas' : '';
      const [paymentMethod, paidWith] = payment(t.paymentMethod);
      const recurring = !!t.recurring && t.recurring !== 'none';
      if (recurring) out.repeating++;
      const tags = Array.isArray(t.tags) ? t.tags : text(t.tags).split(/[|,]/);
      out.transactions.push({
        date, yearMonth: date.slice(0, 7), amount, type, categoryId: toIncome ? INCOME : catId(name), subcategory: text(t.subcategory) || kept, paymentMethod, vendor,
        notes: [text(t.notes), paidWith && `Paid with ${paidWith}`].filter(Boolean).join('\n'), tags: [...new Set(tags.map(text).filter(Boolean))],
        // There it is only a label. An interval here would make this app add new entries by itself.
        recurring, recurringInterval: null,
        needsWants: { need: 'needs', want: 'wants' }[t.needWant] || null, fixedVariable: ['fixed', 'variable'].includes(t.fixedVariable) ? t.fixedVariable : null,
        receiptData: null, receiptId: text(t.receiptId) || null, items: list(t.items).map((i) => ({ name: text(i.name).slice(0, 80), amount: Math.abs(Number(i.amount)) || 0 })).filter((i) => i.name).slice(0, 200),
        createdAt: stamp(t.createdAt, date), financeId,
      });
    }

    // Categories the person made, used or not
    for (const c of Array.isArray(raw.categories) ? raw.categories : []) if (text(c) && !Object.hasOwn(CATEGORY, norm(c))) catId(c);

    // ── Budgets. A month that already has a limit here keeps it.
    const months = new Map(), limits = (o) => Object.entries(isObj(o) ? o : {}).filter(([k, v]) => text(k) && num(v)).map(([k, v]) => [k, num(v)]);
    const isSample = (overall, l) => hasSample && overall === SAMPLE.overall && l.length === Object.keys(SAMPLE.cats).length && l.every(([k, v]) => SAMPLE.cats[k] === v);
    for (const [ym, b] of Object.entries(isObj(raw.budgetHistory) ? raw.budgetHistory : {})) if (/^\d{4}-(0[1-9]|1[0-2])$/.test(ym) && isObj(b)) months.set(ym, [num(b.overall), limits(b.cats)]);
    if (num(raw.monthlyBudget) || limits(raw.budgets).length) months.set(today.slice(0, 7), [num(raw.monthlyBudget), limits(raw.budgets)]);
    const set = new Set(now.budgets.map((b) => `${b.yearMonth}|${b.categoryId}`));
    for (const [yearMonth, [overall, cs]] of months) {
      if (isSample(overall, cs)) continue;
      const sums = new Map(overall ? [[null, overall]] : []);
      for (const [name, v] of cs) { const id = catId(name); sums.set(id, cents((sums.get(id) || 0) + v)); }     // Gas and Transportation share one here
      for (const [categoryId, amount] of sums) { if (set.has(`${yearMonth}|${categoryId}`)) out.keptBudgets++; else out.budgets.push({ categoryId, amount, yearMonth }); }
    }

    // ── Goals
    for (const g of list(raw.goals)) {
      if (g.sample) { out.samples++; continue; }
      const name = text(g.name) || 'Savings goal', targetAmount = num(g.target), financeId = text(g.id) || `goal:${norm(name)}`;
      if (!targetAmount) { out.unread++; continue; }
      if (now.goals.some((x) => x.financeId === financeId || (norm(x.name) === norm(name) && Number(x.targetAmount) === targetAmount))) { out.already++; continue; }
      const contributions = list(g.contributions).filter((c) => isDay(c.date) && num(c.amount)).map((c) => ({ date: c.date, amount: num(c.amount) })), currentAmount = num(g.current);
      out.goals.push({
        name, targetAmount, currentAmount, deadline: isDay(g.deadline) ? g.deadline : null, monthlyContribution: 0, color: '#5b9bd5', contributions,
        createdAt: stamp(g.createdAt, contributions[0]?.date || today), completedAt: currentAmount >= targetAmount ? stamp('', contributions.at(-1)?.date || today) : null, financeId,
      });
    }

    // ── Rules. Ours look at the merchant only, so ones about notes cannot come.
    for (const r of list(raw.rules)) {
      const merchantPattern = text(r.text), p = norm(merchantPattern);
      if (!p || (norm(SEEDS[p]) === norm(r.category) && !r.userMade)) continue;
      if (r.field === 'notes') { out.notesRules++; continue; }
      const categoryId = catId(r.category), mine = now.rules.find((x) => norm(x.merchantPattern) === p);
      if (mine) { if (mine.categoryId !== categoryId && !mine.userMade) out.changedRules.push({ ...mine, categoryId, userMade: true }); continue; }
      if (!out.rules.some((x) => norm(x.merchantPattern) === p)) out.rules.push({ merchantPattern, categoryId, isActive: true, userMade: true, createdAt: stamp(r.createdAt, today) });
    }

    const had = new Set(now.checkins);
    out.checkins = [...new Set((Array.isArray(raw.checkins) ? raw.checkins : []).filter((d) => isDay(d) && !had.has(d)))];
    out.count = ['categories', 'transactions', 'budgets', 'goals', 'rules', 'changedRules', 'checkins'].reduce((n, k) => n + out[k].length, 0);
    return out;
  }

  const some = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
  function parts(p) {
    const months = new Set(p.budgets.map((b) => b.yearMonth)).size, rules = p.rules.length + p.changedRules.length;
    return [
      p.transactions.length && some(p.transactions.length, 'entry', 'entries'), months && `budgets for ${some(months, 'month')}`, p.goals.length && some(p.goals.length, 'savings goal'),
      rules && some(rules, 'rule'), p.categories.length && some(p.categories.length, 'category', 'categories'), p.checkins.length && some(p.checkins.length, 'check-in'),
    ].filter(Boolean);
  }
  const sentence = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  const summary = (p) => sentence(parts(p));
  // What the person should know before saying yes
  function notes(p) {
    return [
      p.already && `${some(p.already, 'item')} already here will be skipped.`,
      p.keptBudgets && `Where a month already has a limit here, yours stays.`,
      p.repeating && `Repeating entries keep their label, but new ones are not added for you.`,
      p.samples && `Sample data is left out.`,
      p.unread && `${some(p.unread, 'item')} with no usable date or amount will be left out.`,
      p.notesRules && `${some(p.notesRules, 'rule')} about notes cannot be used here.`,
    ].filter(Boolean);
  }

  return { isFinance, read, plan, summary, notes };
})();

if (typeof module !== 'undefined') module.exports = FinanceImport;
