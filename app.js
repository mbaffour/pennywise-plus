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

  // Every change says when it was made, so that two devices can tell which came last.
  async put(store, record) {
    return new Promise((res, rej) => {
      const r = this._tx(store, 'readwrite').put({ ...record, updatedAt: new Date().toISOString() });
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

  // Writes and deletes in several stores at once: all of it, or none of it. `clear` empties the store first.
  async apply(ops) {
    return new Promise((res, rej) => {
      const names = Object.keys(ops), tx = this.db.transaction(names, 'readwrite');
      for (const name of names) { const s = tx.objectStore(name), { clear, drops = [], puts = [] } = ops[name]; if (clear) s.clear(); drops.forEach(id => s.delete(id)); puts.forEach(r => s.put(r)); }
      tx.oncomplete = () => res();
      tx.onerror = tx.onabort = () => rej(tx.error || new Error('Could not save'));
    });
  },

  // Adds to several stores at once: all of it is saved, or none of it. Returns the new keys.
  async addAll(groups) {
    return new Promise((res, rej) => {
      const names = Object.keys(groups), tx = this.db.transaction(names, 'readwrite'), keys = {};
      for (const name of names) { keys[name] = []; for (const r of groups[name]) tx.objectStore(name).put(r).onsuccess = e => keys[name].push(e.target.result); }
      tx.oncomplete = () => res(keys);
      tx.onerror = tx.onabort = () => rej(tx.error || new Error('Could not save'));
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
    // What an older copy lacks was not deleted, so the files passed between devices start afresh.
    await Devices.forget();
  },
};

// ═══ 3. STATE ════════════════════════════════════════════════════════
const State = {
  categories: [],
  settings: {},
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

  // The same as fmt, for passing to the charts.
  money: v => Utils.fmt(v),

  // A refund is spending with a minus, so every total that holds it comes out right by itself.
  isRefund: t => t.type === 'expense' && t.amount < 0,
  comesIn: t => t.type === 'income' || t.amount < 0,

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
    if (diff === -1) return 'Tomorrow';
    if (diff < 0) return diff > -7 ? `in ${-diff} days` : this.fmtDate(iso, 'short');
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

  dateKey: (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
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
    for (const tx of txs) await DB.put('transactions', { ...tx, categoryId: 17, catBy: 'guess' });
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
    if (existing.recurring && !rec.recurring && existing.seriesId) await this.stopRepeating(existing.seriesId);
    if (!existing.recurring && rec.recurring) delete rec.seriesId;   // switched on again: a new start, not the gap in between
    await DB.put('transactions', { ...rec, id });
  },

  async delete(id) { await DB.delete('transactions', id); },

  async duplicate(id) {
    const tx = await DB.get('transactions', id);
    if (!tx) return;
    const { id: _id, createdAt: _c, receiptId: _r, financeId: _f, seriesId: _s, bankText: _b, uid: _u, ...rest } = tx;
    const today = Utils.today();
    return await DB.put('transactions', { ...rest, recurring: false, recurringInterval: null, date: today, yearMonth: Utils.yearMonth(today), createdAt: new Date().toISOString() });
  },

  _build(data) {
    const date = data.date || Utils.today(), sum = Math.abs(parseFloat(data.amount) || 0), type = data.type || 'expense';
    return {
      date,
      yearMonth:        Utils.yearMonth(date),
      amount:           type === 'expense' && sum && (data.refund ?? data.amount < 0) ? -sum : sum,
      type,
      categoryId:       Number(data.categoryId) || 17,
      subcategory:      data.subcategory || '',
      paymentMethod:    data.paymentMethod || 'card',
      ...(data.catBy ? { catBy: data.catBy } : {}),   // 'you' chose the category, or it was a 'guess'
      vendor:           (data.vendor || '').trim(),
      notes:            data.notes || '',
      tags:             Array.isArray(data.tags) ? data.tags : (data.tags ? String(data.tags).split(',').map(t=>t.trim()).filter(Boolean) : []),
      recurring:        !!data.recurring,
      recurringInterval:data.recurringInterval || null,
      needsWants:       data.needsWants || null,
      fixedVariable:    data.fixedVariable || null,
      receiptData:      data.receiptData || null,
      receiptId:        data.receiptId || null,     // entries that came from one receipt share it
      items:            Receipt.cleanItems(data.items),
      createdAt:        data.createdAt || new Date().toISOString(),
      ...(type === 'expense' && data.paidFrom?.name ? { paidFrom: { at: data.paidFrom.at || '', name: data.paidFrom.name } } : {}),   // the savings it was paid from
      ...(data.seriesId ? { seriesId: data.seriesId } : {}),      // entries of one repeating bill share it
      ...(data.bankText ? { bankText: data.bankText } : {}),      // the bank's words for it, so the same row is known next time
      ...(data.financeId ? { financeId: data.financeId } : {}),   // where it came from, so it is never brought in twice
      ...(data.uid ? { uid: data.uid } : {}),                     // its name on every device (carry.js)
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
        (t.items   || []).some(i => i.name.toLowerCase().includes(q)) ||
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

    const spent = expenses.reduce((s, t) => s + t.amount, 0), totalExpense = Math.max(0, spent);
    const totalIncome  = income.reduce((s, t) => s + t.amount, 0);
    const netSavings   = totalIncome - spent;
    const savingsRate  = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

    const byCategory = {};
    expenses.forEach(t => {
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + t.amount;
    });

    // More came back than went out, for something bought in another month
    Object.keys(byCategory).forEach(id => { if (byCategory[id] <= 0) delete byCategory[id]; });

    const vendorMap = {};
    expenses.forEach(t => {
      if (t.vendor) vendorMap[t.vendor] = (vendorMap[t.vendor] || 0) + t.amount;
    });
    const topVendors = Object.entries(vendorMap)
      .map(([vendor, amount]) => ({ vendor, amount })).filter(v => v.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10);

    // What was put in savings is still theirs, but it is no longer there to spend.
    const ym = `${year}-${String(month).padStart(2, '0')}`, saved = Goals.fromIncome(await Goals.getAll(), `${ym}-01`, `${ym}-31`);
    return { totalExpense, totalIncome, netSavings, savingsRate, saved, paid: Goals.paidSum(txs), left: Math.round((netSavings - saved + Goals.paidSum(txs)) * 100) / 100, byCategory, topVendors, txs, expenses, income };
  },

  // The month before, up to the same day when the month asked about is still running.
  async getMonthBefore(m, y) {
    const now = new Date(), cur = m === now.getMonth() + 1 && y === now.getFullYear();
    const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y, ym = `${py}-${String(pm).padStart(2,'0')}`;
    const lastDay = Utils.daysInMonth(pm, py), upTo = cur ? Math.min(now.getDate(), lastDay) : lastDay;
    return { txs: await this.getByDateRange(`${ym}-01`, `${ym}-${String(upTo).padStart(2,'0')}`), upTo, cur };
  },

  async getWeeklySummary(offsetWeeks = 0) {
    const { start, end } = Utils.weekBounds(offsetWeeks);
    const curr = await this.getByDateRange(start, end);
    const { start: ps, end: pe } = Utils.weekBounds(offsetWeeks - 1);
    const prev = await this.getByDateRange(ps, pe);

    const raw = curr.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0), spent = Math.max(0, raw);
    const prevSpent = prev.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    const income = curr.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);

    const catTotals = {};
    curr.filter(t=>t.type==='expense').forEach(t => {
      catTotals[t.categoryId] = (catTotals[t.categoryId]||0) + t.amount;
    });
    const topCatId = Object.entries(catTotals).sort((a,b)=>b[1]-a[1])[0];
    const topCat = topCatId ? State.getCat(Number(topCatId[0])) : null;

    const days = [];
    const s = new Date(start + 'T00:00:00');
    for (let i=0;i<7;i++) {
      const d = Utils._toIso(new Date(s.getFullYear(), s.getMonth(), s.getDate()+i));
      days.push(d);
    }
    // A day still to come is not a no-spend day, and neither is one nobody wrote anything down for
    const past = days.filter(d => d <= Utils.today()), noSpendDays = await Challenges.quietDays(start, end);
    const pctChange = prevSpent > 0 ? ((spent - prevSpent) / prevSpent) * 100 : 0;

    return { spent, income, net: income - raw, prevSpent, pctChange, topCat, noSpendDays, daysSoFar: past.length, start, end, days };
  },

  async getVendors() {
    const all = await this.getAll();
    const map = {};
    all.forEach(t => {
      if (t.vendor) map[t.vendor] = (map[t.vendor]||0) + 1;
    });
    return Object.entries(map).sort((a,b)=>b[1]-a[1]).map(([v])=>v);
  },

  // Adds what has come round since the last look, each on its own day.
  applyRecurring() {
    return this._applying ||= this._applyRecurring().finally(() => { this._applying = null; });
  },

  async _applyRecurring() {
    const today = Utils.today(), repeats = { ...State.getSetting('repeats', {}) };
    for (const list of Repeat.unnamed(await this.getAll())) {
      const seriesId = this._newSeries(), latest = list.reduce((a, t) => t.date > a.date ? t : a);
      repeats[seriesId] = { last: Repeat.before(latest.date, latest.recurringInterval, `${Utils.yearMonth(today)}-01`) };
      for (const t of list) await DB.put('transactions', { ...t, seriesId });
    }
    const { add, state } = Repeat.due(await this.getAll(), today, repeats);
    for (const { from, date, id: seriesId } of add) {
      const { id, createdAt, financeId, receiptData, receiptId, items, uid, ...rest } = from;
      await DB.put('transactions', { ...rest, seriesId, uid: Carry.repeatUid(seriesId, date), date, yearMonth: Utils.yearMonth(date), createdAt: new Date().toISOString() });
    }
    const now = { ...repeats, ...state };
    if (JSON.stringify(now) !== JSON.stringify(State.getSetting('repeats', {}))) await State.setSetting('repeats', now);
    return add.length;
  },

  _newSeries() { return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; },

  async stopRepeating(seriesId) {
    const repeats = State.getSetting('repeats', {});
    await State.setSetting('repeats', { ...repeats, [seriesId]: { ...repeats[seriesId], stopped: true } });
  },

  // The series this entry belongs to, while it still goes on.
  async seriesOf(tx) { return tx?.seriesId ? Repeat.series(await this.getAll(), State.getSetting('repeats', {})).find(s => s.id === tx.seriesId) : undefined; },
};

// ═══ 7. BUDGETS ══════════════════════════════════════════════════════
const Budgets = {
  // The picture of a jar this full. Only an empty one is empty, and only a full one is full.
  jar(share) { return `./art/jar-${share <= 0 ? 0 : share >= 1 ? 10 : Utils.clamp(Math.round(share * 10), 1, 9)}.webp`; },

  // How a month stands against its plan: the colour of the card, and how full the jar is.
  mood(ov, m, y) {
    const now = new Date(), isCurrent = m === now.getMonth() + 1 && y === now.getFullYear(), left = ov.budgeted - ov.spent;
    const warnAt = State.getSetting('budgetWarnAt', CONFIG.DEFAULT_WARN_PCT);
    // Bills come whole on their day, so only the rest of the plan is spread over the month. Today counts as gone.
    const gone = isCurrent ? now.getDate() / Utils.daysInMonth(m, y) * 100 : 100, { paid = 0, due = 0 } = ov, loose = ov.budgeted - paid - due;
    const onPace = left >= 0 && (!isCurrent || (loose > 0 ? (ov.spent - paid) / loose * 100 <= gone + 1 : ov.spent - paid <= 0 && left >= due));
    return { mood: left < 0 ? 'over' : isCurrent && (!onPace || (ov.pct >= warnAt && ov.pct > gone && !paid)) ? 'close' : 'good', onPace, isCurrent, jar: left / ov.budgeted };
  },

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

  async remove(categoryId, month, year) {
    const was = (await this.getForMonth(month, year)).find(b => b.categoryId === categoryId);
    if (was) await DB.delete('budgets', was.id);
    return was;
  },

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
    const { totalExpense, expenses } = await Transactions.getSummary(month, year);
    if (!overall) return { budgeted: 0, spent: totalExpense, remaining: 0, pct: 0, set: false };
    const pct = overall.amount > 0 ? (totalExpense / overall.amount) * 100 : 0;
    return { budgeted: overall.amount, spent: totalExpense, remaining: Math.max(0, overall.amount - totalExpense), pct, set: true, id: overall.id, ...await this.bills(month, year, expenses) };
  },

  // Repeating bills of this month: what they came to so far, what is still to come, and on which days.
  async bills(month, year, expenses) {
    const today = Utils.today(), ym = `${year}-${String(month).padStart(2,'0')}`, onDay = {};
    const put = (date, amount) => { const d = Number(date.slice(8)); onDay[d] = (onDay[d] || 0) + amount; };
    const was = expenses.filter(t => t.recurring); was.forEach(t => put(t.date, t.amount));
    const next = Utils.yearMonth(today) !== ym ? [] : Repeat.upcoming(await Transactions.getAll(), today, Utils.daysInMonth(month, year) - Number(today.slice(8)), State.getSetting('repeats', {})).filter(x => !x.written && x.entry.type === 'expense');
    next.forEach(x => put(x.date, x.entry.amount));
    return { paid: was.reduce((s, t) => s + t.amount, 0), due: next.reduce((s, x) => s + x.entry.amount, 0), onDay };
  },

  // A new month starts with the budgets of the last one, once. Cleared on purpose, they stay cleared.
  async carry() {
    const ym = Utils.yearMonth(Utils.today());
    if (State.getSetting('budgetsCarried') === ym) return 0;
    const all = await DB.getAll('budgets'), from = all.map(b => b.yearMonth).filter(k => k < ym).sort().pop(), rows = all.some(b => b.yearMonth === ym) || !from ? [] : all.filter(b => b.yearMonth === from);
    for (const { categoryId, amount } of rows) await DB.put('budgets', { categoryId, amount, yearMonth: ym });
    await State.setSetting('budgetsCarried', ym);
    return rows.length;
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
  // What an expense was paid with lowers the place it came from. It is worked out from the entries each time,
  // so editing, deleting, undoing or joining devices never leaves it wrong. The stored amount is without it.
  async getAll() {
    const list = await DB.getAll('goals'), spent = list.length ? (await DB.getAll('transactions')).filter(t => this.paid(t)) : [];
    if (!spent.length) return list;
    const own = new Map(list.map(g => [g, []]));
    for (const t of spent) own.get(this.potOf(t, list))?.push(t);
    return list.map(g => own.get(g).length ? { ...g, currentAmount: Math.round(((g.currentAmount || 0) - own.get(g).reduce((s, t) => s + t.amount, 0)) * 100) / 100, contributions: [...this.moves(g), ...own.get(g).map(t => ({ date: t.date, amount: -t.amount, tx: t.id, note: t.vendor || State.getCat(t.categoryId).name }))] } : g);
  },
  async get(id) { return (await this.getAll()).find(g => g.id === id); },
  paid: t => t.type === 'expense' && !!t.paidFrom,
  // The name settles it between two made at the same moment, as an import does.
  _ref: (ref, list) => list.find(g => g.createdAt === ref.at && g.name === ref.name) || list.find(g => g.createdAt && g.createdAt === ref.at) || list.find(g => g.name === ref.name),
  potOf(t, list) { return this._ref(t.paidFrom, list); },
  paidSum(txs) { return Math.round(txs.filter(t => this.paid(t)).reduce((s, t) => s + t.amount, 0) * 100) / 100; },

  async add(data) {
    const taken = new Set((await DB.getAll('goals')).map(g => g.createdAt)); let at = Date.now();
    while (taken.has(new Date(at).toISOString())) at++;
    return DB.put('goals', { ...data, createdAt: new Date(at).toISOString() });
  },

  async update(id, data) {
    const g = await DB.get('goals', id);
    if (g) await DB.put('goals', { ...g, ...data });
  },

  async delete(id) { await DB.delete('goals', id); },

  // Money in, or with a minus, out again. More than the target counts too.
  async addContribution(id, amount, note = '') {
    const g = await DB.get('goals', id), add = Math.round(parseFloat(amount) * 100) / 100;
    if (!g || !add) return null;
    const move = { date: Utils.today(), amount: add, key: Math.random().toString(36).slice(2), ...(note.trim() ? { note: note.trim() } : {}) };
    await this._move(g, add, [...this.moves(g), move]);
    return { was: g, undo: async () => { const now = await DB.get('goals', id), i = now ? this.moves(now).findIndex(m => m.key === move.key) : -1; if (i >= 0) await this.dropContribution(id, i); } };
  },

  async dropContribution(id, index) {
    const g = await DB.get('goals', id), gone = g && this.moves(g)[index];
    if (!gone) return null;
    // A move between two places goes from both.
    const ends = gone.via ? (await DB.getAll('goals')).filter(x => this.moves(x).some(m => m.key === gone.key)) : [g], had = ends.map(x => [x.id, this.moves(x).find(m => m === gone || m.key === gone.key)]);
    for (const x of ends) { const m = x === g ? gone : this.moves(x).find(y => y.key === gone.key); await this._move(x, -m.amount, this.moves(x).filter(y => y !== m)); }
    return { was: g, undo: async () => { for (const [to, m] of had) { const now = await DB.get('goals', to); if (now) await this._move(now, m.amount, [...this.moves(now), m].sort((p, q) => p.date.localeCompare(q.date))); } } };
  },

  // From one place to another. It was saved already, so no income is touched.
  async transfer(from, to, amount, note = '') {
    const [a, b] = [await DB.get('goals', from), await DB.get('goals', to)], sum = Math.round(parseFloat(amount) * 100) / 100;
    if (!a || !b || a.id === b.id || !(sum > 0)) return null;
    const key = `x${Math.random().toString(36).slice(2)}`, move = (n, other) => ({ date: Utils.today(), amount: n, key, via: other.name, ...(note.trim() ? { note: note.trim() } : {}) });
    await this._move(a, -sum, [...this.moves(a), move(-sum, b)]);
    await this._move(b, sum, [...this.moves(b), move(sum, a)]);
    return { was: b, undo: async () => { const now = await DB.get('goals', to), i = now ? this.moves(now).findIndex(m => m.key === key) : -1; if (i >= 0) await this.dropContribution(to, i); } };
  },

  // An account is where money is. A goal is what some of it is for, and it can be kept in an account.
  isGoal: g => (g.kind ? g.kind === 'goal' : g.targetAmount > 0),
  home(g, list) { return g.inside && this.isGoal(g) ? this._ref(g.inside, list.filter(x => !this.isGoal(x))) || null : null; },
  /** What an account holds: its own money, and the goals kept in it. */
  holds(g, list) { const goals = this.isGoal(g) ? [] : list.filter(x => this.home(x, list) === g), free = g.currentAmount || 0; return { goals, free, total: Math.round((free + goals.reduce((s, x) => s + (x.currentAmount || 0), 0)) * 100) / 100 }; },

  /** A goal that is deleted leaves its money in the account it was kept in. */
  async fold(id) {
    const list = await DB.getAll('goals'), goal = list.find(g => g.id === id), home = goal && this.home(goal, list);
    if (!goal) return null;
    const puts = [goal];
    if (home) {
      const shared = new Set(this.moves(goal).map(m => m.key).filter(k => k && this.moves(home).some(m => m.key === k))), rest = [...this.moves(home), ...this.moves(goal)].filter(m => !shared.has(m.key)).sort((a, b) => a.date.localeCompare(b.date));
      puts.push(home);
      await DB.put('goals', { ...home, contributions: rest, currentAmount: Math.max(0, Math.round((this.before(home) + this.before(goal) + rest.reduce((s, m) => s + m.amount, 0)) * 100) / 100) });
    }
    const paid = home ? (await DB.getAll('transactions')).filter(t => this.paid(t) && this.potOf(t, list) === goal) : [];
    for (const t of paid) await DB.put('transactions', { ...t, paidFrom: { at: home.createdAt, name: home.name } });
    await this.delete(id);
    return { home, undo: async () => { for (const g of puts) await DB.put('goals', g); for (const t of paid) await DB.put('transactions', t); } };
  },

  before(g) { return Math.round(((g.currentAmount || 0) - this.moves(g).reduce((s, m) => s + m.amount, 0)) * 100) / 100; },
  moves(g) { return Array.isArray(g.contributions) ? g.contributions : []; },

  async _move(g, by, contributions) {
    const currentAmount = Math.max(0, Math.round(((g.currentAmount || 0) + by) * 100) / 100);
    await DB.put('goals', { ...g, currentAmount, contributions, completedAt: this._reached(g, currentAmount) });
  },
  _reached(g, now) { return g.targetAmount > 0 && now >= g.targetAmount ? g.completedAt || new Date().toISOString() : null; },

  // What went from the money that came in to savings between two days, less what came back. What was there before is not a move, and what an expense took is in the expense.
  fromIncome(list, from, to) {
    return Math.round(list.flatMap(g => this.moves(g)).filter(m => !m.tx && !m.via && m.date >= from && m.date <= to).reduce((s, m) => s + (Number(m.amount) || 0), 0) * 100) / 100;
  },

  // In all, this month's moves, and how it grew. What was there from the start counts from the day it was added.
  overview(list) {
    const cents = n => Math.round(n * 100) / 100, month = Utils.today().slice(0, 7), sum = (rows) => cents(rows.reduce((s, m) => s + m.amount, 0));
    const moves = list.flatMap(g => this.moves(g).map((m, i) => ({ ...m, i, pot: g }))).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i), now = moves.filter(m => m.date.startsWith(month) && !(m.via && list.length > 1));
    const total = cents(list.reduce((s, g) => s + (g.currentAmount || 0), 0)), by = new Map(), put = (d, n) => by.set(d, (by.get(d) || 0) + n);
    for (const g of list) { const made = g.createdAt ? Utils.dateKey(new Date(g.createdAt)) : '', first = this.moves(g).reduce((d, m) => m.date < d ? m.date : d, made || Utils.today()); put(first, (g.currentAmount || 0) - sum(this.moves(g))); this.moves(g).forEach(m => put(m.date, m.amount)); }
    let run = 0; const days = [...by.keys()].sort().map(d => ({ date: d, total: cents(run += by.get(d)) }));
    return { total, moves, days, in: sum(now.filter(m => m.amount > 0)), out: -sum(now.filter(m => m.amount < 0)) };
  },
  thisMonth: o => [o.in ? `${Utils.fmt(o.in)} in` : '', o.out ? `${Utils.fmt(o.out)} out` : ''].filter(Boolean).join(', '),

  calcProgress(g) {
    const have = g.currentAmount || 0, pct = g.targetAmount > 0 ? Math.max(0, Math.min(100, have / g.targetAmount * 100)) : 0;
    const remaining = Math.max(0, Math.round((g.targetAmount - have) * 100) / 100), today = new Date(`${Utils.today()}T12:00`), by = g.deadline ? new Date(`${g.deadline}T12:00`) : null;
    const days = by ? Math.round((by - today) / 864e5) : null, needed = by && days > 0 ? remaining / Math.max(1, days / 30.44) : null;
    return { pct, remaining, days, needed, onTrack: needed !== null && needed <= (g.monthlyContribution || 0) * 1.005 };
  },

  /** When it fills, in words: by the plan, and what the date asks for. */
  outlook(g) {
    const { remaining, days, needed, onTrack } = this.calcProgress(g), plan = g.monthlyContribution || 0;
    if (!remaining) return '';
    const date = g.deadline && Utils.fmtDate(g.deadline, 'short'), ask = days !== null && days <= 31 ? `${Utils.fmt(remaining)} by ${date}` : `${Utils.fmt(Math.ceil(needed))} a month gets you there by ${date}`;
    if (days !== null) return days <= 0 ? `The date was ${date}` : onTrack ? `On track for ${date}` : plan ? `A bit behind. ${ask}` : ask;
    return plan > 0 ? `Full by ${this.projectedDate(g)}` : 'Add a monthly amount to see when it fills';
  },

  projectedDate(g) {
    const remaining = g.targetAmount - (g.currentAmount || 0), d = new Date();
    if (!(g.monthlyContribution > 0) || remaining <= 0) return null;
    return new Date(d.getFullYear(), d.getMonth() + Math.ceil(remaining / g.monthlyContribution), 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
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
    const id = await DB.put('rules', { ...data, isActive: true, userMade: true, createdAt: new Date().toISOString() });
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

  applyToVendor(vendor) { return Sorter.byRule(this._cache, vendor, CONFIG.DEFAULT_RULES); },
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
      const { totalExpense, totalIncome, netSavings, savingsRate, saved, paid, left } = await Transactions.getSummary(m, y);
      result.push({ month: m, year: y, label: d.toLocaleDateString('en-US',{month:'short'}), income: totalIncome, expense: totalExpense, net: netSavings, savingsRate, put: Math.round((saved - paid) * 100) / 100, left });
    }
    return result;
  },

  // The month chosen, or the last six months when there is none.
  async getPeriod(month, year) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5);
    const from = `${Utils.yearMonth(d)}-01`;
    const txs = month ? await Transactions.getByYearMonth(month, year) : (await Transactions.getAll()).filter(t => t.date >= from && t.date <= Utils.today());
    const expenses = txs.filter(t => t.type === 'expense'), income = txs.filter(t => t.type === 'income');
    const total = l => l.reduce((s, t) => s + t.amount, 0);
    const by = (l, fn) => { const map = new Map(); l.forEach(t => map.set(fn(t), (map.get(fn(t)) || 0) + t.amount)); return [...map].map(([name, value]) => ({ name, value })).filter(x => x.value > 0).sort((a, b) => b.value - a.value); };
    return { txs, expenses, income, spent: Math.max(0, total(expenses)), got: total(income), by };
  },

  // The biggest five categories in their own colours, and the rest together in grey.
  topParts(cats) {
    const rest = cats.slice(5).reduce((s, c) => s + c.amount, 0);
    return [...cats.slice(0, 5).map(c => ({ name: `${c.icon} ${c.name}`, value: c.amount, color: c.color })), ...(rest > 0 ? [{ name: 'Other', value: rest, color: 'var(--text-muted)' }] : [])];
  },

  async getNeedsWants(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const exp = txs.filter(t => t.type === 'expense');
    const needs    = exp.filter(t=>t.needsWants==='needs').reduce((s,t)=>s+t.amount,0);
    const wants    = exp.filter(t=>t.needsWants==='wants').reduce((s,t)=>s+t.amount,0);
    const untagged = exp.filter(t=>!t.needsWants).reduce((s,t)=>s+t.amount,0);
    return { needs: Math.max(0, needs), wants: Math.max(0, wants), untagged: Math.max(0, untagged) };
  },

  async getDailySpending(month, year) {
    const txs = await Transactions.getByYearMonth(month, year);
    const map = {};
    txs.filter(t=>t.type==='expense').forEach(t => {
      const day = parseInt(t.date.split('-')[2]);
      map[day] = (map[day]||0) + t.amount;
    });
    for (const day in map) map[day] = Math.max(0, map[day]);
    return map;
  },

  async healthScore(month, year) {
    const { totalExpense, totalIncome, netSavings, savingsRate } = await Transactions.getSummary(month, year);
    if (totalIncome === 0) return null; // without income there is no savings rate to judge
    const targetRate = State.getSetting('savingsGoalRate', CONFIG.DEFAULT_SAVINGS_RATE);
    let score = 0;

    // Savings rate (30 pts)
    score += Math.max(0, Math.min(30, (savingsRate / (targetRate || 1)) * 30));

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
    const before = (await Transactions.getMonthBefore(month, year)).txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    score += before > 0 ? (totalExpense <= before ? 15 : 5) : 10;

    // Savings goals (10 pts)
    const goals = await Goals.getAll();
    // A full jar is on track, and one without a date cannot be late.
    const judged = goals.filter(g => Number(g.targetAmount) > 0).map(g => Goals.calcProgress(g)).filter(p => !p.remaining || p.days !== null);
    if (judged.length > 0) {
      score += Math.round((judged.filter(p => !p.remaining || p.onTrack).length / judged.length) * 10);
    } else { score += 5; }

    return Math.min(100, Math.round(score));
  },
};

// ═══ 11. INSIGHTS ════════════════════════════════════════════════════
const Insights = {
  async generate(month, year) {
    const items = [], now = new Date(), isNow = month === now.getMonth() + 1 && year === now.getFullYear(), when = isNow ? 'this month' : `in ${Utils.monthLabel(month, year).split(' ')[0]}`;
    try {
      const summary  = await Transactions.getSummary(month, year);
      const { totalExpense, totalIncome, netSavings, savingsRate, byCategory, topVendors, expenses } = summary;

      if (totalExpense === 0 && totalIncome === 0) return [];

      // Savings rate
      const target = State.getSetting('savingsGoalRate', CONFIG.DEFAULT_SAVINGS_RATE);
      if (totalIncome > 0) {
        if (savingsRate >= target) {
          items.push({ type:'positive', icon:'sparkles', title:'Great savings rate', body:`You kept ${savingsRate.toFixed(0)}% of income ${when}, above your ${target}% target.` });
        } else if (savingsRate < 0) {
          items.push({ type:'alert', icon:'circle-alert', title:'Spending is above income', body:`You spent ${Utils.fmt(Math.abs(netSavings))} more than you earned ${when}.` });
        } else {
          items.push({ type:'info', icon:'lightbulb', title:'Share of income kept', body:`You kept ${savingsRate.toFixed(0)}% of income. Your goal is ${target}%. ${target - savingsRate > 5 ? `Consider reducing discretionary spending.` : `Getting close!`}` });
        }
      }

      // Top spending category
      const topCat = Object.entries(byCategory).sort((a,b)=>b[1]-a[1])[0];
      if (topCat) {
        const cat = State.getCat(Number(topCat[0]));
        const pct = totalExpense > 0 ? ((topCat[1]/totalExpense)*100).toFixed(0) : 0;
        items.push({ type:'info', icon:'shopping-bag', title:`Top category: ${cat.name}`, body:`${cat.name} accounts for ${pct}% of expenses ${when} (${Utils.fmt(topCat[1])}).` });
      }

      // Budget warnings
      const progress = await Budgets.getProgress(month, year);
      const over     = progress.filter(p => p.status === 'over');
      const warning  = progress.filter(p => p.status === 'warning');
      if (over.length > 0) {
        const c = State.getCat(over[0].categoryId);
        items.push({ type:'alert', icon:'triangle-alert', title:'Budget exceeded', body:`${c.name} is over budget by ${Utils.fmt(over[0].spent - over[0].amount)}.` });
      } else if (warning.length > 0) {
        const c = State.getCat(warning[0].categoryId);
        items.push({ type:'warning', icon:'gauge', title:'Budget warning', body:`${c.name} is at ${warning[0].pct.toFixed(0)}% of budget${isNow ? ' with days remaining' : ''}.` });
      }

      // Month-over-month spike
      const before = (await Transactions.getMonthBefore(month, year)).txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      if (before > 0) {
        const change = (totalExpense - before) / before * 100, by = isNow ? 'by this day last month' : 'the month before';
        if (change > 20) {
          items.push({ type:'warning', icon:'trending-up', title:'Spending is up', body:`${Utils.fmt(totalExpense)}${isNow ? ' so far' : ''}, ${change.toFixed(0)}% more than the ${Utils.fmt(before)} spent ${by}.` });
        } else if (change < -10) {
          items.push({ type:'positive', icon:'trending-down', title:'Spending is down', body:`${Math.abs(change).toFixed(0)}% less than the ${Utils.fmt(before)} spent ${by}.` });
        }
      }

      // Recurring subscriptions
      const recurringTxs = expenses.filter(t => t.recurring && t.amount > 0);
      if (recurringTxs.length > 0) {
        const total = recurringTxs.reduce((s,t)=>s+t.amount,0);
        items.push({ type:'info', icon:'repeat', title:'Repeating bills', body:`${recurringTxs.length === 1 ? 'One repeating bill' : `${recurringTxs.length} repeating bills`} came to ${Utils.fmt(total)} ${when}.` });
      }

      // Top vendor concentration
      if (topVendors.length > 0 && totalExpense > 0) {
        const top3 = topVendors.slice(0,3).reduce((s,v)=>s+v.amount,0);
        const pct  = ((top3/totalExpense)*100).toFixed(0);
        if (pct > 40) {
          items.push({ type:'info', icon:'landmark', title:'A few names take most', body:`Your top 3 account for ${pct}% of spending. Top: ${topVendors[0].vendor} at ${Utils.fmt(topVendors[0].amount)}.` });
        }
      }

      // No-spend days
      const mm = `${year}-${String(month).padStart(2, '0')}`, noDays = await Challenges.quietDays(`${mm}-01`, `${mm}-${Utils.daysInMonth(month, year)}`);
      if (noDays > 0) {
        items.push({ type:'positive', icon:'calendar-check', title:`${noDays} no-spend day${noDays === 1 ? '' : 's'}`, body:`You had ${noDays} day${noDays === 1 ? '' : 's'} with nothing spent ${when}. Days without any record are not counted.` });
      }

    } catch(e) { console.error('Insights error', e); }
    return items.slice(0, 6);
  },
};

// ═══ 12. CSV IMPORT ══════════════════════════════════════════════════
// statement.js reads the file; this decides categories and saves.
const CSVImport = {
  BANK: [[/dining|restaurant|food & drink|food and drink/i, 1], [/grocer/i, 2], [/^gas|automotive|auto &|transport/i, 3], [/travel/i, 10], [/fitness/i, 11], [/health|medical/i, 5], [/entertainment/i, 6], [/shopping|merchandise/i, 7], [/utilit|phone|internet/i, 8], [/education/i, 9], [/personal/i, 12], [/gift|donation/i, 16], [/mortgage|rent\b/i, 4]],

  // A name that is one of the categories here wins, then rules and what was chosen before, then the bank's own word for it.
  sort(entries, past) {
    const has = id => State.categories.some(c => c.id === id);
    for (const e of entries) {
      const own = State.categories.find(c => c.name.toLowerCase() === e.bankCategory.toLowerCase());
      const id = own?.id ?? Sorter.pick({ text: `${e.vendor} ${e.raw}`, vendor: e.vendor, type: e.type, past, rules: Rules._cache, defaults: CONFIG.DEFAULT_RULES, categories: State.categories });
      const bank = id === 17 && e.type === 'expense' && this.BANK.find(([re]) => re.test(e.bankCategory))?.[1];
      e.categoryId = bank && has(bank) ? bank : id; e.catBy = own ? 'you' : 'guess';
    }
  },

  async save(entries) {
    const made = entries.map(e => Transactions._build({ ...e, bankText: e.raw }));
    const keys = (await DB.addAll({ transactions: made })).transactions;
    Rank.schedule();
    return keys;
  },
};


// ═══ 13. CHARTS ══════════════════════════════════════════════════════
// The charts themselves are in charts.js. This is only the small progress ring.
Viz.currency(() => Utils.currency());
const Charts = {
  css(name, fallback = '#888') {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  },

  ring(size, pct, color, label = `${Math.round(pct)}%`) {
    const w = size > 80 ? 9 : 6, r = (size - w) / 2, c = size / 2, circ = 2 * Math.PI * r, shown = Utils.clamp(pct, 0, 100) / 100 * circ;
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Utils.esc(label)}">
      <circle class="ring-track" cx="${c}" cy="${c}" r="${r}" stroke-width="${w}"/>
      ${pct > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" stroke-width="${w}" style="stroke:${Utils.esc(color)}" stroke-dasharray="${shown.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>` : ''}
      <text x="50%" y="50%" font-size="${size > 80 ? 21 : 13}">${Utils.esc(label)}</text></svg>`;
  },
};

// ═══ 14. UI ══════════════════════════════════════════════════════════
const UI = {
  $(s) { return document.querySelector(s); },
  $$(s) { return [...document.querySelectorAll(s)]; },

  toast(msg, type = 'info', duration = 3500, undoFn = null, undoWord = 'Undo') {
    const icons = { success:'circle-check', error:'circle-alert', warning:'triangle-alert', info:'info' };
    const stack = document.getElementById('toast-stack');
    // One plain message at a time; an offer to undo and an error keep their place.
    stack.querySelectorAll('.toast:not(.error)').forEach(t => { if (!t.querySelector('.toast-undo')) t.remove(); });
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span class="toast-icon">${Icon(icons[type]||'info')}</span><span class="toast-msg">${Utils.esc(msg)}</span>`;
    if (undoFn) {
      const ub = document.createElement('button');
      ub.className = 'toast-undo'; ub.textContent = undoWord;
      ub.onclick = () => { undoFn(); el.remove(); };
      el.appendChild(ub);
    }
    const db = document.createElement('button');
    db.className = 'toast-dismiss'; db.innerHTML = Icon('x'); db.setAttribute('aria-label','Dismiss');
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
    if (typeof Rank !== 'undefined') Rank._queue = [];   // dismissing a celebration dismisses the rest
  },

  confirm(msg, title = 'Confirm', okLabel = 'Confirm', danger = true) {
    return new Promise(resolve => {
      document.getElementById('modal-confirm-title').textContent = title;
      document.getElementById('modal-confirm-text').textContent  = msg;
      this.openModal('confirm');
      const ok  = document.getElementById('btn-confirm-ok');
      ok.textContent = okLabel; ok.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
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
        chip.innerHTML = `${Utils.esc(tag)} <span style="cursor:pointer;margin-left:3px" data-tag="${Utils.esc(tag)}" aria-label="Remove tag">${Icon('x')}</span>`;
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
          e.preventDefault(); this._take(items[this._active].textContent);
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
        el.onclick = () => this._take(el.textContent);
      });
      this._list.classList.toggle('open', matches.length > 0);
      this._active = -1;
    },
    _take(name) {
      this._input.value = name; this._input.dispatchEvent(new Event('input', { bubbles: true }));
      this._list.classList.remove('open'); this._active = -1;
    },
    _highlight(items) { items.forEach((el,i) => el.classList.toggle('focused', i===this._active)); }
  },
};

// ═══ 15. QUICK ENTRY PARSER ══════════════════════════════════════════
// Who owes what. Kept beside the entries in the `owed` setting, so it never counts as spending or income.
const Debts = {
  rows() { const rows = State.getSetting('owed', []); return Array.isArray(rows) ? rows : []; },
  async add({ who, amount, note = '' }) {
    const row = { id: `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, who, amount, note, date: Utils.today(), at: new Date().toISOString() };
    await State.setSetting('owed', [...this.rows(), row]);
    return row.id;
  },
  async remove(id) { await State.setSetting('owed', this.rows().filter(r => r.id !== id)); },
  say(who) {
    const p = Owed.people(this.rows()).find(x => x.who.toLowerCase() === who.toLowerCase());
    return !p ? `You and ${who} are even` : p.amount > 0 ? `${p.who} owes you ${Utils.fmt(p.amount)}` : `You owe ${p.who} ${Utils.fmt(-p.amount)}`;
  },
  async put(row) {
    const id = await this.add(row), show = () => { this.show(); };
    UI.toast(`${this.say(row.who)}. Not counted as ${row.amount > 0 ? 'spending' : 'income'}`, 'success', 7000, async () => { await this.remove(id); show(); });
    show();
  },
  async back(who, amount = null) { const row = Owed.settle(this.rows(), who, amount); if (row) await this.put({ ...row, note: 'Paid back' }); },
  show() { this.draw(document.getElementById('owed-list'), true); this.draw(document.getElementById('home-owed')); },
  draw(box, whole = false) {
    const people = Owed.people(this.rows()), sum = Owed.totals(people), esc = Utils.esc;
    if (!whole) document.getElementById('home-owed-card').classList.toggle('hidden', !people.length);
    box.innerHTML = people.length ? `${whole ? `<p class="muted">${[sum.in && `${Utils.fmt(sum.in)} owed to you`, sum.out && `${Utils.fmt(sum.out)} owed by you`].filter(Boolean).join(', ')}</p>` : ''}
      <ul class="owed">${people.slice(0, whole ? 100 : 3).map(p => `<li><details${whole ? '' : ' class="flat"'}><summary><span><b>${esc(p.who)}</b><small>${p.amount > 0 ? 'owes you' : 'you owe'}${p.rows[0].note && p.rows[0].note !== 'Paid back' ? ` · ${esc(p.rows[0].note)}` : ''}</small></span><b class="${p.amount > 0 ? 'in' : ''}">${Utils.fmt(Math.abs(p.amount))}</b></summary>
        <ul>${p.rows.map(r => `<li><span>${Utils.fmtDate(r.date, 'short')}${r.note ? ` · ${esc(r.note)}` : ''}</span><b>${r.amount > 0 ? '+' : '−'}${Utils.fmt(Math.abs(r.amount))}</b><button type="button" class="btn-icon" data-off="${esc(r.id)}" aria-label="Remove ${Utils.fmt(Math.abs(r.amount))}">${Icon('x')}</button></li>`).join('')}</ul></details>
        <button type="button" class="btn btn-secondary btn-sm" data-even="${esc(p.who)}" aria-label="${p.amount > 0 ? `${esc(p.who)} paid you back` : `You paid ${esc(p.who)} back`}">Paid</button></li>`).join('')}</ul>${!whole && people.length > 3 ? `<button type="button" class="btn btn-ghost btn-sm" onclick="App.navigate('goals')">${people.length - 3} more</button>` : ''}`
      : '<p class="muted">Lent someone money, or owe a friend for lunch? Keep it here. It does not count as spending or income.</p>';
    box.onclick = async e => {
      const even = e.target.closest('[data-even]'), off = e.target.closest('[data-off]');
      if (even) return this.back(even.dataset.even);
      if (!off) return;
      const was = this.rows(); await this.remove(off.dataset.off); this.show();
      UI.toast('Taken off the list', 'info', 6000, async () => { await State.setSetting('owed', was); this.show(); });
    };
  },
  _way: 1,
  way(way) {
    this._way = way;
    for (const [id, on, tone] of [['owed-in', way > 0, 'active-income'], ['owed-out', way < 0, 'active-expense']]) { const b = document.getElementById(id); b.classList.toggle(tone, on); b.setAttribute('aria-pressed', on); }
  },
  open() {
    for (const id of ['owed-who', 'owed-amount', 'owed-note']) document.getElementById(id).value = '';
    document.getElementById('owed-names').innerHTML = [...new Map(this.rows().map(r => [r.who.toLowerCase(), r.who])).values()].map(w => `<option value="${Utils.esc(w)}">`).join('');
    this.way(1); UI.openModal('owed'); setTimeout(() => document.getElementById('owed-who').focus(), 60);
  },
  async save() {
    const who = document.getElementById('owed-who').value.trim(), amount = Math.round(parseFloat(document.getElementById('owed-amount').value) * 100) / 100;
    if (!who) return UI.toast('Write who it is', 'warning');
    if (!(amount > 0)) return UI.toast('Enter a valid amount', 'warning');
    UI.closeModal('owed');
    const known = this.rows().find(r => r.who.toLowerCase() === who.toLowerCase());
    await this.put({ who: known?.who || who, amount: amount * this._way, note: document.getElementById('owed-note').value.trim() });
  },
};

const QuickEntry = {
  // `past` is every entry, so what was chosen before is chosen again.
  parse(text, past = []) {
    const said = Sorter.read(text, Utils.today());
    if (!said) return null;
    let needsWants = null, fixedVariable = null;
    if (/\bwants?\b/i.test(text)) needsWants = 'wants';
    if (/\bneeds?\b/i.test(text)) needsWants = 'needs';
    if (/\bfixed\b/i.test(text)) fixedVariable = 'fixed';
    if (/\bvariable\b/i.test(text)) fixedVariable = 'variable';

    const stopWords = new Set(['income','expense','wants','needs','fixed','variable','salary','subscription','groceries','transport']);
    // "2400 salary" is called Salary and "47.50 groceries" Groceries: a plain word is a name when it is the only one.
    const words = said.rest.split(' ').filter(p => /[\p{L}\p{N}]/u.test(p)), named = words.filter(p => !stopWords.has(p.toLowerCase()));
    const called = (named.length ? named : words.filter(p => !/^(income|expense|wants|needs|fixed|variable)$/i.test(p))).join(' ');
    const vendor = Sorter.title(called);
    const { amount, type, tags, refund } = said;
    const categoryId = Sorter.pick({ text: said.rest, vendor, type, past, rules: Rules._cache, defaults: CONFIG.DEFAULT_RULES, categories: State.categories });
    return { amount, refund, vendor, categoryId, catBy: 'guess', type, needsWants, fixedVariable, tags, date: said.date || Utils.today(), ...(said.pay ? { paymentMethod: said.pay } : {}), ...(said.every && !refund ? { recurring: true, recurringInterval: said.every } : {}) };
  },

  // Takes entries back, and offers them again.
  async take(ids) {
    const gone = (await Promise.all(ids.map(id => DB.get('transactions', id)))).filter(Boolean);
    for (const t of gone) await Transactions.delete(t.id);
    const show = () => Router._render(Router.current || 'dashboard');
    show();
    UI.toast(gone.length === 1 ? `Taken back: ${gone[0].vendor || State.getCat(gone[0].categoryId).name}, ${Utils.fmt(gone[0].amount)}` : `${gone.length} taken back`, 'info', 6000, async () => { for (const t of gone) await DB.put('transactions', t); show(); });
  },

  // "What bills are due", "when is rent due", "what's my balance".
  async about(text) {
    const q = text.trim().replace(/[?!.]+$/, '').replace(/^(what|when)s /i, "$1's ").replace(/^what (?:do|will) (?:i|we) have /i, 'what is ').replace(/^(?:what|which) (?:bills|payments) (?:do i have|have i got)(?= |$)/i, 'bills').replace(/^((?:what (?:is )?|my |the )?)bills (?:(?:for|in) )?(today|tomorrow|this week|next week|this month)$/i, 'bills due $2').replace(/^(?:(?:show|list) )?(?:my |the )?bills$/i, 'bills due'), due = q.match(/^(?:when(?:['’]?s| is| are)|what(?:['’]?s| is| are)?|which|any|my)?\s*(?:my |the )?(.*?)\s*(?:due|coming up|coming|upcoming)(?: next| soon| (today|tomorrow|this week|next week|this month))?$/i);
    if (due && (/^(?:when|what|which|any|my|bills?|upcoming)\b/i.test(q) || /bills?/i.test(q))) {
      const what = due[1].replace(/\b(?:bills?|payments?|things?|are|is|the|my|next)\b/gi, ' ').trim().toLowerCase(), next = Repeat.upcoming(await Transactions.getAll(), Utils.today(), 62, State.getSetting('repeats', {}));
      const mine = next.filter(x => x.entry.type === 'expense' && (!what || `${x.entry.vendor} ${State.getCat(x.entry.categoryId).name}`.toLowerCase().includes(what)));
      const ahead = n => { const d = new Date(`${Utils.today()}T12:00`); d.setDate(d.getDate() + n); return Utils.dateKey(d); }, week = Utils.weekBounds(0), until = { today: [0, 0], tomorrow: [1, 1] }[due[2]?.toLowerCase()];
      const [from, to, say] = until ? [ahead(until[0]), ahead(until[1]), due[2].toLowerCase()] : /this week/i.test(due[2]) ? [Utils.today(), week.end, 'this week'] : /next week/i.test(due[2]) ? [ahead(7 - Math.round((new Date(`${Utils.today()}T12:00`) - new Date(`${week.start}T12:00`)) / 864e5)), ahead(13 - Math.round((new Date(`${Utils.today()}T12:00`) - new Date(`${week.start}T12:00`)) / 864e5)), 'next week'] : /this month/i.test(due[2]) ? [Utils.today(), Utils.dateKey(new Date(Number(Utils.today().slice(0, 4)), Number(Utils.today().slice(5, 7)), 0, 12)), 'in the rest of this month'] : [Utils.today(), ahead(30), 'in the next 30 days'];
      const list = what ? mine.slice(0, 1) : mine.filter(x => x.date >= from && x.date <= to), name = x => x.entry.vendor || State.getCat(x.entry.categoryId).name;
      if (!list.length) return { title: what ? `Nothing coming up for “${what}”` : `No bills ${say}`, note: 'Write one as “rent 1200 every month on the 1st”.' };
      return what ? { title: `${name(list[0])} is due ${Utils.fmtDate(list[0].date, 'short')}`, note: `${Utils.fmt(list[0].entry.amount)}, in ${(n => `${n} day${n === 1 ? '' : 's'}`)(Math.round((new Date(`${list[0].date}T12:00`) - new Date(`${Utils.today()}T12:00`)) / 864e5))}` }
        : { title: `${Utils.fmt(list.reduce((s, x) => s + x.entry.amount, 0))} ${say}`, note: list.slice(0, 6).map(x => `${name(x)} ${Utils.fmt(x.entry.amount)}, ${Utils.fmtDate(x.date, 'short')}`).join(' · ') + (list.length > 6 ? ` · ${list.length - 6} more` : '') };
    }
    if (/^(?:what(?:['’]?s| is)? |how much is |show )?(?:my |the )?(?:current )?balance$|^how much (?:money )?do i have(?: left)?$/i.test(q)) {
      const n = new Date(), s = await Transactions.getSummary(n.getMonth() + 1, n.getFullYear()), net = s.left, pots = Goals.overview(await Goals.getAll()).total;
      return { title: net >= 0 ? `${Utils.fmt(net)} left of this month's money` : `${Utils.fmt(-net)} more out than in this month`, note: `${Utils.fmt(s.totalIncome)} came in, ${Utils.fmt(s.totalExpense)} went out${s.saved > 0 ? `, ${Utils.fmt(s.saved)} went to savings` : s.saved < 0 ? `, ${Utils.fmt(-s.saved)} came from savings` : ''}.${pots ? ` ${Utils.fmt(pots)} in savings.` : ''}` };
    }
    if (/^(?:(?:what(?:['’]?s| is| are)|show|list|how many) ?)?(?:all )?(?:my |the )?(?:subscriptions?|(?:repeating|recurring|monthly|fixed) (?:bills?|payments?|expenses?|costs?))(?: do i have| am i paying(?: for)?)?$|^what (?:repeats|am i (?:subscribed to|paying for every month))$/i.test(q)) {
      const per = { weekly: 52 / 12, biweekly: 26 / 12, monthly: 1, yearly: 1 / 12 }, going = Repeat.series(await Transactions.getAll(), State.getSetting('repeats', {})).map(s => s.latest).filter(t => t.type === 'expense').sort((a, b) => b.amount * per[b.recurringInterval] - a.amount * per[a.recurringInterval]), every = { weekly: ' a week', biweekly: ' every 2 weeks', monthly: '', yearly: ' a year' };
      return going.length ? { title: `${Utils.fmt(going.reduce((s, t) => s + t.amount * (per[t.recurringInterval] || 1), 0))} a month that repeats`, note: `${going.slice(0, 8).map(t => `${t.vendor || State.getCat(t.categoryId).name} ${Utils.fmt(t.amount)}${every[t.recurringInterval] || ''}`).join(', ')}${going.length > 8 ? ` and ${going.length - 8} more` : ''}. “Cancel ${going[0].vendor || 'it'}” stops one.` } : { title: 'Nothing repeats yet', note: 'Write one as “netflix 15.49 every month”.' };
    }
    if (/^(?:compare )?(?:this month (?:to|vs\.?|versus|with|and|against) last month|(?:last|this) month comparison|to last month)$|^(?:compare (?:months|spending)|am i spending (?:more|less)(?: than last month)?)$/i.test(q)) {
      const n = new Date(), then = new Date(n.getFullYear(), n.getMonth() - 1, 1), a = await Transactions.getSummary(n.getMonth() + 1, n.getFullYear()), ym = Utils.dateKey(then).slice(0, 7), before = (await Transactions.getAll()).filter(t => t.type === 'expense' && t.date.startsWith(ym)), total = l => l.reduce((s, t) => s + t.amount, 0);
      if (!before.length) return { title: `${Utils.fmt(a.totalExpense)} spent this month`, note: 'Nothing is here for last month to compare with.' };
      const soFar = total(before.filter(t => Number(t.date.slice(8)) <= n.getDate())), gap = a.totalExpense - soFar;
      return { title: Math.abs(gap) < 0.005 ? 'The same as last month by this day' : `${Utils.fmt(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than last month by this day`, note: `${Utils.fmt(a.totalExpense)} now, ${Utils.fmt(soFar)} then. Last month came to ${Utils.fmt(total(before))} in all.` };
    }
    if (/^how much\b.*\b(?:have|in)\b.*\b(?:saved|savings?)$|^(?:what(?:['’]?s| is| are) )?my savings$/i.test(q) && !/last|this/i.test(q) && !(await Goals.getAll()).length) return { title: 'No savings here yet', note: 'Write “have 500 in savings”, or open Savings and add a place.', go: 'goals' };
    const owed = Owed.read(text, Debts.rows());
    if (owed?.ask) {
      const list = Owed.people(Debts.rows()), sum = Owed.totals(list);
      if (owed.who) return { title: Debts.say(owed.who), note: list.find(p => p.who.toLowerCase() === owed.who.toLowerCase())?.rows.slice(0, 3).map(r => `${Utils.fmt(Math.abs(r.amount))}${r.note ? ` ${r.note}` : ''}, ${Utils.fmtDate(r.date, 'short')}`).join(' · ') || 'Nothing is open between you.' };
      return { title: list.length ? [sum.in && `${Utils.fmt(sum.in)} owed to you`, sum.out && `${Utils.fmt(sum.out)} owed by you`].filter(Boolean).join(', ') : 'Nobody owes anybody', note: list.map(p => `${p.who} ${p.amount > 0 ? '+' : '−'}${Utils.fmt(Math.abs(p.amount))}`).join(' · ') || 'Write “sam owes me 20” to keep one.' };
    }
    if (/^(?:help|hi|hello|hey|what can i (?:type|say|do|write)(?: here)?|how does this work|examples)$/i.test(q)) return { title: 'Write it the way you would say it', note: '“12 lunch”, “2400 salary”, “rent 1200 every month”, “groceries budget 400”, “put 100 in savings”. Ask “how much on food last month”. Fix with “change lunch to 15”, “delete lunch” or “undo”.' };
    return null;
  },

  // "Change lunch to 15", "delete lunch", "cancel netflix": done to the latest entry of that name, and it can be undone.
  async mend(text) {
    const said = Sorter.fix(text);
    if (!said || said.do === 'find') return false;
    const norm = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), want = norm(said.what), today = Utils.today(), render = () => Router._render(Router.current || 'dashboard');
    const inside = (s, w) => ` ${norm(s)}`.includes(` ${w}`) || (w.endsWith('s') && ` ${norm(s)}`.includes(` ${w.slice(0, -1)}`));
    if (said.do === 'stop') {
      const going = want ? Repeat.series(await Transactions.getAll(), State.getSetting('repeats', {})).filter(s => inside(s.latest.vendor, want)) : [];
      if (!going.length) { if (!/\bcancel|unsubscribe|stop/i.test(text) || !want) return false; UI.toast(`Nothing called “${said.what}” repeats`, 'info'); return true; }
      const before = { ...State.getSetting('repeats', {}) };
      for (const s of going) await Transactions.stopRepeating(s.id);
      UI.toast(`${going[0].latest.vendor} will not be added again. What you paid stays`, 'success', 8000, async () => { await State.setSetting('repeats', before); render(); });
      render(); return true;
    }
    const all = (await Transactions.getAll()).sort((a, b) => (want ? b.date.localeCompare(a.date) : 0) || String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id);
    const past = want ? all.filter(t => t.date <= today) : all, close = t => said.was === undefined || t.amount === said.was;
    const named = want ? past.filter(t => inside(t.vendor, want)) : past, mine = named.length ? named : past.filter(t => inside(State.getCat(t.categoryId).name, want));
    // One that is only planned yet can be meant as well.
    if (!mine.length && want) mine.push(...all.filter(t => inside(t.vendor, want)));
    const t = mine.find(close) || (said.was === undefined ? null : mine[0]);
    if (!t) { UI.toast(want ? `No entry called “${said.what}”` : 'There is nothing to change yet', 'info'); return true; }
    if (said.do === 'delete') { await this.take([t.id]); return true; }
    const name = t.vendor || State.getCat(t.categoryId).name, back = async () => { await DB.put('transactions', t); render(); };
    if (said.do === 'move' || said.do === 'name') {
      const cats = State.categories.filter(c => c.id !== 18), to = norm(said.to), cat = t.type === 'income' ? null : cats.find(c => norm(c.name) === to) || cats.find(c => to.split(' ').every(w => norm(c.name).split(' ').some(x => x === w || (w.length > 2 && x.startsWith(w.replace(/s$/, ''))))));
      if (said.do === 'move' && !cat) { UI.toast(t.type === 'income' ? 'Income has no categories' : `No category called “${said.to}”. You can add one under Categories`, 'info'); return true; }
      const isMove = cat && (said.do === 'move' || norm(cat.name) === to), fresh = said.to.replace(/^\p{Ll}/u, c => c.toUpperCase());
      await Transactions.update(t.id, isMove ? { categoryId: cat.id, catBy: 'you' } : { vendor: fresh });
      document.getElementById('quick-entry-confirm').classList.remove('show');
      UI.toast(isMove ? `${name} is under ${cat.name} now, and will be next time` : `${name} is called ${fresh} now`, 'success', 8000, back);
      render(); return true;
    }
    if (said.do === 'price') { UI.toast(`Write “${said.what} ${said.amount}” when you pay it, or “change ${said.what} to ${said.amount}” to fix the last one`, 'info', 8000); return true; }
    if (!(said.amount > 0)) return false;
    await Transactions.update(t.id, { amount: t.refund || t.amount < 0 ? -Math.abs(said.amount) : said.amount });
    document.getElementById('quick-entry-confirm').classList.remove('show');
    UI.toast(`${t.vendor || State.getCat(t.categoryId).name}${t.date === today ? '' : `, ${Utils.fmtDate(t.date, 'short')}`}: ${Utils.fmt(said.amount)}, was ${Utils.fmt(Math.abs(t.amount))}`, 'success', 8000, async () => { await DB.put('transactions', t); render(); });
    render(); return true;
  },

  // "How much did I spend on food last month?" gets an answer, not an entry.
  async ask(text) {
    const find = Sorter.fix(text);
    if (find?.do === 'find') text = `how much on ${find.what}${/\b(?:today|yesterday|week|month|year|last|in)\b/i.test(find.what) ? '' : ' this year'}`;
    // "My week", "january summary": where the money went in it.
    const sum = text.trim().replace(/[?!.]+$/, '').match(/^(?:show |how was )?(?:my |the )?(?:(this |last )?(week|month|year)|(weekly|monthly|yearly)|(today|yesterday)|(january|february|march|april|may|june|july|august|september|october|november|december))(?:['’]s)?(?: (?:summary|review|report|recap|spending|so far))?$/i);
    if (sum && /\s|^(?:today|yesterday)$/i.test(text.trim())) text = sum[4] ? `what did i buy ${sum[4]}` : `where did my money go ${sum[5] ? `in ${sum[5]}` : `${sum[1] || 'this '}${sum[2] || { weekly: 'week', monthly: 'month', yearly: 'year' }[sum[3].toLowerCase()]}`}`;
    const told = await this.about(text), today = Utils.today(), saved = told ? null : /^(how much|what|whats|what's)\b(?!.*\b(spen[dt]|last|this)\b).*\bsav(ings|ed)\b/i.test(text) ? Goals.overview(await Goals.getAll()) : null, q = !told && !saved?.total && Ask.read(text, today, Utils.weekBounds(0).start);
    if (!q && !saved?.total && !told) return false;
    const now = new Date(), m = now.getMonth() + 1, y = now.getFullYear(), ov = await Budgets.getOverallProgress(m, y);
    const a = told || (saved?.total ? { title: `${Utils.fmt(saved.total)} saved in all`, note: (await Goals.getAll()).map((g, _, l) => `${g.name} ${Utils.fmt(Goals.holds(g, l).total)}${Goals.home(g, l) ? ` (in ${Goals.home(g, l).name})` : ''}`).join(', '), go: 'goals' } : Ask.answer(q, {
      all: await Transactions.getAll(), categories: State.categories.filter(c => c.id !== 18), sort: Sorter.byWord, today, money: n => Utils.fmt(n), day: d => Utils.fmtDate(d, 'short'), ago: d => Utils.fmtRelative(d),
      saved: Goals.fromIncome(await Goals.getAll(), `${today.slice(0, 7)}-01`, today) - Goals.paidSum(await Transactions.getByDateRange(`${today.slice(0, 7)}-01`, today)), budgets: await Budgets.getForMonth(m, y), plan: ov.set ? { budget: ov.budgeted, left: ov.budgeted - ov.spent, due: ov.due, days: Utils.daysInMonth(m, y) - now.getDate() + 1 } : null,
    }));
    if (a.none && q?.loose) return false;
    const box = document.getElementById('quick-answer'), close = () => { box.classList.add('hidden'); box.innerHTML = ''; };
    box.innerHTML = `<div><strong>${Utils.esc(a.title)}</strong><span>${Utils.esc(a.note)}</span></div>${a.show || a.go ? `<button type="button" class="btn btn-secondary btn-sm" data-open>${a.show ? 'See them' : a.go === 'goals' ? 'Open savings' : 'Open budget'}</button>` : ''}<button type="button" class="btn-icon" data-shut aria-label="Close">${Icon('x')}</button>`;
    box.classList.remove('hidden');
    document.getElementById('quick-entry-confirm').classList.remove('show');
    box.querySelector('[data-shut]').onclick = close;
    const open = box.querySelector('[data-open]');
    if (open) open.onclick = () => {
      close();
      if (a.go) return App.navigate(a.go);
      State.txFilters = { search: '', type: '', month: '', year: '', payment: '', ...a.show, categoryId: String(a.show.categoryId || '') };
      State.txPage = 1;
      App.navigate('transactions');
    };
    return true;
  },

  async handle(text) {
    document.getElementById('quick-entry-confirm').classList.remove('show');
    document.getElementById('quick-answer').classList.add('hidden');   // the last answer has been read
    // "Put 100 in savings", "took 50 from emergency fund": moved there, and not spent.
    const pots = await Goals.getAll(), move = Sorter.saving(text, pots.map(g => g.name));
    // "Move 200 from bank savings to trip".
    const swap = Sorter.transfer(text, pots.map(g => g.name));
    if (swap) {
      const [a, b] = [swap.from, swap.to].map(n => pots.find(g => g.name === n));
      if (swap.amount > (a.currentAmount || 0)) { UI.toast(`There is ${Utils.fmt(a.currentAmount || 0)} free in ${a.name}`, 'warning'); return null; }
      const done = await Goals.transfer(a.id, b.id, swap.amount); Fun.flip();
      Views.Goals._undo(`${Utils.fmt(swap.amount)} moved from ${a.name} to ${b.name}`, done?.undo, 'success', 7000);
      await Views.Goals._after();
      return 0;
    }
    // "Put 200 in emergency fund", and there is no such place yet.
    if (move?.fresh) {
      if (move.way > 0) Views.Goals._openGoalModal(null, { name: move.fresh, amount: move.amount, goal: /fund$/i.test(move.fresh) });
      else if (pots.length) Views.Goals.move(-1, move.amount, move.note);
      else UI.toast(`Nothing called “${move.fresh}” is in your savings yet`, 'info');
      return 0;
    }
    if (move?.start && !pots.length) { Views.Goals._openGoalModal(null, move); return 0; }
    // Nowhere to put it yet: the first place for savings, with the amount filled in.
    if (move?.way > 0 && !pots.length) { Views.Goals._openGoalModal(null, { name: 'Savings', amount: move.amount }); return 0; }
    if (move && !move.start && pots.length) {
      const pot = move.pot ? pots.find(g => g.name === move.pot) : pots.length === 1 ? pots[0] : null;
      if (!pot || (move.way < 0 && move.amount > (pot.currentAmount || 0))) { pot ? Views.Goals._openContribute(pot.id, move.way, move.amount, move.note) : Views.Goals.move(move.way, move.amount, move.note); return 0; }
      const done = await Goals.addContribution(pot.id, move.amount * move.way, move.note), now = await Goals.get(pot.id);
      if (move.way > 0) Fun.flip();
      Views.Goals._undo(`${Utils.fmt(move.amount)} ${move.way > 0 ? 'put in' : 'taken out of'} ${pot.name}. ${Utils.fmt(now.currentAmount)} in it now`, done?.undo, 'success', 7000);
      await Views.Goals._after();
      return 0;
    }
    // "Sam owes me 20", "sam paid me back".
    const owed = Owed.read(text, Debts.rows());
    if (owed?.add) { await Debts.put({ who: owed.who, amount: owed.add, note: owed.note }); return 0; }
    if (owed && 'back' in owed) { await Debts.back(owed.who, owed.back); return 0; }
    // "Undo" is whatever was done last, and "delete last" the entry made last.
    if (/^(?:please )?undo(?: (?:that|it|this|the last(?: one| thing)?|last))?$/i.test(text.trim())) { await Past.last(); return 0; }
    if (/^(?:redo|put it back|undo the undo)$/i.test(text.trim())) { await Past.last(true); return 0; }
    if (/^(?:please )?(?:(?:delete|remove|cancel)(?: (?:the |my )?last(?: one| entry)?| that| it)?)(?: (?:that|it|last))?$/i.test(text.trim())) {
      const last = (await Transactions.getAll()).sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)) || y.id - x.id)[0];
      if (last) await this.take([last.id]); else UI.toast('There is nothing to take back', 'info');
      return 0;
    }
    // "Groceries budget 400" sets a plan for this month.
    const plan = Sorter.budget(text, State.categories), now = new Date();
    if (plan) {
      const m = now.getMonth() + 1, y = now.getFullYear(), was = (await Budgets.getForMonth(m, y)).find(b => b.categoryId === plan.category)?.amount;
      await Budgets.set(plan.category, plan.amount, m, y);
      UI.toast(`${plan.category === null ? 'Budget for the month' : `${State.getCat(plan.category).name} budget`}: ${Utils.fmt(plan.amount)}${was ? `, was ${Utils.fmt(was)}` : ''}`, 'success', 7000, async () => { if (was) await Budgets.set(plan.category, was, m, y); else await Budgets.remove(plan.category, m, y); Router._render(Router.current); });
      Router._render(Router.current);
      return 0;
    }
    if (await this.mend(text)) return 0;
    // "Dinner 48 split with sam": your part is spent, and sam owes you the rest.
    const from = Sorter.source(text, pots.map(g => g.name));   // "car repair 400 from emergency fund"
    if (from) text = from.text;
    const split = Sorter.split(text, Utils.today());
    const all = await Transactions.getAll(), several = (split ? [split.text] : Sorter.lines(text, Utils.today())).map(l => this.parse(l, all)), parsed = several[0];
    if (split && parsed) { parsed.amount = split.mine; parsed.recurring = false; parsed.notes = `Your part of ${Utils.fmt(split.total)}, split ${split.ways} ways${split.names.length ? ` with ${split.names.join(' and ')}` : ''}`; }
    // No price: the form opens with what was typed, and asks for it.
    if (!parsed && /\p{L}{2}/u.test(text)) { Views.Transactions.openAdd(text); return 0; }
    if (!parsed) { UI.toast('Write what it was and the price, such as "12 lunch"', 'warning'); return null; }
    // A bill that already comes back by itself must not come back twice.
    const going = several.some(e => e.recurring) ? Repeat.series(all, State.getSetting('repeats', {})) : [], twice = e => e.recurring && going.some(s => s.latest.type === e.type && s.latest.amount === e.amount && s.latest.vendor.trim().toLowerCase() === e.vendor.toLowerCase());
    const known = several.filter(twice); known.forEach(e => { e.recurring = false; e.recurringInterval = null; });
    const pot = from && pots.find(g => g.name === from.pot), cost = several.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0), enough = pot && cost <= (pot.currentAmount || 0);
    if (enough) for (const e of several) if (e.type === 'expense') e.paidFrom = { at: pot.createdAt, name: pot.name };
    const ids = [];
    for (const e of several) ids.push(await Transactions.add(e));
    const shares = [];
    for (const who of split?.names || []) { const known = Debts.rows().find(r => r.who.toLowerCase() === who.toLowerCase())?.who || who; shares.push(await Debts.add({ who: known, amount: split.each, note: split.what })); }
    if (shares.length) Debts.show();
    if (several.some(e => e.recurring)) await Transactions.applyRecurring();
    const id = ids[0], cat = State.getCat(parsed.categoryId), confirm = document.getElementById('quick-entry-confirm'), today = Utils.today(), day = d => d === today ? '' : d > today ? `, due ${Utils.fmtDate(d, 'short')}` : ` for ${Utils.fmtDate(d, 'short')}`;
    const words = several.length > 1 ? `Added ${several.length}: ${several.map(e => `${Utils.esc(e.vendor || State.getCat(e.categoryId).name)} ${Utils.fmt(e.amount)}`).join(', ')}${day(parsed.date)}`
      : `Added ${parsed.vendor ? `${Utils.esc(parsed.vendor)}, ` : ''}${Utils.fmt(parsed.amount)} ${parsed.type === 'income' ? 'in as' : parsed.refund ? 'back to' : 'to'} ${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}${day(parsed.date)}${known.length ? '. It already repeats, so this is one more payment' : parsed.recurring ? `. Repeats ${{ weekly: 'every week', biweekly: 'every 2 weeks', monthly: 'every month', yearly: 'every year' }[parsed.recurringInterval]}` : ''}${split ? `. Your part of ${Utils.fmt(split.total)}${split.names.length ? `, and ${Utils.esc(split.names.join(' and '))} ${split.names.length > 1 ? 'each owe' : 'owes'} you ${Utils.fmt(split.each)}` : ''}` : ''}`;
    const source = !from || !cost ? '' : enough ? `. Paid from ${Utils.esc(pot.name)}` : pot ? `. ${Utils.esc(pot.name)} has only ${Utils.fmt(pot.currentAmount || 0)}, so it came out of this month’s money` : '. Tap Edit to pick which savings paid for it';
    confirm.innerHTML = `${Icon('circle-check')} <span>${words}${source}</span> ${several.length > 1 ? '' : `<button type="button" class="quick-edit" onclick="Views.Transactions.openEdit(${id})">Edit</button>`}<button type="button" class="quick-edit" data-undo>Undo</button>`;
    confirm.querySelector('[data-undo]').onclick = () => { confirm.classList.remove('show'); this.take(ids); if (shares.length) State.setSetting('owed', Debts.rows().filter(r => !shares.includes(r.id))).then(() => Debts.show()); };
    confirm.classList.add('show');
    clearTimeout(this._hide);
    this._hide = setTimeout(() => confirm.classList.remove('show'), 8000);
    Fun.flip();
    await Views.Dashboard.refresh();
    if (Router.current === 'goals') await Views.Goals.refresh();
    return id;
  },
};

// ═══ 15b. RANK — XP, levels, streaks, quests, awards ═════════════════
// The rules live in gamify.js and are derived from the records; this is the
// part people see: the player card, celebrations, the XP pop and Rewards.
// ================================================================
// SECTION: RECEIPTS
// receipt.js reads the photo; this gives it our categories and saves the result.
// ================================================================
const Scan = {
  KINDS: { groceries: 2, eating: 1, gas: 3, transport: 3, household: 7, shopping: 7, clothing: 7, electronics: 7, health: 5, personal: 12, pets: 17, school: 9, entertainment: 6, gifts: 16 },

  async open() {
    const past = (await Transactions.getAll()).map(t => ({ merchant: t.vendor, date: t.date, amount: t.amount, category: t.categoryId, receiptId: t.receiptId, items: t.items }));
    const builtIn = new Set(CONFIG.DEFAULT_RULES.map(r => r.merchantPattern));
    Receipt.open({
      categories: State.categories.map(c => [c.id, c.name]), fallback: 17, kinds: this.KINDS,
      past: () => past, today: Utils.today, money: n => Utils.fmt(n), icon: Icon,
      // The built-in rules name shops ("Apple", "Shell"), so they must not judge products.
      rule: (text, item) => (item && Rules._cache.some(r => builtIn.has(r.merchantPattern) && text.toLowerCase().includes(r.merchantPattern.toLowerCase())) ? null : Rules.applyToVendor(text)),
      save: r => this.save(r),
    });
  },

  async save({ merchant, date, entries, receiptId, photo, total }) {
    UI.closeModal('tx');
    // The photo is kept once, on the largest entry.
    for (const [i, e] of entries.entries()) {
      await Transactions.add({ date, amount: e.amount, type: 'expense', categoryId: e.category, vendor: merchant, receiptId, items: e.items, receiptData: i === 0 ? photo : null });
    }
    UI.toast(`${Utils.fmt(total)} saved${entries.length > 1 ? ` in ${entries.length} categories` : ''}`, 'success');
    Router._render(Router.current || 'dashboard');
    await Rank.check();
  },
};

// Brings PennyWise+ Finance records in: from this browser when both apps are used here, or from its backup file.
const FromFinance = {
  found() { try { return FinanceImport.read(localStorage); } catch { return null; } },

  async plan(raw) {
    const [categories, transactions, budgets, goals, rules] = await Promise.all(['categories', 'transactions', 'budgets', 'goals', 'rules'].map(s => DB.getAll(s)));
    return FinanceImport.plan(raw, { categories, transactions, budgets, goals, rules, checkins: Rank.prefs().checkins || [] }, Utils.today());
  },

  // Offers the direct way only when there is something to bring.
  async offer() {
    const raw = this.found(), p = raw && await this.plan(raw), ready = !!p?.count;
    const row = document.getElementById('from-finance');
    row.querySelector('.export-option-desc').textContent = ready ? `Found ${FinanceImport.summary(p)} in this browser` : p ? 'Everything found in this browser is already here. You can also choose a backup file' : 'Choose a backup file saved from PennyWise+ Finance';
    const b = document.getElementById('btn-onboard-finance');
    b.classList.toggle('hidden', !ready);
    return ready ? raw : null;
  },

  async start() {
    const raw = await this.offer();
    if (raw) await this.bring(raw); else document.getElementById('finance-file-input').click();
  },

  async file(input) {
    const f = input.files[0]; input.value = '';
    if (!f) return;
    let raw = null;
    try { raw = JSON.parse(await f.text()); } catch { /* reported below */ }
    if (FinanceImport.isFinance(raw)) return this.bring(raw);
    UI.toast('That is not a PennyWise+ Finance backup. In that app, open Settings and choose Backup.', 'warning', 6000);
  },

  async bring(raw) {
    const p = await this.plan(raw);
    if (!p.count) { UI.toast(p.samples && !p.already ? 'Only sample data was found, so there is nothing to bring in' : 'Everything is already here', 'info'); return; }
    const ok = await UI.confirm([`This adds ${FinanceImport.summary(p)}. Nothing you have here is replaced, and PennyWise+ Finance stays as it is.`, ...FinanceImport.notes(p)].join('\n\n'), 'Bring in PennyWise+ Finance', 'Bring it in', false);
    if (!ok) return;
    const before = p.changedRules.map(r => Rules._cache.find(x => x.id === r.id)), prefs = Rank.prefs();
    try {
      const keys = await DB.addAll({
        categories: p.categories, transactions: p.transactions, budgets: p.budgets, goals: p.goals, rules: [...p.changedRules, ...p.rules],
        settings: p.checkins.length ? [{ key: 'gamify', value: { ...prefs, checkins: [...(prefs.checkins || []), ...p.checkins].sort().slice(-500) } }] : [],
      });
      await this._reload();
      UI.toast(`Brought in ${FinanceImport.summary(p)}`, 'success', 12000, async () => {
        for (const s of ['transactions', 'budgets', 'goals', 'rules', 'categories']) for (const k of keys[s]) if (!before.some(r => s === 'rules' && r.id === k)) await DB.delete(s, k);
        if (before.length) await DB.bulkPut('rules', before);
        if (p.checkins.length) await Rank.savePrefs({ checkins: (Rank.prefs().checkins || []).filter(d => !p.checkins.includes(d)) });
        await Rank.savePrefs({ seen: null });
        await this._reload();
        UI.toast('Import undone', 'info');
      });
    } catch (e) {
      console.error('Finance import', e);
      UI.toast('It could not be saved, so nothing was changed. ' + (e?.name === 'QuotaExceededError' ? 'This device is out of space.' : ''), 'error', 7000);
    }
  },

  async _reload() {
    await State.load(); await Rules.refresh();
    await Rank.check({ quiet: true });     // history already made, so no fanfare
    if (Router.current === 'dashboard') await Views.Dashboard.render(); else Router.navigate('dashboard');
    this.offer();
  },
};

// Keeps devices the same with a file the person sends to themselves. The rules are in carry.js.
const Devices = {
  WRONG: {
    own: 'This file was made on this device. Pick the one from your other device.',
    newer: 'This file is from a newer PennyWise+. Reload this page to update, then try again.',
    broken: 'This is not a PennyWise+ file, or it is damaged. Nothing was changed.',
  },
  _ready: null,

  // What was sent and taken in lives in a database of its own, so a backup never holds it.
  _open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('PennyWiseCarry', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('state');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async _state(write) {
    const db = await this._open();
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction('state', write === undefined ? 'readonly' : 'readwrite'), s = tx.objectStore('state');
        const r = write === undefined ? s.get('me') : write === null ? s.delete('me') : s.put(write, 'me');
        tx.oncomplete = () => res(r.result); tx.onerror = tx.onabort = () => rej(tx.error);
      });
    } finally { db.close(); }
  },
  async forget() { try { await this._state(null); } catch { /* nothing was kept */ } },

  name: () => Carry.deviceName(navigator.userAgent),
  starts: () => Carry.startsWith(CONFIG.DEFAULT_CATEGORIES, CONFIG.DEFAULT_RULES),

  // Everything here, each record with the name it keeps on every device.
  async _all() {
    const data = await DB.exportAll(), fresh = Carry.name(data), ops = Object.fromEntries(Object.entries(fresh).filter(([, rows]) => rows.length).map(([s, puts]) => [s, { puts }]));
    if (Object.keys(ops).length) { await Past.quiet(() => DB.apply(ops)); await Categories.refresh(); }
    return data;
  },

  when(at) { const d = new Date(at), day = Utils._toIso(d); return day === Utils.today() ? `today at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : `on ${Utils.fmtDate(day, 'short')}`; },
  async tell() {
    const s = await this._state().catch(() => null), el = document.getElementById('devices-last');
    el.textContent = [s?.sentAt && `Last sent ${this.when(s.sentAt)}.`, s?.tookAt && `Last brought in ${this.when(s.tookAt)}${s.tookFrom ? `, from ${s.tookFrom}` : ''}.`].filter(Boolean).join(' ');
    el.classList.toggle('hidden', !el.textContent);
  },

  // The file is made while this opens, so a tap can hand it over at once, which phones insist on.
  async open() {
    const go = document.getElementById('btn-carry-send'), save = document.getElementById('btn-carry-save'), words = document.getElementById('carry-how');
    this._ready = null; go.disabled = true; go.textContent = 'Getting it ready…'; save.classList.add('hidden');
    UI.openModal('carry');
    try {
      const p = Carry.pack(await this._all(), await this._state(), this.name(), Date.now(), this.starts());
      // A plain text file: browsers refuse to hand a .json over to other apps.
      const file = new File([p.text], `pennywise-${Utils.today()}.txt`, { type: 'text/plain' });
      let share = false; try { share = !!navigator.canShare?.({ files: [file] }); } catch { /* then it is saved */ }
      this._ready = { file, share, sent: () => this._state(p.sent()).then(() => this.tell()) };
      words.textContent = share ? 'Send the file to yourself, with AirDrop, Quick Share, a message or your cloud drive.' : 'Save the file, then get it to your other device: a cable, a message to yourself or your cloud drive.';
      go.innerHTML = share ? `${Icon('arrow-right')} Send the file` : `${Icon('download')} Save the file`; go.disabled = false; save.classList.toggle('hidden', !share);
    } catch (e) { console.error('Carry', e); UI.closeModal('carry'); UI.toast('The file could not be made. Nothing was changed.', 'error', 6000); }
  },
  async save() {
    const r = this._ready; if (!r) return;
    Utils.download(r.file, r.file.name, 'text/plain'); await r.sent(); UI.closeModal('carry');
    UI.toast('Saved with your downloads. Bring it in on your other device.', 'success', 5000);
  },
  async send() {
    const r = this._ready; if (!r) return;
    if (!r.share) return this.save();
    try { await navigator.share({ files: [r.file] }); } catch (e) { if (e.name !== 'AbortError') await this.save(); return; }
    await r.sent(); UI.closeModal('carry');
    UI.toast('On its way. Bring it in on your other device.', 'success', 5000);
  },

  pick(input) { const f = input.files[0]; input.value = ''; if (f) return this.take(f); },
  async take(file) {
    if (this._busy) return; this._busy = true;
    try {
      const text = await file.text(), was = await this._state(), data = await this._all();
      let t;
      try { t = Carry.take(text, data, was, this.name(), Date.now(), this.starts()); }
      catch (e) { if (e.problem === 'backup') return App.importJSON(file); UI.toast(this.WRONG[e.problem] || 'That did not work, and nothing was changed.', 'warning', 7000); if (!e.problem) console.error('Carry', e); return; }
      await Past.quiet(() => DB.apply(t.ops));   // joined devices are taken apart in their own way, below
      await this._state(t.state);
      await FromFinance._reload(); await App._rollOver(); this.tell();
      const records = async () => { const { settings, exportedAt, ...rest } = await DB.exportAll(); return JSON.stringify(rest); }, after = await records();
      const said = [t.added && `${t.added} new ${t.added === 1 ? 'entry' : 'entries'}`, t.removed && `${t.removed} taken out`].filter(Boolean).join(', ');
      UI.toast(`${t.from ? `Joined with ${t.from}` : 'Joined'}. ${said || (t.changed ? 'Changes brought in' : 'Everything was up to date')}.`, 'success', 12000, t.changed ? async () => {
        // Going back to before would take along whatever was written since.
        if (await records() !== after) { UI.toast('You have changed something since, so it was not taken back.', 'warning', 6000); return; }
        await Past.quiet(() => DB.apply(Object.fromEntries(Carry.STORES.map(s => [s, { clear: true, puts: data[s] }]))));
        if (was) await this._state(was); else await this.forget();
        await FromFinance._reload(); this.tell(); UI.toast('Taken back', 'info');
      } : null);
    } catch (e) {
      console.error('Carry', e);
      UI.toast(`It could not be saved, so nothing was changed. ${e?.name === 'QuotaExceededError' ? 'This device is out of space.' : ''}`, 'error', 7000);
    } finally { this._busy = false; }
  },
};

const Rank = {
  data: null,
  _timer: null,
  _queue: [],
  _audio: null,
  WATCHED: new Set(['transactions', 'goals', 'budgets', 'rules']),

  prefs() { const g = State.getSetting('gamify', null); return g && typeof g === 'object' ? g : {}; },
  enabled() { return this.prefs().enabled !== false; },
  async savePrefs(patch) { await State.setSetting('gamify', { ...this.prefs(), ...patch }); },

  // Every way data changes (forms, quick add, CSV import, undo, restore)
  // goes through DB, so rank listens there and stays honest about all of them.
  install() {
    for (const fn of ['put', 'delete', 'bulkPut', 'clear']) {
      const orig = DB[fn].bind(DB);
      DB[fn] = async (store, ...rest) => {
        const r = await orig(store, ...rest);
        if (this.WATCHED.has(store)) this.schedule();
        return r;
      };
    }
  },

  schedule() { clearTimeout(this._timer); this._timer = setTimeout(() => this.check(), 250); },

  async snapshot() {
    const [transactions, goals, budgets, rules] = await Promise.all(
      ['transactions', 'goals', 'budgets', 'rules'].map(s => DB.getAll(s)));
    const p = this.prefs();
    return {
      transactions, goals, budgets, rules,
      defaultRulePatterns: CONFIG.DEFAULT_RULES.map(r => r.merchantPattern),
      checkins: Array.isArray(p.checkins) ? p.checkins : [],
      weeklyGoal: p.weeklyGoal || 3,
      challenges: Challenge.earned(Challenges.data().runs, Challenges.data().moves),
      today: Utils.today(),
    };
  },

  async refresh() { this.data = Gamify.compute(await this.snapshot()); return this.data; },

  _seenOf(d, prev = {}) {
    const week = d.quests[0]?.key.split(':')[0];
    const prevQuests = (prev.quests || []).filter(k => k.startsWith(`${week}:`));
    return {
      level: d.level,
      badges: Object.fromEntries(d.badges.map(b => [b.id, b.tier])),
      quests: [...new Set([...prevQuests, ...d.quests.filter(q => q.done).map(q => q.key)])],
      flame: Math.max(prev.flame ?? 0, d.flame.index),
      mile: d.daily.milestones.length ? `${d.daily.milestones.at(-1).n}:${d.daily.milestones.at(-1).day}` : (prev.mile || null),
    };
  },

  _diff(seen, d) {
    const out = [];
    if (d.level > (seen.level || 1)) {
      const before = Gamify.rankFor(seen.level || 1);
      out.push({ card: true, kind: 'level', level: d.level, rank: d.rank, rankUp: d.rank.index > before.index });
    }
    for (const b of d.badges) {
      const was = seen.badges?.[b.id] || 0;
      if (b.tier > was) out.push({ card: true, kind: 'badge', badge: b });
    }
    if (seen.flame !== undefined && d.flame.index > seen.flame) out.push({ card: true, kind: 'flame', flame: d.flame, days: d.daily.current });
    for (const q of d.quests) if (q.done && !(seen.quests || []).includes(q.key)) out.push({ kind: 'quest', text: `Quest done: ${q.label}  +${q.xp} XP` });
    const last = d.daily.milestones.at(-1);
    if (last && last.day === d.today && `${last.n}:${last.day}` !== seen.mile) out.push({ kind: 'streak', text: `${last.n}-day streak  +${last.xp} XP` });
    return out;
  },

  // Recompute, update the chrome, celebrate what is new since last time.
  async check({ quiet = false } = {}) {
    const before = this.data;
    let d;
    try { d = await this.refresh(); } catch (e) { console.error('Rank error', e); return null; }
    this.renderChrome();
    if (this.enabled()) {
      const p = this.prefs();
      if (!p.seen) {
        // First run (or first since an update): no fanfare for history already made.
        await this.savePrefs({ seen: this._seenOf(d) });
      } else {
        const news = this._diff(p.seen, d);
        if (news.length) await this.savePrefs({ seen: this._seenOf(d, p.seen) });
        if (!quiet) {
          if (before && d.xp > before.xp) this.popXP(d.xp - before.xp, d);
          news.filter(n => !n.card).forEach(n => UI.toast(n.text, 'success', 3200));
          const cards = news.filter(n => n.card);
          if (cards.length > 3) this.celebrate([{ kind: 'summary', level: d.level, rank: d.rank, count: cards.filter(c => c.kind === 'badge').length }]);
          else if (cards.length) this.celebrate(cards);
        }
      }
    }
    if (Router.current === 'dashboard') this.renderPlayerCard(document.getElementById('player-card'));
    if (Router.current === 'rewards') Views.Rewards.render();
    await Challenges.refresh();
    return d;
  },

  async checkIn() {
    const today = Utils.today();
    const list = Array.isArray(this.prefs().checkins) ? this.prefs().checkins : [];
    if (!list.includes(today)) await this.savePrefs({ checkins: [...list, today].slice(-500) });
    await this.check();
    UI.toast('Checked in. A no-spend day counts too.', 'success', 2600);
  },

  async setEnabled(on) {
    // Turning rewards back on starts fresh: no burst of cards for what happened while they were off.
    await this.savePrefs({ enabled: !!on, ...(on ? { seen: null } : {}) });
    await this.check({ quiet: true });
    if (Router.current === 'settings') Views.Settings.render();
  },

  async setTitle(id) {
    await this.savePrefs({ title: id || null });
    if (Router.current === 'rewards') Views.Rewards.render();
  },

  titleName() {
    const id = this.prefs().title;
    const t = this.data?.titles.find(x => x.id === id && x.unlocked);
    return t ? t.name : null;
  },

  // ── Pieces ─────────────────────────────────────────────────────
  dial(d, size = 64) {
    const r = 27, c = 2 * Math.PI * r, pct = Math.max(0.02, Math.min(1, d.pct));
    return `<svg class="dial metal-${d.rank.metal}" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Level ${d.level}, ${Math.round(d.pct * 100)}% to the next">
      <circle cx="32" cy="32" r="${r}" class="dial-track"/>
      <circle cx="32" cy="32" r="${r}" class="dial-fill" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>
      <image href="./art/coin-${Art.slug(d.rank.name)}.webp" x="10" y="10" width="44" height="44"/>
    </svg>`;
  },

  flame(stage, cls = '') { return `<span class="flame flame-${stage}${cls ? ' ' + cls : ''}" aria-hidden="true">${Icon('flame')}</span>`; },

  // The four stages of the streak's flame, lit up to where you are.
  flameLadder(d) {
    return `<ol class="flame-ladder" aria-label="Flame stages">${Gamify.FLAMES.map((f, i) =>
      `<li class="${d.daily.current > 0 && i <= d.flame.index ? 'on' : ''}">${this.flame(f.id)}<b>${f.name}</b><small>${f.min ? `${f.min} days` : 'Day 1'}</small></li>`).join('')}</ol>`;
  },

  nextUpHTML(d) {
    const u = d.nextUp;
    if (!u) return '';
    const n = v => Number(v).toLocaleString('en-US');
    return `<div class="next-up">
      ${u.kind === 'flame' ? this.flame(u.flame, 'flame-lg') : this.disc({ icon: u.icon, tier: u.tier + 1, locked: true })}
      <div class="award-body"><small>Closest reward</small><b>${Utils.esc(u.name)}</b>
        <div class="award-prog"><span class="xp-bar"><i style="width:${Math.round(u.pct * 100)}%"></i></span><em>${n(u.have)} / ${n(u.need)} ${Utils.esc(u.unit)}</em></div></div>
      ${u.title ? `<span class="next-up-title">Unlocks the title <b>${Utils.esc(u.title)}</b></span>` : ''}
    </div>`;
  },

  disc(b, big = false) {
    const metal = ['none', 'bronze', 'silver', 'gold', 'platinum'][b.tier];
    if (b.tier && !b.locked) return Art.medal(metal, Icon(b.icon), big ? 'xl' : '');
    return `<span class="disc disc-${metal}${big ? ' disc-big' : ''}" aria-hidden="true">${Icon(b.icon)}</span>`;
  },

  weekDots(d) {
    const names = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return `<div class="week-dots" aria-label="This week: ${d.week.filter(w => w.lit).length} of 7 days logged">${d.week.map((w, i) =>
      `<span class="wd${w.lit ? ' lit' : ''}${w.frozen ? ' frozen' : ''}${w.today ? ' today' : ''}${w.future ? ' future' : ''}" title="${w.key}"><i>${w.frozen ? Icon('snowflake') : w.lit ? Icon('check') : ''}</i><b>${names[i]}</b></span>`).join('')}</div>`;
  },

  questRow(q, compact = false) {
    const pct = Math.round((q.have / q.need) * 100);
    return `<div class="quest${q.done ? ' done' : ''}">
      <span class="quest-icon">${Icon(q.done ? 'check' : q.icon)}</span>
      <span class="quest-body"><b>${Utils.esc(q.label)}</b>${compact ? '' : `<small>${Utils.esc(q.hint)}</small>`}
        ${q.need > 1 && !q.done ? `<span class="quest-bar"><i style="width:${pct}%"></i></span>` : ''}</span>
      <span class="quest-xp">${q.done ? 'Done' : q.need > 1 ? `${q.have}/${q.need}` : `+${q.xp}`}</span>
    </div>`;
  },

  renderPlayerCard(el) {
    if (!el) return;
    const d = this.data;
    const show = !!d && this.enabled();
    el.classList.toggle('hidden', !show);
    el.dataset.metal = d?.rank.metal || '';
    document.getElementById('hero-grid')?.classList.toggle('solo', !show);
    if (!show) return;
    const title = this.titleName();
    const s = d.daily;
    el.innerHTML = `
      <div class="pc-top">
        <button class="pc-dial" onclick="App.navigate('rewards')" aria-label="Open rewards">${this.dial(d, 60)}</button>
        <div class="pc-id">
          <div class="pc-rank">${Utils.esc(d.rank.name)}${title && title !== d.rank.name ? `<span class="pc-title">${Utils.esc(title)}</span>` : ''}</div>
          <div class="pc-xp">${d.level >= 99 ? 'Top level' : `Level ${d.level}, ${(d.span - d.into).toLocaleString()} XP to go`}</div>
          <div class="xp-bar"><i style="width:${Math.round(d.pct * 100)}%"></i></div>
        </div>
        <button class="pc-streak${s.todayDone ? ' lit' : ''} flame-${d.flame.id}" onclick="App.navigate('rewards')" aria-label="${s.current} day streak">
          ${this.flame(d.flame.id, s.todayDone ? '' : 'low')}<b>${s.current}</b><small>day${s.current === 1 ? '' : 's'}</small>
        </button>
      </div>
      ${this.weekDots(d)}
      <div class="pc-quests">${d.quests.map(q => this.questRow(q, true)).join('')}</div>
      <div class="pc-foot">
        ${s.todayDone ? `<span class="muted">${Icon('circle-check')} Today is logged${s.bank ? ` · ${s.bank} streak freeze${s.bank > 1 ? 's' : ''} saved` : ''}</span>`
          : `<button class="btn btn-secondary btn-sm" onclick="Rank.checkIn()">${Icon('calendar-check')} Nothing to log today</button><span class="muted">${s.current ? 'Keep your streak going' : 'Start a streak today'}</span>`}
      </div>`;
  },

  renderChrome() {
    const d = this.data, on = !!d && this.enabled();
    const chip = document.getElementById('topbar-rank-chip');
    const nav = document.getElementById('nav-badge-level');
    if (chip) {
      chip.classList.toggle('hidden', !on);
      if (on) {
        document.getElementById('topbar-streak').textContent = d.daily.current;
        document.getElementById('topbar-level').textContent = `Lv ${d.level}`;
        chip.className = `rank-chip flame-${d.flame.id}${d.daily.todayDone ? ' lit' : ''}`;
        chip.setAttribute('aria-label', `Level ${d.level}, ${d.daily.current} day streak. Open rewards`);
      }
    }
    if (nav) { nav.classList.toggle('hidden', !on); if (on) nav.textContent = `Lv ${d.level}`; }
  },

  popXP(delta, d) {
    const el = document.getElementById('xp-pop');
    if (!el) return;
    el.innerHTML = `<b>+${delta} XP</b><span class="xp-bar"><i style="width:${Math.round(d.pct * 100)}%"></i></span><span>Lv ${d.level}</span>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._popT); this._popT = setTimeout(() => el.classList.remove('show'), 1900);
  },

  // ── Celebrations: a card, a chime and a buzz, and coins for the big ones. ──
  celebrate(items) {
    this._queue.push(...items);
    if (!document.getElementById('modal-celebrate-backdrop').classList.contains('open')) this._next();
  },

  _next() {
    const item = this._queue.shift();
    if (!item) { UI.closeModal('celebrate'); return; }
    const $ = id => document.getElementById(id);
    const d = this.data;
    if (item.kind === 'level') {
      $('celebrate-art').innerHTML = Art.spinner(item.rank.name);
      $('celebrate-kicker').textContent = item.rankUp ? 'New rank' : 'Level up';
      $('celebrate-title').textContent = item.rankUp ? `${item.rank.name}` : `Level ${item.level}`;
      $('celebrate-text').textContent = item.rankUp ? `Level ${item.level}. ${item.rank.blurb}` : `${(d.span - d.into).toLocaleString()} XP to level ${d.level + 1}. Keep the habit going.`;
    } else if (item.kind === 'badge') {
      const b = item.badge;
      $('celebrate-art').innerHTML = this.disc(b, true);
      $('celebrate-kicker').textContent = `${b.tierName} award`;
      $('celebrate-title').textContent = b.name;
      $('celebrate-text').textContent = `${b.value.toLocaleString()} ${b.unit}. ${b.next ? `${(b.next - b.value).toLocaleString()} more for ${Gamify.TIERS[b.tier]}.` : 'The top tier.'}`;
    } else if (item.kind === 'flame') {
      $('celebrate-art').innerHTML = this.flame(item.flame.id, 'flame-big');
      $('celebrate-kicker').textContent = `${item.days}-day streak`;
      $('celebrate-title').textContent = item.flame.name;
      $('celebrate-text').textContent = item.flame.next ? `Your flame has a new color. ${item.flame.next.name} comes at ${item.flame.next.min} days.` : 'The last stage. It stays lit as long as you do.';
    } else {
      $('celebrate-art').innerHTML = Art.spinner(item.rank.name);
      $('celebrate-kicker').textContent = 'Your rank';
      $('celebrate-title').textContent = `Level ${item.level} · ${item.rank.name}`;
      $('celebrate-text').textContent = item.count ? `With ${item.count} new award tier${item.count === 1 ? '' : 's'} from your records.` : 'Picked up from your records.';
    }
    const left = this._queue.length;
    $('celebrate-count').textContent = left ? `${left} more` : '';
    $('btn-celebrate-next').textContent = left ? 'Next' : 'Nice';
    $('btn-celebrate-next').onclick = () => this._next();
    UI.openModal('celebrate');
    Art.spin($('celebrate-art').querySelector('.art-spin'));
    // Coins fall for the big ones: a new rank, a gold award or better, a new flame
    if (item.rankUp || item.kind === 'flame' || item.badge?.tier >= 3) Fun.rain();
    $('btn-celebrate-next').focus();
    this.chime(item.kind === 'level' ? 3 : 2);
    this.buzz();
  },

  chime(notes = 2) {
    if (this.prefs().sound === false) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this._audio = this._audio || new AC();
      const ctx = this._audio, t0 = ctx.currentTime + 0.02;
      [659.25, 830.61, 987.77].slice(0, notes).forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = t0 + i * 0.11;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.55);
      });
    } catch (e) { /* sound is optional */ }
  },

  buzz() { if (this.prefs().haptics !== false && navigator.vibrate) { try { navigator.vibrate([18, 40, 26]); } catch (e) {} } },
};

// ═══ 16. ROUTER ══════════════════════════════════════════════════════
const Router = {
  _routes: ['dashboard','transactions','budget','analytics','goals','rules','import-export','reports','settings','rewards','challenges'],
  current: null,

  init() {
    window.addEventListener('hashchange', () => this._handle());
    this._handle();
  },

  navigate(view) {
    window.location.hash = view;
  },

  _handle() {
    document.getElementById('quick-entry-confirm')?.classList.remove('show');   // it was about the last page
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
    Viz.hide();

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

    const titles = { dashboard:'Home', transactions:'Activity', budget:'Budget', analytics:'Analytics', goals:'Savings', rules:'Rules', 'import-export':'Import and export', reports:'Reports', settings:'Settings', rewards:'Rewards', challenges:'Challenges' };
    document.getElementById('topbar-title').textContent = titles[view] || 'PennyWise+';

    const key = this._key(view);
    Views[key]?.render?.();
  },

  _key(view) {
    const map = { 'import-export':'ImportExport', 'dashboard':'Dashboard', 'transactions':'Transactions', 'budget':'Budget', 'analytics':'Analytics', 'goals':'Goals', 'rules':'Rules', 'reports':'Reports', 'settings':'Settings', 'rewards':'Rewards' };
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
          netSavings: ws.net, saved: 0, paid: 0, left: ws.net,
          savingsRate: ws.income > 0 ? (ws.net / ws.income) * 100 : 0,
          byCategory: {}, topVendors: [],
        };
        summary.saved = Goals.fromIncome(await Goals.getAll(), ws.start, ws.end); summary.paid = Goals.paidSum(await Transactions.getByDateRange(ws.start, ws.end)); summary.left = Math.round((ws.net - summary.saved + summary.paid) * 100) / 100;
        const start = new Date(ws.start + 'T00:00:00'), end = new Date(ws.end + 'T00:00:00');
        label = `${start.toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${end.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}`;
        const txs = await Transactions.getByDateRange(ws.start, ws.end);
        txs.filter(t=>t.type==='expense').forEach(t => {
          summary.byCategory[t.categoryId] = (summary.byCategory[t.categoryId]||0) + t.amount;
        });
        Object.keys(summary.byCategory).forEach(id => { if (summary.byCategory[id] <= 0) delete summary.byCategory[id]; });
        this._renderWeekly(ws);
        document.getElementById('weekly-summary-card').classList.remove('hidden');
      } else {
        summary = await Transactions.getSummary(m, y);
        label = Utils.monthLabel(m, y);
        document.getElementById('weekly-summary-card').classList.add('hidden');
      }

      const { totalExpense, totalIncome, netSavings, savingsRate, saved, paid, left } = summary;
      // These badges are computed from existing records. No new data, history or spending incentives.
      const [monthRecords, monthBudgets, savingsGoals] = await Promise.all([
        Transactions.getByDateRange(`${y}-${String(m).padStart(2,'0')}-01`, `${y}-${String(m).padStart(2,'0')}-${new Date(y,m,0).getDate()}`),
        Budgets.getForMonth(m,y), Goals.getAll()
      ]);
      const milestoneStatus = { records: monthRecords.length > 0, budget: monthBudgets.some(b=>Number(b.amount)>0), goals: savingsGoals.length > 0 };
      const count = Object.values(milestoneStatus).filter(Boolean).length;
      document.getElementById('milestone-count').textContent = `${count} / 3`;
      document.getElementById('milestone-progress').value = count;
      // Setup steps are onboarding: once all three are done the card steps aside.
      document.getElementById('milestones-card').classList.toggle('hidden', count === 3);
      document.querySelectorAll('[data-milestone]').forEach(row=>{
        const done=milestoneStatus[row.dataset.milestone];
        row.classList.toggle('done',done);
        row.setAttribute('aria-label',row.querySelector('strong').textContent + (done?' — completed':' — not yet completed'));
      });
      document.getElementById('dash-period-label').textContent = label;
      await this._renderTrends(period, m, y, totalIncome, totalExpense);

      // Onboarding
      const hasData = totalExpense > 0 || totalIncome > 0;
      document.getElementById('onboarding-card').classList.toggle('hidden', hasData);
      document.getElementById('restore-zone').classList.toggle('hidden', hasData);
      // A brand-new install sees the welcome and the setup steps, not a page of zeros.
      const blank = !hasData && (await DB.getAll('transactions')).length === 0;
      document.getElementById('onboarding-card').classList.toggle('hidden', !blank);
      document.getElementById('restore-zone').classList.toggle('hidden', !blank);
      document.getElementById('view-dashboard').classList.toggle('is-new', blank);
      if (blank) FromFinance.offer();

      // Stats
      Viz.count('stat-income', `in-${m}-${y}`, totalIncome, Utils.money);
      Viz.count('stat-expense', `out-${m}-${y}`, totalExpense, Utils.money);
      const noIncome = !(totalIncome > 0);
      document.getElementById('stat-savings').textContent = noIncome ? '—' : `${left < 0 ? '−' : ''}${Utils.fmt(Math.abs(left))}`;
      document.getElementById('stat-savings').className   = `stat-value ${noIncome ? '' : left >= 0 ? 'savings' : 'negative'}`;
      document.getElementById('stat-savings-rate').textContent = noIncome ? 'Add income to see this' : left < 0 ? 'More than came in' : `${Math.round(left / totalIncome * 100)}% of your income`;
      // Income, less what was spent, less this, is what is left.
      const put = Math.round((saved - paid) * 100) / 100, inAll = Goals.overview(await Goals.getAll()).total;
      document.getElementById('stat-put-label').textContent = put < 0 ? 'From savings' : 'To savings';
      document.getElementById('stat-put').textContent = Utils.fmt(Math.abs(put));
      document.getElementById('stat-put-note').textContent = saved > 0 && paid > 0 ? `${Utils.fmt(saved)} in, ${Utils.fmt(paid)} used` : inAll > 0 ? `${Utils.fmt(inAll)} in all` : 'Nothing put away yet';

      // Hero: what is left of the plan, or the month's net when there is no plan
      await this._renderHero(period, m, y, summary);
      Rank.renderPlayerCard(document.getElementById('player-card'));

      // Health score (month only)
      if (period === 'month') {
        const score = await Analytics.healthScore(m, y);
        const el = document.getElementById('stat-health');
        el.textContent = score ?? '—';
        el.className = `stat-value ${score === null || score>=40?'':'negative'}`;
        document.getElementById('stat-health-label').textContent = score === null ? 'Add income to see this' : score>=70?'Healthy finances':score>=40?'Doing okay':'Needs attention';
      }

      // Six-month trend. Pointing at a month puts its figures in the headline.
      const trend = await Analytics.getMonthlyTrend(6);
      this._trend('chart-trend', 'home-trend', trend);

      await this._renderHome(period, m, y, summary);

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
            <div class="insight-icon">${ICON_NAMES.includes(ins.icon) ? Icon(ins.icon) : Utils.esc(ins.icon)}</div>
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
        <thead><tr><th>Month</th><th>Income</th><th>Spent</th>${trendData.some(t => t.put) ? '<th>Savings</th>' : ''}<th>Left</th></tr></thead>
        <tbody>${trendData.map(t=>{
          const ym=`${t.year}-${String(t.month).padStart(2,'0')}`;
          const isCur = ym===curYM;
          return `<tr class="${isCur?'current-month':''}">
            <td>${t.label} ${t.year}</td>
            <td class="is-income">${Utils.fmt(t.income)}</td>
            <td class="is-expense">${Utils.fmt(t.expense)}</td>
            ${trendData.some(x => x.put) ? `<td>${t.put < 0 ? '−' : ''}${Utils.fmt(Math.abs(t.put))}</td>` : ''}
            <td class="${t.left>=0?'is-savings':'is-expense'}">${t.left < 0 ? '−' : ''}${Utils.fmt(Math.abs(t.left))}</td>
          </tr>`;}).join('')}
        </tbody></table>` : '<div class="empty-state" style="padding:24px"><div class="empty-state-text">Add transactions to see monthly comparison</div></div>';

      // Freshness warning
      const allTx = await Transactions.getAll();
      if (allTx.length > 0) {
        const lastDate = new Date(allTx[0].date + 'T00:00:00');
        const diffDays = Math.floor((new Date() - lastDate) / 86400000);
        const fw = document.getElementById('freshness-warning');
        if (diffDays >= CONFIG.WARN_DAYS_NO_TX) {
          document.getElementById('freshness-text').textContent = `Nothing written down for ${diffDays} days. Anything to add?`;
          fw.classList.remove('hidden');
        } else { fw.classList.add('hidden'); }
      }
      await this._monthDone();
    },

    // For a week after a month ends, a way to look back at it.
    async _monthDone() {
      const now = new Date(), box = document.getElementById('month-done'), d = new Date(now.getFullYear(), now.getMonth() - 1, 1), key = Utils.dateKey(d).slice(0, 7), name = d.toLocaleDateString('en-US', { month: 'long' });
      const on = now.getDate() <= 7 && State.dashPeriod === 'month' && State.dashMonth === now.getMonth() + 1 && State.dashYear === now.getFullYear() && State.getSetting('monthSeen') !== key;
      const s = on ? await Transactions.getSummary(d.getMonth() + 1, d.getFullYear()) : null, show = !!s && s.totalIncome + s.totalExpense > 0;
      box.classList.toggle('hidden', !show);
      if (!show) return;
      const net = s.totalIncome - s.totalExpense, seen = () => { box.classList.add('hidden'); return State.setSetting('monthSeen', key); };
      box.innerHTML = `<div><b>${name} is done</b><span>${!s.totalIncome ? `You spent ${Utils.fmt(s.totalExpense)}` : net >= 0 ? `You kept ${Utils.fmt(net)} of ${Utils.fmt(s.totalIncome)}${s.saved > 0 ? `, ${Utils.fmt(s.saved)} of it in savings` : ''}` : `You spent ${Utils.fmt(-net)} more than came in`}</span></div><button type="button" class="btn btn-secondary btn-sm" data-look>Look back</button><button type="button" class="btn-icon" data-shut aria-label="Close">${Icon('x')}</button>`;
      box.querySelector('[data-look]').onclick = () => { seen(); Fun.story.open(d.getMonth() + 1, d.getFullYear()); };
      box.querySelector('[data-shut]').onclick = seen;
    },

    // The biggest categories as colour tiles, the latest entries, and goals.
    async _renderHome(period, m, y, summary) {
      Debts.show();
      const $ = id => document.getElementById(id), esc = Utils.esc, tint = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#888888';
      const ranked = Object.entries(summary.byCategory).map(([id, amount]) => ({ id: Number(id), amount, ...State.getCat(Number(id)), catId: Number(id) })).sort((a, b) => b.amount - a.amount);
      const total = summary.totalExpense, share = v => total ? v / total * 100 : 0, short = p => p > 0 && p < 1 ? 'Under 1%' : `${p.toFixed(0)}%`;
      const top = ranked.slice(0, ranked.length > 6 ? 5 : 6), rest = ranked.slice(top.length), restSum = rest.reduce((s, c) => s + c.amount, 0);
      $('home-cats').innerHTML = top.map(c => `<button type="button" class="cat-tile" style="--cat:${tint(c.color)}" onclick="App.showCategory(${c.catId})">
          <span class="cat-emoji" aria-hidden="true">${esc(c.icon)}</span><span class="cat-name">${esc(c.name)}</span><b>${Utils.fmt(c.amount)}</b>
          <span class="cat-share"><i style="width:${share(c.amount).toFixed(1)}%"></i></span><small>${short(share(c.amount))} of spending</small></button>`).join('')
        + (restSum ? `<button type="button" class="cat-tile" style="--cat:var(--text-muted)" onclick="App.navigate('analytics')"><span class="cat-emoji" aria-hidden="true">${rest.slice(0, 3).map(c => esc(c.icon)).join('')}</span><span class="cat-name">${rest.length} more</span><b>${Utils.fmt(restSum)}</b><span class="cat-share"><i style="width:${share(restSum).toFixed(1)}%"></i></span><small>${short(share(restSum))} of spending</small></button>` : '')
        || `<p class="muted">Nothing spent ${period === 'week' ? 'this week' : 'this month'} yet.</p>`;

      const today = Utils.today(), now = new Date(), isNow = m === now.getMonth() + 1 && y === now.getFullYear();
      const latest = (isNow ? await Transactions.getAll() : await Transactions.getByYearMonth(m, y)).filter(t => t.date <= today)
        .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6);
      $('home-recent').innerHTML = latest.map(t => { const c = State.getCat(t.categoryId); return `<button type="button" class="recent-row" onclick="Views.Transactions.openEdit(${Number(t.id)})">
          <span class="recent-icon" style="--cat:${tint(c.color)}" aria-hidden="true">${esc(c.icon)}</span><span class="recent-main"><b>${esc(t.vendor || c.name)}</b><small>${t.vendor ? esc(c.name) : '<span class="no-name">Add a name</span>'} · ${esc(Utils.fmtRelative(t.date))}</small></span>
          <span class="recent-amount${Utils.comesIn(t) ? ' in' : ''}">${Utils.comesIn(t) ? '+' : ''}${Utils.fmt(t.amount)}</span></button>`; }).join('') || '<p class="muted">No entries in this month.</p>';

      // What repeats, and what was written down ahead, in the next 30 days.
      const coming = isNow ? Repeat.upcoming(await Transactions.getAll(), today, 30, State.getSetting('repeats', {})) : [];
      await Challenges.home();
      $('home-coming-card').classList.toggle('hidden', !coming.length);
      const bills = coming.filter(x => x.entry.type === 'expense').reduce((s, x) => s + x.entry.amount, 0);
      $('home-coming-sum').textContent = bills ? `${Utils.fmt(bills)} in 30 days` : '';
      $('home-coming').innerHTML = coming.slice(0, 5).map(({ date, entry: t }) => { const c = State.getCat(t.categoryId); return `<button type="button" class="recent-row" onclick="Views.Transactions.openEdit(${Number(t.id)})">
          <span class="recent-icon" style="--cat:${tint(c.color)}" aria-hidden="true">${esc(c.icon)}</span><span class="recent-main"><b>${esc(t.vendor || c.name)}</b><small>${esc(Utils.fmtRelative(date))}</small></span>
          <span class="recent-amount${Utils.comesIn(t) ? ' in' : ''}">${Utils.comesIn(t) ? '+' : ''}${Utils.fmt(t.amount)}</span></button>`; }).join('') + (coming.length > 5 ? `<p class="muted">and ${coming.length - 5} more</p>` : '');

      const pots = (await Goals.getAll()).sort((a, b) => (b.currentAmount || 0) - (a.currentAmount || 0)), all = Goals.overview(pots);
      $('btn-savings-open').classList.toggle('hidden', !pots.length);
      $('home-goals').innerHTML = pots.length ? `<div class="savings-sum"><div><b>${Utils.fmt(all.total)}</b><small>${Goals.thisMonth(all) ? `${Goals.thisMonth(all)} this month` : 'in all'}</small></div><div class="savings-do"><button type="button" class="btn btn-secondary" onclick="Views.Goals.move(1)">${Icon('plus')} Put in</button><button type="button" class="btn btn-secondary" onclick="Views.Goals.move(-1)"${all.total > 0 ? '' : ' disabled'}>${Icon('minus')} Take out</button></div></div>
        ${[['Accounts', pots.filter(g => !Goals.isGoal(g))], ['Saving for', pots.filter(g => Goals.isGoal(g))]].filter(([, l]) => l.length).map(([title, l], _, parts) => `${parts.length > 1 || title !== 'Accounts' ? `<h3 class="savings-head">${title}</h3>` : ''}<div class="savings-list">${l.slice(0, 4).map(g => { const p = Goals.calcProgress(g), { total } = Goals.holds(g, pots); return `<button type="button" class="savings-row" onclick="Views.Goals._openContribute(${Number(g.id)})"><i style="background:${tint(g.color)}"></i><span><b>${esc(g.name)}</b>${g.targetAmount > 0 ? `<span class="aim" aria-hidden="true"><i style="width:${p.pct}%;background:${tint(g.color)}"></i></span><small>${p.remaining > 0 ? `${Utils.fmt(p.remaining)} to go` : 'Reached'}</small>` : ''}</span><em>${Utils.fmt(total)}${g.targetAmount > 0 ? `<small>of ${Utils.fmt(g.targetAmount)}</small>` : ''}</em></button>`; }).join('')}</div>${l.length > 4 ? `<small class="savings-more">and ${l.length - 4} more</small>` : ''}`).join('')}`
        : `<div class="savings-none"><p>Add what you already have, in the bank or at home, and see it all in one number.</p><button type="button" class="btn btn-secondary" onclick="Views.Goals._openGoalModal()">${Icon('plus')} Add savings</button></div>`;
    },

    // The hero's colour says how the month is going, and the jar holds what is left of the plan.
    _mood(mood, share = null) {
      const card = document.getElementById('hero-card'), jar = document.getElementById('hero-jar');
      card.dataset.mood = mood;
      jar.hidden = share === null;
      if (share === null) return;
      const src = Budgets.jar(share);
      if (jar.getAttribute('src') !== src) { jar.src = src; jar.classList.remove('settle'); void jar.offsetWidth; jar.classList.add('settle'); }
    },

    // How this month's totals compare with the same days of last month.
    async _renderTrends(period, m, y, income, expense) {
      const { txs: prev, upTo, cur } = period === 'month' ? await Transactions.getMonthBefore(m, y) : { txs: [] };
      const sumOf = type => prev.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
      const show = (id, value, before, moreIsGood) => {
        const el = document.getElementById(id);
        const diff = before > 0 ? (value - before) / before * 100 : null;
        // Before the first pay day of a month, "100% less" says nothing true about it.
        const none = cur && !value && diff !== null;
        el.textContent = none ? `${Utils.fmt(before)} by now last month` : diff === null ? (period === 'week' ? 'This week' : 'Nothing to compare yet')
          : Math.abs(diff) < 1 ? 'Same as last month' : `${Math.abs(diff).toFixed(0)}% ${diff > 0 ? 'more' : 'less'} than last month`;
        el.className = `stat-trend ${none || diff === null || Math.abs(diff) < 1 ? 'neutral' : (diff > 0) === moreIsGood ? 'good' : 'bad'}`;
        el.title = cur && diff !== null ? `Compared with the first ${upTo} days of last month` : '';
      };
      show('stat-income-trend', income, sumOf('income'), true);
      show('stat-expense-trend', expense, sumOf('expense'), false);
    },

    _trend(id, key, trend) {
      const total = k => trend.reduce((s, t) => s + t[k], 0), net = total('income') - total('expense');
      const kept = n => n >= 0 ? `${Utils.fmt(n)} kept` : `${Utils.fmt(-n)} over`;
      Viz.columns(id, {
        key, name: 'Income and spending by month', labels: trend.map(t => t.label), titles: trend.map(t => `${t.label} ${t.year}`), fmt: Utils.money,
        series: [{ name: 'Income', tone: 'in', values: trend.map(t => t.income) }, { name: 'Spending', tone: 'out', values: trend.map(t => t.expense) }],
        head: i => i === null ? ['Last 6 months', kept(net), `${Utils.fmt(total('expense'))} spent`] : [`${trend[i].label} ${trend[i].year}`, kept(trend[i].net), `${Utils.fmt(trend[i].expense)} spent`],
      });
    },

    // Running total of spending against an even pace to the budget.
    async _renderPace(m, y, budget, { paid = 0, due = 0, onDay = {} } = {}) {
      const el = document.getElementById('hero-pace');
      const now = new Date(), dim = Utils.daysInMonth(m, y);
      const isCurrent = m === now.getMonth() + 1 && y === now.getFullYear();
      const last = isCurrent ? now.getDate() : dim;
      const daily = await Analytics.getDailySpending(m, y);
      const run = []; let total = 0;
      for (let d = 1; d <= last; d++) { total += daily[d] || 0; run.push(total); }
      el.classList.toggle('hidden', !(total > 0));
      if (!(total > 0)) return;
      // Bills step up on their own day; what is left of the plan runs evenly through the month.
      const bills = paid + due > 0, loose = Math.max(0, budget - paid - due), upTo = []; let known = 0;
      for (let d = 1; d <= dim; d++) { known += onDay[d] || 0; upTo.push(known); }
      const day = d => new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      Viz.line('hero-pace', {
        key: `pace-${y}-${m}`, name: 'Spent so far', labels: [], titles: run.map((_, i) => day(i + 1)), values: run, span: dim, fmt: Utils.money, axes: false, height: window.innerWidth < 720 ? 84 : 104,
        guide: budget ? { name: bills ? 'Bills and an even pace' : 'Even pace', at: i => upTo[i] + loose * (i + 1) / dim } : null,
        rows: i => [[Utils.fmt(daily[i + 1] || 0), 'that day', '']],
      });
      el.insertAdjacentHTML('beforeend', `<div class="pace-legend"><span><i class="pace-key"></i>${budget ? 'Spent' : `Running total spent${isCurrent ? ' this month' : ''}`}</span>${budget ? `<span><i class="pace-key even"></i>${bills ? 'Bills, and an even pace' : 'Even pace to your budget'}</span>` : ''}</div>`);
    },

    async _renderHero(period, m, y, summary) {
      const $ = id => document.getElementById(id);
      const now = new Date();
      const isCurrent = period === 'week' || (m === now.getMonth() + 1 && y === now.getFullYear());
      const dim = new Date(y, m, 0).getDate();
      const daysLeft = isCurrent ? dim - now.getDate() + 1 : 0;
      $('dash-greeting').textContent = period === 'week' ? 'This week so far'
        : isCurrent ? `Day ${now.getDate()} of ${dim} · ${daysLeft} day${daysLeft===1?'':'s'} left` : 'Month in review';
      const foot = $('hero-foot');
      $('hero-pace').classList.add('hidden');

      if (period === 'week') {
        const ws = await Transactions.getWeeklySummary(0);
        $('hero-label').textContent = 'Spent this week';
        Viz.count('hero-amount', 'week-' + m + y, ws.spent, Utils.money);
        $('hero-amount').classList.remove('negative');
        $('hero-meta').textContent = `${Utils.fmt(ws.prevSpent)} in all of last week`;
        this._mood('calm');
        foot.innerHTML = `<span>${Icon('calendar-check')} ${ws.noSpendDays} no-spend day${ws.noSpendDays===1?'':'s'}</span><span>${Icon('trending-up')} ${Utils.fmt(ws.income)} in</span>`;
        return;
      }

      const ov = await Budgets.getOverallProgress(m, y);
      await this._renderPace(m, y, ov.set ? ov.budgeted : 0, ov);
      if (ov.set && ov.budgeted > 0) {
        const left = ov.budgeted - ov.spent;
        $('hero-label').textContent = left >= 0 ? 'Left to spend' : 'Over budget';
        Viz.count('hero-amount', 'left-' + m + y, Math.abs(left), Utils.money);
        $('hero-amount').classList.toggle('negative', left < 0);
        $('hero-meta').textContent = `${Utils.fmt(ov.spent)} of ${Utils.fmt(ov.budgeted)} spent`;
        const { mood, onPace, jar } = Budgets.mood(ov, m, y);
        this._mood(mood, jar);
        if (isCurrent && left > 0) {
          const free = left - ov.due, perDay = Math.max(0, free) / Math.max(1, daysLeft);
          const pace = onPace ? `${Icon('circle-check')} On pace` : `${Icon('triangle-alert')} Ahead of pace`;
          foot.innerHTML = `<div>${free < 0 ? `<b>${Utils.fmt(ov.due)}</b> of bills still to come, ${Utils.fmt(-free)} more than is left` : `<b>${Utils.fmt(perDay)}</b> a day for ${daysLeft} day${daysLeft===1?'':'s'}${ov.due ? `, after ${Utils.fmt(ov.due)} of bills` : ''}`}</div><span class="hero-pill">${pace}</span>`;
        } else {
          foot.innerHTML = left >= 0 ? `<span class="hero-pill">${Icon('shield-check')} ${isCurrent ? 'Exactly on budget' : 'Finished under budget'}</span>` : `<span class="hero-pill">${Icon('triangle-alert')} Over plan</span>`;
        }
      } else {
        // Without any income entered, what was earned is not known, so nothing was overspent.
        const unknown = !(summary.totalIncome > 0) && summary.totalExpense > 0, net = unknown ? summary.totalExpense : summary.left, { saved, paid } = summary, put = Math.round((saved - paid) * 100) / 100;
        $('hero-label').textContent = unknown ? (isCurrent ? 'Spent so far' : 'Spent') : net >= 0 ? (isCurrent ? 'Left so far this month' : 'Left over') : saved > 0 ? 'Spent and saved more than came in' : 'Spent more than earned';
        Viz.count('hero-amount', 'net-' + m + y, Math.abs(net), Utils.money);
        $('hero-amount').classList.toggle('negative', net < 0);
        $('hero-meta').textContent = unknown ? 'No income added for this month yet' : `${Utils.fmt(summary.totalIncome)} in · ${Utils.fmt(summary.totalExpense)} spent${put > 0 ? ` · ${Utils.fmt(put)} to savings` : put < 0 ? ` · ${Utils.fmt(-put)} from savings` : ''}`;
        if (unknown) this._mood('calm'); else this._mood(net >= 0 ? 'good' : 'over', summary.totalIncome > 0 ? net / summary.totalIncome : 0);
        foot.innerHTML = `<button class="btn btn-secondary btn-sm" onclick="App.navigate('budget')">${Icon('wallet')} Set a monthly budget</button><span class="muted">to see what's left to spend each day</span>`;
      }
    },

    async _renderWeekly(ws) {
      const body = document.getElementById('weekly-summary-body');
      const pctDir = ws.pctChange >= 0 ? '↑' : '↓', put = Goals.fromIncome(await Goals.getAll(), ws.start, ws.end) - Goals.paidSum(await Transactions.getByDateRange(ws.start, ws.end));
      const pctColor = ws.pctChange <= 0 ? 'var(--income)' : 'var(--expense)';
      body.innerHTML = `
        <div class="weekly-metric"><span class="weekly-metric-label">Total spent this week</span><span class="weekly-metric-value">${Utils.fmt(ws.spent)}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">vs last week</span><span class="weekly-metric-value" style="color:${pctColor}">${pctDir} ${Math.abs(ws.pctChange).toFixed(0)}%</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">Top category</span><span class="weekly-metric-value">${ws.topCat ? Utils.esc(ws.topCat.icon)+' '+Utils.esc(ws.topCat.name) : '—'}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">No-spend days</span><span class="weekly-metric-value" style="color:var(--income)">${ws.noSpendDays} of ${ws.daysSoFar}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">Income this week</span><span class="weekly-metric-value" style="color:var(--income)">${Utils.fmt(ws.income)}</span></div>
        <div class="weekly-metric"><span class="weekly-metric-label">${put < 0 ? 'From savings' : 'To savings'} this week</span><span class="weekly-metric-value">${Utils.fmt(Math.abs(put))}</span></div>`;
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
      const fx = State.txFilters;
      document.getElementById('tx-filter-category').value = fx.categoryId || '';
      document.getElementById('tx-filter-type').value     = fx.type || '';
      document.getElementById('tx-filter-payment').value  = fx.payment || '';
      const monthSel = document.getElementById('tx-filter-month'), ym = fx.month && fx.year ? `${fx.year}-${fx.month}` : '';
      if (ym && ![...monthSel.options].some(o => o.value === ym)) monthSel.add(new Option(Utils.monthLabel(fx.month, fx.year), ym));
      monthSel.value = ym;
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
      Fun.headline('transactions');
      const page  = State.txPage;
      const start = (page-1) * CONFIG.PAGE_SIZE;
      const slice = txs.slice(start, start + CONFIG.PAGE_SIZE);

      const fx = State.txFilters;
      const active = [fx.categoryId, fx.type, fx.month, fx.payment, fx.dateStart, fx.dateEnd].filter(Boolean).length;
      document.getElementById('tx-filter-count').textContent = active || '';
      document.getElementById('btn-tx-clear-filters').classList.toggle('hidden', !active && !fx.search);
      document.getElementById('tx-count-label').textContent = total === 1 ? '1 entry in all' : `${total} entries in all`;
      document.getElementById('tx-empty').classList.toggle('hidden', total > 0);
      document.getElementById('tx-table-wrap').style.display = total > 0 ? '' : 'none';

      // Table
      const tbody = document.getElementById('tx-tbody');
      tbody.innerHTML = slice.map(t => {
        const cat = State.getCat(t.categoryId);
        const ym  = `${t.date}`;
        const tags = (t.tags||[]).map(tag=>`<span class="tag">${Utils.esc(tag)}</span>`).join('');
        const receipt = t.receiptData ? `<span class="receipt-icon" title="View receipt" data-id="${t.id}">${Icon('receipt')}</span>` : '';
        return `<tr class="tx-row" data-action="edit" data-id="${t.id}">
          <td><span title="${t.date}" style="font-family:var(--font-mono);font-size:var(--text-xs)">${Utils.fmtRelative(t.date)}</span></td>
          <td><span class="tx-emoji" style="--cat:${Fun.tint(cat.color)}" aria-hidden="true">${Utils.esc(cat.icon)}</span><span class="truncate" style="max-width:160px;display:inline-block" title="${Utils.esc(t.vendor)}">${Utils.esc(t.vendor || cat.name)}</span>${t.vendor ? '' : ' <small class="no-name">Add a name</small>'}${receipt}</td>
          <td><span class="cat-badge" style="--cat:${Fun.tint(cat.color)}">${Utils.esc(cat.name)}</span>${Utils.isRefund(t) ? ' <span class="tag">Refund</span>' : ''}${Goals.paid(t) ? ` <span class="tag">From ${Utils.esc(t.paidFrom.name)}</span>` : ''}</td>
          <td class="amount-cell ${Utils.comesIn(t) ? 'income' : 'expense'}">${this._fmtAmt(t)}</td>
          <td><span style="font-size:var(--text-xs);color:var(--text-muted)">${CONFIG.PAYMENT_LABELS[t.paymentMethod]||t.paymentMethod}</span></td>
          <td>${t.needsWants?`<span class="badge badge-${t.needsWants}">${t.needsWants}</span>`:''} ${t.recurring?`<span class="badge badge-recurring" title="Recurring">${Icon('repeat')}</span>`:''} ${tags}</td>
          <td>
            <div class="row-actions">
              <button class="btn-icon btn-sm" title="Edit" data-action="edit" data-id="${t.id}" aria-label="Edit">${Icon('pencil')}</button>
              <button class="btn-icon btn-sm" title="Duplicate" data-action="dup" data-id="${t.id}" aria-label="Duplicate">⧉</button>
              <button class="btn-icon btn-sm" title="Delete" data-action="del" data-id="${t.id}" style="color:var(--danger)" aria-label="Delete">${Icon('trash-2')}</button>
            </div>
          </td>
        </tr>`;
      }).join('');

      // Mobile cards
      const cardList = document.getElementById('tx-card-list');
      // Sorted by date, the list is told day by day
      const byDay = State.txSort.col === 'date', dayOut = {};
      if (byDay) txs.forEach(t => { if (t.type === 'expense') dayOut[t.date] = (dayOut[t.date] || 0) + t.amount; });
      cardList.innerHTML = slice.map((t, i) => {
        const cat = State.getCat(t.categoryId);
        const day = byDay && slice[i-1]?.date !== t.date ? `<div class="tx-day"><b>${Utils.fmtRelative(t.date)}</b><span>${dayOut[t.date] > 0 ? `${Utils.fmt(dayOut[t.date])} out` : ''}</span></div>` : '';
        return `${day}<div class="tx-card" data-action="edit" data-id="${t.id}">
          <div class="tx-card-icon" style="--cat:${Fun.tint(cat.color)}">${Utils.esc(cat.icon)}</div>
          <div class="tx-card-body">
            <div class="tx-card-vendor">${Utils.esc(t.vendor||cat.name)}</div>
            <div class="tx-card-meta">${byDay ? '' : `${Utils.fmtDate(t.date,'short')} · `}${Utils.isRefund(t) ? 'Refund · ' : ''}${t.vendor ? Utils.esc(cat.name) : '<span class="no-name">Add a name</span>'}${Goals.paid(t) ? ` · from ${Utils.esc(t.paidFrom.name)}` : ''}</div>
          </div>
          <div class="tx-card-amount ${Utils.comesIn(t) ? 'income' : 'expense'}">${this._fmtAmt(t)}</div>
          <button class="btn-icon" data-action="edit" data-id="${t.id}" aria-label="Edit">${Icon('pencil')}</button>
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
      return Utils.comesIn(t) ? `+${Utils.fmt(t.amount)}` : `−${Utils.fmt(t.amount)}`;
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
      const goesOn = await Transactions.seriesOf(tx);
      await this.refresh();
      Views.Dashboard.refresh();
      let cancelled = false;
      UI.toast(`Deleted: ${tx.vendor||Utils.fmt(tx.amount)}${goesOn ? `. The next one still comes ${Utils.fmtDate(goesOn.next, 'short')}` : ''}`, 'info', goesOn ? 8000 : 5000, async () => {
        cancelled = true;
        await DB.put('transactions', tx);
        await this.refresh();
        Views.Dashboard.refresh();
        UI.toast('Restored','success');
      });
    },

    openAdd(name = '') {
      State.editingTxId = null;
      this._openModal(null);
      if (typeof name !== 'string' || !name) return;
      const field = document.getElementById('tx-vendor');
      field.value = Sorter.title(name);
      if (Sorter.moneyIn(name)) { this._setType('income'); this._categoriesFor(true); }
      this._guess(); this._names();
    },

    async openEdit(id) {
      const tx = await DB.get('transactions', id);
      if (!tx) return;
      State.editingTxId = id;
      this._openModal(tx);
    },

    // Money coming in is Income, or a category of your own: never Groceries because it stood first.
    _categoriesFor(income, now) {
      const select = document.getElementById('tx-category'), picks = document.getElementById('tx-picks');
      UI.populateCatSelect(select, now);
      if (income) {
        const inc = State.categories.find(c => c.id === 18), keep = new Set(State.categories.filter(c => c.isCustom || c.id === Number(now)).map(c => String(c.id)));
        if (inc) {
          [...select.options].forEach(o => { if (!keep.has(o.value)) o.remove(); });
          select.prepend(new Option(`${inc.icon} ${inc.name}`, 18));
          select.value = keep.has(String(now)) ? String(now) : '18';
        }
      }
      this._newCat(false);
      Fun.picker(select, picks, () => this._newCat(true));
    },

    // A category made here, without leaving the entry.
    _newCat(open) {
      const box = document.getElementById('tx-new-cat'), name = document.getElementById('tx-new-cat-name');
      box.classList.toggle('hidden', !open);
      name.value = ''; document.getElementById('tx-new-cat-icon').value = '';
      if (open) { name.focus(); box.scrollIntoView({ block: 'nearest' }); }
    },

    async addCat() {
      const field = document.getElementById('tx-new-cat-name'), name = field.value.trim().replace(/\s+/g, ' ');
      if (!name) { field.focus(); return false; }
      const select = document.getElementById('tx-category'), income = this._kind === 'income';
      // The same name twice would split what is spent on it.
      const had = State.categories.find(c => c.name.toLowerCase() === name.toLowerCase() && (income || c.id !== 18));
      const colors = CONFIG.DEFAULT_CATEGORIES.map(c => c.color);
      const id = had?.id ?? await Categories.add({ name, icon: document.getElementById('tx-new-cat-icon').value.trim() || '🏷️', color: colors[State.categories.length * 5 % colors.length] });
      this._categoriesFor(income, id);
      select.value = String(id);
      this._picked = true;
      Categories.populate(document.getElementById('tx-filter-category'), true, State.txFilters.categoryId);
      return true;
    },

    // Expense, refund or income. Only a bill or a pay day can repeat.
    _setType(kind) {
      this._kind = kind;
      ['expense', 'refund', 'income'].forEach(k => { const b = document.getElementById(`tx-type-${k}`), on = k === kind; b.className = `type-toggle-btn${on ? k === 'expense' ? ' active-expense' : ' active-income' : ''}`; b.setAttribute('aria-pressed', on); });
      const box = document.getElementById('tx-recurring');
      box.closest('.form-group').classList.toggle('hidden', kind === 'refund');
      if (kind === 'refund') { box.checked = false; document.getElementById('tx-recurring-opts').classList.add('hidden'); }
      document.getElementById('tx-pick-label').textContent = kind === 'refund' ? 'Category it goes back to' : 'Category';
      document.getElementById('tx-vendor').placeholder = kind === 'income' ? 'Type a name, such as Salary' : 'Type a name, such as Lunch';
      document.getElementById('tx-vendor-label').textContent = kind === 'income' ? 'Where is it from?' : 'What was it?';
      this._names();
      this._sourceShown();
    },

    // Names to tap: the ones used most lately, with what they cost last time, then common ones.
    _names() {
      const box = document.getElementById('tx-names'), kind = this._kind, type = kind === 'income' ? 'income' : 'expense', used = new Map(), key = s => s.trim().toLowerCase();
      for (const t of this._past || []) {
        if (t.type !== type || !t.vendor?.trim() || Utils.isRefund(t) || t.date > Utils.today()) continue;
        const k = key(t.vendor), had = used.get(k) || { name: t.vendor.trim(), n: 0, date: '' };
        had.n += t.date >= Utils.weekBounds(-8).start ? 1 : 0.1;
        if (t.date >= had.date) Object.assign(had, { name: t.vendor.trim(), date: t.date, amount: t.receiptId ? 0 : Math.abs(t.amount) });
        used.set(k, had);
      }
      const own = [...used.values()].sort((a, b) => b.n - a.n || b.date.localeCompare(a.date)).slice(0, 6);
      const common = type === 'income' ? ['Salary', 'Paycheck', 'Side job', 'Gift', 'Bonus'] : kind === 'refund' ? [] : ['Groceries', 'Lunch', 'Coffee', 'Gas', 'Rent', 'Phone bill'];
      const list = [...own, ...common.filter(n => !used.has(key(n))).map(name => ({ name }))].slice(0, Math.max(6, own.length)), now = key(document.getElementById('tx-vendor').value), price = !State.editingTxId && kind !== 'refund';
      box.innerHTML = list.map((x, i) => `<button type="button" class="name-chip" data-i="${i}" aria-pressed="${key(x.name) === now}">${Utils.esc(x.name)}${price && x.amount ? ` <small>${Utils.fmt(x.amount)}</small>` : ''}</button>`).join('');
      box.querySelectorAll('button').forEach(b => { b.onclick = () => {
        const x = list[b.dataset.i], amount = document.getElementById('tx-amount');
        UI.vendorAutocomplete._take(x.name);
        // The last price is a start. One that was typed is never changed, one from another name is.
        if (price && (!amount.value || amount.value === this._priced)) amount.value = this._priced = x.amount ? String(x.amount) : '';
        if (!amount.value) amount.focus();
      }; });
    },

    // While no category was picked, the shop's name picks it, as it does in the quick box.
    _guess() {
      if (State.editingTxId || this._picked) return;
      const vendor = document.getElementById('tx-vendor').value.trim(), select = document.getElementById('tx-category');
      if (!vendor) return;
      const type = this._kind === 'income' ? 'income' : 'expense';
      const id = Sorter.pick({ text: vendor, vendor, type, past: this._past || [], rules: Rules._cache, defaults: CONFIG.DEFAULT_RULES, categories: State.categories });
      if ([...select.options].some(o => o.value === String(id)) && select.value !== String(id)) { select.value = String(id); select.onchange?.(); }
    },

    _openModal(tx) {
      this._picked = false;
      this._priced = null;
      Transactions.getAll().then(all => { this._past = all; this._names(); });
      Transactions.getVendors().then(v => { UI.vendorAutocomplete._vendors = v; });
      document.getElementById('modal-tx-title').textContent = tx ? `Edit ${Utils.isRefund(tx) ? 'refund' : tx.type}` : 'Add an entry';
      document.getElementById('btn-tx-delete').classList.toggle('hidden', !tx);

      document.getElementById('tx-date').value = tx?.date || Utils.today();
      document.getElementById('tx-amount').value = Math.abs(tx?.amount || 0) || '';
      document.getElementById('tx-subcategory').value = tx?.subcategory || '';
      document.getElementById('tx-vendor').value = tx?.vendor || '';
      document.getElementById('tx-notes').value = tx?.notes || '';
      document.getElementById('tx-recurring').checked = !!tx?.recurring;
      document.getElementById('tx-recurring-opts').classList.toggle('hidden', !tx?.recurring);
      document.getElementById('tx-recurring-interval').value = tx?.recurringInterval || 'monthly';
      const next = document.getElementById('tx-recurring-next');
      next.textContent = 'It is added by itself on its day.';
      if (tx?.recurring) Transactions.seriesOf(tx).then(s => { next.textContent = s ? `Next: ${Utils.fmtDate(s.next, 'short')}. Untick to stop it.` : 'Stopped. Untick and tick again to restart it.'; });

      this._categoriesFor(tx?.type === 'income', tx?.categoryId);
      this._sources(tx);
      document.getElementById('tx-more').open = !!tx && !!(tx.subcategory || tx.notes || tx.tags?.length || tx.needsWants || tx.fixedVariable || tx.receiptData);
      document.getElementById('tx-payment').value = tx?.paymentMethod || 'card';

      // Type toggle
      this._setType(!tx ? 'expense' : Utils.isRefund(tx) ? 'refund' : tx.type);

      // Radio groups
      document.querySelectorAll('input[name="tx-needs-wants"]').forEach(r => r.checked = r.value === (tx?.needsWants||''));
      document.querySelectorAll('input[name="tx-fixed-var"]').forEach(r => r.checked = r.value === (tx?.fixedVariable||''));
      document.querySelectorAll('.radio-option').forEach(el => el.classList.toggle('selected', el.querySelector('input')?.checked));

      // Items read from a receipt
      document.getElementById('btn-tx-scan').classList.toggle('hidden', !!tx);
      const items = document.getElementById('tx-items');
      items.classList.toggle('hidden', !tx?.items?.length);
      items.innerHTML = tx?.items?.length ? `<div class="form-label">Items</div><ul class="bought">${tx.items.map(i => `<li><span>${Utils.esc(i.name)}</span><b>${Utils.fmt(i.amount)}</b></li>`).join('')}</ul>` : '';

      // Receipt preview. Clear the last picked file, or it would be saved on this entry too.
      document.getElementById('tx-receipt').value = '';
      const rp = document.getElementById('tx-receipt-preview');
      if (tx?.receiptData) { rp.src = tx.receiptData; rp.classList.remove('hidden'); }
      else { rp.src=''; rp.classList.add('hidden'); }

      // Tags
      UI.tagsWidget.init('tags-input-wrap','tx-tags-input', tx?.tags||[]);
      UI.clearErrors('tx-date-error','tx-amount-error');
      UI.openModal('tx');
      // An entry without a name is most likely opened to give it one. Otherwise no keyboard jumps up over an entry being read.
      if (!tx) document.getElementById('tx-amount').focus();
      else if (!tx.vendor) document.getElementById('tx-vendor').focus();
      else document.querySelector('#modal-tx-backdrop .modal-close').focus({ focusVisible: false });
    },

    // Where the money for it comes from: this month's, or a place with savings.
    async _sources(tx) {
      const sel = document.getElementById('tx-from'), at = tx?.paidFrom;
      sel.innerHTML = '<option value="">This month’s income</option>'; this._pots = [];
      const pots = this._pots = await Goals.getAll(), own = at && Goals.potOf(tx, pots);
      sel.innerHTML += pots.map(g => `<option value="${g.id}">${Utils.esc(g.name)}, ${Utils.fmt(g.currentAmount || 0)}</option>`).join('') + (at && !own ? `<option value="gone">${Utils.esc(at.name)}</option>` : '');
      sel.value = own ? String(own.id) : at ? 'gone' : '';
      this._sourceShown();
    },
    _sourceShown() {
      document.getElementById('tx-from-row').classList.toggle('hidden', this._kind === 'income' || document.getElementById('tx-from').options.length < 2);
      document.getElementById('tx-from-label').textContent = this._kind === 'refund' ? 'Goes back to' : 'Paid from';
    },

    async save() {
      const date   = document.getElementById('tx-date').value;
      const amount = parseFloat(document.getElementById('tx-amount').value);
      let valid = true;

      if (!date) { UI.setError('tx-date-error','Date is required'); valid=false; }
      if (!amount || amount <= 0) { UI.setError('tx-amount-error','Enter a valid amount'); valid=false; }
      if (!valid) return;
      // A new category that was typed but not added yet is meant too.
      if (document.getElementById('tx-new-cat-name').value.trim()) await this.addCat();

      const refund = this._kind === 'refund', type = this._kind === 'income' ? 'income' : 'expense';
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
        date, amount, type, refund,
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

      const was = State.editingTxId ? await DB.get('transactions', State.editingTxId) : null;
      const from = type === 'expense' ? document.getElementById('tx-from').value : '', pot = (this._pots || []).find(g => String(g.id) === from);
      data.paidFrom = from === 'gone' ? was?.paidFrom : pot ? { at: pot.createdAt, name: pot.name } : null;
      const room = pot && (pot.currentAmount || 0) + (was && Goals.paid(was) && Goals.potOf(was, [pot]) ? was.amount : 0);
      if (pot && !refund && amount > room) { UI.toast(`There is ${Utils.fmt(Math.max(0, room))} in ${pot.name}`, 'warning'); return; }
      // A category left as it was guessed is still a guess; one that was picked is remembered.
      const moved = !!was && was.categoryId !== data.categoryId;
      if (!was ? this._picked || !data.vendor.trim() : moved) data.catBy = 'you';
      else if (!was) data.catBy = 'guess';
      if (State.editingTxId) await Transactions.update(State.editingTxId, data);
      else await Transactions.add(data);
      if (recurring) await Transactions.applyRecurring();

      UI.closeModal('tx');
      UI.toast(moved && data.vendor.trim() && !was.receiptId ? `Saved. Next time, ${data.vendor.trim()} goes in ${State.getCat(data.categoryId).name}` : State.editingTxId ? 'Entry updated' : await Fun.saved(data),'success');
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
      document.getElementById('budget-total-remaining').textContent = overall.set ? Utils.fmt(Math.abs(overall.budgeted - overall.spent)) : '—';
      document.getElementById('budget-left-label').textContent = overall.set && overall.spent > overall.budgeted ? 'Over by' : 'Left';
      // Count today, the way Home does, and only for the month we are in.
      const now = new Date();
      document.getElementById('budget-days-left').textContent       = m === now.getMonth()+1 && y === now.getFullYear() ? Utils.daysLeftInMonth() + 1 : '—';
      document.getElementById('btn-budget-overall').textContent     = overall.set ? 'Edit overall budget' : 'Set overall budget';

      // Last month's plan comes over by itself, so the button is for a month that has none.
      document.getElementById('btn-budget-copy').classList.toggle('hidden', overall.set || progress.length > 0);

      const st = overall.set ? Budgets.mood(overall, m, y) : { mood: 'calm', jar: 0 };
      document.getElementById('budget-overall-wrap').dataset.mood = st.mood;
      document.getElementById('budget-jar').src = Budgets.jar(st.jar);
      document.getElementById('budget-line').textContent = !overall.set ? 'Set a budget and the jar fills up'
        : st.mood === 'over' ? 'The jar is empty' : !st.isCurrent ? (y * 12 + m > now.getFullYear() * 12 + now.getMonth() + 1 ? 'A full jar, ready to go' : 'You finished with coins to spare')
        : st.mood === 'close' ? 'Going a little fast' : 'Right on pace';

      const list = document.getElementById('budget-list');
      if (!progress.length) {
        list.innerHTML = `<div class="empty-state"><div class="empty-state-icon">${Icon('wallet')}</div><div class="empty-state-title">Plan one category</div><div class="empty-state-text">Say how much groceries or eating out may cost in a month, and see what is left. You can also type “groceries budget 400” at the top.</div><button class="btn btn-primary" onclick="Views.Budget._openBudgetModal()">Add a category budget</button></div>`;
        return;
      }

      list.innerHTML = progress.map(b => {
        const cat = State.getCat(b.categoryId), over = b.status === 'over';
        return `<button type="button" class="envelope ${b.status}" style="--cat:${Fun.tint(cat.color)};--used:${Utils.clamp(b.pct,0,100).toFixed(1)}%" onclick="Views.Budget._openBudgetModal(${b.categoryId},${b.amount})" aria-label="${Utils.esc(cat.name)}: ${Utils.fmt(b.spent)} of ${Utils.fmt(b.amount)} spent. Edit">
          <span class="envelope-top"><span class="cat-emoji" aria-hidden="true">${Utils.esc(cat.icon)}</span><span>${Utils.esc(cat.name)}</span><small>${Math.round(b.pct)}%</small></span>
          <b>${over ? `${Utils.fmt(b.spent - b.amount)} over` : b.remaining > 0 ? `${Utils.fmt(b.remaining)} left` : 'All used'}</b>
          <span class="cat-share"><i style="width:${Utils.clamp(b.pct,0,100).toFixed(1)}%"></i></span>
          <small>${Utils.fmt(b.spent)} of ${Utils.fmt(b.amount)}${b.status === 'warning' ? ' · nearly there' : ''}</small>
        </button>`;
      }).join('');
    },

    _openBudgetModal(catId=null, amount=null) {
      this._overall = false;
      document.getElementById('btn-budget-remove').classList.toggle('hidden', !amount);
      document.getElementById('budget-category-group').classList.remove('hidden');
      document.getElementById('modal-budget-title').textContent = 'Category budget';
      State.editingBudgetCatId = catId;
      UI.populateCatSelect(document.getElementById('budget-category'), catId);
      document.getElementById('budget-amount').value = amount || '';
      UI.openModal('budget');
    },

    async save() {
      const catId = Number(document.getElementById('budget-category').value);
      const amt   = parseFloat(document.getElementById('budget-amount').value);
      if (this._overall) {
        if (!(amt > 0)) { UI.toast('Enter a valid amount','warning'); return; }
        await Budgets.setOverall(amt, State.budgetMonth, State.budgetYear);
        UI.closeModal('budget'); UI.toast('Overall budget saved','success');
        await this.refresh();
        return;
      }
      if (!catId || !amt || amt<=0) { UI.toast('Enter a valid amount','warning'); return; }
      if (State.editingBudgetCatId && State.editingBudgetCatId !== catId) await Budgets.remove(State.editingBudgetCatId, State.budgetMonth, State.budgetYear);   // moved to another category
      await Budgets.set(catId, amt, State.budgetMonth, State.budgetYear);
      UI.closeModal('budget'); UI.toast('Budget saved','success');
      await this.refresh();
    },

    async remove() {
      const catId = this._overall ? null : State.editingBudgetCatId, m = State.budgetMonth, y = State.budgetYear, was = await Budgets.remove(catId, m, y);
      UI.closeModal('budget');
      if (was) UI.toast(`${catId ? State.getCat(catId).name : 'Overall'} budget removed`, 'info', 5000, async () => { await DB.put('budgets', was); await this.refresh(); });
      await this.refresh();
    },

    async setOverall() {
      const cur = await Budgets.getOverallProgress(State.budgetMonth, State.budgetYear);
      this._overall = true;
      document.getElementById('budget-category-group').classList.add('hidden');
      document.getElementById('modal-budget-title').textContent = 'Overall monthly budget';
      const input = document.getElementById('budget-amount');
      input.value = cur.set ? cur.budgeted : '';
      document.getElementById('btn-budget-remove').classList.toggle('hidden', !cur.set);
      UI.openModal('budget');
      input.focus();
    },
  },

  // ── ANALYTICS ──────────────────────────────────────────────────
  Analytics: {
    _activeTab: 'spending',
    _month: undefined, _year: undefined,   // a month of null is the last six months

    async render() {
      const now = new Date();
      if (this._month === undefined) { this._month = now.getMonth()+1; this._year = now.getFullYear(); }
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
        sel.appendChild(o);
      }
      sel.value = this._month ? `${this._year}-${this._month}` : '';
    },

    async _renderTab(tab) {
      this._activeTab = tab;
      document.querySelectorAll('.tab-btn').forEach(b => { b.classList.toggle('active', b.dataset.tab===tab); b.setAttribute('aria-selected', b.dataset.tab===tab); });
      Viz.pill(document.querySelector('#view-analytics .tab-bar'), document.querySelector('.tab-btn.active'));
      document.getElementById('analytics-month').classList.toggle('hidden', tab==='trends' || tab==='calendar');
      document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id===`tab-${tab}`));

      const m = this._month, y = this._year;

      Fun.headline('analytics');
      document.getElementById('facts').classList.toggle('hidden', tab==='trends' || tab==='calendar');
      await Fun.tiles(document.getElementById('facts'), m, y);

      if (tab==='spending') await this._renderSpending(m,y);
      if (tab==='trends')   await this._renderTrends();
      if (tab==='merchants') await this._renderMerchants(m,y);
      if (tab==='breakdown') await this._renderBreakdown(m,y);
      if (tab==='calendar') await this._renderCalendar(m,y);
    },

    async _renderSpending(m,y) {
      const p = await Analytics.getPeriod(m, y);
      const cats = p.by(p.expenses, t => t.categoryId).map(c => ({ ...State.getCat(c.name), amount: c.value }));
      Viz.flow('chart-flow', { key: 'flow', name: 'Where the money went', income: p.by(p.income, t => t.vendor || State.getCat(t.categoryId).name), spending: cats.map(c => ({ name: c.name, value: c.amount })), fmt: Utils.money });
      Viz.donut('chart-cat-donut', { key: 'cat-donut', name: 'Spending by category', parts: Analytics.topParts(cats), fmt: Utils.money, centre: 'spent' });
      Viz.bars('spending-cat-table', { key: 'cat-bars', name: 'Every category', rows: cats.map(c => ({ name: `${c.icon} ${c.name}`, value: c.amount })), whole: p.spent, fmt: Utils.money });

      // Category trend select
      const sel = document.getElementById('cat-trend-select');
      const chosen = Number(sel.value);
      sel.innerHTML = State.categories.filter(c=>c.id!==18).map(c=>`<option value="${c.id}">${Utils.esc(c.icon)} ${Utils.esc(c.name)}</option>`).join('');
      sel.onchange = async () => {
        const trend = await Analytics.getMonthlyTrend(6);
        const catId = Number(sel.value);
        const txsByMonth = await Promise.all(trend.map(t=>Transactions.getByYearMonth(t.month,t.year)));
        const vals = txsByMonth.map((txs,i)=>txs.filter(t=>t.type==='expense'&&t.categoryId===catId).reduce((s,t)=>s+t.amount,0));
        Viz.columns('chart-cat-trend', { key: 'cat-trend', name: `${State.getCat(catId).name} by month`, labels: trend.map(t=>t.label), titles: trend.map(t=>`${t.label} ${t.year}`), fmt: Utils.money,
          series: [{ name: 'Spent', tone: 'out', values: vals }],
          head: i => i === null ? ['Average month', Utils.fmt(vals.reduce((s, v) => s + v, 0) / (vals.length - Math.max(0, vals.findIndex(v => v > 0))))] : [`${trend[i].label} ${trend[i].year}`, Utils.fmt(vals[i])] });
      };
      const start = chosen || cats[0]?.id;
      if (start && sel.querySelector(`option[value="${start}"]`)) sel.value = start;
      sel.dispatchEvent(new Event('change'));
    },

    async _renderTrends() {
      const trend = await Analytics.getMonthlyTrend(6);
      const labels = trend.map(t => t.label), titles = trend.map(t => `${t.label} ${t.year}`);
      Views.Dashboard._trend('chart-income-expense', 'trend', trend);
      Viz.columns('chart-net-savings', { key: 'net', name: 'Left over by month', labels, titles, fmt: v => (v < 0 ? '−' : '') + Utils.fmt(v), series: [{ name: 'Left over', tone: v => v < 0 ? 'short' : 'kept', values: trend.map(t => t.left) }] });
      // A month with no income has no savings rate, so it is left out instead of shown as 0%.
      const rated = trend.filter(t => t.income > 0), rate = t => t.net / t.income * 100, pct = v => `${Math.round(v)}%`;
      if (rated.length > 1) Viz.line('chart-savings-rate', { key: 'rate', name: 'Share kept', labels: rated.map(t => t.label), titles: rated.map(t => `${t.label} ${t.year}`), values: rated.map(rate), fmt: pct, tick: pct, tone: 'kept' });
      else document.getElementById('chart-savings-rate').innerHTML = `<p class="muted">${rated.length ? `${pct(rate(rated[0]))} in ${rated[0].label}. A line appears with a second month of income.` : 'Add income to see how much of it you keep.'}</p>`;
    },

    async _renderMerchants(m,y) {
      const txs = (await Analytics.getPeriod(m, y)).txs.filter(t => t.items?.length);
      const bought = Receipt.purchases(txs.map(t => ({ ...t, category: t.categoryId })));
      document.getElementById('bought-list').innerHTML = bought.length
        ? `<ul class="bought">${bought.slice(0,50).map(p => `<li><span>${Utils.esc(p.name)}<small>${Utils.esc(State.getCat(p.category).name)} · ${p.times > 1 ? `${p.times} times, last ${Utils.fmt(p.last)}` : 'once'} on ${Utils.fmtDate(p.lastDate,'short')}</small></span><b>${Utils.fmt(p.total)}</b></li>`).join('')}</ul>`
        : `<p class="muted">Scan a receipt and every item on it is listed here.</p>`;
      const p = await Analytics.getPeriod(m, y);
      Viz.bars('chart-merchants', { key: 'merchants', name: 'Where most went', rows: p.by(p.expenses, t => t.vendor || 'No name').slice(0, 10), whole: p.spent, fmt: Utils.money });
    },

    async _renderBreakdown(m,y) {
      const p = await Analytics.getPeriod(m, y), of = fn => p.expenses.filter(fn).reduce((s, t) => s + t.amount, 0);
      const cut = (id, name, parts) => Viz.split(id, { name, fmt: Utils.money, parts: parts.map(([label, tone, value]) => ({ name: label, tone, value })) });
      cut('chart-needs-wants', 'Needs and wants', [['Needs', 'in', of(t => t.needsWants === 'needs')], ['Wants', 'out', of(t => t.needsWants === 'wants')], ['Not tagged', 'rest', of(t => !['needs', 'wants'].includes(t.needsWants))]]);
      cut('chart-fixed-variable', 'Fixed and variable', [['Fixed', 'in', of(t => t.fixedVariable === 'fixed')], ['Variable', 'out', of(t => t.fixedVariable === 'variable')], ['Not tagged', 'rest', of(t => !['fixed', 'variable'].includes(t.fixedVariable))]]);
      cut('chart-recurring', 'Recurring and one-time', [['Recurring', 'in', of(t => t.recurring)], ['One-time', 'out', of(t => !t.recurring)]]);
      Viz.bars('chart-payment-methods', { key: 'methods', name: 'Payment methods', rows: p.by(p.expenses, t => CONFIG.PAYMENT_LABELS[t.paymentMethod] || t.paymentMethod || 'Not set'), whole: p.spent, fmt: Utils.money });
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
        const isNow = hy === now.getFullYear() && hm === now.getMonth()+1;
        Viz.calendar('chart-heatmap', { name: 'Daily spending', year: hy, month: hm, days: data, fmt: Utils.money, today: isNow ? now.getDate() : 32 });
      };
      sel.onchange = drawHeatmap;
      await drawHeatmap();
    },
  },

  // ── GOALS ──────────────────────────────────────────────────────
  Goals: {
    async render() { await this.refresh(); },

    async refresh() {
      Debts.show();
      const goals = await Goals.getAll(), grid = document.getElementById('goals-grid'), all = Goals.overview(goals), $ = id => document.getElementById(id);
      Fun.headline('goals');
      const acts = (g, have) => `<div class="goal-card-actions">
            <button class="btn btn-secondary" onclick="Views.Goals._openContribute(${g.id})">${Icon('plus')} Put in</button>
            <button class="btn btn-secondary" onclick="Views.Goals._openContribute(${g.id}, -1)"${have > 0 ? '' : ' disabled'}>${Icon('minus')} Take out</button>
            <button class="btn btn-ghost" onclick="Views.Goals._openGoalModal(${g.id})" aria-label="Edit ${Utils.esc(g.name)}">${Icon('pencil')}</button>
          </div>`, big = n => `<div class="goal-pct" style="font-size:min(2.25rem,${(15.5 / Utils.fmt(n).length).toFixed(2)}rem)">${n < 0 ? '−' : ''}${Utils.fmt(Math.abs(n))}</div>`;
      // Where the money is, and how much of it is for something.
      const account = g => {
        const { goals: own, free, total } = Goals.holds(g, goals), set = own.filter(x => x.currentAmount > 0), month = Goals.thisMonth(Goals.overview([g, ...own]));
        return `<div class="goal-card account" style="--cat:${Fun.tint(g.color)}">
          <div class="goal-words"><div class="goal-name">${Utils.esc(g.name)}</div>${big(total)}
            ${set.length ? `<div class="held" aria-hidden="true">${set.map(x => `<i style="flex:${x.currentAmount};background:${Fun.tint(x.color)}"></i>`).join('')}${free > 0 ? `<i style="flex:${free}"></i>` : ''}</div><ul class="held-list">${set.map(x => `<li><i style="background:${Fun.tint(x.color)}"></i><span>${Utils.esc(x.name)}</span><b>${Utils.fmt(x.currentAmount)}</b></li>`).join('')}<li><i></i><span>Free</span><b>${Utils.fmt(free)}</b></li></ul>` : ''}
            <div class="goal-when">${month ? `${month} this month` : 'Nothing moved this month'}</div></div>${acts(g, free)}</div>`;
      };
      // What is saved for, and how far along it is.
      const goal = g => {
        const aim = g.targetAmount > 0, { pct, remaining } = Goals.calcProgress(g), done = aim && remaining <= 0, have = g.currentAmount || 0, own = Goals.overview([g]), home = Goals.home(g, goals);
        return `<div class="goal-card${done ? ' done' : ''}" style="--cat:${Fun.tint(g.color)}">
          <div class="goal-words">
            <div class="goal-name">${Utils.esc(g.name)}</div>${big(have)}
            ${aim ? `<div class="goal-target">${done ? `Reached ${Utils.fmt(g.targetAmount)}` : `${Math.floor(pct)}% of ${Utils.fmt(g.targetAmount)}`}</div>` : ''}
            <div class="goal-when">${done ? 'You did it' : aim ? `${Utils.fmt(remaining)} to go. ${Goals.outlook(g)}` : Goals.thisMonth(own) ? `${Goals.thisMonth(own)} this month` : 'Nothing moved this month'}${home ? `<br>Kept in ${Utils.esc(home.name)}` : ''}</div>
          </div>
          ${done ? Fun.art('cup', 'goal-jar') : `<img class="goal-jar" src="${Budgets.jar(aim ? pct / 100 : have > 0 ? .5 : 0)}" alt="" width="310" height="360">`}${acts(g, have)}</div>`;
      };
      const accounts = goals.filter(g => !Goals.isGoal(g)), aims = goals.filter(g => Goals.isGoal(g)), sum = (l, f) => Math.round(l.reduce((s, g) => s + f(g), 0) * 100) / 100, saved = sum(aims, g => g.currentAmount || 0), priced = aims.filter(g => g.targetAmount > 0);
      const part = (title, note, list, add, empty, isGoal) => `<section class="savings-part"><header><div><h2>${title}</h2><p>${note}</p></div><button type="button" class="btn btn-secondary btn-sm" onclick="Views.Goals._openGoalModal(null, { goal: ${isGoal} })">${Icon('plus')} ${add}</button></header>${list.length ? `<div class="goals-grid">${list.join('')}</div>` : `<p class="savings-empty">${empty}</p>`}</section>`;
      grid.innerHTML = goals.length ? part('Accounts', accounts.length ? `${Utils.fmt(sum(accounts, g => Goals.holds(g, goals).total))} in ${accounts.length === 1 ? '1 account' : `${accounts.length} accounts`}` : 'Where your money is', accounts.map(account), 'Account', 'Add each place you keep money, such as a bank account or cash at home.', false)
        + part('Saving for', !aims.length ? 'Trips, a car, a rainy day' : priced.length === aims.length ? `${Utils.fmt(saved)} of ${Utils.fmt(sum(aims, g => g.targetAmount))}` : `${Utils.fmt(saved)} so far`, aims.map(goal), 'Goal', 'Add something you want, and see how much you have for it.', true)
        : `<div class="empty-state"><img class="empty-art jar" src="./art/jar-0.webp" alt="" width="310" height="360"><div class="empty-state-title">Start with what you have</div><div class="empty-state-text">Add each account or place you keep savings, with what is in it now. Then add what you are saving for.</div><button class="btn btn-primary" onclick="Views.Goals._openGoalModal()">${Icon('plus')} Add an account</button></div>`;
      const several = goals.length > 1;
      $('savings-moves-card').classList.toggle('hidden', !all.moves.length);
      $('savings-moves').innerHTML = `<ul>${all.moves.filter(m => !m.via || m.amount > 0).slice(0, 20).map(m => `<li><span>${[m.via ? `<b>${Utils.esc(m.via)} to ${Utils.esc(m.pot.name)}</b>` : several ? `<b>${Utils.esc(m.pot.name)}</b>` : '', Utils.fmtDate(m.date, 'short'), Utils.esc(m.note || '')].filter(Boolean).join(' · ')}</span><b class="${m.amount > 0 ? 'in' : ''}">${m.via ? '' : m.amount > 0 ? '+' : '−'}${Utils.fmt(Math.abs(m.amount))}</b></li>`).join('')}</ul>`;
      $('savings-chart-card').classList.toggle('hidden', all.days.length < 3);
      if (all.days.length >= 3) {
        // One point for each day from the first, so a quiet month takes its room.
        const at = new Map(all.days.map(d => [d.date, d.total])), days = [], values = [], to = Utils.today();
        for (let d = new Date(`${all.days[0].date}T12:00`), v = 0, n = 0; Utils.dateKey(d) <= to && n < 4000; d.setDate(d.getDate() + 1), n++) { const k = Utils.dateKey(d); v = at.get(k) ?? v; days.push(k); values.push(v); }
        if (values.length > 1) Viz.line('chart-savings', { key: 'savings', name: 'Saved in all', tone: 'in', labels: [], titles: days.map(d => Utils.fmtDate(d, 'short')), values, fmt: Utils.money, head: null, step: true });
      }
    },

    // From Home and the quick box, where no savings were chosen yet.
    async move(way, amount = '', note = '') {
      const list = (await Goals.getAll()).filter(g => way > 0 || g.currentAmount > 0);
      if (!list.length) { UI.toast(way > 0 ? 'Add your savings first' : 'There is nothing to take out yet', 'info'); return; }
      const last = list.map(g => ({ g, d: Goals.moves(g).at(-1)?.date || '' })).sort((a, b) => b.d.localeCompare(a.d))[0].g;
      await this._openContribute(last.id, way, amount, note);
    },

    // The form asks for an account or for a goal.
    async _kindOf(goal) {
      const $ = id => document.getElementById(id), id = State.editingGoalId, all = await Goals.getAll(), homes = all.filter(g => !Goals.isGoal(g) && g.id !== id), g = all.find(x => x.id === id);
      this._goal = goal;
      $('goal-is-account').classList.toggle('active-income', !goal); $('goal-is-account').setAttribute('aria-pressed', !goal);
      $('goal-is-goal').classList.toggle('active-income', goal); $('goal-is-goal').setAttribute('aria-pressed', goal);
      $('modal-goal-title').textContent = `${id ? 'Edit' : 'Add'} ${goal ? 'a goal' : 'an account'}`;
      $('goal-name-label').textContent = goal ? 'What are you saving for?' : 'Name of the account';
      $('goal-name').placeholder = goal ? 'e.g. Trip, New phone' : 'e.g. Bank savings, Cash at home';
      $('goal-more').classList.toggle('hidden', !goal); $('goal-aim').classList.toggle('hidden', !goal);
      $('goal-home-row').classList.toggle('hidden', !goal || !homes.length);
      const was = $('goal-home').value, home = g && Goals.home(g, all);
      $('goal-home').innerHTML = `<option value="">Somewhere else</option>${homes.map(h => `<option value="${h.id}" data-name="${Utils.esc(h.name)}">${Utils.esc(h.name)}, ${Utils.fmt(h.currentAmount || 0)} free</option>`).join('')}`;
      $('goal-home').value = this._homeSet ? was : home ? String(home.id) : !id && homes.length === 1 ? String(homes[0].id) : ''; this._homeSet = true;
      $('goal-names').innerHTML = id ? '' : (goal ? ['Emergency fund', 'Trip', 'Car', 'House', 'New phone'] : ['Bank savings', 'Cash at home', 'Retirement', 'Mobile money']).map(n => `<button type="button" class="name-chip">${n}</button>`).join('');
      this._homeSaid();
    },
    // What was saved for it already is in that account, so it is set aside there and not counted twice.
    _homeSaid() {
      const $ = id => document.getElementById(id), sel = $('goal-home'), inside = this._goal && sel.value && !State.editingGoalId, name = sel.selectedOptions[0]?.dataset.name;
      $('goal-current-label').textContent = inside ? 'Set aside from what is there' : this._goal ? 'Saved for it already' : State.editingGoalId ? 'Saved before you started here' : 'How much is in it?';
      $('goal-current-hint').textContent = inside ? `Money in ${name} that is for this.` : 'Money you had already. It does not come out of your income.';
      $('goal-home-hint').textContent = sel.value ? `Counted in the balance of ${name}.` : 'Kept apart from your accounts.';
    },

    _openGoalModal(id=null, start={}) {
      State.editingGoalId = id;
      this._homeSet = false;
      if (!id) this._kindOf(!!start.goal);
      document.getElementById('btn-goal-delete').classList.toggle('hidden', !id);
      document.getElementById('goal-name').value='';
      document.getElementById('goal-target').value='';
      document.getElementById('goal-current').value='';
      document.getElementById('goal-more').open = false;
      const chips = document.getElementById('goal-names');
      chips.onclick = e => { const b = e.target.closest('button'); if (b) { document.getElementById('goal-name').value = b.textContent; document.getElementById(this._goal ? 'goal-target' : 'goal-current').focus(); } };
      document.getElementById('goal-deadline').value='';
      document.getElementById('goal-monthly').value='';
      document.getElementById('goal-color').value='#5b9bd5';
      if (!id) Goals.getAll().then(all => { const c = ['#5b9bd5','#4caf7d','#f5a623','#b07cc6','#e0708a','#3fb5b5']; document.getElementById('goal-color').value = c[all.length % c.length]; });
      document.getElementById('goal-now').value = '';
      if (start.name) document.getElementById('goal-name').value = start.name;
      if (start.amount) document.getElementById(start.start ? 'goal-current' : 'goal-now').value = start.amount;
      if (id) {
        DB.get('goals', id).then(g => {
          if (!g) return;
          this._kindOf(Goals.isGoal(g));
          document.getElementById('goal-name').value = g.name;
          document.getElementById('goal-target').value = g.targetAmount || '';
          document.getElementById('goal-more').open = !!(g.deadline || g.monthlyContribution);
          document.getElementById('goal-current').value = Math.max(0, Goals.before(g)) || '';
          document.getElementById('goal-deadline').value = g.deadline||'';
          document.getElementById('goal-monthly').value = g.monthlyContribution||'';
          document.getElementById('goal-color').value = g.color||'#5b9bd5';
        });
      }
      UI.openModal('goal');
      if (!id) document.getElementById('goal-name').focus();
    },

    async save() {
      const name = document.getElementById('goal-name').value.trim();
      const goal = this._goal, target = goal ? parseFloat(document.getElementById('goal-target').value) || 0 : 0, all = await Goals.getAll(), home = goal ? all.find(g => String(g.id) === document.getElementById('goal-home').value) : null;
      if (!name) { UI.toast(goal ? 'Write what it is for, such as Trip' : 'Give it a name, such as Bank savings','warning'); document.getElementById('goal-name').focus(); return; }
      const data = {
        name, targetAmount: target, kind: goal ? 'goal' : 'account', inside: home ? { at: home.createdAt, name: home.name } : null,
        deadline: document.getElementById('goal-deadline').value||null,
        monthlyContribution: parseFloat(document.getElementById('goal-monthly').value)||0,
        color: document.getElementById('goal-color').value||'#5b9bd5',
      };
      const before = parseFloat(document.getElementById('goal-current').value) || 0, now = parseFloat(document.getElementById('goal-now').value) || 0;
      if (target < 0 || before < 0 || now < 0 || data.monthlyContribution < 0) { UI.toast('Amounts cannot be below zero','warning'); return; }
      const old = State.editingGoalId && await DB.get('goals', State.editingGoalId);
      const aside = home && !old ? before : 0;
      if (aside > (home?.currentAmount || 0)) { UI.toast(`There is ${Utils.fmt(home.currentAmount || 0)} free in ${home.name}`, 'warning'); return; }
      // The two parts are kept apart: what was there before, and the moves since.
      data.currentAmount = old && before === Math.max(0, Goals.before(old)) ? old.currentAmount || 0 : Math.max(0, Math.round((before - aside + Goals.moves(old || {}).reduce((s, m) => s + m.amount, 0)) * 100) / 100);
      data.completedAt = Goals._reached({ ...old, ...data, completedAt: old?.completedAt }, data.currentAmount);
      let id = State.editingGoalId;
      if (id) await Goals.update(id, data); else id = await Goals.add(data);
      if (aside) await Goals.transfer(home.id, id, aside);
      if (now) await Goals.addContribution(id, now);
      UI.closeModal('goal'); UI.toast(State.editingGoalId ? 'Saved' : `${name} added`,'success');
      await this._after();
    },

    // The page that is open shows the change.
    async _after() { await this.refresh(); if (Router.current === 'dashboard') await Views.Dashboard.refresh(); },

    async _openContribute(id, way = 1, amount = '', note = '') {
      State.contributeGoalId = id;
      const pick = document.getElementById('contribute-pot'), all = await Goals.getAll();
      document.getElementById('contribute-pick').classList.toggle('hidden', all.length < 2);
      pick.innerHTML = all.map(g => `<option value="${g.id}">${Utils.esc(g.name)}, ${Utils.fmt(g.currentAmount || 0)}</option>`).join('');
      pick.value = String(id);
      pick.onchange = () => { State.contributeGoalId = Number(pick.value); this._way(this._sign); };
      document.getElementById('contribute-amount').value = amount;
      document.getElementById('contribute-note').value = note;
      document.getElementById('contribute-other').value = '';
      document.getElementById('contribute-other').onchange = () => this._way(this._sign);
      await this._way(way);
      UI.openModal('contribute');
      document.getElementById('contribute-amount').focus();
    },

    async _way(way) {
      this._sign = way;
      const g = await Goals.get(State.contributeGoalId), $ = id => document.getElementById(id);
      if (!g) return;
      const have = g.currentAmount || 0, left = g.targetAmount > 0 ? Math.round((g.targetAmount - have) * 100) / 100 : 0, others = (await Goals.getAll()).filter(x => x.id !== g.id && (way < 0 || x.currentAmount > 0)), sel = $('contribute-other'), was = sel.value;
      sel.innerHTML = `<option value="">${way > 0 ? 'This month’s income' : 'This month’s money'}</option>${others.map(x => `<option value="${x.id}">${Utils.esc(x.name)}, ${Utils.fmt(x.currentAmount || 0)}</option>`).join('')}`;
      sel.value = others.some(x => String(x.id) === was) ? was : '';
      $('contribute-other-row').classList.toggle('hidden', !others.length); $('contribute-other-label').textContent = way > 0 ? 'Comes from' : 'Goes to';
      const other = others.find(x => String(x.id) === sel.value), most = way > 0 ? (other && left > other.currentAmount ? 0 : left) : have;
      $('contribute-title').textContent = `${g.name}, ${Utils.fmt(have)}`;
      $('contribute-pot-label').textContent = way > 0 ? 'Put it in' : 'Take it out of';
      $('contribute-in').classList.toggle('active-income', way > 0); $('contribute-in').setAttribute('aria-pressed', way > 0);
      $('contribute-out').classList.toggle('active-expense', way < 0); $('contribute-out').setAttribute('aria-pressed', way < 0);
      $('contribute-out').disabled = !(have > 0);
      if (way < 0 && !(have > 0)) return this._way(1);
      $('contribute-hint').textContent = other ? `It moves ${way > 0 ? `from ${other.name} to ${g.name}` : `from ${g.name} to ${other.name}`}. Your income stays as it is.` : way > 0 ? 'It comes out of this month’s income.' : 'It goes back to this month’s money. For something you bought, add the expense and choose what it was paid from.';
      $('btn-contribute-save').textContent = way > 0 ? 'Put in' : 'Take out';
      $('contribute-quick').innerHTML = [5, 10, 25, 50, 100].filter(v => v < most || (way > 0 && !(g.targetAmount > 0))).slice(0, 4).map(v => `<button type="button" data-v="${v}">${Utils.fmt(v).replace('.00','')}</button>`).join('') + (most > 0 ? `<button type="button" data-v="${most}">${way > 0 ? 'The rest' : 'All of it'}, ${Utils.fmt(most)}</button>` : '');
      $('contribute-quick').onclick = e => { const b = e.target.closest('button'); if (b) $('contribute-amount').value = b.dataset.v; };
      const moves = Goals.moves(g).map((m, i) => ({ ...m, i })).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i);
      $('contribute-past').innerHTML = moves.length ? `<div class="form-label">So far</div><ul>${moves.slice(0, 30).map(m => `<li><span>${Utils.fmtDate(m.date)}${m.via ? ` · ${m.amount > 0 ? 'from' : 'to'} ${Utils.esc(m.via)}` : ''}${m.note ? ` · ${Utils.esc(m.note)}` : ''}</span><b class="${m.amount > 0 ? 'in' : ''}">${m.amount > 0 ? '+' : '−'}${Utils.fmt(Math.abs(m.amount))}</b>${m.tx ? `<button type="button" class="btn-icon" data-tx="${m.tx}" aria-label="Open ${Utils.esc(m.note)}">${Icon('pencil')}</button>` : `<button type="button" class="btn-icon" data-i="${m.i}" aria-label="Remove ${Utils.fmt(Math.abs(m.amount))} of ${Utils.fmtDate(m.date)}">${Icon('x')}</button>`}</li>`).join('')}</ul>` : '';
      $('contribute-past').onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tx) { UI.closeModal('contribute'); Views.Transactions.openEdit(Number(b.dataset.tx)); return; }
        const done = await Goals.dropContribution(g.id, Number(b.dataset.i));
        this._undo('Taken off the list', done?.undo); await this._way(this._sign); await this._after();
      };
    },

    // Each Undo takes back its own change only, whatever came after it.
    _undo(words, undo, type = 'info', ms = 5000) {
      if (undo) UI.toast(words, type, ms, async () => { await undo(); await this._after(); if (State.contributeGoalId) await this._way(this._sign); });
    },

    async saveContribution() {
      const amt = parseFloat(document.getElementById('contribute-amount').value), id = State.contributeGoalId, before = await Goals.get(id);
      if (!amt || amt <= 0) { UI.toast('Enter a valid amount','warning'); return; }
      if (this._sign < 0 && amt > (before?.currentAmount || 0)) { UI.toast(`There is ${Utils.fmt(before?.currentAmount || 0)} in it`, 'warning'); return; }
      const other = Number(document.getElementById('contribute-other').value), source = other && await Goals.get(other), note = document.getElementById('contribute-note').value;
      if (source && this._sign > 0 && amt > (source.currentAmount || 0)) { UI.toast(`There is ${Utils.fmt(source.currentAmount || 0)} free in ${source.name}`, 'warning'); return; }
      const done = source ? await (this._sign > 0 ? Goals.transfer(other, id, amt, note) : Goals.transfer(id, other, amt, note)) : await Goals.addContribution(id, amt * this._sign, note), was = before || {}, g = await Goals.get(id), full = g && g.targetAmount > 0 && this._sign > 0 && g.currentAmount >= g.targetAmount && !(was.currentAmount >= was.targetAmount);
      UI.closeModal('contribute');
      this._undo(full ? `${g.name} is full. You did it!` : `${Utils.fmt(amt)} ${this._sign > 0 ? 'put in' : 'taken out of'} ${g?.name || 'savings'}. ${Utils.fmt(g?.currentAmount || 0)} in it now`, done?.undo, 'success', full ? 7000 : 5000);
      if (full) { Fun.rain(); Rank.chime(3); } else if (this._sign > 0) Fun.flip();
      await this._after();
    },
  },

  // ── RULES ──────────────────────────────────────────────────────
  Rules: {
    async render() { await this.refresh(); },

    async refresh() {
      const rules = await Rules.getAll();
      const list  = document.getElementById('rules-list');
      Fun.headline('rules');
      if (!rules.length) {
        list.innerHTML = `<div class="empty-state" style="padding:40px">${Fun.art('wand', 'empty-art')}<div class="empty-state-title">No rules</div><div class="empty-state-text">Add rules to auto-categorize transactions.</div></div>`;
        return;
      }
      const groups = new Map(); rules.forEach(r => { const k = r.categoryId; groups.set(k, [...(groups.get(k) || []), r]); });
      list.innerHTML = [...groups].sort((a, b) => b[1].length - a[1].length).map(([id, own]) => { const cat = State.getCat(id); return `<section class="rule-group" style="--cat:${Fun.tint(cat.color)}">
        <h3><span class="cat-emoji" aria-hidden="true">${Utils.esc(cat.icon)}</span>${Utils.esc(cat.name)}</h3>
        ${own.map(r => `<div class="rule-row ${r.isActive?'':'inactive'}">
          <button type="button" class="rule-pattern" onclick="Views.Rules._openEdit(${r.id})" aria-label="Edit the rule for ${Utils.esc(r.merchantPattern)}">${Utils.esc(r.merchantPattern)}</button>
          <label class="toggle-switch" title="${r.isActive?'Active':'Inactive'}">
            <input type="checkbox" ${r.isActive?'checked':''} aria-label="Use the rule for ${Utils.esc(r.merchantPattern)}" onchange="Rules.toggle(${r.id}).then(()=>Views.Rules.refresh())">
            <span class="toggle-slider"></span>
          </label>
        </div>`).join('')}</section>`; }).join('');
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
    _step: 1, _file: null, _map: null, _plus: undefined, _entries: [], _shown: 60,

    render() {
      this._bindDropZone();
      this._bindExports();
      this._checkStorage();
    },

    _bindDropZone() {
      const zone  = document.getElementById('csv-drop-zone');
      const input = document.getElementById('csv-file-input');
      zone.onclick  = () => input.click();
      input.onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) this._handleFile(f); };
      zone.ondragover  = e => { e.preventDefault(); zone.classList.add('dragover'); };
      zone.ondragleave = ()  => zone.classList.remove('dragover');
      zone.ondrop = e => { e.preventDefault(); zone.classList.remove('dragover'); e.dataTransfer.files[0] && this._handleFile(e.dataTransfer.files[0]); };
    },

    async _handleFile(file) {
      const bytes = new Uint8Array(await file.arrayBuffer()), start = String.fromCharCode(...bytes.slice(0, 4));
      if (/^%PDF|^PK/.test(start)) { UI.toast(`That is ${start[0] === '%' ? 'a PDF' : 'a spreadsheet'}. On your bank's site, choose CSV when you download`, 'warning', 7000); return; }
      let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
      this._file = Statement.parse(text); this._plus = undefined;
      document.getElementById('csv-filename-label').textContent = file.name;
      if (!this._file.rows.length) { UI.toast('There are no entries in that file', 'warning'); return; }
      const m = this._map = Statement.detect(this._file);
      this._renderMapping();
      if (m.date >= 0 && m.vendor >= 0 && (m.amount >= 0 || m.debit >= 0)) await this._review();
      else this._goStep(2);
    },

    _renderMapping() {
      const { headers, rows } = this._file, like = i => rows.slice(0, 20).map(r => r[i]).find(Boolean);
      const field = (key, label) => `<label class="csv-field"><span>${label}</span>
        <select class="filter-select" data-field="${key}"><option value="-1">None</option>${headers.map((h, i) => `<option value="${i}" ${this._map[key] === i ? 'selected' : ''}>${Utils.esc(h || `Column ${i + 1}`)}${like(i) ? ` (${Utils.esc(like(i).slice(0, 24))})` : ''}</option>`).join('')}</select></label>`;
      document.getElementById('column-mapping-body').innerHTML = [['date', 'Date'], ['vendor', 'Where'], ['amount', 'Amount']].map(f => field(...f)).join('')
        + `<p class="csv-note">If money out and money in have a column each, choose them here instead of Amount.</p>` + [['debit', 'Money out'], ['credit', 'Money in'], ['type', 'In or out'], ['category', 'Category']].map(f => field(...f)).join('');
    },

    async _preview() {
      document.querySelectorAll('#column-mapping-body select[data-field]').forEach(sel => { this._map[sel.dataset.field] = Number(sel.value); });
      const m = this._map, two = m.debit >= 0 && m.credit >= 0;
      if (m.date < 0 || (m.amount < 0 && !two)) { UI.toast('Choose the date and the amount', 'warning'); return; }
      if (m.amount >= 0) m.debit = m.credit = -1;
      this._plus = undefined;
      await this._review();
    },

    async _review() {
      const all = await Transactions.getAll(), got = Statement.read(this._file, this._map, this._plus);
      this._entries = Statement.match(got.entries, all); this._means = got.plus; this._shown = 60;
      CSVImport.sort(this._entries, all);
      this._entries.forEach(e => { e.on = !e.skip; });
      this._renderReview(); this._goStep(3);
    },

    _renderReview() {
      const fresh = this._entries.filter(e => !e.skip).sort((a, b) => b.date.localeCompare(a.date)), left = this._entries.filter(e => e.skip && e.skip !== 'unread'), lost = this._entries.length - fresh.length - left.length;
      const why = { here: 'Already here', moved: 'Payment to a card, or a transfer' };
      const row = e => { const i = this._entries.indexOf(e), cat = State.getCat(e.categoryId); return `<li class="csv-row${e.on ? '' : ' off'}" data-i="${i}">
        <input type="checkbox" ${e.on ? 'checked' : ''} aria-label="Bring in ${Utils.esc(e.vendor || 'this entry')}">
        <div class="csv-what"><b>${Utils.esc(e.vendor || 'No name')}</b><span>${Utils.fmtDate(e.date)}${e.refund ? ' · Refund' : ''}${e.skip ? ` · ${why[e.skip] || `Looks like your ${Utils.esc(e.same.vendor || 'entry')} of ${Utils.fmtDate(e.same.date)}`}` : ''}</span></div>
        <div class="csv-sum"><b class="${e.type === 'income' || e.refund ? 'in' : ''}">${e.type === 'income' || e.refund ? '+' : '−'}${Utils.fmt(e.amount)}</b>
        <select aria-label="Category for ${Utils.esc(e.vendor || 'this entry')}">${State.categories.map(c => `<option value="${c.id}" ${c.id === cat.id ? 'selected' : ''}>${Utils.esc(c.icon)} ${Utils.esc(c.name)}</option>`).join('')}</select></div></li>`; };
      const list = document.getElementById('csv-list');
      list.innerHTML = (fresh.length ? `<ul class="csv-list">${fresh.slice(0, this._shown).map(row).join('')}</ul>` : `<p class="csv-note">Nothing new here. Everything in this file is in PennyWise+ already, or is listed below.</p>`)
        + (fresh.length > this._shown ? `<button class="btn btn-secondary btn-sm" id="csv-more">Show ${Math.min(60, fresh.length - this._shown)} more of ${fresh.length - this._shown}</button>` : '')
        + (left.length ? `<details class="csv-left" ${this._leftOpen ? 'open' : ''}><summary>Left out (${left.length})</summary><p class="csv-note">Tick any that should come in after all.</p><ul class="csv-list">${left.slice(0, 200).map(row).join('')}</ul></details>` : '')
        + (lost ? `<p class="csv-note">${lost} line${lost === 1 ? '' : 's'} had no date or amount and ${lost === 1 ? 'was' : 'were'} passed over.</p>` : '');
      const way = document.getElementById('csv-way'); way.classList.toggle('hidden', !this._means); way.querySelector('select').value = this._means || 'in';
      way.querySelector('select').onchange = e => { this._plus = e.target.value; this._review(); };
      const more = document.getElementById('csv-more'); if (more) more.onclick = () => { this._shown += 60; this._renderReview(); };
      const det = list.querySelector('details'); if (det) det.ontoggle = () => { this._leftOpen = det.open; };
      list.onchange = ev => {
        const e = this._entries[Number(ev.target.closest('.csv-row').dataset.i)];
        if (ev.target.type === 'checkbox') { e.on = ev.target.checked; ev.target.closest('.csv-row').classList.toggle('off', !e.on); }
        else {
          // The same shop goes the same way, unless one was already set by hand.
          const id = Number(ev.target.value); e.categoryId = id; e.catBy = 'you'; e.hand = true;
          const same = this._entries.filter(x => x !== e && x.vendor === e.vendor && x.type === e.type && !x.hand);
          same.forEach(x => { x.categoryId = id; x.catBy = 'you'; const sel = list.querySelector(`[data-i="${this._entries.indexOf(x)}"] select`); if (sel) sel.value = id; });
          if (same.length) UI.toast(`All ${same.length + 1} from ${e.vendor} moved to ${State.getCat(id).name}`, 'info');
        }
        this._tally();
      };
      this._tally();
    },

    _tally() {
      const on = this._entries.filter(e => e.on), sum = test => on.filter(test).reduce((s, e) => s + e.amount, 0), out = sum(e => e.type === 'expense' && !e.refund), back = sum(e => e.refund), into = sum(e => e.type === 'income');
      document.getElementById('csv-preview-stats').textContent = [out && `${Utils.fmt(out)} out`, back && `${Utils.fmt(back)} back`, into && `${Utils.fmt(into)} in`].filter(Boolean).join(' · ');
      const go = document.getElementById('btn-csv-import'); go.disabled = !on.length;
      go.textContent = on.length ? `Add ${on.length} ${on.length === 1 ? 'entry' : 'entries'}` : 'Nothing to add';
    },

    async _import() {
      const on = this._entries.filter(e => e.on), go = document.getElementById('btn-csv-import');
      if (!on.length || go.disabled) return;
      go.disabled = true;
      let keys; try { keys = await CSVImport.save(on); } catch { UI.toast('Could not save them. Nothing was added', 'error'); go.disabled = false; return; }
      const n = keys.length, dates = on.map(e => e.date).sort();
      document.getElementById('csv-result-title').textContent = `${n} ${n === 1 ? 'entry' : 'entries'} added`;
      document.getElementById('csv-result-body').textContent = dates[0] === dates[n - 1] ? `From ${Utils.fmtDate(dates[0])}.` : `From ${Utils.fmtDate(dates[0])} to ${Utils.fmtDate(dates[n - 1])}. Bring in the next file any time: what is here already is left out.`;
      const undo = document.getElementById('btn-csv-undo'); undo.classList.remove('hidden');
      undo.onclick = async () => { undo.classList.add('hidden'); for (const k of keys) await DB.delete('transactions', k); UI.toast(`Import undone, ${n} ${n === 1 ? 'entry' : 'entries'} taken out`, 'info'); await this._review(); };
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
      const top = document.getElementById('wizard-steps');
      if (top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
    },

    _bindExports() {
      document.getElementById('export-json').onclick  = () => App.exportJSON();
      document.getElementById('export-csv').onclick   = () => App.exportCSV();
      document.getElementById('from-finance').onclick = () => FromFinance.start();
      FromFinance.offer();
      Devices.tell();
      document.getElementById('devices-send').onclick = () => Devices.open();
      document.getElementById('devices-take').onclick = () => document.getElementById('devices-file').click();
      document.getElementById('restore-json').onclick = () => document.getElementById('restore-file-input').click();
      document.getElementById('restore-file-input').onchange = e => e.target.files[0] && App.importJSON(e.target.files[0]);
      document.getElementById('btn-clear-all').onclick = async () => {
        const ok = await UI.confirm('This will permanently erase ALL transactions, budgets, goals, and settings. Export a backup first!\n\nType DELETE to confirm.','Delete all data');
        if (!ok) return;
        const stores = ['transactions','categories','budgets','goals','rules','settings'];
        await Past.quiet(async () => { for (const s of stores) await DB.clear(s); await Devices.forget(); await Categories.init(); await Rules.init(); });
        await Past.forget();   // erased means erased
        await State.load();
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
    async render() {
      const sel = document.getElementById('report-month');
      sel.innerHTML='';
      const now = new Date();
      for(let i=0;i<24;i++){
        const d=new Date(now.getFullYear(),now.getMonth()-i,1);
        const o=document.createElement('option');
        o.value=`${d.getFullYear()}-${d.getMonth()+1}`;
        o.textContent=d.toLocaleDateString('en-US',{month:'long',year:'numeric'});
        sel.appendChild(o);
      }
      // In the first days of a month there is more to read in the one that just ended.
      const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      sel.selectedIndex = now.getDate() <= 4 && (await Transactions.getByYearMonth(last.getMonth() + 1, last.getFullYear())).length ? 1 : 0;
      sel.onchange = () => { Fun.headline('reports'); this.generate(); };
      document.getElementById('report-period').onchange = () => this.generate();
      Fun.headline('reports');
      const type = document.getElementById('report-type'), show = (id, on) => { document.getElementById(id).style.display = on ? (id === 'report-custom-range' ? 'flex' : '') : 'none'; };
      type.onchange = () => {
        show('report-month-selector', type.value === 'monthly');
        show('report-custom-range', type.value === 'custom');
        show('report-period-selector', !['monthly', 'custom'].includes(type.value));
        this.periods = this.periodsFor(type.value);
        document.getElementById('report-period').innerHTML = this.periods.map((p, i) => `<option value="${i}">${Utils.esc(p.label)}</option>`).join('');
        // Dates of one's own are picked first. Everything else is made right away.
        document.getElementById('btn-generate-report').classList.toggle('hidden', type.value !== 'custom');
        if (type.value !== 'custom') this.generate();
      };
      type.onchange();
    },

    /** Weeks, quarters, half years or years, the newest first. */
    periodsFor(type) {
      if (type === 'weekly') return Array.from({ length: 26 }, (_, i) => {
        const { start, end } = Utils.weekBounds(-i), span = `${Utils.fmtDate(start, 'short')} to ${Utils.fmtDate(end, 'short')}`;
        return { start, end, label: i === 0 ? `This week, ${span}` : i === 1 ? `Last week, ${span}` : span };
      });
      const long = { quarterly: 3, half: 6, annual: 12 }[type];
      if (!long) return [];
      const now = new Date(), first = Math.floor(now.getMonth() / long) * long;
      return Array.from({ length: { 3: 8, 6: 6, 12: 5 }[long] }, (_, i) => {
        const from = new Date(now.getFullYear(), first - i * long, 1), to = new Date(from.getFullYear(), from.getMonth() + long, 0);
        const name = d => d.toLocaleDateString('en-US', { month: 'long' });
        return { start: Utils._toIso(from), end: Utils._toIso(to), months: long, label: long === 12 ? `${from.getFullYear()}` : `${name(from)} to ${name(to)} ${from.getFullYear()}` };
      });
    },

    /** What to hold it against. One still going on is compared with as many days of the one before. */
    periodBefore({ start, end, months }) {
      const at = d => new Date(d + 'T00:00:00'), day = 864e5, a = at(start), open = end > Utils.today();
      const last = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1), length = Math.round((at(end) - a) / day) + 1;
      const from = months ? new Date(a.getFullYear(), a.getMonth() - months, 1) : new Date(a.getFullYear(), a.getMonth(), a.getDate() - length);
      const gone = Math.round((at(Utils.today()) - a) / day), upTo = new Date(from.getFullYear(), from.getMonth(), from.getDate() + gone);
      return { start: Utils._toIso(from), end: Utils._toIso(open && upTo < last ? upTo : last), open };
    },

    async generate() {
      const turn = this._turn = (this._turn || 0) + 1;
      const type = document.getElementById('report-type').value;
      let m,y,startDate,endDate,title,period;
      if (type==='custom') {
        startDate = document.getElementById('report-date-from').value;
        endDate   = document.getElementById('report-date-to').value;
        if (!startDate||!endDate){UI.toast('Select a date range','warning');return;}
        title = `${Utils.fmtDate(startDate)} — ${Utils.fmtDate(endDate)}`;
        if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
        title = `${Utils.fmtDate(startDate)} — ${Utils.fmtDate(endDate)}`;
        period = { start: startDate, end: endDate };
      } else if (type === 'monthly') {
        [y, m] = document.getElementById('report-month').value.split('-').map(Number);
        title = Utils.monthLabel(m,y);
        const mm = String(m).padStart(2, '0');
        period = { start: `${y}-${mm}-01`, end: `${y}-${mm}-${Utils.daysInMonth(m, y)}`, months: 1 };
      } else {
        period = this.periods[Number(document.getElementById('report-period').value)];
        title = period.label;
      }
      startDate = period.start; endDate = period.end;
      const was = this.periodBefore(period), earlier = await Transactions.getByDateRange(was.start, was.end);
      const before = earlier.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      document.getElementById('btn-print-report').classList.remove('hidden');

      const txs   = await Transactions.getByDateRange(startDate,endDate);
      const exp   = txs.filter(t=>t.type==='expense');
      const inc   = txs.filter(t=>t.type==='income');
      const rawExp = exp.reduce((s,t)=>s+t.amount,0), totalExp = Math.max(0, rawExp);
      const totalInc = inc.reduce((s,t)=>s+t.amount,0);
      const net   = totalInc - rawExp;
      const rate  = totalInc>0?(net/totalInc*100):0;

      const catMap={};
      exp.forEach(t=>{ catMap[t.categoryId]=(catMap[t.categoryId]||0)+t.amount; });
      const catBreakdown = Object.entries(catMap)
        .map(([id,amt])=>({ cat:State.getCat(Number(id)), amount:amt })).filter(c => c.amount > 0)
        .sort((a,b)=>b.amount-a.amount);

      const vendorMap={};
      exp.forEach(t=>{ if(t.vendor)vendorMap[t.vendor]=(vendorMap[t.vendor]||0)+t.amount; });
      const topVendors = Object.entries(vendorMap).map(([v,a])=>({v,a})).filter(x => x.a > 0).sort((a,b)=>b.a-a.a).slice(0,10);
      const topTx = exp.filter(t => t.amount > 0).sort((a,b)=>b.amount-a.amount).slice(0,5);

      // Longer reports say how each month went. Months without a record are left out, since nothing is known about them.
      const byMonth = {};
      if (type !== 'monthly') txs.forEach(t => { const row = byMonth[t.date.slice(0, 7)] ??= { inc: 0, exp: 0 }; if (t.type === 'income') row.inc += t.amount; if (t.type === 'expense') row.exp += t.amount; });
      // Amounts are shown without a sign elsewhere, but more going out than coming in must not look like money kept.
      const signed = v => (v < -0.004 ? '−' : '') + Utils.fmt(Math.abs(v));
      const whole = v => (Math.round(v) < 0 ? '−' : '') + Utils.fmt(Math.abs(Math.round(v))).replace(/[.,]00(?=\D*$)/, '');   // five columns have to fit a phone
      const pots = await Goals.getAll(), putIn = (from, to, list) => Math.round((Goals.fromIncome(pots, from, to) - Goals.paidSum(list)) * 100) / 100, put = putIn(startDate, endDate, txs), moved = Goals.overview(pots).moves.filter(x => !x.via && x.date >= startDate && x.date <= endDate), movedIn = moved.reduce((s, x) => s + Math.max(0, x.amount), 0), movedOut = moved.reduce((s, x) => s + Math.max(0, -x.amount), 0);
      if (type !== 'monthly') moved.forEach(x => { byMonth[x.date.slice(0, 7)] ??= { inc: 0, exp: 0 }; });
      const months = Object.keys(byMonth).sort(), oneYear = months[0]?.slice(0, 4) === months[months.length - 1]?.slice(0, 4), change = totalExp - before;
      const versus = !earlier.length ? '' : Math.abs(change) < 0.005 ? 'The same as before' : `${Utils.fmt(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than ${was.open ? 'by this point last time' : 'the time before'}`;

      const won = Challenges.between(startDate, endDate), quiet = await Challenges.quietDays(startDate, endDate);
      // What moved in and out of savings. It is neither income nor spending, so it has its own numbers.
      if (turn !== this._turn) return;   // another period was picked meanwhile
      const preview = document.getElementById('report-preview');
      preview.innerHTML = `<div class="report-doc" id="report-doc">
        <div class="report-doc-header">
          <div><div class="report-doc-title">PennyWise+ Report</div><div style="color:var(--text-muted);font-size:var(--text-sm)">${Utils.esc(title)}</div></div>
          <div style="text-align:right;font-size:var(--text-xs);color:var(--text-muted)">Generated ${new Date().toLocaleDateString()}</div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Summary</div>
          <div class="report-stat-row">
            <div class="report-stat"><span class="report-stat-label">Income</span><span class="report-stat-value" style="color:var(--income)">${Utils.fmt(totalInc)}</span></div>
            <div class="report-stat"><span class="report-stat-label">Spent</span><span class="report-stat-value" style="color:var(--expense)">${Utils.fmt(totalExp)}</span>${versus ? `<span class="report-stat-label">${versus}</span>` : ''}</div>
            <div class="report-stat"><span class="report-stat-label">${put < 0 ? 'From savings' : 'To savings'}</span><span class="report-stat-value">${Utils.fmt(Math.abs(put))}</span></div>
            <div class="report-stat"><span class="report-stat-label">Left</span><span class="report-stat-value" style="color:${net-put>-0.005?'var(--income)':'var(--expense)'}">${signed(net - put)}</span></div>
            <div class="report-stat"><span class="report-stat-label">Share kept</span><span class="report-stat-value">${totalInc > 0 ? `${rate.toFixed(1)}%` : '—'}</span></div>
            <div class="report-stat"><span class="report-stat-label">Entries</span><span class="report-stat-value">${txs.length}</span></div>
            ${movedIn && movedOut ? `<div class="report-stat"><span class="report-stat-label">Put into savings</span><span class="report-stat-value">${Utils.fmt(movedIn)}</span></div>` : ''}
            ${movedIn && movedOut ? `<div class="report-stat"><span class="report-stat-label">Taken out of savings</span><span class="report-stat-value">${Utils.fmt(movedOut)}</span></div>` : ''}
            ${quiet ? `<div class="report-stat"><span class="report-stat-label">Days with nothing spent</span><span class="report-stat-value">${quiet}</span></div>` : ''}
          </div>
        </div>

        ${months.length > 1 ? `<div class="report-section">
          <div class="report-section-title">Month by month</div>
          <table class="data-table by-month" style="font-size:var(--text-sm)">
            <thead><tr><th>Month</th><th>Income</th><th>Spent</th>${put || moved.length ? '<th>Savings</th>' : ''}<th>Left</th></tr></thead>
            <tbody>${months.map(k => { const [yy, mm] = k.split('-').map(Number), r = byMonth[k], away = putIn(k + '-01', k + '-31', txs.filter(t => t.date.startsWith(k))); return `<tr><td>${new Date(yy, mm - 1, 1).toLocaleDateString('en-US', oneYear ? { month: 'short' } : { month: 'short', year: '2-digit' })}</td><td style="font-family:var(--font-mono)">${whole(r.inc)}</td><td style="font-family:var(--font-mono)">${whole(r.exp)}</td>${put || moved.length ? `<td style="font-family:var(--font-mono)">${whole(away)}</td>` : ''}<td style="font-family:var(--font-mono)">${whole(r.inc - r.exp - away)}</td></tr>`; }).join('')}</tbody>
          </table>
        </div>` : ''}

        <div class="report-section">
          <div class="report-section-title">Where it went</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Category</th><th>Amount</th><th>Share</th></tr></thead>
            <tbody>${catBreakdown.map(({cat,amount})=>`<tr><td>${Utils.esc(cat.icon)} ${Utils.esc(cat.name)}</td><td style="font-family:var(--font-mono)">${Utils.fmt(amount)}</td><td>${totalExp>0?(amount/totalExp*100).toFixed(1):0}%</td></tr>`).join('')}</tbody>
          </table>
        </div>

        ${topVendors.length?`<div class="report-section">
          <div class="report-section-title">Where most went</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Name</th><th>Amount</th></tr></thead>
            <tbody>${topVendors.map(({v,a})=>`<tr><td>${Utils.esc(v)}</td><td style="font-family:var(--font-mono)">${Utils.fmt(a)}</td></tr>`).join('')}</tbody>
          </table>
        </div>`:''}

        ${won.length ? `<div class="report-section">
          <div class="report-section-title">Challenges Finished</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Challenge</th><th>Finished</th></tr></thead>
            <tbody>${won.map(({ run, idea }) => `<tr><td>${Utils.esc(idea.title)}</td><td>${Utils.fmtDate(run.done, 'short')}</td></tr>`).join('')}</tbody>
          </table>
        </div>` : ''}

        ${topTx.length?`<div class="report-section">
          <div class="report-section-title">Biggest buys</div>
          <table class="data-table" style="font-size:var(--text-sm)">
            <thead><tr><th>Date</th><th>Name</th><th>Category</th><th>Amount</th></tr></thead>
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

      const gp = Rank.prefs();
      const en = document.getElementById('settings-gamify-enabled');
      const goal = document.getElementById('settings-gamify-goal');
      const snd = document.getElementById('settings-gamify-sound');
      const hap = document.getElementById('settings-gamify-haptics');
      en.checked = gp.enabled !== false; snd.checked = gp.sound !== false; hap.checked = gp.haptics !== false;
      const coins = document.getElementById('settings-gamify-coins');
      coins.checked = gp.coins !== false;
      coins.onchange = async () => { await Rank.savePrefs({ coins: coins.checked }); if (coins.checked) Fun.flip(); };
      goal.value = String(gp.weeklyGoal || 3);
      [goal, snd, hap].forEach(x => { x.disabled = !en.checked; });
      en.onchange = () => Rank.setEnabled(en.checked);
      goal.onchange = async () => { await Rank.savePrefs({ weeklyGoal: Number(goal.value) }); await Rank.check({ quiet: true }); UI.toast('Weekly goal saved','success'); };
      snd.onchange = async () => { await Rank.savePrefs({ sound: snd.checked }); if (snd.checked) Rank.chime(2); };
      hap.onchange = async () => { await Rank.savePrefs({ haptics: hap.checked }); if (hap.checked) Rank.buzz(); };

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
            <button class="btn-icon btn-sm" onclick="Views.Settings._editCat(${c.id})" aria-label="Edit">${Icon('pencil')}</button>
            <button class="btn-icon btn-sm" style="color:var(--danger)" onclick="Views.Settings._deleteCat(${c.id})" aria-label="Delete">${Icon('trash-2')}</button>`:''}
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

// ── CHALLENGES ───────────────────────────────────────────────────────
Views.Challenges = {
  async render() {
    const { runs } = Challenges.data(), f = await Challenges.facts(), xp = Rank.enabled();
    const going = Challenge.open(runs).map(r => Challenge.state(r, f)).filter(Boolean), past = Challenge.finished(runs), free = Challenge.choices(runs, f, State.categories);
    const groups = Challenge.GROUPS.filter(g => free.some(i => i.group === g)), group = groups.includes(Challenges.group) ? Challenges.group : '', full = going.length >= Challenge.MOST;
    const shown = group ? free.filter(i => i.group === group) : Challenge.picked(runs, f, State.categories);
    const ready = going.filter(s => s.ready).length, waiting = going.filter(s => !s.byEntries && !s.card && !s.today && !s.ready).length;
    document.getElementById('line-challenges').textContent = ready ? `${ready === 1 ? 'One is' : `${ready} are`} finished. Collect ${ready === 1 ? 'it' : 'them'}` : waiting ? `${waiting} to tick today` : going.length ? 'All ticked for today' : past.length ? `${past.length} finished so far` : 'Pick something fun';
    const body = document.getElementById('challenges-body'), at = document.activeElement?.closest?.('#challenges-body [data-ch]'), back = at && ['ch', 'id', 'square', 'group', 'key'].map(k => at.dataset[k] === undefined ? '' : `[data-${k}="${at.dataset[k]}"]`).join('');
    body.innerHTML = `
      <section class="card">${Challenges.moveRow()}</section>
      ${going.length ? `<div class="ch-grid going">${going.map(s => Challenges.card(s, f)).join('')}</div>` : ''}
      <section class="card">
        <div class="card-header"><h2 class="card-title">${going.length ? 'Take on another' : 'Take one on'}</h2><button class="btn btn-secondary btn-sm" data-ch="surprise">${Icon('sparkles')} Surprise me</button></div>
        ${full ? `<p class="muted ch-note">You have ${Challenge.MOST} going. Finish or drop one to start another.</p>` : ''}
        <div class="ch-kinds" role="group" aria-label="Kind">${['', ...groups].map(g => `<button data-ch="group" data-group="${g}" aria-pressed="${g === group}">${g || 'Picked for today'}</button>`).join('')}</div>
        <div class="ch-grid">${shown.map(i => { const n = past.filter(r => r.key === i.key).length; return `<button class="ch-idea" data-ch="about" data-key="${i.key}"><span class="stat-icon">${Icon(i.icon)}</span><span><b>${Utils.esc(i.title)}</b><small>${Challenges.text(i.text, i)}</small><small class="ch-meta">${Challenge.lengthOf(i)}${xp ? ` · ${Challenge.worth(i)} XP` : ''}${n ? ` · Finished ${n === 1 ? 'once' : `${n} times`}` : ''}</small></span></button>`; }).join('')}</div>
      </section>
      ${past.length ? `<section class="card"><div class="card-header"><h2 class="card-title">Finished</h2><span class="muted">${past.length}</span></div><div class="rw-quests">${past.slice(0, 30).map(r => { const i = Challenge.ideaOf(r.key); return `<div class="quest done"><span class="quest-icon">${Icon(i?.icon || 'flag')}</span><span class="quest-body"><b>${Utils.esc(i?.title || 'A challenge')}</b><small>${Utils.fmtDate(r.done)}</small></span><span></span></div>`; }).join('')}</div></section>` : ''}
      ${xp ? `<p class="muted ch-note">Three finished challenges a week earn XP, and one money move a day. More are just for fun.</p>` : ''}`;
    if (back) body.querySelector(back)?.focus({ preventScroll: true });
  },
};

// ── REWARDS ─────────────────────────────────────────────────────────
Views.Rewards = {
  async render() {
    const on = Rank.enabled();
    document.getElementById('rewards-off').classList.toggle('hidden', on);
    const body = document.getElementById('rewards-body');
    if (!on) { body.innerHTML = ''; return; }
    const d = Rank.data || await Rank.refresh();
    const s = d.daily, w = d.weekly;
    const earned = d.badges.filter(b => b.tier > 0).length;
    const titleId = Rank.prefs().title || '';
    const unlocked = d.titles.filter(t => t.unlocked);
    const n = v => Number(v).toLocaleString('en-US');

    body.innerHTML = `
      <section class="card rw-hero">
        <div class="rw-dial">${Art.spinner(d.rank.name)}</div>
        <div class="rw-id">
          <div class="rw-kicker">Level ${d.level}</div>
          <h2 class="rw-rank">${Utils.esc(d.rank.name)}</h2>
          <p class="rw-blurb">${Utils.esc(d.rank.blurb)}</p>
          <div class="xp-bar xp-bar-lg"><i style="width:${Math.round(d.pct * 100)}%"></i></div>
          <div class="rw-xp"><span><b>${n(d.xp)}</b> XP</span><span>${d.level >= 99 ? 'Top level' : `${n(d.span - d.into)} XP to level ${d.level + 1}`}</span></div>
          <label class="rw-title">Title
            <select class="filter-select" id="rw-title-select" onchange="Rank.setTitle(this.value)">
              <option value="">None</option>
              ${unlocked.map(t => `<option value="${t.id}"${t.id === titleId ? ' selected' : ''}>${Utils.esc(t.name)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="rw-stats">
          <div class="rw-stat"><span>${Rank.flame(d.flame.id)} Day streak</span><b>${s.current}</b><small>Best ${s.longest}${s.bank ? ` · ${s.bank} freeze${s.bank > 1 ? 's' : ''} saved` : ''}</small></div>
          <div class="rw-stat"><span>${Icon('calendar-days')} This week</span><b>${w.thisWeek}<em>/${w.goal}</em></b><small>${w.current ? `${w.current} week${w.current > 1 ? 's' : ''} in a row` : 'days with bookkeeping'}</small></div>
          <div class="rw-stat"><span>${Icon('award')} Awards</span><b>${earned}<em>/${d.badges.length}</em></b><small>${(n => `${n} ${n === 1 ? 'tier' : 'tiers'} earned`)(d.badges.reduce((a, b) => a + b.tier, 0))}</small></div>
        </div>
        ${Rank.nextUpHTML(d)}
      </section>

      <div class="rw-grid">
        <section class="card">
          <div class="card-header"><div class="card-title">This week's quests</div><span class="muted">New quests every Monday</span></div>
          ${Rank.weekDots(d)}
          <div class="rw-quests">${d.quests.map(q => Rank.questRow(q)).join('')}</div>
          <div class="rw-quest-foot">
            ${s.todayDone ? `<span class="muted">${Icon('circle-check')} Today is logged</span>` : `<button class="btn btn-secondary btn-sm" onclick="Rank.checkIn()">${Icon('calendar-check')} Nothing to log today</button>`}
            <span class="muted">All three: +${40} XP</span>
          </div>
          <div class="rw-flame"><div class="card-title">Your flame</div>${Rank.flameLadder(d)}</div>
        </section>

        <section class="card">
          <div class="card-header"><div class="card-title">Rank road</div><span class="muted">${d.rank.next ? `${Utils.esc(d.rank.next.name)} at level ${d.rank.next.min}` : 'Top rank'}</span></div>
          <ol class="road">
            ${Gamify.RANKS.map((r, i) => `<li class="${i < d.rank.index ? 'passed' : i === d.rank.index ? 'here' : ''}">
              ${Art.coin(r.name, i <= d.rank.index ? '' : 'faded')}
              <span class="road-name"><b>${Utils.esc(r.name)}</b><small>${Utils.esc(r.blurb)}</small></span>
              <span class="road-lv">Lv ${r.min}</span></li>`).join('')}
          </ol>
        </section>
      </div>

      <section class="card">
        <div class="card-header"><div class="card-title">Awards</div><span class="muted">Bronze, silver, gold, platinum</span></div>
        <div class="awards">
          ${d.badges.map(b => `<div class="award${b.tier ? '' : ' locked'}">
            ${Rank.disc(b)}
            <div class="award-body">
              <b>${Utils.esc(b.name)}</b>
              <small>${Utils.esc(b.desc)}</small>
              <div class="award-prog"><span class="xp-bar"><i style="width:${Math.round(b.pct * 100)}%"></i></span>
                <em>${b.next ? `${n(b.value)} / ${n(b.next)}` : `${n(b.value)} · max`}</em></div>
            </div>
            <span class="award-tier">${b.tierName || 'Locked'}</span>
          </div>`).join('')}
        </div>
      </section>

      <section class="card">
        <div class="card-header"><div class="card-title">How XP works</div></div>
        <p class="rw-note">XP comes from keeping your records and planning on purpose. It never depends on how much you earn, have or spend, and each kind has a daily cap, so a big import counts as one good day of bookkeeping.</p>
        <div class="xp-rules">${Gamify.RULES_TEXT.map(([ic, what, xp]) => `<div class="xp-rule">${Icon(ic)}<span>${Utils.esc(what)}</span><b>${Utils.esc(xp)}</b></div>`).join('')}</div>
        <p class="rw-note">A day streak grows with any bookkeeping, and every 7 days in a row saves a freeze (up to 2) that covers a missed day for you. Turn rewards off any time in Settings.</p>
      </section>`;
  },
};

// ═══ 18. APP ══════════════════════════════════════════════════════════
const App = {
  navigate(view) { Router.navigate(view); },

  setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pw_theme', theme);
    State.setSetting('theme', theme);
    const icons = { dark: 'moon', ambient: 'sun-moon', light: 'sun' };
    document.getElementById('btn-theme-toggle').innerHTML = Icon(icons[theme] || icons.dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) setTimeout(() => meta.setAttribute('content', Charts.css('--bg-base', '#0b0b0d')), 0);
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

  // From a tile on Home to that category's entries for the month on show
  showCategory(id) {
    State.txFilters = { search:'', categoryId: String(id), type:'expense', month: State.dashPeriod === 'month' ? State.dashMonth : '', year: State.dashPeriod === 'month' ? State.dashYear : '', payment:'', dateStart:'', dateEnd:'' };
    if (State.dashPeriod === 'week') { const w = Utils.weekBounds(0); State.txFilters.dateStart = w.start; State.txFilters.dateEnd = w.end; }
    State.txPage = 1;
    this.navigate('transactions');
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
      // Its backups look alike, but restoring one as ours would wipe everything for records we cannot read.
      if (FinanceImport.isFinance(data)) return FromFinance.bring(data);
      // A file from another device is joined with what is here. One made on this device is a backup like any other.
      if (data.carry && data.carry.device !== (await Devices._state().catch(() => null))?.device) return Devices.take(file);
      if (!data.transactions && !data.categories) throw new Error('Invalid backup file');
      const ok = await UI.confirm(`Restore from backup? This will replace all current data. (${data.transactions?.length||0} transactions, exported ${data.exportedAt?.split('T')[0]||'unknown date'})`, 'Restore Backup');
      if (!ok) return;
      await DB.importAll(data);
      await State.load();
      await Rank.check({ quiet: true });
      UI.toast(`Restored ${data.transactions?.length||0} transactions`,'success');
      Router.navigate('dashboard');
    } catch(e) {
      UI.toast('Failed to import: ' + e.message, 'error');
    }
  },

  // Repeats that have come round, and last month's budgets, in one message.
  async _rollOver() {
    const [added, kept] = await Past.quiet(async () => [await Transactions.applyRecurring(), await Budgets.carry()]), said = [];
    if (added) said.push(`${added} repeating ${added === 1 ? 'entry' : 'entries'} added`);
    if (kept) said.push(said.length ? 'your budgets carried over' : 'Your budgets carried over from last month');
    if (said.length) UI.toast(said.join(', and '), 'info');
  },

  // An app left open overnight must not still say yesterday, or December on the 1st of January.
  _watchDay() {
    let day = Utils.today();
    const look = async () => {
      const now = Utils.today();
      if (document.hidden || now === day) return;
      const [oldY, oldM] = day.split('-').map(Number), [y, m] = now.split('-').map(Number);
      day = now;
      // Someone looking at another month on purpose stays there.
      if (State.dashYear === oldY && State.dashMonth === oldM) { State.dashYear = y; State.dashMonth = m; }
      if (State.budgetYear === oldY && State.budgetMonth === oldM) { State.budgetYear = y; State.budgetMonth = m; }
      await this._rollOver();
      if (Router.current === 'dashboard') await Views.Dashboard.refresh();
      else if (Router.current === 'budget') await Views.Budget.refresh();
      else if (Router.current === 'transactions') await Views.Transactions.refresh();
    };
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    setInterval(look, 30000);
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

    // Your other devices
    document.getElementById('devices-file').onchange = e => Devices.pick(e.target);
    document.getElementById('btn-carry-send').onclick = () => Devices.send();
    document.getElementById('btn-carry-save').onclick = () => Devices.save();

    // Quick backup
    document.getElementById('btn-quick-backup').onclick = () => this.exportJSON();

    // Shortcuts overlay
    document.getElementById('btn-shortcuts').onclick = () => document.getElementById('shortcut-overlay').classList.add('open');

    // Quick entry
    document.getElementById('quick-entry-input').addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      const val = e.target.value.trim();
      if (!val) return;
      // What could not be read stays, to be put right.
      if (await QuickEntry.ask(val) || await QuickEntry.handle(val) !== null) e.target.value = '';
    });

    // Add transaction buttons
    ['btn-dash-add','btn-tx-add','btn-tx-empty-add','btn-onboard-add','btn-fab','btn-mobile-add','btn-tab-add'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.onclick = () => Views.Transactions.openAdd();
    });

    document.querySelectorAll('[data-scan]').forEach(el => { el.onclick = () => Scan.open(); });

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
    document.getElementById('btn-budget-remove').onclick = () => Views.Budget.remove();
    document.getElementById('btn-budget-save').onclick = () => Views.Budget.save();

    // Transaction save/delete
    document.getElementById('btn-tx-save').onclick   = () => Views.Transactions.save();
    document.getElementById('btn-tx-delete').onclick = async () => {
      const ok = await UI.confirm('Delete this transaction?','Delete');
      if(!ok)return;
      UI.closeModal('tx');
      await Views.Transactions.deleteWithUndo(State.editingTxId);
    };
    document.getElementById('btn-tx-export-csv').onclick = () => this.exportCSV(true);

    // Transaction type toggle
    ['expense', 'refund', 'income'].forEach(kind => { document.getElementById(`tx-type-${kind}`).onclick = () => {
      const view = Views.Transactions, was = view._kind === 'income', now = kind === 'income';
      if (kind === view._kind) return;
      view._setType(kind);
      if (was === now) return;             // a refund has the same categories as what was bought
      view._categoriesFor(now, now ? null : document.getElementById('tx-category').value); view._picked = false; view._guess();
    }; });

    document.getElementById('tx-vendor').addEventListener('input', () => { Views.Transactions._guess(); Views.Transactions._names(); });
    // Return goes on to the name, and from the name it saves.
    ['tx-amount', 'tx-vendor'].forEach(id => document.getElementById(id).addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
      e.preventDefault();
      const name = document.getElementById('tx-vendor');
      if (id === 'tx-amount' && !name.value.trim()) name.focus(); else Views.Transactions.save();
    }));
    document.getElementById('tx-category').addEventListener('change', () => { Views.Transactions._picked = true; });

    document.getElementById('btn-tx-new-cat').onclick = () => Views.Transactions.addCat();
    ['tx-new-cat-name', 'tx-new-cat-icon'].forEach(id => document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); Views.Transactions.addCat(); } }));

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

    // Phones: the filters fold behind one button
    document.getElementById('btn-tx-filters').onclick = e => {
      const open = document.getElementById('tx-filter-bar').classList.toggle('open');
      e.currentTarget.setAttribute('aria-expanded', String(open));
    };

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
      Views.Analytics._month = m || null; Views.Analytics._year = y || null;
      Views.Analytics._renderTab(Views.Analytics._activeTab);
    };

    // Goal buttons
    document.getElementById('goal-is-account').onclick = () => Views.Goals._kindOf(false);
    document.getElementById('goal-is-goal').onclick = () => Views.Goals._kindOf(true);
    document.getElementById('goal-home').onchange = () => Views.Goals._homeSaid();
    document.getElementById('btn-add-goal').onclick       = () => Views.Goals._openGoalModal();
    document.getElementById('btn-goal-save').onclick      = () => Views.Goals.save();
    document.getElementById('owed-in').onclick = () => Debts.way(1);
    document.getElementById('owed-out').onclick = () => Debts.way(-1);
    document.getElementById('btn-owed-save').onclick = () => Debts.save();
    document.getElementById('btn-add-owed').onclick = () => Debts.open();
    document.getElementById('owed-note').onkeydown = e => { if (e.key === 'Enter') Debts.save(); };
    document.getElementById('contribute-in').onclick = () => Views.Goals._way(1);
    document.getElementById('contribute-out').onclick = () => Views.Goals._way(-1);
    document.getElementById('btn-contribute-save').onclick = () => Views.Goals.saveContribution();
    [['goal-name', 'goal-current'], ['goal-target', 'goal-current'], ['goal-current'], ['contribute-amount'], ['contribute-note']].forEach(([id, next]) => document.getElementById(id).addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (next && !document.getElementById(next).value) document.getElementById(next).focus(); else if (id.startsWith('goal')) Views.Goals.save(); else Views.Goals.saveContribution();
    }));
    document.getElementById('btn-goal-delete').onclick    = async () => {
      const was = await DB.get('goals', State.editingGoalId), done = await Goals.fold(State.editingGoalId);
      UI.closeModal('goal'); Views.Goals._undo(`${was?.name || 'Goal'} deleted${done?.home ? `. Its money is still in ${done.home.name}` : ''}`, done?.undo, 'info', 7000);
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

    document.getElementById('btn-onboard-finance').onclick = () => FromFinance.start();
    document.getElementById('finance-file-input').onchange = e => FromFinance.file(e.target);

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
      const text = `PennyWise+ Weekly Summary\n${ws.start} – ${ws.end}\nSpent: ${Utils.fmt(ws.spent)}\nIncome: ${Utils.fmt(ws.income)}\nTop category: ${ws.topCat?.name||'—'}\nNo-spend days: ${ws.noSpendDays} of ${ws.daysSoFar}\nvs last week: ${ws.pctChange>=0?'+':''}${ws.pctChange.toFixed(0)}%`;
      navigator.clipboard.writeText(text).then(() => UI.toast('Summary copied', 'success'), () => UI.toast('The browser did not allow copying.', 'error'));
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
      if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z') { e.preventDefault(); if (!document.querySelector('.modal-backdrop.open')) Past.last(e.shiftKey); return; }
      if (e.key==='g'||e.key==='G') {
        gPressed=true; clearTimeout(gTimer);
        gTimer=setTimeout(()=>{gPressed=false;},1000);
        return;
      }
      if (gPressed) {
        gPressed=false; clearTimeout(gTimer);
        const map={d:'dashboard',t:'transactions',b:'budget',a:'analytics',g:'goals',r:'reports',i:'import-export',s:'settings',w:'rewards',c:'challenges'};
        const v=map[e.key.toLowerCase()];
        if(v) Router.navigate(v);
      }
    });

    // Vendor autocomplete in modal
    UI.vendorAutocomplete.init('tx-vendor','vendor-autocomplete');
    Fun.story.bind();
    document.getElementById('btn-dash-story').onclick = () => Fun.story.open(State.dashMonth, State.dashYear);
    document.getElementById('btn-story').onclick = () => { const [y, m] = document.getElementById('report-month').value.split('-').map(Number); Fun.story.open(m, y); };

    // Suppress PWA install prompt — browser handles install via its own UI
    window.addEventListener('beforeinstallprompt', e => e.preventDefault());
  },

  async init() {
    try {
      await DB.init();
      Rank.install();
      await Past.install();
      await Categories.init();
      await Rules.init();
      await State.load();

      // Apply saved theme + accent
      const savedTheme  = State.getSetting('theme','dark');
      const savedAccent = State.getSetting('accent', CONFIG.DEFAULT_ACCENT);
      this.setTheme(savedTheme);
      if (savedAccent !== CONFIG.DEFAULT_ACCENT) this.setAccent(savedAccent);

      // Auto-create recurring transactions
      await this._rollOver();

      this._bindGlobal();
      this._watchDay();
      await Rank.check({ quiet: true });
      Router.init();

      // Register service worker
      if ('serviceWorker' in navigator) {
        this.keepFresh();
      }
    } catch(e) {
      console.error('PennyWise+ init error:', e);
      document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#f2ede4;font-family:monospace;text-align:center"><div><div style="font-size:2em;margin-bottom:16px">⚠</div><div>Failed to start PennyWise+</div><div style="color:#6b6560;margin-top:8px;font-size:0.85em">${e.message}</div><button onclick="location.reload()" style="margin-top:20px;padding:8px 20px;background:#f5a623;color:#000;border:none;border-radius:4px;cursor:pointer;font-family:monospace;font-weight:700">Reload</button></div></div>`;
    }
  },
};

// A new version shows itself as soon as nothing is being done, instead of after the app is closed and opened twice.
App.keepFresh = function () {
  const sw = navigator.serviceWorker; let had = !!sw.controller, waiting = null;
  const busy = () => document.querySelector('.modal-backdrop.open, dialog[open], .toast-undo, .shortcut-overlay.open') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')
    || document.getElementById('quick-entry-input').value || Router.current === 'import-export';
  const go = () => { if (busy()) return; clearInterval(waiting); try { sessionStorage.setItem('pw-updated', '1'); } catch { /* only the message is lost */ } location.reload(); };
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if (!waiting) { waiting = setInterval(go, 1500); go(); } });
  sw.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    // An app on the home screen can stay open for days.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  try { if (sessionStorage.getItem('pw-updated')) { sessionStorage.removeItem('pw-updated'); UI.toast('PennyWise+ was updated', 'success'); } } catch { /* fine */ }
};

// Start the app
App.init();

