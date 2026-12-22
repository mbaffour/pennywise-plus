'use strict';
// ═══════════════════════════════════════════════════════════════════
// PENNYWISE+ — app.js   |   Track smarter. Spend wiser.
// ═══════════════════════════════════════════════════════════════════

// ═══ 1. CONFIG ═════════════════════════════════════════════════════
const CONFIG = {
  DB_NAME: 'pennywise_db',
  DB_VERSION: 1,
  PAGE_SIZE: 50,
  WARN_DAYS_NO_TX: 7,
  DEFAULT_SAVINGS_RATE: 20,
  DEFAULT_WARN_PCT: 80,
  DEFAULT_ACCENT: '#f5a623',
  CURRENCY: '$',

  DEFAULT_CATEGORIES: [
    { id: 1,  name: 'Food & Dining',  icon: '🍽️', color: '#e8584a', isCustom: false },
    { id: 2,  name: 'Groceries',      icon: '🛒', color: '#e8735a', isCustom: false },
    { id: 3,  name: 'Transport',      icon: '🚗', color: '#5b9bd5', isCustom: false },
    { id: 4,  name: 'Housing',        icon: '🏠', color: '#8b6fb8', isCustom: false },
    { id: 5,  name: 'Healthcare',     icon: '🏥', color: '#4caf82', isCustom: false },
    { id: 6,  name: 'Entertainment',  icon: '🎬', color: '#f5a623', isCustom: false },
    { id: 7,  name: 'Shopping',       icon: '🛍️', color: '#e0845c', isCustom: false },
    { id: 8,  name: 'Utilities',      icon: '⚡', color: '#7ab3c4', isCustom: false },
    { id: 9,  name: 'Education',      icon: '📚', color: '#6b9e6b', isCustom: false },
    { id: 10, name: 'Travel',         icon: '✈️', color: '#d4a843', isCustom: false },
    { id: 11, name: 'Fitness',        icon: '💪', color: '#52b788', isCustom: false },
    { id: 12, name: 'Personal Care',  icon: '💅', color: '#c47db8', isCustom: false },
    { id: 13, name: 'Subscriptions',  icon: '📱', color: '#9b7eb8', isCustom: false },
    { id: 14, name: 'Savings',        icon: '💰', color: '#4caf82', isCustom: false },
    { id: 15, name: 'Debt',           icon: '💳', color: '#e05c5c', isCustom: false },
    { id: 16, name: 'Gifts',          icon: '🎁', color: '#d4a843', isCustom: false },
    { id: 17, name: 'Miscellaneous',  icon: '📦', color: '#888888', isCustom: false },
    { id: 18, name: 'Income',         icon: '💵', color: '#4caf82', isCustom: false },
  ],

  DEFAULT_RULES: [
    { merchantPattern: 'HEB',          categoryId: 2  },
    { merchantPattern: 'Whole Foods',  categoryId: 2  },
    { merchantPattern: 'Kroger',       categoryId: 2  },
    { merchantPattern: 'Walmart',      categoryId: 7  },
    { merchantPattern: 'Target',       categoryId: 7  },
    { merchantPattern: 'Amazon',       categoryId: 7  },
    { merchantPattern: 'Spotify',      categoryId: 13 },
    { merchantPattern: 'Netflix',      categoryId: 13 },
    { merchantPattern: 'Hulu',         categoryId: 13 },
    { merchantPattern: 'Disney',       categoryId: 13 },
    { merchantPattern: 'Apple',        categoryId: 13 },
    { merchantPattern: 'Shell',        categoryId: 3  },
    { merchantPattern: 'Chevron',      categoryId: 3  },
    { merchantPattern: 'Exxon',        categoryId: 3  },
    { merchantPattern: 'Uber',         categoryId: 3  },
    { merchantPattern: 'Lyft',         categoryId: 3  },
    { merchantPattern: 'Planet Fitness',categoryId: 11},
    { merchantPattern: 'LA Fitness',   categoryId: 11 },
    { merchantPattern: 'CVS',          categoryId: 5  },
    { merchantPattern: 'Walgreens',    categoryId: 5  },
  ],

  PAYMENT_LABELS: { cash:'Cash', debit:'Debit', credit:'Credit', bank:'Bank Transfer', card:'Card', other:'Other' },
};

// ═══ 2. DB — IndexedDB wrapper ══════════════════════════════════════
const DB = {
  db: null,

  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(CONFIG.DB_NAME, CONFIG.DB_VERSION);

      req.onupgradeneeded = e => {
        const db = e.target.result;

        if (!db.objectStoreNames.contains('transactions')) {
          const ts = db.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
          ts.createIndex('date',      'date',      { unique: false });
          ts.createIndex('yearMonth', 'yearMonth', { unique: false });
          ts.createIndex('categoryId','categoryId',{ unique: false });
          ts.createIndex('type',      'type',      { unique: false });
          ts.createIndex('vendor',    'vendor',    { unique: false });
        }
        if (!db.objectStoreNames.contains('categories')) {
          const cs = db.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
          cs.createIndex('isCustom', 'isCustom', { unique: false });
        }
        if (!db.objectStoreNames.contains('budgets')) {
          const bs = db.createObjectStore('budgets', { keyPath: 'id', autoIncrement: true });
          bs.createIndex('yearMonth',  'yearMonth',  { unique: false });
          bs.createIndex('categoryId', 'categoryId', { unique: false });
        }
        if (!db.objectStoreNames.contains('goals')) {
          db.createObjectStore('goals', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('rules')) {
          const rs = db.createObjectStore('rules', { keyPath: 'id', autoIncrement: true });
          rs.createIndex('isActive', 'isActive', { unique: false });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      req.onsuccess = e => { this.db = e.target.result; resolve(); };
      req.onerror   = e => reject(e.target.error);
    });
  },

  _tx(store, mode) {
    return this.db.transaction(store, mode).objectStore(store);
  },

  async get(store, id) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readonly').get(id);
      r.onsuccess = () => res(r.result);
      r.onerror   = () => rej(r.error);
    });
  },

  async getAll(store) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readonly').getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror   = () => rej(r.error);
    });
  },

  async getByIndex(store, indexName, value) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readonly').index(indexName).getAll(value);
      r.onsuccess = () => res(r.result || []);
      r.onerror   = () => rej(r.error);
    });
  },

  async put(store, record) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readwrite').put(record);
      r.onsuccess = () => res(r.result);
      r.onerror   = () => rej(r.error);
    });
  },

  async delete(store, id) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readwrite').delete(id);
      r.onsuccess = () => res();
      r.onerror   = () => rej(r.error);
    });
  },

  async clear(store) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readwrite').clear();
      r.onsuccess = () => res();
      r.onerror   = () => rej(r.error);
    });
  },

  async bulkPut(store, records) {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(store, 'readwrite');
      const s  = tx.objectStore(store);
      records.forEach(r => s.put(r));
      tx.oncomplete = () => res(records.length);
      tx.onerror    = () => rej(tx.error);
    });
  },

  async exportAll() {
    const [transactions, categories, budgets, goals, rules, settings] = await Promise.all([
      this.getAll('transactions'), this.getAll('categories'),
      this.getAll('budgets'),      this.getAll('goals'),
      this.getAll('rules'),        this.getAll('settings'),
    ]);
    return { transactions, categories, budgets, goals, rules, settings,
             exportedAt: new Date().toISOString(), version: 1 };
  },

  async importAll(data) {
    const stores = ['transactions','categories','budgets','goals','rules','settings'];
    for (const store of stores) {
      await this.clear(store);
      if (data[store] && data[store].length) await this.bulkPut(store, data[store]);
    }
  },
};

// ═══ 3. STATE ════════════════════════════════════════════════════════
const State = {
  categories: [],
  settings: {},
  activeView: 'dashboard',
  dashPeriod: 'month',
  dashYear:  new Date().getFullYear(),
  dashMonth: new Date().getMonth() + 1,
  budgetYear:  new Date().getFullYear(),
  budgetMonth: new Date().getMonth() + 1,
  txFilters: { search:'', categoryId:'', type:'', month:'', year:'', payment:'', dateStart:'', dateEnd:'' },
  txSort: { col:'date', dir:'desc' },
  txPage: 1,
  editingTxId: null,
  editingGoalId: null,
  editingRuleId: null,
  editingCatId: null,
  editingBudgetCatId: null,
  contributeGoalId: null,
  pendingDeleteTx: null,
  pendingDeleteTimer: null,
  csvData: null,
  csvMapping: null,

  async load() {
    this.categories = await DB.getAll('categories');
    const rows = await DB.getAll('settings');
    this.settings = {};
    rows.forEach(r => this.settings[r.key] = r.value);
  },

  getSetting(key, def) {
    return this.settings[key] !== undefined ? this.settings[key] : def;
  },

  async setSetting(key, value) {
    this.settings[key] = value;
    await DB.put('settings', { key, value });
  },

  getCat(id) {
    return this.categories.find(c => c.id === id) || { name:'Uncategorized', icon:'📦', color:'#888' };
  },
};

// ═══ 4. UTILS ════════════════════════════════════════════════════════
const Utils = {
  currency() { return State.getSetting('currency', CONFIG.CURRENCY); },

  fmt(amount, showSign = false) {
    const sym = this.currency();
    const abs = Math.abs(amount);
    const str = sym + abs.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (showSign && amount > 0) return '+' + str;
    if (showSign && amount < 0) return '−' + str;
    return str;
  },

  fmtDate(iso, style = 'medium') {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (style === 'short') return d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
    if (style === 'long')  return d.toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
    return d.toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
  },

  fmtRelative(iso) {
    const d  = new Date(iso + 'T00:00:00');
    const t  = new Date();
    const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    const day   = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff  = Math.round((today - day) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff <  7) return `${diff} days ago`;
    return this.fmtDate(iso, 'short');
  },

  monthLabel(month, year) {
    return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month:'long', year:'numeric' });
  },

  yearMonth(date) {
    const d = typeof date === 'string' ? new Date(date + 'T00:00:00') : date;
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  },

  today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  daysInMonth(month, year) { return new Date(year, month, 0).getDate(); },

  daysLeftInMonth() {
    const d = new Date();
    return this.daysInMonth(d.getMonth()+1, d.getFullYear()) - d.getDate();
  },

  weekBounds(offsetWeeks = 0) {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + (offsetWeeks * 7));
    const start = new Date(d);
    start.setDate(start.getDate() - start.getDay());
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start: this._toIso(start), end: this._toIso(end) };
  },

  _toIso(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  },

  download(content, filename, mime = 'application/json') {
    const blob = new Blob([content], { type: mime });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e[k] = v;
      else e.setAttribute(k, v);
    });
    children.forEach(c => {
      if (c == null) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  },

  esc(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  },

  clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
};

// ═══ 5. CATEGORIES ══════════════════════════════════════════════════
const Categories = {
  async init() {
    const existing = await DB.getAll('categories');
    if (existing.length === 0) {
      await DB.bulkPut('categories', CONFIG.DEFAULT_CATEGORIES);
      State.categories = [...CONFIG.DEFAULT_CATEGORIES];
    }
  },

  async refresh() {
    State.categories = await DB.getAll('categories');
  },

  async add(data) {
    const id = await DB.put('categories', { name: data.name, icon: data.icon || '📦', color: data.color || '#888888', isCustom: true });
    await this.refresh();
    return id;
  },

  async update(id, data) {
    const existing = await DB.get('categories', id);
    if (!existing) return;
    await DB.put('categories', { ...existing, ...data });
    await this.refresh();
  },

  async delete(id) {
    await DB.delete('categories', id);
    const txs = await DB.getByIndex('transactions', 'categoryId', id);
    for (const tx of txs) await DB.put('transactions', { ...tx, categoryId: 17 });
    await this.refresh();
  },

  populate(selectEl, includeAll = false, selectedId = null) {
    const cats = State.categories.filter(c => c.id !== 18);
    selectEl.innerHTML = includeAll ? '<option value="">All categories</option>' : '';
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.icon} ${c.name}`;
      if (selectedId && c.id === Number(selectedId)) opt.selected = true;
      selectEl.appendChild(opt);
    });
  },
};

// ═══ 6. TRANSACTIONS ════════════════════════════════════════════════
const Transactions = {
  async add(data) {
    const rec = this._build(data);
    if (!rec) return null;
    const cat = Rules.applyToVendor(rec.vendor);
    if (cat && !rec.categoryId) rec.categoryId = cat;
    const id = await DB.put('transactions', rec);
    return id;
  },

  async update(id, data) {
    const existing = await DB.get('transactions', id);
    if (!existing) return;
    const rec = this._build({ ...existing, ...data });
    await DB.put('transactions', { ...rec, id });
  },

  async delete(id) { await DB.delete('transactions', id); },

  async duplicate(id) {
    const tx = await DB.get('transactions', id);
    if (!tx) return;
    const { id: _id, createdAt: _c, ...rest } = tx;
    const today = Utils.today();
    return await DB.put('transactions', { ...rest, date: today, yearMonth: Utils.yearMonth(today), createdAt: new Date().toISOString() });
  },

  _build(data) {
    const date = data.date || Utils.today();
    return {
      date,
      yearMonth:        Utils.yearMonth(date),
      amount:           Math.abs(parseFloat(data.amount) || 0),
      type:             data.type || 'expense',
      categoryId:       Number(data.categoryId) || 17,
      subcategory:      data.subcategory || '',
      paymentMethod:    data.paymentMethod || 'card',
      vendor:           (data.vendor || '').trim(),
      notes:            data.notes || '',
      tags:             Array.isArray(data.tags) ? data.tags : (data.tags ? String(data.tags).split(',').map(t=>t.trim()).filter(Boolean) : []),
      recurring:        !!data.recurring,
      recurringInterval:data.recurringInterval || null,
      needsWants:       data.needsWants || null,
      fixedVariable:    data.fixedVariable || null,
      receiptData:      data.receiptData || null,
      createdAt:        data.createdAt || new Date().toISOString(),
    };
  },

  async getAll() {
    const all = await DB.getAll('transactions');
    return all.sort((a, b) => b.date.localeCompare(a.date));
  },

  async getFiltered(filters = {}) {
    let all = await this.getAll();
    const f = { ...State.txFilters, ...filters };

    if (f.search) {
      const q = f.search.toLowerCase();
      all = all.filter(t =>
        (t.vendor  || '').toLowerCase().includes(q) ||
        (t.notes   || '').toLowerCase().includes(q) ||
        (t.tags    || []).some(tag => tag.toLowerCase().includes(q)) ||
        Utils.fmt(t.amount).includes(q)
      );
    }
    if (f.categoryId) all = all.filter(t => t.categoryId === Number(f.categoryId));
    if (f.type)       all = all.filter(t => t.type === f.type);
    if (f.payment)    all = all.filter(t => t.paymentMethod === f.payment);
    if (f.month && f.year) {
      const ym = `${f.year}-${String(f.month).padStart(2,'0')}`;
      all = all.filter(t => t.yearMonth === ym);
    } else if (f.month) {
      all = all.filter(t => t.yearMonth && t.yearMonth.endsWith(`-${String(f.month).padStart(2,'0')}`));
    }
    if (f.dateStart) all = all.filter(t => t.date >= f.dateStart);
    if (f.dateEnd)   all = all.filter(t => t.date <= f.dateEnd);
    return all;
  },

  async getByYearMonth(month, year) {
    const ym = `${year}-${String(month).padStart(2,'0')}`;
    const all = await DB.getByIndex('transactions', 'yearMonth', ym);
    return all.sort((a,b) => b.date.localeCompare(a.date));
  },

  async getByDateRange(start, end) {
    const all = await this.getAll();
    return all.filter(t => t.date >= start && t.date <= end);
  },

  async getSummary(month, year) {
    const txs = await this.getByYearMonth(month, year);
    const expenses = txs.filter(t => t.type === 'expense');
    const income   = txs.filter(t => t.type === 'income');

    const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
    const totalIncome  = income.reduce((s, t) => s + t.amount, 0);
    const netSavings   = totalIncome - totalExpense;
    const savingsRate  = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

    const byCategory = {};
    expenses.forEach(t => {
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + t.amount;
    });

    const vendorMap = {};
    expenses.forEach(t => {
      if (t.vendor) vendorMap[t.vendor] = (vendorMap[t.vendor] || 0) + t.amount;
    });
    const topVendors = Object.entries(vendorMap)
      .map(([vendor, amount]) => ({ vendor, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10);

    return { totalExpense, totalIncome, netSavings, savingsRate, byCategory, topVendors, txs, expenses, income };
  },

  async getWeeklySummary(offsetWeeks = 0) {
    const { start, end } = Utils.weekBounds(offsetWeeks);
    const curr = await this.getByDateRange(start, end);
    const { start: ps, end: pe } = Utils.weekBounds(offsetWeeks - 1);
    const prev = await this.getByDateRange(ps, pe);

    const spent = curr.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    const prevSpent = prev.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    const income = curr.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);

    const catTotals = {};
    curr.filter(t=>t.type==='expense').forEach(t => {
      catTotals[t.categoryId] = (catTotals[t.categoryId]||0) + t.amount;
    });
    const topCatId = Object.entries(catTotals).sort((a,b)=>b[1]-a[1])[0];
    const topCat = topCatId ? State.getCat(Number(topCatId[0])) : null;

    const daySet = new Set(curr.filter(t=>t.type==='expense').map(t=>t.date));
    const days = [];
    const s = new Date(start + 'T00:00:00');
    for (let i=0;i<7;i++) {
      const d = Utils._toIso(new Date(s.getFullYear(), s.getMonth(), s.getDate()+i));
      days.push(d);
    }
    const noSpendDays = days.filter(d => !daySet.has(d)).length;
    const pctChange = prevSpent > 0 ? ((spent - prevSpent) / prevSpent) * 100 : 0;

    return { spent, income, prevSpent, pctChange, topCat, noSpendDays, start, end, days };
  },

  async getVendors() {
    const all = await this.getAll();
    const map = {};
    all.forEach(t => {
      if (t.vendor) map[t.vendor] = (map[t.vendor]||0) + 1;
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).map(([v])=>v);
  },

  async applyRecurring() {
    const all = await this.getAll();
    const recurring = all.filter(t => t.recurring && t.recurringInterval);
    const today = Utils.today();
    const thisYM = Utils.yearMonth(today);
    let created = 0;

    for (const tx of recurring) {
      let shouldCreate = false;
      if (tx.recurringInterval === 'monthly') {
        const existing = all.find(t => t.yearMonth === thisYM && t.vendor === tx.vendor && t.amount === tx.amount && t.id !== tx.id);
        if (!existing && tx.yearMonth !== thisYM) shouldCreate = true;
      }
      if (shouldCreate) {
        const { id, createdAt, ...rest } = tx;
        await DB.put('transactions', { ...rest, date: today, yearMonth: thisYM, createdAt: new Date().toISOString() });
        created++;
      }
    }
    return created;
  },
};

// ═══ 7. BUDGETS ══════════════════════════════════════════════════════
const Budgets = {
  async getForMonth(month, year) {
    const ym = `${year}-${String(month).padStart(2,'0')}`;
    return DB.getByIndex('budgets', 'yearMonth', ym);
  },

  async set(categoryId, amount, month, year) {
    const ym = `${year}-${String(month).padStart(2,'0')}`;
    const existing = await this.getForMonth(month, year);
    const match = existing.find(b => b.categoryId === categoryId);
    if (match) {
      await DB.put('budgets', { ...match, amount });
    } else {
      await DB.put('budgets', { categoryId, amount, yearMonth: ym });
    }
  },

  async setOverall(amount, month, year) {
    await this.set(null, amount, month, year);
  },

  async delete(id) { await DB.delete('budgets', id); },

  async getProgress(month, year) {
    const budgets = await this.getForMonth(month, year);
    const { byCategory, totalExpense } = await Transactions.getSummary(month, year);
    const warnPct = State.getSetting('budgetWarnAt', CONFIG.DEFAULT_WARN_PCT);

    return budgets
      .filter(b => b.categoryId !== null)
      .map(b => {
        const spent = byCategory[b.categoryId] || 0;
        const pct   = b.amount > 0 ? (spent / b.amount) * 100 : 0;
        const status = pct >= 100 ? 'over' : pct >= warnPct ? 'warning' : 'ok';
        const remaining = Math.max(0, b.amount - spent);
        return { ...b, spent, pct, status, remaining };
      })
      .sort((a,b) => b.pct - a.pct);
  },

  async getOverallProgress(month, year) {
    const budgets = await this.getForMonth(month, year);
    const overall = budgets.find(b => b.categoryId === null);
    const { totalExpense } = await Transactions.getSummary(month, year);
    if (!overall) return { budgeted: 0, spent: totalExpense, remaining: 0, pct: 0, set: false };
    const pct = overall.amount > 0 ? (totalExpense / overall.amount) * 100 : 0;
    return { budgeted: overall.amount, spent: totalExpense, remaining: Math.max(0, overall.amount - totalExpense), pct, set: true, id: overall.id };
  },

  async copyFromPrevious(targetMonth, targetYear) {
    const prevMonth = targetMonth === 1 ? 12 : targetMonth - 1;
    const prevYear  = targetMonth === 1 ? targetYear - 1 : targetYear;
    const prev = await this.getForMonth(prevMonth, prevYear);
    for (const b of prev) {
      await this.set(b.categoryId, b.amount, targetMonth, targetYear);
    }
    return prev.length;
  },
};

// ═══ 8. GOALS ════════════════════════════════════════════════════════
const Goals = {
  async getAll() { return DB.getAll('goals'); },

  async add(data) {
    return DB.put('goals', { ...data, createdAt: new Date().toISOString() });
  },

  async update(id, data) {
    const g = await DB.get('goals', id);
    if (g) await DB.put('goals', { ...g, ...data });
  },

  async delete(id) { await DB.delete('goals', id); },

  async addContribution(id, amount) {
    const g = await DB.get('goals', id);
    if (!g) return;
    const newAmount = Math.min(g.targetAmount, (g.currentAmount || 0) + parseFloat(amount));
    await DB.put('goals', { ...g, currentAmount: newAmount });
  },

  calcProgress(g) {
    const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
    const remaining = Math.max(0, g.targetAmount - g.currentAmount);
    let monthsLeft = null, onTrack = false;

    if (g.monthlyContribution > 0 && remaining > 0) {
      monthsLeft = Math.ceil(remaining / g.monthlyContribution);
    }
    if (g.deadline) {
      const months = Math.max(0, (new Date(g.deadline) - new Date()) / (1000*60*60*24*30.5));
      const needed = remaining / Math.max(1, months);
      onTrack = needed <= (g.monthlyContribution || 0);
    }
    return { pct, remaining, monthsLeft, onTrack };
  },

  projectedDate(g) {
    if (!g.monthlyContribution || g.monthlyContribution <= 0) return null;
    const remaining = g.targetAmount - g.currentAmount;
    if (remaining <= 0) return 'Completed!';
    const months = Math.ceil(remaining / g.monthlyContribution);
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return d.toLocaleDateString('en-US', { month:'long', year:'numeric' });
  },
};

// ═══ 9. RULES ════════════════════════════════════════════════════════
const Rules = {
  _cache: [],

  async init() {
    const existing = await DB.getAll('rules');
    if (existing.length === 0) {
      const defaults = CONFIG.DEFAULT_RULES.map(r => ({ ...r, isActive: true, createdAt: new Date().toISOString() }));
      await DB.bulkPut('rules', defaults);
    }
    await this.refresh();
  },

  async refresh() {
    this._cache = await DB.getAll('rules');
  },

  async getAll() { return this._cache; },

  async add(data) {
    const id = await DB.put('rules', { ...data, isActive: true, createdAt: new Date().toISOString() });
    await this.refresh();
    return id;
  },

  async update(id, data) {
    const r = await DB.get('rules', id);
    if (r) await DB.put('rules', { ...r, ...data });
    await this.refresh();
  },

  async delete(id) {
    await DB.delete('rules', id);
    await this.refresh();
  },

  async toggle(id) {
    const r = await DB.get('rules', id);
    if (r) { await DB.put('rules', { ...r, isActive: !r.isActive }); await this.refresh(); }
  },

  applyToVendor(vendor) {
    if (!vendor) return null;
    const v = vendor.toLowerCase();
    const active = this._cache.filter(r => r.isActive);
    for (const rule of active) {
      const p = rule.merchantPattern;
      if (p.startsWith('/') && p.lastIndexOf('/') > 0) {
        const flags = p.slice(p.lastIndexOf('/')+1);
        const pattern = p.slice(1, p.lastIndexOf('/'));
        try { if (new RegExp(pattern, flags).test(v)) return rule.categoryId; } catch(e) {}
      } else {
        if (v.includes(p.toLowerCase())) return rule.categoryId;
      }
    }
    return null;
  },
};

// ═══ 10. ANALYTICS ══════════════════════════════════════════════════
const Analytics = {
  async getSpendingByCategory(month, year) {
    const { byCategory, totalExpense } = await Transactions.getSummary(month, year);
    return Object.entries(byCategory)
      .map(([catId, amount]) => {
        const cat = State.getCat(Number(catId));
        return { catId: Number(catId), name: cat.name, icon: cat.icon, color: cat.color, amount, pct: totalExpense > 0 ? (amount/totalExpense)*100 : 0 };
      })
      .sort((a,b) => b.amount - a.amount);
  },

  async getMonthlyTrend(months = 6) {
    const result = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = d.getMonth() + 1, y = d.getFullYear();
      const { totalExpense, totalIncome, netSavings, savingsRate } = await Transactions.getSummary(m, y);
      result.push({ month: m, year: y, label: d.toLocaleDateString('en-US',{month:'short'}), income: totalIncome, expense: totalExpense, net: netSavings, savingsRate });
    }
    return result;
  },

  async getTopVendors(month, year, limit = 10) {
    const { topVendors } = await Transactions.getSummary(month, year);
    return topVendors.slice(0, limit);
  },

  async getNeedsWants(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const exp = txs.filter(t => t.type === 'expense');
    const needs    = exp.filter(t=>t.needsWants==='needs').reduce((s,t)=>s+t.amount,0);
    const wants    = exp.filter(t=>t.needsWants==='wants').reduce((s,t)=>s+t.amount,0);
    const untagged = exp.filter(t=>!t.needsWants).reduce((s,t)=>s+t.amount,0);
    return { needs, wants, untagged };
  },

  async getFixedVariable(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const exp = txs.filter(t => t.type === 'expense');
    const fixed    = exp.filter(t=>t.fixedVariable==='fixed').reduce((s,t)=>s+t.amount,0);
    const variable = exp.filter(t=>t.fixedVariable==='variable').reduce((s,t)=>s+t.amount,0);
    const untagged = exp.filter(t=>!t.fixedVariable).reduce((s,t)=>s+t.amount,0);
    return { fixed, variable, untagged };
  },

  async getPaymentMethods(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const exp = txs.filter(t => t.type === 'expense');
    const map = {};
    exp.forEach(t => { map[t.paymentMethod||'other'] = (map[t.paymentMethod||'other']||0) + t.amount; });
    const total = Object.values(map).reduce((s,v)=>s+v,0);
    return Object.entries(map).map(([method,amount]) => ({ method, amount, pct: total>0?(amount/total)*100:0 })).sort((a,b)=>b.amount-a.amount);
  },

  async getRecurring(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const rec = txs.filter(t=>t.recurring).reduce((s,t)=>s+t.amount,0);
    const one = txs.filter(t=>!t.recurring && t.type==='expense').reduce((s,t)=>s+t.amount,0);
    return { recurring: rec, oneTime: one };
  },

  async getDailySpending(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const map = {};
    txs.filter(t=>t.type==='expense').forEach(t => {
      const day = parseInt(t.date.split('-')[2]);
      map[day] = (map[day]||0) + t.amount;
    });
    return map;
  },

  async healthScore(month, year) {
    const { totalExpense, totalIncome, netSavings, savingsRate } = await Transactions.getSummary(month, year);
    if (totalIncome === 0 && totalExpense === 0) return null;
    const targetRate = State.getSetting('savingsGoalRate', CONFIG.DEFAULT_SAVINGS_RATE);
    let score = 0;

    // Savings rate (30 pts)
    score += Math.min(30, (savingsRate / targetRate) * 30);

    // Budget adherence (25 pts)
    const progress = await Budgets.getProgress(month, year);
    if (progress.length > 0) {
      const ok = progress.filter(p => p.status === 'ok').length;
      score += Math.round((ok / progress.length) * 25);
    } else {
      score += 15; // partial credit if no budgets set
    }

    // Needs/wants ratio (20 pts) — target ≤ 50% wants
    const { needs, wants } = await this.getNeedsWants(month, year);
    if (needs + wants > 0) {
      const wantsPct = wants / (needs + wants);
      score += Math.max(0, Math.round((1 - wantsPct * 2) * 20));
    } else {
      score += 10;
    }

    // Spending trend (15 pts) — lower than last month
    const trend = await this.getMonthlyTrend(2);
    if (trend.length === 2) {
      score += trend[1].expense <= trend[0].expense ? 15 : 5;
    } else { score += 10; }

    // Goal progress (10 pts)
    const goals = await Goals.getAll();
    if (goals.length > 0) {
      const onTrack = goals.filter(g => Goals.calcProgress(g).onTrack).length;
      score += Math.round((onTrack / goals.length) * 10);
    } else { score += 5; }

    return Math.min(100, Math.round(score));
  },
};

// ═══ 11. INSIGHTS ════════════════════════════════════════════════════
const Insights = {
  async generate(month, year) {
    const items = [];
    try {
      const summary  = await Transactions.getSummary(month, year);
      const { totalExpense, totalIncome, netSavings, savingsRate, byCategory, topVendors, expenses } = summary;

      if (totalExpense === 0 && totalIncome === 0) return [];

      // Savings rate
      const target = State.getSetting('savingsGoalRate', CONFIG.DEFAULT_SAVINGS_RATE);
      if (totalIncome > 0) {
        if (savingsRate >= target) {
          items.push({ type:'positive', icon:'🎉', title:'Great savings rate!', body:`You saved ${savingsRate.toFixed(0)}% of income this month — above your ${target}% goal.` });
        } else if (savingsRate < 0) {
          items.push({ type:'alert', icon:'🚨', title:'Spending exceeds income', body:`You spent ${Utils.fmt(Math.abs(netSavings))} more than you earned this month.` });
        } else {
          items.push({ type:'info', icon:'💡', title:'Savings rate', body:`You saved ${savingsRate.toFixed(0)}% of income. Your goal is ${target}%. ${target - savingsRate > 5 ? `Consider reducing discretionary spending.` : `Getting close!`}` });
        }
      }

      // Top spending category
      const topCat = Object.entries(byCategory).sort((a,b)=>b[1]-a[1])[0];
      if (topCat) {
        const cat = State.getCat(Number(topCat[0]));
        const pct = totalExpense > 0 ? ((topCat[1]/totalExpense)*100).toFixed(0) : 0;
        items.push({ type:'info', icon:cat.icon, title:`Top category: ${cat.name}`, body:`${cat.name} accounts for ${pct}% of expenses this month (${Utils.fmt(topCat[1])}).` });
      }

      // Budget warnings
      const progress = await Budgets.getProgress(month, year);
      const over     = progress.filter(p => p.status === 'over');
      const warning  = progress.filter(p => p.status === 'warning');
      if (over.length > 0) {
        const c = State.getCat(over[0].categoryId);
        items.push({ type:'alert', icon:'⚠️', title:'Budget exceeded', body:`${c.name} is over budget by ${Utils.fmt(over[0].spent - over[0].amount)}.` });
      } else if (warning.length > 0) {
        const c = State.getCat(warning[0].categoryId);
        items.push({ type:'warning', icon:'📊', title:'Budget warning', body:`${c.name} is at ${warning[0].pct.toFixed(0)}% of budget with days remaining.` });
      }

      // Month-over-month spike
      const trend = await Analytics.getMonthlyTrend(2);
      if (trend.length === 2 && trend[0].expense > 0) {
        const change = ((trend[1].expense - trend[0].expense) / trend[0].expense) * 100;
        if (change > 20) {
          items.push({ type:'warning', icon:'📈', title:'Spending increased', body:`Expenses up ${change.toFixed(0)}% vs last month (${Utils.fmt(trend[1].expense)} vs ${Utils.fmt(trend[0].expense)}).` });
        } else if (change < -10) {
          items.push({ type:'positive', icon:'📉', title:'Spending decreased', body:`Expenses down ${Math.abs(change).toFixed(0)}% vs last month — great progress!` });
        }
      }

      // Recurring subscriptions
      const recurringTxs = expenses.filter(t => t.recurring);
      if (recurringTxs.length > 0) {
        const total = recurringTxs.reduce((s,t)=>s+t.amount,0);
        items.push({ type:'info', icon:'🔄', title:'Recurring expenses', body:`${recurringTxs.length} recurring items totaling ${Utils.fmt(total)}/month.` });
      }

      // Top vendor concentration
      if (topVendors.length > 0 && totalExpense > 0) {
        const top3 = topVendors.slice(0,3).reduce((s,v)=>s+v.amount,0);
        const pct  = ((top3/totalExpense)*100).toFixed(0);
        if (pct > 40) {
          items.push({ type:'info', icon:'🏪', title:'Top merchant concentration', body:`Your top 3 merchants account for ${pct}% of spending. Top: ${topVendors[0].vendor} at ${Utils.fmt(topVendors[0].amount)}.` });
        }
      }

      // No-spend days
      const days = Utils.daysInMonth(month, year);
      const spendDays = new Set(expenses.map(t=>t.date)).size;
      const noDays = days - spendDays;
      if (noDays > 0) {
        items.push({ type:'positive', icon:'✨', title:`${noDays} no-spend days`, body:`You had ${noDays} days with no spending this month — that's money in your pocket.` });
      }

    } catch(e) { console.error('Insights error', e); }
    return items.slice(0, 6);
  },
};

// ═══ 12. CSV IMPORT ══════════════════════════════════════════════════
const CSVImport = {
  parse(text) {
    const lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n').filter(l=>l.trim());
    const headers = this._parseLine(lines[0]);
    const rows = lines.slice(1).map(l => this._parseLine(l));
    return { headers, rows };
  },

  _parseLine(line) {
    const result = [];
    let inQ = false, cur = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { inQ = !inQ; }
      else if (c === ',' && !inQ) { result.push(cur.trim()); cur = ''; }
      else { cur += c; }
    }
    result.push(cur.trim());
    return result;
  },

  detectColumns(headers) {
    const h = headers.map(x => x.toLowerCase());
    const find = (...terms) => {
      let best = -1, bestScore = 0;
      terms.forEach((term, ti) => {
        h.forEach((name, i) => {
          const score = name.includes(term) ? (10 - ti) : 0;
          if (score > bestScore) { bestScore = score; best = i; }
        });
      });
      return { idx: best, confidence: bestScore >= 8 ? 'high' : bestScore >= 5 ? 'medium' : 'low' };
    };

    return {
      date:   find('date','time','posted','transaction date'),
      amount: find('amount','total','debit','credit','charge'),
      vendor: find('description','vendor','merchant','payee','name','memo'),
      type:   find('type','transaction type','cr/dr'),
      category: find('category','cat'),
    };
  },

  async checkDuplicates(rows, mapping) {
    const existing = await Transactions.getAll();
    const toImport = [], duplicates = [];
    rows.forEach((row, idx) => {
      const date   = row[mapping.date.idx]   || '';
      const amount = Math.abs(parseFloat((row[mapping.amount.idx]||'').replace(/[$,]/g,'')))||0;
      const vendor = row[mapping.vendor.idx] || '';
      const dup = existing.find(t => t.date === date && Math.abs(t.amount - amount) < 0.01 && t.vendor.toLowerCase() === vendor.toLowerCase());
      if (dup) duplicates.push(idx);
      else toImport.push(idx);
    });
    return { toImport, duplicates };
  },

  async importRows(rows, mapping, skipDups, applyRules) {
    let imported = 0, skipped = 0;
    const records = [];

    for (const row of rows) {
      try {
        const rawAmount = (row[mapping.amount.idx]||'').replace(/[$,()]/g,'').trim();
        const amount = Math.abs(parseFloat(rawAmount)||0);
        if (!amount) { skipped++; continue; }

        const dateRaw = row[mapping.date.idx] || Utils.today();
        const date = this._parseDate(dateRaw);
        const vendor = (row[mapping.vendor.idx] || '').trim();

        let catId = 17;
        if (mapping.category.idx >= 0) {
          const catName = (row[mapping.category.idx]||'').toLowerCase();
          const match = State.categories.find(c => c.name.toLowerCase().includes(catName) || catName.includes(c.name.toLowerCase()));
          if (match) catId = match.id;
        }
        if (applyRules) {
          const rulecat = Rules.applyToVendor(vendor);
          if (rulecat) catId = rulecat;
        }

        const type = rawAmount.startsWith('-') ? 'expense' : 'income';

        records.push({
          date, yearMonth: Utils.yearMonth(date), amount, type, categoryId: catId,
          vendor, paymentMethod: 'card', tags: [], recurring: false,
          subcategory:'', notes:'', needsWants:null, fixedVariable:null, receiptData:null,
          createdAt: new Date().toISOString(),
        });
        imported++;
      } catch(e) { skipped++; }
    }

    if (records.length) await DB.bulkPut('transactions', records);
    return { imported, skipped };
  },

  _parseDate(str) {
    if (!str) return Utils.today();
    str = str.trim();
    // Already ISO
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0,10);
    // MM/DD/YYYY or M/D/YYYY
    const p = str.split(/[\/\-\.]/);
    if (p.length === 3) {
      if (p[0].length === 4) return `${p[0]}-${p[1].padStart(2,'0')}-${p[2].padStart(2,'0')}`;
      return `${p[2].padStart(4,'20')}-${p[0].padStart(2,'0')}-${p[1].padStart(2,'0')}`;
    }
    return Utils.today();
  },
};


// ═══ 13. CHARTS ══════════════════════════════════════════════════════
const Charts = {
  _inst: {},

  _defaults() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    return {
      gridColor:   isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)',
      textColor:   isDark ? '#a09a8e' : '#5a5550',
      fontFamily:  "'JetBrains Mono', monospace",
    };
  },

  destroy(id) {
    if (this._inst[id]) { this._inst[id].destroy(); delete this._inst[id]; }
  },

  destroyAll() {
    Object.keys(this._inst).forEach(id => this.destroy(id));
  },

  _make(id, config) {
    this.destroy(id);
    const canvas = document.getElementById(id);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const chart = new Chart(ctx, config);
    this._inst[id] = chart;
    return chart;
  },

  donut(id, labels, data, colors) {
    const d = this._defaults();
    return this._make(id, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: 'transparent', hoverBorderColor: 'rgba(255,255,255,0.2)' }] },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${Utils.fmt(ctx.raw)} (${((ctx.raw/ctx.dataset.data.reduce((a,b)=>a+b,0))*100).toFixed(1)}%)` } }
        },
      }
    });
  },

  bar(id, labels, datasets, opts = {}) {
    const d = this._defaults();
    return this._make(id, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: d.textColor, font: { family: d.fontFamily, size: 11 } } }, tooltip: {} },
        scales: {
          x: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 } } },
          y: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 }, callback: v => Utils.fmt(v) }, beginAtZero: true }
        },
        ...opts,
      }
    });
  },

  line(id, labels, datasets, opts = {}) {
    const d = this._defaults();
    return this._make(id, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: d.textColor, font: { family: d.fontFamily, size: 11 } } } },
        scales: {
          x: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 } } },
          y: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 }, callback: v => Utils.fmt(v) }, beginAtZero: true }
        },
        ...opts,
      }
    });
  },

  hbar(id, labels, data, colors) {
    const d = this._defaults();
    return this._make(id, {
      type: 'bar',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderRadius: 3 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ' ' + Utils.fmt(ctx.raw) } } },
        scales: {
          x: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 }, callback: v => Utils.fmt(v) }, beginAtZero: true },
          y: { grid: { display: false }, ticks: { color: d.textColor, font: { family: d.fontFamily, size: 11 } } }
        }
      }
    });
  },

  sparkline(canvasId, dayData, month, year) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const days = Utils.daysInMonth(month, year);
    canvas.width  = canvas.offsetWidth || 300;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    const vals = Array.from({length: days}, (_, i) => dayData[i+1] || 0);
    const max  = Math.max(...vals, 1);
    const w    = canvas.width / days;
    const h    = canvas.height;
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    ctx.clearRect(0, 0, canvas.width, h);
    vals.forEach((v, i) => {
      const bh = Math.max(2, (v / max) * (h - 4));
      ctx.fillStyle = v > 0 ? 'rgba(245,166,35,0.7)' : (isDark ? '#222220' : '#e8e3da');
      ctx.fillRect(i * w + 1, h - bh, w - 2, bh);
    });
  },

  gaugeArc(canvasId, pct, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const cx = canvas.width / 2, cy = canvas.height * 0.7;
    const r  = Math.min(cx, cy) * 0.85;
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.lineWidth = 14;
    ctx.strokeStyle = isDark ? '#2a2a26' : '#ddd8ce';
    ctx.stroke();

    // Fill arc
    const clampedPct = Utils.clamp(pct, 0, 100);
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + (clampedPct / 100) * Math.PI);
    ctx.strokeStyle = color || '#f5a623';
    ctx.stroke();

    // Center text
    ctx.font = 'bold 18px JetBrains Mono, monospace';
    ctx.fillStyle = isDark ? '#f2ede4' : '#1a1916';
    ctx.textAlign = 'center';
    ctx.fillText(`${clampedPct.toFixed(0)}%`, cx, cy + 6);
  },

  heatmap(canvasId, dayData, month, year) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const days  = Utils.daysInMonth(month, year);
    const firstDow = new Date(year, month - 1, 1).getDay();
    const cols  = 7, cellSize = 38, pad = 6;
    const rows  = Math.ceil((firstDow + days) / 7);
    canvas.width  = cols * (cellSize + pad) + 40;
    canvas.height = rows * (cellSize + pad) + 30;
    const ctx   = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const max   = Math.max(...Object.values(dayData), 1);
    const labels = ['S','M','T','W','T','F','S'];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font      = '10px JetBrains Mono, monospace';
    ctx.fillStyle = isDark ? '#6b6560' : '#908880';
    ctx.textAlign = 'center';
    labels.forEach((l,i) => ctx.fillText(l, i * (cellSize+pad) + cellSize/2 + 20, 12));

    for (let d = 1; d <= days; d++) {
      const pos  = firstDow + d - 1;
      const col  = pos % 7, row = Math.floor(pos / 7);
      const x    = col * (cellSize + pad) + 20;
      const y    = row * (cellSize + pad) + 20;
      const val  = dayData[d] || 0;
      const intensity = val / max;
      ctx.fillStyle = val > 0 ? `rgba(245,166,35,${0.15 + intensity * 0.85})` : (isDark ? '#1c1c19' : '#e8e3da');
      ctx.beginPath();
      ctx.roundRect(x, y, cellSize, cellSize, 4);
      ctx.fill();
      ctx.fillStyle = isDark ? '#a09a8e' : '#5a5550';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText(String(d), x + cellSize/2, y + 14);
      if (val > 0) {
        ctx.fillStyle = intensity > 0.6 ? '#fff' : (isDark ? '#f2ede4' : '#1a1916');
        ctx.font = '9px JetBrains Mono, monospace';
        ctx.fillText(Utils.fmt(val).replace(/\.\d+$/,''), x + cellSize/2, y + cellSize - 8);
      }
    }
  },

  goalRing(size, pct, color) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    const r = (size - 8) / 2, cx = size/2, cy = size/2;
    const circ = 2 * Math.PI * r;
    const dash = (pct/100) * circ;
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const bg = document.createElementNS('http://www.w3.org/2000/svg','circle');
    bg.setAttribute('cx',cx); bg.setAttribute('cy',cy); bg.setAttribute('r',r);
    bg.setAttribute('fill','none'); bg.setAttribute('stroke', isDark?'#2a2a26':'#ddd8ce'); bg.setAttribute('stroke-width','6');
    const fill = document.createElementNS('http://www.w3.org/2000/svg','circle');
    fill.setAttribute('cx',cx); fill.setAttribute('cy',cy); fill.setAttribute('r',r);
    fill.setAttribute('fill','none'); fill.setAttribute('stroke',color); fill.setAttribute('stroke-width','6');
    fill.setAttribute('stroke-dasharray',`${dash} ${circ-dash}`);
    fill.setAttribute('stroke-dashoffset', circ/4);
    fill.setAttribute('stroke-linecap','round');
    const text = document.createElementNS('http://www.w3.org/2000/svg','text');
    text.setAttribute('x',cx); text.setAttribute('y',cy+5);
    text.setAttribute('text-anchor','middle');
    text.setAttribute('font-size','12'); text.setAttribute('font-family','JetBrains Mono, monospace');
    text.setAttribute('font-weight','700');
    text.setAttribute('fill', isDark?'#f2ede4':'#1a1916');
    text.textContent = `${Math.round(pct)}%`;
    svg.appendChild(bg); svg.appendChild(fill); svg.appendChild(text);
    return svg;
  },
};

// ═══ 14. UI ══════════════════════════════════════════════════════════
const UI = {
  $(s) { return document.querySelector(s); },
  $$(s) { return [...document.querySelectorAll(s)]; },

  toast(msg, type = 'info', duration = 3500, undoFn = null) {
    const icons = { success:'✓', error:'✕', warning:'⚠', info:'ℹ' };
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type]||'ℹ'}</span><span class="toast-msg">${Utils.esc(msg)}</span>`;
    if (undoFn) {
      const ub = document.createElement('button');
      ub.className = 'toast-undo'; ub.textContent = 'UNDO';
      ub.onclick = () => { undoFn(); el.remove(); };
      el.appendChild(ub);
    }
    const db = document.createElement('button');
    db.className = 'toast-dismiss'; db.textContent = '✕';
    db.onclick = () => el.remove();
    el.appendChild(db);
    stack.appendChild(el);
    setTimeout(() => el.remove(), duration);
  },

  openModal(id) {
    const el = document.getElementById(`modal-${id}-backdrop`);
    if (el) { el.classList.add('open'); el.setAttribute('aria-hidden','false'); }
  },

  closeModal(id) {
    const el = document.getElementById(`modal-${id}-backdrop`);
    if (el) { el.classList.remove('open'); el.setAttribute('aria-hidden','true'); }
  },

  closeAllModals() {
    this.$$('.modal-backdrop').forEach(el => { el.classList.remove('open'); el.setAttribute('aria-hidden','true'); });
  },

  confirm(msg, title = 'Confirm') {
    return new Promise(resolve => {
      document.getElementById('modal-confirm-title').textContent = title;
      document.getElementById('modal-confirm-text').textContent  = msg;
      this.openModal('confirm');
      const ok  = document.getElementById('btn-confirm-ok');
      const can = document.getElementById('btn-confirm-cancel');
      const done = (val) => {
        this.closeModal('confirm');
        ok.replaceWith(ok.cloneNode(true));
        can.replaceWith(can.cloneNode(true));
        resolve(val);
      };
      document.getElementById('btn-confirm-ok').onclick     = () => done(true);
      document.getElementById('btn-confirm-cancel').onclick = () => done(false);
    });
  },

  setError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('hidden', !msg);
    const input = document.getElementById(id.replace('-error',''));
    if (input) input.classList.toggle('error', !!msg);
  },

  clearErrors(...ids) { ids.forEach(id => this.setError(id, '')); },

  populateCatSelect(selectEl, selectedId = null, includeBlank = false) {
    if (!selectEl) return;
    selectEl.innerHTML = includeBlank ? '<option value="">— Select —</option>' : '';
    State.categories.filter(c => c.id !== 18).forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = `${c.icon} ${c.name}`;
      if (selectedId && c.id === Number(selectedId)) o.selected = true;
      selectEl.appendChild(o);
    });
  },

  formatAmount(amount, type) {
    const s = Utils.fmt(amount);
    return type === 'income' ? `+${s}` : `−${s}`;
  },

  tagsWidget: {
    tags: [],
    init(wrapId, inputId, initial = []) {
      this.tags = [...initial];
      this._wrap  = document.getElementById(wrapId);
      this._input = document.getElementById(inputId);
      this._render();
      this._input.onkeydown = (e) => {
        if ((e.key === 'Enter' || e.key === ',') && this._input.value.trim()) {
          e.preventDefault();
          const tag = this._input.value.replace(',','').trim();
          if (tag && !this.tags.includes(tag)) this.tags.push(tag);
          this._input.value = '';
          this._render();
        } else if (e.key === 'Backspace' && !this._input.value && this.tags.length) {
          this.tags.pop(); this._render();
        }
      };
      this._wrap.onclick = () => this._input.focus();
    },
    _render() {
      const chips = this._wrap.querySelectorAll('.tag');
      chips.forEach(c => c.remove());
      this.tags.forEach(tag => {
        const chip = document.createElement('div');
        chip.className = 'tag';
        chip.innerHTML = `${Utils.esc(tag)} <span style="cursor:pointer;margin-left:3px" data-tag="${Utils.esc(tag)}">✕</span>`;
        chip.querySelector('span').onclick = (e) => {
          e.stopPropagation();
          this.tags = this.tags.filter(t=>t!==tag);
          this._render();
        };
        this._wrap.insertBefore(chip, this._input);
      });
    },
    get() { return [...this.tags]; }
  },

  vendorAutocomplete: {
    _vendors: [],
    _active: -1,
    async init(inputId, listId) {
      this._input = document.getElementById(inputId);
      this._list  = document.getElementById(listId);
      this._vendors = await Transactions.getVendors();
      this._input.addEventListener('input', () => this._show());
      this._input.addEventListener('keydown', (e) => {
        const items = this._list.querySelectorAll('.autocomplete-item');
        if (e.key === 'ArrowDown') { e.preventDefault(); this._active = Math.min(this._active+1, items.length-1); this._highlight(items); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); this._active = Math.max(this._active-1, -1); this._highlight(items); }
        else if (e.key === 'Enter' && this._active >= 0 && items[this._active]) {
          e.preventDefault(); this._input.value = items[this._active].textContent; this._list.classList.remove('open'); this._active=-1;
        } else if (e.key === 'Escape') { this._list.classList.remove('open'); }
      });
      document.addEventListener('click', (e) => { if (!this._input.contains(e.target)) this._list.classList.remove('open'); });
    },
    _show() {
      const q = this._input.value.toLowerCase();
      if (!q) { this._list.classList.remove('open'); return; }
      const matches = this._vendors.filter(v => v.toLowerCase().includes(q)).slice(0,8);
      this._list.innerHTML = matches.map(v => `<div class="autocomplete-item">${Utils.esc(v)}</div>`).join('');
      this._list.querySelectorAll('.autocomplete-item').forEach(el => {
        el.onclick = () => { this._input.value = el.textContent; this._list.classList.remove('open'); }
      });
      this._list.classList.toggle('open', matches.length > 0);
      this._active = -1;
    },
    _highlight(items) { items.forEach((el,i) => el.classList.toggle('focused', i===this._active)); }
  },
};

// ═══ 15. QUICK ENTRY PARSER ══════════════════════════════════════════
const QuickEntry = {
  _catKeywords: {
    'groceries':['grocer','food','heb','walmart','kroger','whole','aldi','market'],
    'dining':   ['restaur','cafe','coffee','lunch','dinner','breakfast','pizza','sushi','burger','taco','chipotle','mcdonald','domino','kfc','subway'],
    'transport':['gas','uber','lyft','transit','bus','train','parking','toll','shell','chevron','exxon','bp'],
    'housing':  ['rent','mortgage','lease','hoa'],
    'health':   ['doctor','pharmacy','hospital','medical','dental','cvs','walgreen','prescri'],
    'entertainment':['movie','netflix','hulu','spotify','disney','games','steam'],
    'shopping': ['amazon','target','ebay','etsy','bestbuy','best buy','mall'],
    'utilities':['electric','water','gas bill','internet','phone','comcast','atandt','verizon'],
    'fitness':  ['gym','fitness','yoga','crossfit','planet fitness'],
    'subscriptions':['subscription','monthly plan','annual plan'],
    'salary':   ['salary','paycheck','payroll','direct deposit'],
    'income':   ['income','revenue','freelance','invoice','payment received'],
  },

  _catMap: {
    'groceries':2,'dining':1,'transport':3,'housing':4,'health':5,
    'entertainment':6,'shopping':7,'utilities':8,'fitness':11,'subscriptions':13,
  },

  parse(text) {
    if (!text.trim()) return null;
    const parts = text.trim().toLowerCase().split(/\s+/);
    let amount = null, vendor = '', categoryId = null, type = 'expense', needsWants = null, fixedVariable = null;

    // Extract amount (first or second token that's a number)
    parts.forEach(p => {
      if (amount === null) {
        const n = parseFloat(p.replace(/[$,]/g,''));
        if (!isNaN(n) && n > 0) amount = n;
      }
    });
    if (!amount) return null;

    // Check type keywords
    if (/income|salary|paycheck|payroll|revenue|freelance/i.test(text)) type = 'income';
    if (/\bwants?\b/i.test(text)) needsWants = 'wants';
    if (/\bneeds?\b/i.test(text)) needsWants = 'needs';
    if (/\bfixed\b/i.test(text)) fixedVariable = 'fixed';
    if (/\bvariable\b/i.test(text)) fixedVariable = 'variable';

    // Detect category from keywords
    for (const [cat, words] of Object.entries(this._catKeywords)) {
      if (words.some(w => text.toLowerCase().includes(w))) {
        categoryId = this._catMap[cat] || null;
        break;
      }
    }

    // Try rule-based matching
    if (!categoryId) {
      const ruleMatch = Rules.applyToVendor(text);
      if (ruleMatch) categoryId = ruleMatch;
    }

    // Vendor: take non-amount, non-keyword words
    const stopWords = new Set(['income','expense','wants','needs','fixed','variable','salary','subscription','groceries','transport']);
    vendor = parts.filter(p => {
      const n = parseFloat(p.replace(/[$,]/g,''));
      return isNaN(n) && !stopWords.has(p) && p.length > 1;
    }).join(' ').replace(/\b\w/g, l=>l.toUpperCase());

    return { amount, vendor: vendor.trim(), categoryId: categoryId || 17, type, needsWants, fixedVariable };
  },

  async handle(text) {
    const parsed = this.parse(text);
    if (!parsed) { UI.toast('Could not parse — try: "47.50 groceries" or "netflix 15.99"', 'warning'); return null; }
    const id = await Transactions.add({ ...parsed, date: Utils.today() });
    const cat = State.getCat(parsed.categoryId);
    const confirm = document.getElementById('quick-entry-confirm');
    confirm.innerHTML = `✓ Added ${Utils.fmt(parsed.amount)} → ${Utils.esc(cat.icon)} ${Utils.esc(cat.name)} <a onclick="Views.Transactions.openEdit(${id})">EDIT</a>`;
    confirm.classList.add('show');
    setTimeout(() => confirm.classList.remove('show'), 4000);
    await Views.Dashboard.refresh();
    return id;
  },
};

// ═══ 16. ROUTER ══════════════════════════════════════════════════════
const Router = {
  _routes: ['dashboard','transactions','budget','analytics','goals','rules','import-export','reports','settings'],
  current: null,

  init() {
    window.addEventListener('hashchange', () => this._handle());
    this._handle();
  },

  navigate(view) {
    window.location.hash = view;
  },

  _handle() {
    const hash = window.location.hash.replace('#','') || 'dashboard';
    const view = this._routes.includes(hash) ? hash : 'dashboard';
    this._render(view);
  },

  _render(view) {
    if (this.current === view && document.getElementById(`view-${view}`)?.classList.contains('active')) {
      Views[this._key(view)]?.refresh?.();
      return;
    }
    this.current = view;
    Charts.destroyAll();

    document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
    const el = document.getElementById(`view-${view}`);
    if (el) el.classList.add('active');

    document.querySelectorAll('.nav-item, .mobile-tab[data-view]').forEach(el => {
      const active = el.dataset.view === view;
      el.classList.toggle('active', active);
      if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
    });
    document.getElementById('drawer-backdrop').classList.remove('open');
    document.getElementById('sidebar').classList.remove('drawer-open');
    document.getElementById('main-content').scrollTop = 0;

    const titles = { dashboard:'Dashboard', transactions:'Transactions', budget:'Budget', analytics:'Analytics', goals:'Goals', rules:'Rules', 'import-export':'Import / Export', reports:'Reports', settings:'Settings' };
    document.getElementById('topbar-title').textContent = titles[view] || 'PennyWise+';

    const key = this._key(view);
    Views[key]?.render?.();
  },

  _key(view) {
    const map = { 'import-export':'ImportExport', 'dashboard':'Dashboard', 'transactions':'Transactions', 'budget':'Budget', 'analytics':'Analytics', 'goals':'Goals', 'rules':'Rules', 'reports':'Reports', 'settings':'Settings' };
    return map[view] || view.charAt(0).toUpperCase() + view.slice(1);
  },
};

// ═══ 17. VIEWS ═══════════════════════════════════════════════════════
const Views = {

  // ── DASHBOARD ──────────────────────────────────────────────────
  Dashboard: {
    async render() { await this.refresh(); },

    async refresh() {
      const period = State.dashPeriod;
      const m = State.dashMonth, y = State.dashYear;

      let summary, label;
      if (period === 'week') {
        const ws = await Transactions.getWeeklySummary(0);
        summary = {
          totalIncome: ws.income, totalExpense: ws.spent,
          netSavings: ws.income - ws.spent,
          savingsRate: ws.income > 0 ? ((ws.income - ws.spent) / ws.income) * 100 : 0,
          byCategory: {}, topVendors: [],
        };
        const start = new Date(ws.start + 'T00:00:00'), end = new Date(ws.end + 'T00:00:00');
        label = `${start.toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${end.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}`;
        const txs = await Transactions.getByDateRange(ws.start, ws.end);
        txs.filter(t=>t.type==='expense').forEach(t => {
          summary.byCategory[t.categoryId] = (summary.byCategory[t.categoryId]||0) + t.amount;
        });
        this._renderWeekly(ws);
        document.getElementById('weekly-summary-card').classList.remove('hidden');
      } else {
        summary = await Transactions.getSummary(m, y);
        label = Utils.monthLabel(m, y);
        document.getElementById('weekly-summary-card').classList.add('hidden');
      }

      const { totalExpense, totalIncome, netSavings, savingsRate } = summary;
      // These badges are computed from existing records. No new data, history or spending incentives.
      const [monthRecords, monthBudgets, savingsGoals] = await Promise.all([
        Transactions.getByDateRange(`${y}-${String(m).padStart(2,'0')}-01`, `${y}-${String(m).padStart(2,'0')}-${new Date(y,m,0).getDate()}`),
        Budgets.getForMonth(m,y), Goals.getAll()
      ]);
      const milestoneStatus = { records: monthRecords.length > 0, budget: monthBudgets.some(b=>Number(b.amount)>0), goals: savingsGoals.some(g=>Number(g.targetAmount)>0) };
      const count = Object.values(milestoneStatus).filter(Boolean).length;
      document.getElementById('milestone-count').textContent = `${count} / 3`;
      document.getElementById('milestone-progress').value = count;
      document.querySelectorAll('[data-milestone]').forEach(row=>{
        const done=milestoneStatus[row.dataset.milestone];
        row.classList.toggle('done',done);
        row.querySelector('.milestone-check').textContent=done?'✓':'○';
        row.setAttribute('aria-label',row.querySelector('strong').textContent + (done?' — completed':' — not yet completed'));
      });
      document.getElementById('dash-period-label').textContent = label;

      // Onboarding
      const hasData = totalExpense > 0 || totalIncome > 0;
      document.getElementById('onboarding-card').classList.toggle('hidden', hasData);
      document.getElementById('restore-zone').classList.toggle('hidden', hasData);

      // Stats
      document.getElementById('stat-income').textContent  = Utils.fmt(totalIncome);
      document.getElementById('stat-expense').textContent = Utils.fmt(totalExpense);
      document.getElementById('stat-savings').textContent = Utils.fmt(netSavings);
      document.getElementById('stat-savings').className   = `stat-value ${netSavings >= 0 ? 'savings' : 'expense'}`;
      document.getElementById('stat-savings-rate').textContent = `${Math.max(0,savingsRate).toFixed(0)}% saved`;

      // Health score (month only)
      if (period === 'month') {
        const score = await Analytics.healthScore(m, y);
        if (score !== null) {
          const el = document.getElementById('stat-health');
          el.textContent = score;
          el.className = `stat-value ${score>=70?'income':score>=40?'accent':'expense'}`;
          document.getElementById('stat-health-label').textContent = score>=70?'Healthy finances':score>=40?'Doing okay':'Needs attention';
        }
      }

      // Split bar
      if (totalIncome > 0 || totalExpense > 0) {
        const total = Math.max(totalIncome, totalExpense);
        document.getElementById('split-income').style.width  = `${(totalIncome/total)*100}%`;
        document.getElementById('split-expense').style.width = `${(totalExpense/total)*100}%`;
        document.getElementById('split-bar-label').textContent = netSavings >= 0 ? `${Utils.fmt(netSavings)} ahead` : `${Utils.fmt(Math.abs(netSavings))} over`;
      }

      // Trend chart
      const trend = await Analytics.getMonthlyTrend(6);
      const tLabels = trend.map(t=>t.label);
      Charts.bar('chart-trend', tLabels, [
        { label:'Income',   data: trend.map(t=>t.income),  backgroundColor:'rgba(76,175,130,0.7)',  borderRadius:3 },
        { label:'Expenses', data: trend.map(t=>t.expense), backgroundColor:'rgba(224,92,92,0.7)',   borderRadius:3 },
      ]);

      // Donut
      const cats = await Analytics.getSpendingByCategory(m, y);
      const top5 = cats.slice(0,5);
      const other = cats.slice(5).reduce((s,c)=>s+c.amount,0);
      const dLabels = [...top5.map(c=>c.name), ...(other>0?['Other']:[])];
      const dData   = [...top5.map(c=>c.amount), ...(other>0?[other]:[])];
      const dColors = [...top5.map(c=>c.color), ...(other>0?['#555']:[] )];
      Charts.donut('chart-donut', dLabels, dData, dColors);

      // Donut legend
      const legend = document.getElementById('donut-legend');
      legend.innerHTML = top5.map(c=>`
        <div style="display:flex;align-items:center;gap:8px;font-size:var(--text-xs)">
          <div style="width:8px;height:8px;border-radius:50%;background:${c.color};flex-shrink:0"></div>
          <span style="flex:1;color:var(--text-secondary)">${Utils.esc(c.icon)} ${Utils.esc(c.name)}</span>
          <span style="font-family:var(--font-mono);color:var(--text-primary)">${Utils.fmt(c.amount)}</span>
          <span style="color:var(--text-muted)">${c.pct.toFixed(0)}%</span>
        </div>`).join('');

      // 50/30/20 rule
      const nw = await Analytics.getNeedsWants(m, y);
      const incomeBase = Math.max(totalIncome, totalExpense, 1);
      document.getElementById('rule-needs').style.width   = `${Math.min(100,(nw.needs/incomeBase)*100)}%`;
      document.getElementById('rule-wants').style.width   = `${Math.min(100,(nw.wants/incomeBase)*100)}%`;
      document.getElementById('rule-savings').style.width = `${Math.min(100,(Math.max(0,netSavings)/incomeBase)*100)}%`;
      const nwTotal = nw.needs + nw.wants + Math.max(0,netSavings);
      document.getElementById('rule-needs-pct').textContent   = nwTotal>0?`${((nw.needs/incomeBase)*100).toFixed(0)}%`:'0%';
      document.getElementById('rule-wants-pct').textContent   = nwTotal>0?`${((nw.wants/incomeBase)*100).toFixed(0)}%`:'0%';
      document.getElementById('rule-savings-pct').textContent = `${Math.max(0,(netSavings/incomeBase)*100).toFixed(0)}%`;

      // Insights
      const insights = await Insights.generate(m, y);
      const iList = document.getElementById('insights-list');
      if (insights.length) {
        iList.innerHTML = insights.map(ins=>`
          <div class="insight-item ${ins.type}">
            <div class="insight-icon">${Utils.esc(ins.icon)}</div>
            <div class="insight-body">
              <div class="insight-title">${Utils.esc(ins.title)}</div>
              <div class="insight-text">${Utils.esc(ins.body)}</div>
            </div>
          </div>`).join('');
      } else {
        iList.innerHTML = '<div class="empty-state" style="padding:20px"><div class="empty-state-text">Add transactions to see insights</div></div>';
      }

      // Budget quick-look
      const bProgress = await Budgets.getProgress(m, y);
      const bWrap = document.getElementById('budget-quicklook');
      if (bProgress.length) {
        bWrap.innerHTML = bProgress.slice(0,5).map(b => {
          const cat = State.getCat(b.categoryId);
          const pct = Utils.clamp(b.pct, 0, 100);
          const fillClass = b.status==='over'?'danger':b.status==='warning'?'warning':'';
          return `<div style="margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;font-size:var(--text-xs);margin-bottom:4px">
              <span style="color:var(--text-secondary)">${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}</span>
              <span style="font-family:var(--font-mono);color:var(--text-${b.status==='over'?'expense':b.status==='warning'?'warning':'muted'})">${Utils.fmt(b.spent)} / ${Utils.fmt(b.amount)}</span>
            </div>
            <div class="progress-bar-wrap"><div class="progress-bar-fill ${fillClass}" style="width:${pct}%"></div></div>
          </div>`;
        }).join('');
      } else {
        bWrap.innerHTML = '<div style="font-size:var(--text-xs);color:var(--text-muted)">No budgets set — <a onclick="App.navigate(\'budget\')">set budgets</a></div>';
      }

      // Month comparison table
      const trendData = await Analytics.getMonthlyTrend(3);
      const compWrap = document.getElementById('comparison-table-wrap');
      const curYM = `${y}-${String(m).padStart(2,'0')}`;
      compWrap.innerHTML = trendData.length ? `<table class="comparison-table">
        <thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Net</th><th>Rate</th></tr></thead>
        <tbody>${trendData.map(t=>{
          const ym=`${t.year}-${String(t.month).padStart(2,'0')}`;
          const isCur = ym===curYM;
          return `<tr class="${isCur?'current-month':''}">
            <td>${t.label} ${t.year}</td>
            <td class="is-income">${Utils.fmt(t.income)}</td>
            <td class="is-expense">${Utils.fmt(t.expense)}</td>
            <td class="${t.net>=0?'is-savings':'is-expense'}">${Utils.fmt(t.net)}</td>
            <td style="font-family:var(--font-mono)">${t.income>0?(t.net/t.income*100).toFixed(0):0}%</td>
          </tr>`;}).join('')}
        </tbody></table>` : '<div class="empty-state" style="padding:24px"><div class="empty-state-text">Add transactions to see monthly comparison</div></div>';

      // Freshness warning
      const allTx = await Transactions.getAll();
      if (allTx.length > 0) {
        const lastDate = new Date(allTx[0].date + 'T00:00:00');
        const diffDays = Math.floor((new Date() - lastDate) / 86400000);
        const fw = document.getElementById('freshness-warning');
        if (diffDays >= CONFIG.WARN_DAYS_NO_TX) {
          document.getElementById('freshness-text').textContent = `No transactions in ${diffDays} days — keep your records current.`;
          fw.classList.remove('hidden');
        } else { fw.classList.add('hidden'); }
      }
    },

    _renderWeekly(ws) {
      const body = document.getElementById('weekly-summary-body');
      const pctDir = ws.pctChange >= 0 ? '↑' : '↓';
      const pctColor = ws.pctChange <= 0 ? 'var(--income)' : 'var(--expense)';
      body.innerHTML = `
        <div class="weekly-metric"><span class="weekly-metric-label">Total spent this week</span><span class="weekly-metric-value">${Utils.fmt(ws.spent)}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">vs last week</span><span class="weekly-metric-value" style="color:${pctColor}">${pctDir} ${Math.abs(ws.pctChange).toFixed(0)}%</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">Top category</span><span class="weekly-metric-value">${ws.topCat ? Utils.esc(ws.topCat.icon)+' '+Utils.esc(ws.topCat.name) : '—'}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">No-spend days</span><span class="weekly-metric-value" style="color:var(--income)">${ws.noSpendDays} / 7</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">Income this week</span><span class="weekly-metric-value" style="color:var(--income)">${Utils.fmt(ws.income)}</span></div>`;
    },
  },

  // ── TRANSACTIONS ───────────────────────────────────────────────
  Transactions: {
    async render() {
      Categories.populate(document.getElementById('tx-filter-category'), true);
      this._populateMonths();
      this._bindFilters();
      await this.refresh();
    },

    _populateMonths() {
      const sel = document.getElementById('tx-filter-month');
      sel.innerHTML = '<option value="">All months</option>';
      const now = new Date(), months = [];
      for (let i=0; i<24; i++) {
        const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
        months.push({ month: d.getMonth()+1, year: d.getFullYear(), label: d.toLocaleDateString('en-US',{month:'long',year:'numeric'}) });
      }
      months.forEach(m => {
        const o = document.createElement('option'); o.value = `${m.year}-${m.month}`;
        o.textContent = m.label; sel.appendChild(o);
      });
    },

    _bindFilters() {
      const debouncedRefresh = Utils.debounce(() => this.refresh(), 250);
      document.getElementById('tx-search').oninput = e => { State.txFilters.search = e.target.value; State.txPage=1; debouncedRefresh(); };
      document.getElementById('tx-filter-category').onchange = e => { State.txFilters.categoryId = e.target.value; State.txPage=1; this.refresh(); };
      document.getElementById('tx-filter-type').onchange     = e => { State.txFilters.type = e.target.value; State.txPage=1; this.refresh(); };
      document.getElementById('tx-filter-payment').onchange  = e => { State.txFilters.payment = e.target.value; State.txPage=1; this.refresh(); };
      document.getElementById('tx-filter-month').onchange    = e => {
        const [y,m] = (e.target.value||'').split('-');
        State.txFilters.month = m||''; State.txFilters.year = y||''; State.txPage=1; this.refresh();
      };
      document.getElementById('tx-filter-date-start').onchange = e => { State.txFilters.dateStart = e.target.value; State.txPage=1; this.refresh(); };
      document.getElementById('tx-filter-date-end').onchange   = e => { State.txFilters.dateEnd = e.target.value; State.txPage=1; this.refresh(); };
      document.getElementById('tx-search').value = State.txFilters.search || '';
      document.getElementById('tx-filter-date-start').value = State.txFilters.dateStart || '';
      document.getElementById('tx-filter-date-end').value   = State.txFilters.dateEnd || '';
      document.querySelectorAll('.data-table th[data-sort]').forEach(th => {
        th.onclick = () => {
          if (State.txSort.col === th.dataset.sort) State.txSort.dir = State.txSort.dir==='asc'?'desc':'asc';
          else { State.txSort.col = th.dataset.sort; State.txSort.dir = 'desc'; }
          this.refresh();
        };
      });
    },

    async refresh() {
      let txs = await Transactions.getFiltered();
      txs = this._sort(txs);
      const total = txs.length;
      const page  = State.txPage;
      const start = (page-1) * CONFIG.PAGE_SIZE;
      const slice = txs.slice(start, start + CONFIG.PAGE_SIZE);

      document.getElementById('tx-count-label').textContent = `${total} transaction${total!==1?'s':''}`;
      document.getElementById('tx-empty').classList.toggle('hidden', total > 0);
      document.getElementById('tx-table-wrap').style.display = total > 0 ? '' : 'none';

      // Table
      const tbody = document.getElementById('tx-tbody');
      tbody.innerHTML = slice.map(t => {
        const cat = State.getCat(t.categoryId);
        const ym  = `${t.date}`;
        const tags = (t.tags||[]).map(tag=>`<span class="tag">${Utils.esc(tag)}</span>`).join('');
        const receipt = t.receiptData ? `<span class="receipt-icon" title="View receipt" data-id="${t.id}">📷</span>` : '';
        return `<tr>
          <td><span title="${t.date}" style="font-family:var(--font-mono);font-size:var(--text-xs)">${Utils.fmtRelative(t.date)}</span></td>
          <td><span class="truncate" style="max-width:160px;display:inline-block" title="${Utils.esc(t.vendor)}">${Utils.esc(t.vendor)||'<em style="color:var(--text-muted)">—</em>'}</span>${receipt}</td>
          <td><span class="badge" style="background:${cat.color}22;color:${cat.color}">${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}</span></td>
          <td class="amount-cell ${t.type}">${this._fmtAmt(t)}</td>
          <td><span style="font-size:var(--text-xs);color:var(--text-muted)">${CONFIG.PAYMENT_LABELS[t.paymentMethod]||t.paymentMethod}</span></td>
          <td>${t.needsWants?`<span class="badge badge-${t.needsWants}">${t.needsWants}</span>`:''} ${t.recurring?'<span class="badge badge-recurring">↻</span>':''} ${tags}</td>
          <td>
            <div class="row-actions">
              <button class="btn-icon btn-sm" title="Edit" data-action="edit" data-id="${t.id}">✎</button>
              <button class="btn-icon btn-sm" title="Duplicate" data-action="dup" data-id="${t.id}">⧉</button>
              <button class="btn-icon btn-sm" title="Delete" data-action="del" data-id="${t.id}" style="color:var(--danger)">✕</button>
            </div>
          </td>
        </tr>`;
      }).join('');

      // Mobile cards
      const cardList = document.getElementById('tx-card-list');
      cardList.innerHTML = slice.map(t => {
        const cat = State.getCat(t.categoryId);
        return `<div class="tx-card" data-id="${t.id}">
          <div class="tx-card-icon" style="background:${cat.color}22">${Utils.esc(cat.icon)}</div>
          <div class="tx-card-body">
            <div class="tx-card-vendor">${Utils.esc(t.vendor||'Unnamed')}</div>
            <div class="tx-card-meta">${Utils.fmtDate(t.date,'short')} · ${Utils.esc(cat.name)}</div>
          </div>
          <div class="tx-card-amount ${t.type}">${this._fmtAmt(t)}</div>
          <button class="btn-icon" data-action="edit" data-id="${t.id}">✎</button>
        </div>`;
      }).join('');

      // Pagination
      const pages = Math.ceil(total / CONFIG.PAGE_SIZE);
      document.getElementById('tx-pagination-info').textContent = total > 0 ? `${start+1}–${Math.min(start+CONFIG.PAGE_SIZE,total)} of ${total}` : '';
      document.getElementById('btn-tx-prev').disabled = page <= 1;
      document.getElementById('btn-tx-next').disabled = page >= pages;

      // Sort indicators
      document.querySelectorAll('.data-table th[data-sort]').forEach(th => {
        th.classList.remove('sort-asc','sort-desc');
        if (th.dataset.sort === State.txSort.col) th.classList.add(`sort-${State.txSort.dir}`);
      });

      // Event delegation
      tbody.onclick = (e) => this._handleAction(e);
      cardList.onclick = (e) => this._handleAction(e);
      tbody.querySelectorAll('.receipt-icon').forEach(el => {
        el.onclick = async (e) => { e.stopPropagation(); const tx = await DB.get('transactions', Number(el.dataset.id)); if(tx?.receiptData){ document.getElementById('receipt-lightbox-img').src=tx.receiptData; UI.openModal('receipt'); }};
      });
    },

    _fmtAmt(t) {
      return t.type==='income' ? `+${Utils.fmt(t.amount)}` : `−${Utils.fmt(t.amount)}`;
    },

    _sort(txs) {
      return [...txs].sort((a,b) => {
        let va = a[State.txSort.col], vb = b[State.txSort.col];
        if (State.txSort.col==='amount') { va=a.amount; vb=b.amount; }
        if (State.txSort.col==='category') { va=State.getCat(a.categoryId).name; vb=State.getCat(b.categoryId).name; }
        if (va < vb) return State.txSort.dir==='asc'?-1:1;
        if (va > vb) return State.txSort.dir==='asc'?1:-1;
        return 0;
      });
    },

    async _handleAction(e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      if (btn.dataset.action === 'edit') this.openEdit(id);
      if (btn.dataset.action === 'dup')  { await Transactions.duplicate(id); await this.refresh(); UI.toast('Duplicated','success'); }
      if (btn.dataset.action === 'del')  this.deleteWithUndo(id);
    },

    async deleteWithUndo(id) {
      const tx = await DB.get('transactions', id);
      if (!tx) return;
      await Transactions.delete(id);
      await this.refresh();
      Views.Dashboard.refresh();
      let cancelled = false;
      UI.toast(`Deleted: ${tx.vendor||Utils.fmt(tx.amount)}`, 'info', 5000, async () => {
        cancelled = true;
        await DB.put('transactions', tx);
        await this.refresh();
        Views.Dashboard.refresh();
        UI.toast('Restored','success');
      });
    },

    openAdd() {
      State.editingTxId = null;
      this._openModal(null);
    },

    async openEdit(id) {
      const tx = await DB.get('transactions', id);
      if (!tx) return;
      State.editingTxId = id;
      this._openModal(tx);
    },

    _openModal(tx) {
      document.getElementById('modal-tx-title').textContent = tx ? 'Edit Transaction' : 'Add Transaction';
      document.getElementById('btn-tx-delete').classList.toggle('hidden', !tx);

      document.getElementById('tx-date').value = tx?.date || Utils.today();
      document.getElementById('tx-amount').value = tx?.amount || '';
      document.getElementById('tx-subcategory').value = tx?.subcategory || '';
      document.getElementById('tx-vendor').value = tx?.vendor || '';
      document.getElementById('tx-notes').value = tx?.notes || '';
      document.getElementById('tx-recurring').checked = !!tx?.recurring;
      document.getElementById('tx-recurring-opts').classList.toggle('hidden', !tx?.recurring);
      document.getElementById('tx-recurring-interval').value = tx?.recurringInterval || 'monthly';

      UI.populateCatSelect(document.getElementById('tx-category'), tx?.categoryId);
      document.getElementById('tx-payment').value = tx?.paymentMethod || 'card';

      // Type toggle
      const isIncome = tx?.type === 'income';
      document.getElementById('tx-type-expense').classList.toggle('active-expense', !isIncome);
      document.getElementById('tx-type-income').classList.toggle('active-income', isIncome);
      document.getElementById('tx-type-expense').dataset.active = (!isIncome).toString();
      document.getElementById('tx-type-income').dataset.active  = isIncome.toString();

      // Radio groups
      document.querySelectorAll('input[name="tx-needs-wants"]').forEach(r => r.checked = r.value === (tx?.needsWants||''));
      document.querySelectorAll('input[name="tx-fixed-var"]').forEach(r => r.checked = r.value === (tx?.fixedVariable||''));
      document.querySelectorAll('.radio-option').forEach(el => el.classList.toggle('selected', el.querySelector('input')?.checked));

      // Receipt preview
      const rp = document.getElementById('tx-receipt-preview');
      if (tx?.receiptData) { rp.src = tx.receiptData; rp.classList.remove('hidden'); }
      else { rp.src=''; rp.classList.add('hidden'); }

      // Tags
      UI.tagsWidget.init('tags-input-wrap','tx-tags-input', tx?.tags||[]);
      UI.clearErrors('tx-date-error','tx-amount-error');
      UI.openModal('tx');
      document.getElementById('tx-amount').focus();
    },

    async save() {
      const date   = document.getElementById('tx-date').value;
      const amount = parseFloat(document.getElementById('tx-amount').value);
      let valid = true;

      if (!date) { UI.setError('tx-date-error','Date is required'); valid=false; }
      if (!amount || amount <= 0) { UI.setError('tx-amount-error','Enter a valid amount'); valid=false; }
      if (!valid) return;

      const typeExpBtn = document.getElementById('tx-type-expense');
      const type = typeExpBtn.dataset.active === 'true' ? 'expense' : 'income';
      const needsWants   = document.querySelector('input[name="tx-needs-wants"]:checked')?.value || null;
      const fixedVariable = document.querySelector('input[name="tx-fixed-var"]:checked')?.value || null;
      const recurring = document.getElementById('tx-recurring').checked;
      const receiptFile = document.getElementById('tx-receipt').files[0];
      let receiptData = null;
      if (receiptFile) {
        receiptData = await new Promise(res => {
          const r = new FileReader();
          r.onload = e => res(e.target.result);
          r.readAsDataURL(receiptFile);
        });
      } else {
        const existingPreview = document.getElementById('tx-receipt-preview');
        if (!existingPreview.classList.contains('hidden')) receiptData = existingPreview.src || null;
      }

      const data = {
        date, amount, type,
        categoryId: Number(document.getElementById('tx-category').value),
        subcategory: document.getElementById('tx-subcategory').value,
        vendor: document.getElementById('tx-vendor').value,
        paymentMethod: document.getElementById('tx-payment').value,
        notes: document.getElementById('tx-notes').value,
        tags: UI.tagsWidget.get(),
        needsWants: needsWants||null, fixedVariable: fixedVariable||null,
        recurring, recurringInterval: recurring ? document.getElementById('tx-recurring-interval').value : null,
        receiptData,
      };

      if (State.editingTxId) await Transactions.update(State.editingTxId, data);
      else await Transactions.add(data);

      UI.closeModal('tx');
      UI.toast(State.editingTxId ? 'Transaction updated' : 'Transaction added','success');
      await this.refresh();
      await Views.Dashboard.refresh();
    },
  },

  // ── BUDGET ─────────────────────────────────────────────────────
  Budget: {
    async render() {
      document.getElementById('budget-period-label').textContent = Utils.monthLabel(State.budgetMonth, State.budgetYear);
      await this.refresh();
    },

    async refresh() {
      const m = State.budgetMonth, y = State.budgetYear;
      document.getElementById('budget-period-label').textContent = Utils.monthLabel(m,y);

      const overall  = await Budgets.getOverallProgress(m,y);
      const progress = await Budgets.getProgress(m,y);
      const { totalExpense } = await Transactions.getSummary(m,y);

      document.getElementById('budget-total-budgeted').textContent  = overall.set ? Utils.fmt(overall.budgeted) : '—';
      document.getElementById('budget-total-spent').textContent     = Utils.fmt(overall.spent);
      document.getElementById('budget-total-remaining').textContent = overall.set ? Utils.fmt(overall.remaining) : '—';
      document.getElementById('budget-days-left').textContent       = Utils.daysLeftInMonth();

      Charts.gaugeArc('budget-gauge', overall.set ? Math.min(100,overall.pct) : (overall.spent>0?100:0),
        overall.pct>=100?'#d94f4f':overall.pct>=80?'#e8a838':'#4caf82');

      const list = document.getElementById('budget-list');
      if (!progress.length) {
        list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">◫</div><div class="empty-state-title">No budgets set</div><div class="empty-state-text">Set budgets for categories to track your spending limits.</div><button class="btn btn-primary" onclick="Views.Budget._openBudgetModal()">+ Set Category Budget</button></div>`;
        return;
      }

      list.innerHTML = progress.map(b => {
        const cat = State.getCat(b.categoryId);
        const pct = Utils.clamp(b.pct,0,100);
        const fillClass = b.status==='over'?'danger':b.status==='warning'?'warning':'';
        const statusText = b.status==='over'?`Over by ${Utils.fmt(b.spent-b.amount)}`:b.status==='warning'?`${pct.toFixed(0)}% used — watch out!`:`${Utils.fmt(b.remaining)} remaining`;
        return `<div class="budget-row">
          <div class="budget-row-header">
            <div class="budget-cat-icon" style="background:${cat.color}22">${Utils.esc(cat.icon)}</div>
            <div class="budget-cat-name">${Utils.esc(cat.name)}</div>
            <button class="btn-icon btn-sm" data-budget-id="${b.id}" data-budget-catid="${b.categoryId}" onclick="Views.Budget._openBudgetModal(${b.categoryId},${b.amount})">✎</button>
          </div>
          <div class="budget-row-amounts">
            <span><span class="budget-amount-spent">${Utils.fmt(b.spent)}</span> / ${Utils.fmt(b.amount)}</span>
            <span>${pct.toFixed(0)}%</span>
          </div>
          <div class="progress-bar-wrap"><div class="progress-bar-fill ${fillClass}" style="width:${pct}%"></div></div>
          <span class="budget-status ${b.status}">${statusText}</span>
        </div>`;
      }).join('');
    },

    _openBudgetModal(catId=null, amount=null) {
      State.editingBudgetCatId = catId;
      UI.populateCatSelect(document.getElementById('budget-category'), catId);
      document.getElementById('budget-amount').value = amount || '';
      UI.openModal('budget');
    },

    async save() {
      const catId = Number(document.getElementById('budget-category').value);
      const amt   = parseFloat(document.getElementById('budget-amount').value);
      if (!catId || !amt || amt<=0) { UI.toast('Enter a valid amount','warning'); return; }
      await Budgets.set(catId, amt, State.budgetMonth, State.budgetYear);
      UI.closeModal('budget'); UI.toast('Budget saved','success');
      await this.refresh();
    },

    async setOverall() {
      const amt = parseFloat(prompt('Enter overall monthly budget amount:'));
      if (isNaN(amt) || amt <= 0) return;
      await Budgets.setOverall(amt, State.budgetMonth, State.budgetYear);
      UI.toast('Overall budget saved','success'); await this.refresh();
    },
  },

  // ── ANALYTICS ──────────────────────────────────────────────────
  Analytics: {
    _activeTab: 'spending',
    _month: null, _year: null,

    async render() {
      const now = new Date();
      if (!this._month) { this._month = now.getMonth()+1; this._year = now.getFullYear(); }
      this._populateMonthSelect();
      await this._renderTab(this._activeTab);
    },

    _populateMonthSelect() {
      const sel = document.getElementById('analytics-month');
      sel.innerHTML = '<option value="">Last 6 months</option>';
      const now = new Date();
      for (let i=0;i<12;i++) {
        const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
        const o = document.createElement('option');
        o.value = `${d.getFullYear()}-${d.getMonth()+1}`;
        o.textContent = d.toLocaleDateString('en-US',{month:'long',year:'numeric'});
        if (i===0) o.selected=true;
        sel.appendChild(o);
      }
    },

    async _renderTab(tab) {
      this._activeTab = tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab===tab));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id===`tab-${tab}`));

      const m = this._month, y = this._year;
      Charts.destroyAll();

      if (tab==='spending') await this._renderSpending(m,y);
      if (tab==='trends')   await this._renderTrends();
      if (tab==='merchants') await this._renderMerchants(m,y);
      if (tab==='breakdown') await this._renderBreakdown(m,y);
      if (tab==='calendar') await this._renderCalendar(m,y);
    },

    async _renderSpending(m,y) {
      const cats = await Analytics.getSpendingByCategory(m,y);
      Charts.donut('chart-cat-donut', cats.map(c=>c.name), cats.map(c=>c.amount), cats.map(c=>c.color));
      const table = document.getElementById('spending-cat-table');
      table.innerHTML = cats.slice(0,10).map(c=>`
        <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border-subtle)">
          <div style="width:8px;height:8px;border-radius:50%;background:${c.color};flex-shrink:0"></div>
          <span style="flex:1;font-size:var(--text-sm)">${Utils.esc(c.icon)} ${Utils.esc(c.name)}</span>
          <span style="font-family:var(--font-mono);font-size:var(--text-sm)">${Utils.fmt(c.amount)}</span>
          <span style="color:var(--text-muted);font-size:var(--text-xs);width:36px;text-align:right">${c.pct.toFixed(0)}%</span>
        </div>`).join('');

      // Category trend select
      const sel = document.getElementById('cat-trend-select');
      sel.innerHTML = State.categories.filter(c=>c.id!==18).map(c=>`<option value="${c.id}">${Utils.esc(c.icon)} ${Utils.esc(c.name)}</option>`).join('');
      sel.onchange = async () => {
        const trend = await Analytics.getMonthlyTrend(6);
        const catId = Number(sel.value);
        const txsByMonth = await Promise.all(trend.map(t=>Transactions.getByYearMonth(t.month,t.year)));
        const vals = txsByMonth.map((txs,i)=>txs.filter(t=>t.type==='expense'&&t.categoryId===catId).reduce((s,t)=>s+t.amount,0));
        Charts.line('chart-cat-trend', trend.map(t=>t.label), [{
          label: State.getCat(catId).name, data: vals, borderColor:'#f5a623', backgroundColor:'rgba(245,166,35,0.1)', tension:0.4, fill:true,
        }]);
      };
      sel.dispatchEvent(new Event('change'));
    },

    async _renderTrends() {
      const trend = await Analytics.getMonthlyTrend(6);
      const labels = trend.map(t=>`${t.label} ${t.year}`);
      Charts.bar('chart-income-expense', labels, [
        { label:'Income',   data:trend.map(t=>t.income),  backgroundColor:'rgba(76,175,130,0.75)',  borderRadius:3 },
        { label:'Expenses', data:trend.map(t=>t.expense), backgroundColor:'rgba(224,92,92,0.75)',   borderRadius:3 },
      ]);
      Charts.bar('chart-net-savings', labels, [
        { label:'Net Savings', data:trend.map(t=>t.net), backgroundColor: trend.map(t=>t.net>=0?'rgba(76,175,130,0.7)':'rgba(224,92,92,0.7)'), borderRadius:3 }
      ]);
      Charts.line('chart-savings-rate', labels, [{
        label:'Savings Rate %', data:trend.map(t=>t.income>0?(t.net/t.income*100):0),
        borderColor:'#5b9bd5', backgroundColor:'rgba(91,155,213,0.1)', tension:0.4, fill:true,
      }], { scales:{ y:{ ticks:{ callback: v=>`${v}%` } } } });
    },

    async _renderMerchants(m,y) {
      const vendors = await Analytics.getTopVendors(m,y,10);
      if (!vendors.length) return;
      Charts.hbar('chart-merchants', vendors.map(v=>v.vendor||'Unknown'), vendors.map(v=>v.amount), vendors.map((_,i)=>`hsl(${i*25},60%,55%)`));
    },

    async _renderBreakdown(m,y) {
      const nw = await Analytics.getNeedsWants(m,y);
      Charts.donut('chart-needs-wants',['Needs','Wants','Untagged'],[nw.needs,nw.wants,nw.untagged],['#4caf82','#e8a838','#555']);
      const fv = await Analytics.getFixedVariable(m,y);
      Charts.donut('chart-fixed-variable',['Fixed','Variable','Untagged'],[fv.fixed,fv.variable,fv.untagged],['#5b9bd5','#f5a623','#555']);
      const pm = await Analytics.getPaymentMethods(m,y);
      Charts.donut('chart-payment-methods', pm.map(p=>CONFIG.PAYMENT_LABELS[p.method]||p.method), pm.map(p=>p.amount), pm.map((_,i)=>`hsl(${i*50},55%,55%)`));
      const rec = await Analytics.getRecurring(m,y);
      Charts.donut('chart-recurring',['Recurring','One-time'],[rec.recurring,rec.oneTime],['#9b7eb8','#7ab3c4']);
    },

    async _renderCalendar(m,y) {
      const sel = document.getElementById('heatmap-month-select');
      sel.innerHTML='';
      const now = new Date();
      for(let i=0;i<12;i++){
        const d=new Date(now.getFullYear(),now.getMonth()-i,1);
        const o=document.createElement('option');
        o.value=`${d.getFullYear()}-${d.getMonth()+1}`;
        o.textContent=d.toLocaleDateString('en-US',{month:'long',year:'numeric'});
        if(i===0)o.selected=true;
        sel.appendChild(o);
      }
      const drawHeatmap = async () => {
        const [hy,hm] = sel.value.split('-').map(Number);
        const data = await Analytics.getDailySpending(hm,hy);
        Charts.heatmap('chart-heatmap',data,hm,hy);
      };
      sel.onchange = drawHeatmap;
      await drawHeatmap();
    },
  },

  // ── GOALS ──────────────────────────────────────────────────────
  Goals: {
    async render() { await this.refresh(); },

    async refresh() {
      const goals = await Goals.getAll();
      const grid  = document.getElementById('goals-grid');
      if (!goals.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">◎</div><div class="empty-state-title">No goals set</div><div class="empty-state-text">Create savings goals and track your progress.</div><button class="btn btn-primary" onclick="Views.Goals._openGoalModal()">+ Create First Goal</button></div>`;
        return;
      }
      grid.innerHTML = goals.map(g => {
        const { pct, remaining, monthsLeft, onTrack } = Goals.calcProgress(g);
        const projected = Goals.projectedDate(g);
        const ring = Charts.goalRing(64, pct, g.color||'#5b9bd5');
        const ringHtml = ring.outerHTML;
        return `<div class="goal-card">
          <div class="goal-card-header">
            <div class="goal-ring-wrap">${ringHtml}</div>
            <div>
              <div class="goal-name">${Utils.esc(g.name)}</div>
              <div class="goal-target">${Utils.fmt(g.currentAmount)} of ${Utils.fmt(g.targetAmount)}</div>
            </div>
          </div>
          <div class="goal-amounts">
            <div><div class="goal-current">${Utils.fmt(g.currentAmount)}</div><div class="goal-target-amount">of ${Utils.fmt(g.targetAmount)}</div></div>
            <div style="text-align:right"><div class="goal-deadline">${g.deadline?'By '+Utils.fmtDate(g.deadline,'short'):''}</div><div class="${onTrack?'goal-on-track':'goal-off-track'}">${pct>=100?'🎉 Complete!':onTrack?'On track':'Off track'}</div></div>
          </div>
          ${projected&&pct<100?`<div style="font-size:var(--text-xs);color:var(--text-muted)">Projected: ${projected}</div>`:''}
          <div class="goal-card-actions">
            <button class="btn btn-secondary btn-sm" style="flex:1" onclick="Views.Goals._openContribute(${g.id})">+ Add</button>
            <button class="btn btn-ghost btn-sm" onclick="Views.Goals._openGoalModal(${g.id})">✎</button>
          </div>
        </div>`;
      }).join('');
    },

    _openGoalModal(id=null) {
      State.editingGoalId = id;
      document.getElementById('modal-goal-title').textContent = id ? 'Edit Goal' : 'New Savings Goal';
      document.getElementById('btn-goal-delete').classList.toggle('hidden', !id);
      document.getElementById('goal-name').value='';
      document.getElementById('goal-target').value='';
      document.getElementById('goal-current').value='0';
      document.getElementById('goal-deadline').value='';
      document.getElementById('goal-monthly').value='';
      document.getElementById('goal-color').value='#5b9bd5';
      if (id) {
        DB.get('goals', id).then(g => {
          if (!g) return;
          document.getElementById('goal-name').value = g.name;
          document.getElementById('goal-target').value = g.targetAmount;
          document.getElementById('goal-current').value = g.currentAmount;
          document.getElementById('goal-deadline').value = g.deadline||'';
          document.getElementById('goal-monthly').value = g.monthlyContribution||'';
          document.getElementById('goal-color').value = g.color||'#5b9bd5';
        });
      }
      UI.openModal('goal');
    },

    async save() {
      const name = document.getElementById('goal-name').value.trim();
      const target = parseFloat(document.getElementById('goal-target').value);
      if (!name || !target || target<=0) { UI.toast('Enter a name and target amount','warning'); return; }
      const data = {
        name, targetAmount: target,
        currentAmount: parseFloat(document.getElementById('goal-current').value)||0,
        deadline: document.getElementById('goal-deadline').value||null,
        monthlyContribution: parseFloat(document.getElementById('goal-monthly').value)||0,
        color: document.getElementById('goal-color').value||'#5b9bd5',
      };
      if (State.editingGoalId) await Goals.update(State.editingGoalId, data);
      else await Goals.add(data);
      UI.closeModal('goal'); UI.toast('Goal saved','success');
      await this.refresh();
    },

    _openContribute(id) {
      State.contributeGoalId = id;
      document.getElementById('contribute-amount').value='';
      UI.openModal('contribute');
    },

    async saveContribution() {
      const amt = parseFloat(document.getElementById('contribute-amount').value);
      if (!amt || amt<=0) { UI.toast('Enter a valid amount','warning'); return; }
      await Goals.addContribution(State.contributeGoalId, amt);
      UI.closeModal('contribute'); UI.toast(`Added ${Utils.fmt(amt)}!`,'success');
      await this.refresh();
    },
  },

  // ── RULES ──────────────────────────────────────────────────────
  Rules: {
    async render() { await this.refresh(); },

    async refresh() {
      const rules = await Rules.getAll();
      const list  = document.getElementById('rules-list');
      if (!rules.length) {
        list.innerHTML = `<div class="empty-state" style="padding:40px"><div class="empty-state-icon">⚙</div><div class="empty-state-title">No rules</div><div class="empty-state-text">Add rules to auto-categorize transactions.</div></div>`;
        return;
      }
      list.innerHTML = rules.map(r => {
        const cat = State.getCat(r.categoryId);
        return `<div class="rule-row ${r.isActive?'':'inactive'}">
          <div class="rule-pattern">${Utils.esc(r.merchantPattern)}</div>
          <div class="rule-arrow">→</div>
          <div class="rule-category"><span style="background:${cat.color}22;color:${cat.color};padding:2px 6px;border-radius:3px;font-size:var(--text-xs)">${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}</span></div>
          <label class="toggle-switch" title="${r.isActive?'Active':'Inactive'}">
            <input type="checkbox" ${r.isActive?'checked':''} onchange="Rules.toggle(${r.id}).then(()=>Views.Rules.refresh())">
            <span class="toggle-slider"></span>
          </label>
          <button class="btn-icon btn-sm" onclick="Views.Rules._openEdit(${r.id})">✎</button>
          <button class="btn-icon btn-sm" style="color:var(--danger)" onclick="Views.Rules._delete(${r.id})">✕</button>
        </div>`;
      }).join('');
    },

    _openEdit(id=null) {
      State.editingRuleId = id;
      document.getElementById('modal-rule-title').textContent = id ? 'Edit Rule' : 'Add Rule';
      document.getElementById('btn-rule-delete').classList.toggle('hidden', !id);
      document.getElementById('rule-pattern').value='';
      UI.populateCatSelect(document.getElementById('rule-category'));
      if (id) {
        DB.get('rules', id).then(r => {
          if (!r) return;
          document.getElementById('rule-pattern').value = r.merchantPattern;
          UI.populateCatSelect(document.getElementById('rule-category'), r.categoryId);
        });
      }
      UI.openModal('rule');
    },

    async save() {
      const pattern = document.getElementById('rule-pattern').value.trim();
      const catId   = Number(document.getElementById('rule-category').value);
      if (!pattern || !catId) { UI.toast('Enter a pattern and category','warning'); return; }
      const data = { merchantPattern: pattern, categoryId: catId };
      if (State.editingRuleId) await Rules.update(State.editingRuleId, data);
      else await Rules.add(data);
      UI.closeModal('rule'); UI.toast('Rule saved','success');
      await this.refresh();
    },

    async _delete(id) {
      const ok = await UI.confirm('Delete this rule?','Delete Rule');
      if (!ok) return;
      await Rules.delete(id); UI.toast('Rule deleted','info');
      await this.refresh();
    },
  },

  // ── IMPORT / EXPORT ────────────────────────────────────────────
  ImportExport: {
    _step: 1,
    _rows: [], _headers: [], _mapping: {}, _filename: '',

    render() {
      this._bindDropZone();
      this._bindExports();
      this._checkStorage();
    },

    _bindDropZone() {
      const zone  = document.getElementById('csv-drop-zone');
      const input = document.getElementById('csv-file-input');
      zone.onclick  = () => input.click();
      input.onchange = e => e.target.files[0] && this._handleFile(e.target.files[0]);
      zone.ondragover  = e => { e.preventDefault(); zone.classList.add('dragover'); };
      zone.ondragleave = ()  => zone.classList.remove('dragover');
      zone.ondrop = e => { e.preventDefault(); zone.classList.remove('dragover'); e.dataTransfer.files[0] && this._handleFile(e.dataTransfer.files[0]); };
    },

    async _handleFile(file) {
      this._filename = file.name;
      document.getElementById('csv-filename-label').textContent = file.name;
      const text = await file.text();
      const { headers, rows } = CSVImport.parse(text);
      this._headers = headers; this._rows = rows;
      const mapping = CSVImport.detectColumns(headers);
      this._mapping = mapping;
      this._renderMapping(headers, mapping);
      this._goStep(2);
    },

    _renderMapping(headers, mapping) {
      const body = document.getElementById('column-mapping-body');
      const fields = [
        { key:'date',   label:'Date',        required:true  },
        { key:'amount', label:'Amount',       required:true  },
        { key:'vendor', label:'Description',  required:true  },
        { key:'type',   label:'Type (opt)',   required:false },
        { key:'category', label:'Category (opt)', required:false },
      ];
      body.innerHTML = fields.map(f => {
        const mapped = mapping[f.key];
        const conf = mapped?.idx >= 0 ? mapped.confidence : 'low';
        return `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
          <div style="flex:1;font-size:var(--text-sm)">${f.label}${f.required?'<span style="color:var(--danger)">*</span>':''}</div>
          <span class="confidence-badge ${conf}">${conf.toUpperCase()}</span>
          <select class="filter-select" data-field="${f.key}" style="width:180px">
            <option value="-1">— Not mapped —</option>
            ${headers.map((h,i)=>`<option value="${i}" ${(mapped?.idx===i)?'selected':''}>${h}</option>`).join('')}
          </select>
        </div>`;
      }).join('');
    },

    async _buildMapping() {
      const mapping = {};
      document.querySelectorAll('#column-mapping-body select[data-field]').forEach(sel => {
        mapping[sel.dataset.field] = { idx: Number(sel.value) };
      });
      return mapping;
    },

    async _preview() {
      this._mapping = await this._buildMapping();
      const dateIdx = this._mapping.date?.idx; const amtIdx = this._mapping.amount?.idx;
      if (dateIdx < 0 || amtIdx < 0) { UI.toast('Map Date and Amount columns','warning'); return; }

      const { toImport, duplicates } = await CSVImport.checkDuplicates(this._rows, this._mapping);
      const sample = this._rows.slice(0,20);
      document.getElementById('csv-preview-stats').textContent = `${this._rows.length} rows · ${duplicates.length} duplicates`;

      const thead = document.getElementById('csv-preview-thead');
      thead.innerHTML = `<th>#</th>${this._headers.map(h=>`<th>${Utils.esc(h)}</th>`).join('')}<th>Status</th>`;

      const tbody = document.getElementById('csv-preview-tbody');
      tbody.innerHTML = sample.map((row,i)=>{
        const isDup = duplicates.includes(i);
        return `<tr class="${isDup?'duplicate':''}">
          <td>${i+1}</td>
          ${row.map(c=>`<td>${Utils.esc(c)}</td>`).join('')}
          <td>${isDup?'<span style="color:var(--warning);font-size:10px">DUP</span>':'<span style="color:var(--income);font-size:10px">NEW</span>'}</td>
        </tr>`;
      }).join('');
      this._goStep(3);
    },

    async _import() {
      const skipDups   = document.getElementById('csv-skip-dups').checked;
      const applyRules = document.getElementById('csv-apply-rules').checked;
      let rows = this._rows;
      if (skipDups) {
        const { toImport } = await CSVImport.checkDuplicates(rows, this._mapping);
        rows = toImport.map(i=>rows[i]);
      }
      const { imported, skipped } = await CSVImport.importRows(rows, this._mapping, skipDups, applyRules);
      document.getElementById('csv-result-icon').textContent  = imported>0?'✓':'ℹ';
      document.getElementById('csv-result-title').textContent = `${imported} transactions imported`;
      document.getElementById('csv-result-body').textContent  = `${skipped} rows skipped. Navigate to Transactions to review.`;
      await State.load();
      this._goStep(4);
    },

    _goStep(n) {
      this._step = n;
      [1,2,3,4].forEach(i => {
        document.getElementById(`wizard-step-${i}`)?.classList.toggle('hidden', i!==n);
      });
      document.querySelectorAll('.wizard-step').forEach(el => {
        const s = Number(el.dataset.step);
        el.classList.toggle('active', s===n);
        el.classList.toggle('done',   s< n);
      });
    },

    _bindExports() {
      document.getElementById('export-json').onclick  = () => App.exportJSON();
      document.getElementById('export-csv').onclick   = () => App.exportCSV();
      document.getElementById('restore-json').onclick = () => document.getElementById('restore-file-input').click();
      document.getElementById('restore-file-input').onchange = e => e.target.files[0] && App.importJSON(e.target.files[0]);
      document.getElementById('btn-clear-all').onclick = async () => {
        const ok = await UI.confirm('This will permanently erase ALL transactions, budgets, goals, and settings. Export a backup first!\n\nType DELETE to confirm.','⚠ Delete All Data');
        if (!ok) return;
        const stores = ['transactions','categories','budgets','goals','rules','settings'];
        for (const s of stores) await DB.clear(s);
        await Categories.init(); await Rules.init(); await State.load();
        UI.toast('All data cleared','info'); App.navigate('dashboard');
      };
    },

    async _checkStorage() {
      const info = document.getElementById('storage-info');
      if (navigator.storage?.estimate) {
        const { usage, quota } = await navigator.storage.estimate();
        const used = (usage/1024/1024).toFixed(2);
        const total = (quota/1024/1024).toFixed(0);
        info.textContent = `Using ${used} MB of ${total} MB available`;
      } else {
        info.textContent = 'Storage estimate unavailable in this browser';
      }
    },
  },

  // ── REPORTS ────────────────────────────────────────────────────
  Reports: {
    render() {
      const sel = document.getElementById('report-month');
      sel.innerHTML='';
      const now = new Date();
      for(let i=0;i<24;i++){
        const d=new Date(now.getFullYear(),now.getMonth()-i,1);
        const o=document.createElement('option');
        o.value=`${d.getFullYear()}-${d.getMonth()+1}`;
        o.textContent=d.toLocaleDateString('en-US',{month:'long',year:'numeric'});
        if(i===0)o.selected=true;
        sel.appendChild(o);
      }
      document.getElementById('report-type').onchange = e => {
        document.getElementById('report-month-selector').style.display = e.target.value==='custom'?'none':'';
        document.getElementById('report-custom-range').style.display   = e.target.value==='custom'?'flex':'none';
      };
    },

    async generate() {
      const type = document.getElementById('report-type').value;
      let m,y,startDate,endDate,title;
      if (type==='custom') {
        startDate = document.getElementById('report-date-from').value;
        endDate   = document.getElementById('report-date-to').value;
        if (!startDate||!endDate){UI.toast('Select a date range','warning');return;}
        title = `${Utils.fmtDate(startDate)} — ${Utils.fmtDate(endDate)}`;
      } else {
        const [ry,rm] = document.getElementById('report-month').value.split('-').map(Number);
        m=rm;y=ry;
        title = Utils.monthLabel(m,y);
      }

      const txs   = startDate ? await Transactions.getByDateRange(startDate,endDate) : await Transactions.getByYearMonth(m,y);
      const exp   = txs.filter(t=>t.type==='expense');
      const inc   = txs.filter(t=>t.type==='income');
      const totalExp = exp.reduce((s,t)=>s+t.amount,0);
      const totalInc = inc.reduce((s,t)=>s+t.amount,0);
      const net   = totalInc - totalExp;
      const rate  = totalInc>0?(net/totalInc*100):0;

      const catMap={};
      exp.forEach(t=>{ catMap[t.categoryId]=(catMap[t.categoryId]||0)+t.amount; });
      const catBreakdown = Object.entries(catMap)
        .map(([id,amt])=>({ cat:State.getCat(Number(id)), amount:amt }))
        .sort((a,b)=>b.amount-a.amount);

      const vendorMap={};
      exp.forEach(t=>{ if(t.vendor)vendorMap[t.vendor]=(vendorMap[t.vendor]||0)+t.amount; });
      const topVendors = Object.entries(vendorMap).map(([v,a])=>({v,a})).sort((a,b)=>b.a-a.a).slice(0,10);
      const topTx = [...exp].sort((a,b)=>b.amount-a.amount).slice(0,5);

      const preview = document.getElementById('report-preview');
      preview.innerHTML = `<div class="report-doc" id="report-doc">
        <div class="report-doc-header">
          <div><div class="report-doc-title">PennyWise+ Report</div><div style="color:var(--text-muted);font-size:var(--text-sm)">${Utils.esc(title)}</div></div>
          <div style="text-align:right;font-size:var(--text-xs);color:var(--text-muted)">Generated ${new Date().toLocaleDateString()}</div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Summary</div>
          <div class="report-stat-row">
            <div class="report-stat"><span class="report-stat-label">Total Income</span><span class="report-stat-value" style="color:var(--income)">${Utils.fmt(totalInc)}</span></div>
            <div class="report-stat"><span class="report-stat-label">Total Expenses</span><span class="report-stat-value" style="color:var(--expense)">${Utils.fmt(totalExp)}</span></div>
            <div class="report-stat"><span class="report-stat-label">Net Savings</span><span class="report-stat-value" style="color:${net>=0?'var(--income)':'var(--expense)'}">${Utils.fmt(net)}</span></div>
            <div class="report-stat"><span class="report-stat-label">Savings Rate</span><span class="report-stat-value">${rate.toFixed(1)}%</span></div>
            <div class="report-stat"><span class="report-stat-label">Transactions</span><span class="report-stat-value">${txs.length}</span></div>
          </div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Spending by Category</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Category</th><th>Amount</th><th>% of Total</th></tr></thead>
            <tbody>${catBreakdown.map(({cat,amount})=>`<tr><td>${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}</td><td style="font-family:var(--font-mono)">${Utils.fmt(amount)}</td><td>${totalExp>0?(amount/totalExp*100).toFixed(1):0}%</td></tr>`).join('')}</tbody>
          </table>
        </div>

        ${topVendors.length?`<div class="report-section">
          <div class="report-section-title">Top Merchants</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Merchant</th><th>Amount</th></tr></thead>
            <tbody>${topVendors.map(({v,a})=>`<tr><td>${Utils.esc(v)}</td><td style="font-family:var(--font-mono)">${Utils.fmt(a)}</td></tr>`).join('')}</tbody>
          </table>
        </div>`:''}

        ${topTx.length?`<div class="report-section">
          <div class="report-section-title">Largest Transactions</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Date</th><th>Vendor</th><th>Category</th><th>Amount</th></tr></thead>
            <tbody>${topTx.map(t=>`<tr><td>${Utils.fmtDate(t.date,'short')}</td><td>${Utils.esc(t.vendor||'—')}</td><td>${Utils.esc(State.getCat(t.categoryId).name)}</td><td style="font-family:var(--font-mono);color:var(--expense)">${Utils.fmt(t.amount)}</td></tr>`).join('')}</tbody>
          </table>
        </div>`:''}
      </div>`;
    },
  },

  // ── SETTINGS ───────────────────────────────────────────────────
  Settings: {
    render() {
      const theme = State.getSetting('theme','dark');
      document.getElementById('settings-theme-dark').classList.toggle('active',    theme==='dark');
      document.getElementById('settings-theme-ambient').classList.toggle('active', theme==='ambient');
      document.getElementById('settings-theme-light').classList.toggle('active',   theme==='light');
      const currency = State.getSetting('currency','$');
      document.getElementById('settings-currency').value = currency;
      document.getElementById('settings-savings-rate').value = State.getSetting('savingsGoalRate',20);
      document.getElementById('settings-budget-warn').value  = State.getSetting('budgetWarnAt',80);
      this._renderCategories();

      document.querySelectorAll('.accent-preset').forEach(el => {
        el.classList.toggle('active', el.dataset.accent === State.getSetting('accent',CONFIG.DEFAULT_ACCENT));
        el.onclick = () => App.setAccent(el.dataset.accent);
      });
    },

    _renderCategories() {
      const list = document.getElementById('settings-category-list');
      list.innerHTML = State.categories.map(c=>`
        <div class="category-item">
          <div class="category-color-dot" style="background:${c.color}"></div>
          <div class="category-item-icon">${Utils.esc(c.icon)}</div>
          <div class="category-item-name">${Utils.esc(c.name)}</div>
          ${c.isCustom?`<div class="category-item-badge">custom</div>
            <button class="btn-icon btn-sm" onclick="Views.Settings._editCat(${c.id})">✎</button>
            <button class="btn-icon btn-sm" style="color:var(--danger)" onclick="Views.Settings._deleteCat(${c.id})">✕</button>`:''}
        </div>`).join('');
    },

    _editCat(id=null) {
      State.editingCatId = id;
      document.getElementById('modal-cat-title').textContent = id?'Edit Category':'Add Category';
      document.getElementById('btn-cat-delete').classList.toggle('hidden',!id);
      document.getElementById('cat-name').value='';
      document.getElementById('cat-icon').value='';
      document.getElementById('cat-color').value='#f5a623';
      if(id) {
        const c = State.getCat(id);
        document.getElementById('cat-name').value  = c.name;
        document.getElementById('cat-icon').value  = c.icon;
        document.getElementById('cat-color').value = c.color;
      }
      UI.openModal('category');
    },

    async saveCat() {
      const name  = document.getElementById('cat-name').value.trim();
      const icon  = document.getElementById('cat-icon').value.trim()||'📦';
      const color = document.getElementById('cat-color').value;
      if(!name){UI.toast('Enter a name','warning');return;}
      if(State.editingCatId) await Categories.update(State.editingCatId,{name,icon,color});
      else await Categories.add({name,icon,color});
      UI.closeModal('category'); UI.toast('Category saved','success');
      this._renderCategories();
    },

    async _deleteCat(id) {
      const ok = await UI.confirm('Delete this category? Transactions will be moved to Miscellaneous.','Delete Category');
      if(!ok) return;
      await Categories.delete(id); UI.toast('Category deleted','info');
      this._renderCategories();
    },

    async savePreferences() {
      await State.setSetting('currency',   document.getElementById('settings-currency').value);
      await State.setSetting('savingsGoalRate', Number(document.getElementById('settings-savings-rate').value));
      await State.setSetting('budgetWarnAt',    Number(document.getElementById('settings-budget-warn').value));
      UI.toast('Preferences saved','success');
    },
  },
};

// ═══ 18. APP ══════════════════════════════════════════════════════════
const App = {
  navigate(view) { Router.navigate(view); },

  setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pw_theme', theme);
    State.setSetting('theme', theme);
    const icons = { dark: '🌙', ambient: '🕯️', light: '☀️' };
    document.getElementById('btn-theme-toggle').textContent = icons[theme] || icons.dark;
    document.getElementById('settings-theme-dark').classList.toggle('active',    theme==='dark');
    document.getElementById('settings-theme-ambient').classList.toggle('active', theme==='ambient');
    document.getElementById('settings-theme-light').classList.toggle('active',   theme==='light');
  },

  setAccent(hex) {
    document.documentElement.style.setProperty('--accent', hex);
    document.documentElement.style.setProperty('--accent-dim', hex+'cc');
    document.documentElement.style.setProperty('--accent-glow', hex+'20');
    document.documentElement.style.setProperty('--accent-glow2', hex+'0d');
    State.setSetting('accent', hex);
    document.querySelectorAll('.accent-preset').forEach(el => el.classList.toggle('active', el.dataset.accent===hex));
  },

  async exportJSON() {
    const data = await DB.exportAll();
    const date = new Date().toISOString().split('T')[0];
    Utils.download(JSON.stringify(data, null, 2), `pennywise-backup-${date}.json`, 'application/json');
    UI.toast('Backup downloaded','success');
  },

  async exportCSV(filtered = false) {
    // When called from the Transactions view, export only the rows matching the
    // active filters (search, category, type, payment, month, date range).
    const anyFilter = f => Object.values(f).some(v => v !== '' && v != null);
    const useFiltered = filtered && anyFilter(State.txFilters);
    const txs = useFiltered ? await Transactions.getFiltered() : await Transactions.getAll();
    if (!txs.length) { UI.toast('No transactions to export','warning'); return; }
    const headers = ['Date','Amount','Type','Category','Subcategory','Vendor','PaymentMethod','Notes','Tags','NeedsWants','FixedVariable','Recurring'];
    const rows = txs.map(t => [
      t.date, t.amount, t.type, State.getCat(t.categoryId).name,
      t.subcategory, t.vendor, t.paymentMethod, t.notes,
      (t.tags||[]).join(';'), t.needsWants||'', t.fixedVariable||'', t.recurring?'yes':'no',
    ].map(v => `"${String(v||'').replace(/"/g,'""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const date = new Date().toISOString().split('T')[0];
    Utils.download(csv, `pennywise-transactions-${date}.csv`, 'text/csv');
    UI.toast(`${useFiltered ? 'Filtered CSV' : 'CSV'} downloaded (${txs.length} row${txs.length!==1?'s':''})`,'success');
  },

  async importJSON(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.transactions && !data.categories) throw new Error('Invalid backup file');
      const ok = await UI.confirm(`Restore from backup? This will replace all current data. (${data.transactions?.length||0} transactions, exported ${data.exportedAt?.split('T')[0]||'unknown date'})`, 'Restore Backup');
      if (!ok) return;
      await DB.importAll(data);
      await State.load();
      UI.toast(`Restored ${data.transactions?.length||0} transactions`,'success');
      Router.navigate('dashboard');
    } catch(e) {
      UI.toast('Failed to import: ' + e.message, 'error');
    }
  },

  _bindGlobal() {
    // Nav items
    document.querySelectorAll('.nav-item[data-view], .mobile-tab[data-view]').forEach(el => {
      el.onclick = () => Router.navigate(el.dataset.view);
      el.onkeydown = e => e.key==='Enter' && Router.navigate(el.dataset.view);
    });

    // Modal close buttons
    document.querySelectorAll('.modal-close[data-modal]').forEach(btn => {
      btn.onclick = () => UI.closeModal(btn.dataset.modal);
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.onclick = e => { if(e.target===backdrop) UI.closeAllModals(); };
    });

    // Theme toggle — cycles dark → ambient → light → dark
    document.getElementById('btn-theme-toggle').onclick = () => {
      const cycle = { dark: 'ambient', ambient: 'light', light: 'dark' };
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      this.setTheme(cycle[cur] || 'dark');
    };

    // Quick backup
    document.getElementById('btn-quick-backup').onclick = () => this.exportJSON();

    // Shortcuts overlay
    document.getElementById('btn-shortcuts').onclick = () => document.getElementById('shortcut-overlay').classList.add('open');

    // Quick entry
    document.getElementById('quick-entry-input').addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      const val = e.target.value.trim();
      if (!val) return;
      await QuickEntry.handle(val);
      e.target.value = '';
    });

    // Add transaction buttons
    ['btn-dash-add','btn-tx-add','btn-tx-empty-add','btn-onboard-add','btn-fab','btn-mobile-add','btn-tab-add'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.onclick = () => Views.Transactions.openAdd();
    });

    // Dashboard period toggle
    document.querySelectorAll('.period-btn[data-period]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.period-btn[data-period]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        State.dashPeriod = btn.dataset.period;
        Views.Dashboard.refresh();
      };
    });

    // Dashboard prev/next
    document.getElementById('btn-dash-prev').onclick = () => {
      if (State.dashPeriod==='month') {
        State.dashMonth--;
        if (State.dashMonth < 1) { State.dashMonth=12; State.dashYear--; }
      }
      Views.Dashboard.refresh();
    };
    document.getElementById('btn-dash-next').onclick = () => {
      if (State.dashPeriod==='month') {
        State.dashMonth++;
        if (State.dashMonth > 12) { State.dashMonth=1; State.dashYear++; }
      }
      Views.Dashboard.refresh();
    };

    // Budget nav
    document.getElementById('btn-budget-prev').onclick = () => {
      State.budgetMonth--;
      if (State.budgetMonth<1){State.budgetMonth=12;State.budgetYear--;}
      Views.Budget.render();
    };
    document.getElementById('btn-budget-next').onclick = () => {
      State.budgetMonth++;
      if (State.budgetMonth>12){State.budgetMonth=1;State.budgetYear++;}
      Views.Budget.render();
    };
    document.getElementById('btn-budget-overall').onclick = () => Views.Budget.setOverall();
    document.getElementById('btn-add-budget').onclick = () => Views.Budget._openBudgetModal();
    document.getElementById('btn-budget-empty-add').onclick = () => Views.Budget._openBudgetModal();
    document.getElementById('btn-budget-copy').onclick = async () => {
      const n = await Budgets.copyFromPrevious(State.budgetMonth,State.budgetYear);
      UI.toast(`Copied ${n} budgets from last month`,'success');
      Views.Budget.refresh();
    };

    // Budget save
    document.getElementById('btn-budget-save').onclick = () => Views.Budget.save();

    // Transaction save/delete
    document.getElementById('btn-tx-save').onclick   = () => Views.Transactions.save();
    document.getElementById('btn-tx-delete').onclick = async () => {
      const ok = await UI.confirm('Delete this transaction?','Delete');
      if(!ok)return;
      await Transactions.delete(State.editingTxId);
      UI.closeModal('tx'); UI.toast('Deleted','info');
      await Views.Transactions.refresh();
      await Views.Dashboard.refresh();
    };
    document.getElementById('btn-tx-export-csv').onclick = () => this.exportCSV(true);

    // Transaction type toggle
    document.getElementById('tx-type-expense').onclick = () => {
      document.getElementById('tx-type-expense').dataset.active='true';
      document.getElementById('tx-type-income').dataset.active='false';
      document.getElementById('tx-type-expense').className='type-toggle-btn active-expense';
      document.getElementById('tx-type-income').className='type-toggle-btn';
    };
    document.getElementById('tx-type-income').onclick = () => {
      document.getElementById('tx-type-income').dataset.active='true';
      document.getElementById('tx-type-expense').dataset.active='false';
      document.getElementById('tx-type-income').className='type-toggle-btn active-income';
      document.getElementById('tx-type-expense').className='type-toggle-btn';
    };

    // Recurring toggle
    document.getElementById('tx-recurring').onchange = e => {
      document.getElementById('tx-recurring-opts').classList.toggle('hidden', !e.target.checked);
    };

    // Receipt preview
    document.getElementById('tx-receipt').onchange = e => {
      const file = e.target.files[0];
      const rp = document.getElementById('tx-receipt-preview');
      if (file) {
        const r = new FileReader();
        r.onload = ev => { rp.src=ev.target.result; rp.classList.remove('hidden'); };
        r.readAsDataURL(file);
      } else { rp.src=''; rp.classList.add('hidden'); }
    };

    // Radio option styling
    document.querySelectorAll('.radio-option input[type="radio"]').forEach(input => {
      input.onchange = () => {
        const group = input.name;
        document.querySelectorAll(`input[name="${group}"]`).forEach(r => {
          r.closest('.radio-option')?.classList.toggle('selected', r.checked && r.value!=='');
        });
      };
    });

    // Pagination
    document.getElementById('btn-tx-prev').onclick = () => { State.txPage = Math.max(1,State.txPage-1); Views.Transactions.refresh(); };
    document.getElementById('btn-tx-next').onclick = () => { State.txPage++; Views.Transactions.refresh(); };

    // Clear filters
    document.getElementById('btn-tx-clear-filters').onclick = () => {
      State.txFilters = { search:'',categoryId:'',type:'',month:'',year:'',payment:'',dateStart:'',dateEnd:'' };
      State.txPage=1;
      ['tx-search','tx-filter-category','tx-filter-type','tx-filter-payment','tx-filter-month','tx-filter-date-start','tx-filter-date-end'].forEach(id=>{
        const el=document.getElementById(id);
        if(el)el.value='';
      });
      Views.Transactions.refresh();
    };

    // Analytics tabs
    document.querySelectorAll('.tab-btn[data-tab]').forEach(btn => {
      btn.onclick = () => Views.Analytics._renderTab(btn.dataset.tab);
    });
    document.getElementById('analytics-month').onchange = e => {
      const [y,m] = (e.target.value||'').split('-').map(Number);
      if(y&&m){Views.Analytics._month=m;Views.Analytics._year=y;}
      Views.Analytics._renderTab(Views.Analytics._activeTab);
    };

    // Goal buttons
    document.getElementById('btn-add-goal').onclick       = () => Views.Goals._openGoalModal();
    document.getElementById('btn-goals-empty-add').onclick = () => Views.Goals._openGoalModal();
    document.getElementById('btn-goal-save').onclick      = () => Views.Goals.save();
    document.getElementById('btn-contribute-save').onclick = () => Views.Goals.saveContribution();
    document.getElementById('btn-goal-delete').onclick    = async () => {
      const ok = await UI.confirm('Delete this goal?','Delete Goal');
      if(!ok)return;
      await Goals.delete(State.editingGoalId);
      UI.closeModal('goal'); UI.toast('Goal deleted','info');
      await Views.Goals.refresh();
    };

    // Rule buttons
    document.getElementById('btn-add-rule').onclick  = () => Views.Rules._openEdit();
    document.getElementById('btn-rule-save').onclick = () => Views.Rules.save();
    document.getElementById('btn-rule-delete').onclick = () => Views.Rules._delete(State.editingRuleId);
    document.getElementById('btn-test-rules').onclick = async () => {
      const txs = (await Transactions.getAll()).slice(0,30);
      const results = txs.map(t => {
        const matched = Rules.applyToVendor(t.vendor);
        return { vendor:t.vendor, matched: matched ? State.getCat(matched).name : null };
      }).filter(r=>r.vendor);
      const wrap = document.getElementById('rules-test-results');
      wrap.classList.remove('hidden');
      document.getElementById('rules-test-body').innerHTML = results.slice(0,20).map(r=>`
        <div style="display:flex;gap:12px;padding:4px 0;font-size:var(--text-xs);border-bottom:1px solid var(--border-subtle)">
          <span style="flex:1;color:var(--text-secondary)">${Utils.esc(r.vendor)}</span>
          <span style="color:${r.matched?'var(--income)':'var(--text-muted)'}">${r.matched||'No match'}</span>
        </div>`).join('');
    };

    // Category modal
    document.getElementById('btn-settings-add-category').onclick = () => Views.Settings._editCat();
    document.getElementById('btn-cat-save').onclick = () => Views.Settings.saveCat();
    document.getElementById('btn-cat-delete').onclick = async () => {
      const ok = await UI.confirm('Delete this category?','Delete Category');
      if(!ok)return;
      await Categories.delete(State.editingCatId);
      UI.closeModal('category'); UI.toast('Deleted','info');
      Views.Settings._renderCategories();
    };

    // Settings preferences
    document.getElementById('btn-save-preferences').onclick = () => Views.Settings.savePreferences();

    // Report generate/print
    document.getElementById('btn-generate-report').onclick = () => Views.Reports.generate();
    document.getElementById('btn-print-report').onclick    = () => window.print();

    // CSV wizard buttons
    document.getElementById('btn-csv-back-1').onclick  = () => Views.ImportExport._goStep(1);
    document.getElementById('btn-csv-next-2').onclick  = () => Views.ImportExport._preview();
    document.getElementById('btn-csv-back-2').onclick  = () => Views.ImportExport._goStep(2);
    document.getElementById('btn-csv-import').onclick  = () => Views.ImportExport._import();
    document.getElementById('btn-csv-done').onclick    = () => { Views.ImportExport._goStep(1); Router.navigate('transactions'); };

    // Restore from backup on dashboard
    const restoreZone  = document.getElementById('restore-zone');
    const restoreInput = document.getElementById('restore-input');
    if (restoreZone) {
      restoreZone.onclick = () => restoreInput.click();
      restoreZone.ondragover  = e => { e.preventDefault(); };
      restoreZone.ondrop = async e => { e.preventDefault(); const f=e.dataTransfer.files[0]; if(f)await this.importJSON(f); };
      restoreInput.onchange = e => e.target.files[0] && this.importJSON(e.target.files[0]);
    }

    // Mobile drawer
    document.getElementById('btn-drawer-toggle').onclick = () => {
      const sidebar  = document.getElementById('sidebar');
      const backdrop = document.getElementById('drawer-backdrop');
      sidebar.classList.toggle('drawer-open');
      backdrop.classList.toggle('open');
    };
    document.getElementById('drawer-backdrop').onclick = () => {
      document.getElementById('sidebar').classList.remove('drawer-open');
      document.getElementById('drawer-backdrop').classList.remove('open');
    };

    // Weekly digest copy
    document.getElementById('btn-weekly-digest')?.addEventListener('click', async () => {
      const ws = await Transactions.getWeeklySummary(0);
      const text = `PennyWise+ Weekly Summary\n${ws.start} – ${ws.end}\nSpent: ${Utils.fmt(ws.spent)}\nIncome: ${Utils.fmt(ws.income)}\nTop category: ${ws.topCat?.name||'—'}\nNo-spend days: ${ws.noSpendDays}/7\nvs last week: ${ws.pctChange>=0?'+':''}${ws.pctChange.toFixed(0)}%`;
      navigator.clipboard.writeText(text).then(()=>UI.toast('Digest copied to clipboard','success'));
    });

    // Keyboard shortcuts
    let gPressed = false, gTimer;
    document.addEventListener('keydown', e => {
      if (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT') {
        if (e.key==='Escape') { e.target.blur(); UI.closeAllModals(); }
        return;
      }
      if (e.key==='Escape')  { UI.closeAllModals(); document.getElementById('shortcut-overlay').classList.remove('open'); return; }
      if (e.key==='?')       { document.getElementById('shortcut-overlay').classList.toggle('open'); return; }
      if (e.key==='n'||e.key==='N') { Views.Transactions.openAdd(); return; }
      if (e.key==='q'||e.key==='Q') { document.getElementById('quick-entry-input').focus(); return; }
      if (e.key==='/')       { e.preventDefault(); const s=document.getElementById('tx-search'); if(s){Router.navigate('transactions');setTimeout(()=>s.focus(),100);} return; }
      if ((e.ctrlKey||e.metaKey) && e.key==='s') { e.preventDefault(); this.exportJSON(); return; }
      if (e.key==='g'||e.key==='G') {
        gPressed=true; clearTimeout(gTimer);
        gTimer=setTimeout(()=>{gPressed=false;},1000);
        return;
      }
      if (gPressed) {
        gPressed=false; clearTimeout(gTimer);
        const map={d:'dashboard',t:'transactions',b:'budget',a:'analytics',g:'goals',r:'reports',i:'import-export',s:'settings'};
        const v=map[e.key.toLowerCase()];
        if(v) Router.navigate(v);
      }
    });

    // Vendor autocomplete in modal
    UI.vendorAutocomplete.init('tx-vendor','vendor-autocomplete');

    // Suppress PWA install prompt — browser handles install via its own UI
    window.addEventListener('beforeinstallprompt', e => e.preventDefault());
  },

  async init() {
    try {
      await DB.init();
      await Categories.init();
      await Rules.init();
      await State.load();

      // Apply saved theme + accent
      const savedTheme  = State.getSetting('theme','dark');
      const savedAccent = State.getSetting('accent', CONFIG.DEFAULT_ACCENT);
      this.setTheme(savedTheme);
      if (savedAccent !== CONFIG.DEFAULT_ACCENT) this.setAccent(savedAccent);

      // Auto-create recurring transactions
      const created = await Transactions.applyRecurring();
      if (created > 0) UI.toast(`${created} recurring transaction${created!==1?'s':''} added for this month`,'info');

      this._bindGlobal();
      Router.init();

      // Register service worker
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(()=>{});
      }
    } catch(e) {
      console.error('PennyWise+ init error:', e);
      document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#f2ede4;font-family:monospace;text-align:center"><div><div style="font-size:2em;margin-bottom:16px">⚠</div><div>Failed to start PennyWise+</div><div style="color:#6b6560;margin-top:8px;font-size:0.85em">${e.message}</div><button onclick="location.reload()" style="margin-top:20px;padding:8px 20px;background:#f5a623;color:#000;border:none;border-radius:4px;cursor:pointer;font-family:monospace;font-weight:700">Reload</button></div></div>`;
    }
  },
};

// Start the app
App.init();

