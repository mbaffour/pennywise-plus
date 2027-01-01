'use strict';
// fun.js   |   The lively parts: page headlines, fun facts, the month story, coins and the category picker.
// Every line it writes comes from the person's own records. If the records cannot back a line up, it is not shown.

// ── The facts. No page needed, so tools/test-fun.mjs can check them. ──
const Facts = {
  DAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  day: (iso) => new Date(iso + 'T12:00:00'),
  add(iso, n) { const d = this.day(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  days(from, to) { return Math.round((this.day(to) - this.day(from)) / 864e5) + 1; },
  spent: (list) => list.filter(t => t.type === 'expense'),
  sum: (list) => list.reduce((s, t) => s + t.amount, 0),

  // The place visited most. Once is not a habit.
  regular(list) {
    const by = new Map();
    for (const t of this.spent(list)) { if (t.amount < 0) continue; const v = (t.vendor || '').trim(); if (!v) continue; const k = v.toLowerCase(), e = by.get(k) || { name: v, times: 0, total: 0 }; e.times++; e.total += t.amount; by.set(k, e); }
    const top = [...by.values()].sort((a, b) => b.times - a.times || b.total - a.total)[0];
    return top && top.times > 1 ? top : null;
  },

  biggest(list) { return this.spent(list).reduce((m, t) => t.amount > (m?.amount ?? 0) ? t : m, null); },

  // The weekday that costs the most on average. It needs three weeks, and must stand out by a quarter.
  weekday(list, from, to) {
    const n = this.days(from, to); if (n < 21) return null;
    const total = Array(7).fill(0), seen = Array(7).fill(0);
    for (let i = 0; i < n; i++) seen[this.day(this.add(from, i)).getDay()]++;
    for (const t of this.spent(list)) if (t.date >= from && t.date <= to) total[this.day(t.date).getDay()] += t.amount;
    const avg = total.map((v, i) => v / seen[i]), i = avg.indexOf(Math.max(...avg)), all = total.reduce((a, b) => a + b, 0);
    const rest = (all - total[i]) / (n - seen[i]);
    return avg[i] > 0 && avg[i] >= rest * 1.25 ? { name: this.DAYS[i], avg: avg[i], rest } : null;
  },

  // Days with nothing spent, counting only days that have happened since records began.
  quiet(list, from, to) {
    if (to < from) return 0;
    const spent = new Set(this.spent(list).filter(t => t.amount > 0).map(t => t.date)); let n = 0;
    for (let d = from; d <= to; d = this.add(d, 1)) if (!spent.has(d)) n++;
    return n;
  },

  // The category that fell the most against the same days before.
  drop(now, before) {
    const by = (l) => this.spent(l).reduce((m, t) => (m[t.categoryId] = (m[t.categoryId] || 0) + t.amount, m), {}), a = by(now), b = by(before);
    const best = Object.keys(b).map(id => ({ id: Number(id), less: b[id] - (a[id] || 0) })).sort((x, y) => y.less - x.less)[0];
    return best && best.less >= 1 ? best : null;
  },
};
if (typeof module !== 'undefined') module.exports = Facts;

const Fun = {
  calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches || Rank.prefs().coins === false,
  art: (name, cls = '') => `<img class="${cls}" src="./art/page-${name}.webp" alt="" width="320" height="320" decoding="async">`,
  tint: (c) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#888888',

  // ── Page headlines ──
  async headline(page) {
    const el = document.getElementById(`line-${page}`); if (!el) return;
    try { const text = await this.lines[page]?.(); if (text) el.textContent = text; } catch (e) { console.error('Headline', e); }
  },
  lines: {
    async transactions() {
      const n = new Date(), list = await Transactions.getByYearMonth(n.getMonth() + 1, n.getFullYear()), r = Facts.regular(list);
      return r ? `${r.name} is your regular: ${r.times} times this month` : list.length ? `${list.length} ${list.length === 1 ? 'entry' : 'entries'} this month` : 'Every penny, in one place';
    },
    async goals() {
      const all = (await Goals.getAll()).filter(g => g.targetAmount > 0), saved = all.reduce((s, g) => s + (g.currentAmount || 0), 0), done = all.filter(g => g.currentAmount >= g.targetAmount).length;
      document.getElementById('goals-sub').textContent = !all.length ? 'Name it, and watch the jar fill up' : done === all.length ? `${done === 1 ? 'Your goal is' : `All ${done} goals are`} reached` : `${done ? `${done} reached, ` : ''}${all.length - done} filling up`;
      return !all.length ? 'What are you saving for?' : saved > 0 ? `${Utils.fmt(saved)} put away so far` : 'The first coin is the big one';
    },
    async analytics() {
      const list = await Transactions.getAll(), to = Utils.today(), first = list.reduce((m, t) => t.date < m ? t.date : m, to), from = first > Facts.add(to, -89) ? first : Facts.add(to, -89);
      const w = Facts.weekday(list, from, to), sub = document.getElementById('analytics-sub');
      sub.textContent = w ? `${Utils.fmt(w.avg)} on average, against ${Utils.fmt(w.rest)} on other days` : 'Where it goes, when, and on what';
      return w ? `${w.name} is your big spending day` : list.length ? 'Your money, in pictures' : 'Add a few entries to see patterns';
    },
    async rules() {
      const on = (await Rules.getAll()).filter(r => r.isActive), by = {}; on.forEach(r => { by[r.categoryId] = (by[r.categoryId] || 0) + 1; });
      return on.length ? `${on.length} rule${on.length === 1 ? '' : 's'} sorting for you` : 'Teach it once, never sort again';
    },
    async reports() {
      const [y, m] = document.getElementById('report-month').value.split('-').map(Number), name = Utils.monthLabel(m, y).split(' ')[0];
      const some = (await Transactions.getByYearMonth(m, y)).length > 0;
      document.getElementById('btn-story').disabled = !some;
      return some ? `Your ${name} story is ready` : `No entries in ${name}, so no story yet`;
    },
  },

  // ── Fact tiles above the charts ──
  async tiles(el, m, y) {
    const p = await Analytics.getPeriod(m, y), today = Utils.today(), f = [];
    const r = Facts.regular(p.expenses), b = Facts.biggest(p.expenses);
    if (r) f.push(['#62a9ec', 'shopping-bag', r.name, `Your regular. ${r.times} times, ${Utils.fmt(r.total)} in all`]);
    if (b) f.push(['#ff8552', 'zap', Utils.fmt(b.amount), `Your biggest buy: ${b.vendor || State.getCat(b.categoryId).name}, ${Utils.fmtDate(b.date, 'short')}`]);
    if (m) {
      const ym = `${y}-${String(m).padStart(2, '0')}`, end = `${ym}-${Utils.daysInMonth(m, y)}`, all = await Transactions.getAll(), first = all.reduce((x, t) => t.date < x ? t.date : x, today);
      const q = Facts.quiet(p.expenses, first > `${ym}-01` ? first : `${ym}-01`, end < today ? end : today);
      if (p.expenses.length) f.push(['#3ec488', 'calendar-check', q ? `${q} day${q === 1 ? '' : 's'}` : 'Every day', q ? 'with nothing spent' : 'had at least one buy']);
    }
    if (p.expenses.length > 1) f.push(['#b794f6', 'receipt', Utils.fmt(p.spent / p.expenses.length), `is your average buy, over ${p.expenses.length}`]);
    el.innerHTML = f.map(([c, icon, big, small]) => `<div class="fact" style="--tone:${c}"><span class="stat-icon">${Icon(icon)}</span><b>${Utils.esc(big)}</b><small>${Utils.esc(small)}</small></div>`).join('');
  },

  // ── Coins ──
  flip() {
    if (this.calm()) return;
    const c = document.createElement('img'); c.src = './art/coin-gold-eagle.webp'; c.alt = ''; c.className = 'coin-flip'; c.addEventListener('animationend', () => c.remove()); setTimeout(() => c.remove(), 1600);
    document.body.appendChild(c);
  },
  rain(n = 34) {
    if (this.calm()) return;
    document.querySelector('.coin-rain')?.remove();
    const box = document.createElement('div'); box.className = 'coin-rain'; box.setAttribute('aria-hidden', 'true');
    const kinds = ['gold-eagle', 'gold-eagle', 'penny', 'dime'];
    box.innerHTML = Array.from({ length: n }, (_, i) => `<img src="./art/coin-${kinds[i % 4]}.webp" alt="" style="left:${(i * 61.8) % 100}%;width:${26 + i * 7 % 24}px;animation-delay:${(i * 0.37 % 1.1).toFixed(2)}s;--turn:${i % 2 ? '' : '-'}${200 + i * 53 % 300}deg">`).join('');
    document.body.appendChild(box); setTimeout(() => box.remove(), 3600);
  },

  // What to say after an entry is saved
  async saved(t) {
    this.flip();
    const c = State.getCat(t.categoryId), today = Utils.today(), n = (await Transactions.getByDateRange(today, today)).length;
    const head = `${c.icon} ${Utils.fmt(t.amount)} ${t.type === 'income' ? 'in' : t.refund ? `back for ${c.name}` : `on ${c.name}`}.`;
    if (t.date !== today) return `${head} Saved for ${Utils.fmtDate(t.date, 'short')}.`;
    return `${head} ${n === 1 ? 'First one today.' : `That makes ${n} today.`}`;
  },

  // ── Category picker: the most used as buttons, all of them behind More ──
  async picker(select, box) {
    const used = {}; (await Transactions.getAll()).slice(0, 200).forEach(t => { used[t.categoryId] = (used[t.categoryId] || 0) + 1; });
    const offered = new Set([...select.options].map(o => Number(o.value)));
    const cats = State.categories.filter(c => offered.has(c.id)).sort((a, b) => (b.id === 18) - (a.id === 18) || (used[b.id] || 0) - (used[a.id] || 0));
    let open = false;
    const draw = (focus) => {
      const now = Number(select.value), list = open ? cats : cats.slice(0, 7);
      if (!open && now && !list.some(c => c.id === now)) { const c = cats.find(x => x.id === now); if (c) list[6] = c; }
      box.innerHTML = list.map(c => `<button type="button" class="pick" data-cat="${c.id}" aria-pressed="${c.id === now}" style="--cat:${this.tint(c.color)}"><span aria-hidden="true">${Utils.esc(c.icon)}</span><small>${Utils.esc(c.name)}</small></button>`).join('')
        + (cats.length > 7 ? `<button type="button" class="pick more" data-more aria-expanded="${open}"><span aria-hidden="true">${Icon(open ? 'x' : 'plus')}</span><small>${open ? 'Fewer' : 'More'}</small></button>` : '');
      if (focus) box.querySelector(focus)?.focus();
    };
    box.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-more')) { open = !open; draw('[data-more]'); return; }
      select.value = b.dataset.cat; select.dispatchEvent(new Event('change', { bubbles: true })); draw(`[data-cat="${b.dataset.cat}"]`);
    };
    select.onchange = () => draw();
    draw();
  },

  // ── The month story ──
  story: {
    slides: [], at: 0, back: null,

    async build(m, y) {
      const list = await Transactions.getByYearMonth(m, y), today = Utils.today(), fmt = (v) => Utils.fmt(v), name = Utils.monthLabel(m, y).split(' ')[0];
      const ym = `${y}-${String(m).padStart(2, '0')}`, end = `${ym}-${String(Utils.daysInMonth(m, y)).padStart(2, '0')}`, running = end >= today && ym <= today.slice(0, 7);
      const mine = list.filter(t => t.date <= today), exp = Facts.spent(mine), spent = Facts.sum(exp), income = Facts.sum(mine.filter(t => t.type === 'income'));
      const s = [], days = new Set(mine.map(t => t.date)).size, big = (e) => `<span class="story-emoji" aria-hidden="true">${Utils.esc(e)}</span>`;
      if (!mine.length) return s;
      s.push({ c: '#4b3fae', art: Fun.art('story'), k: running ? `${name} so far` : `Your ${name}`, t: `${mine.length} entr${mine.length === 1 ? 'y' : 'ies'}`, d: `written down on ${days} day${days === 1 ? '' : 's'}. That is what makes the rest of this possible.` });
      const by = {}; exp.forEach(t => { by[t.categoryId] = (by[t.categoryId] || 0) + t.amount; });
      const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      if (top) { const c = State.getCat(Number(top[0])); s.push({ c: '#0f6c74', art: big(c.icon), k: 'Your biggest category', t: c.name, d: `${fmt(top[1])}, or ${Math.round(top[1] / spent * 100)}% of the ${fmt(spent)} you spent.` }); }
      const r = Facts.regular(exp);
      if (r) s.push({ c: '#28559b', art: Fun.art('bag'), k: 'They know your face at', t: r.name, d: `${r.times} times, ${fmt(r.total)} in all.` });
      const b = Facts.biggest(exp);
      if (b && exp.length > 1) s.push({ c: '#a84917', art: big(State.getCat(b.categoryId).icon), k: 'Your biggest buy', t: fmt(b.amount), d: `${b.vendor || State.getCat(b.categoryId).name}, on ${Utils.fmtDate(b.date, 'short')}.` });
      const first = (await Transactions.getAll()).reduce((x, t) => t.date < x ? t.date : x, today), q = Facts.quiet(exp, first > `${ym}-01` ? first : `${ym}-01`, end < today ? end : today);
      if (q) s.push({ c: '#17684c', art: Fun.art('pig'), k: 'Days with nothing spent', t: `${q}`, d: q === 1 ? 'One day when your money stayed put.' : 'Days when your money stayed put.' });
      const drop = Facts.drop(exp, (await Transactions.getMonthBefore(m, y)).txs);
      if (drop) { const c = State.getCat(drop.id); s.push({ c: '#1d6b8f', art: big(c.icon), k: 'Down the most', t: c.name, d: `${fmt(drop.less)} less than ${running ? 'at this point last month' : 'the month before'}.` }); }
      if (income > 0) {
        const net = income - spent, share = net / income;
        s.push(net >= 0 ? { c: '#17684c', art: `<img src="./art/jar-${Utils.clamp(Math.round(share * 10), net > 0 ? 1 : 0, 10)}.webp" alt="" width="310" height="360">`, k: 'You kept', t: `${Math.round(share * 100)}%`, d: `${fmt(net)} of the ${fmt(income)} that came in.` }
          : { c: '#a8326b', art: '<img src="./art/jar-0.webp" alt="" width="310" height="360">', k: 'More went out than came in', t: fmt(-net), d: `${fmt(income)} in, ${fmt(spent)} out. ${running ? 'There is still time to turn it.' : 'The next month starts fresh.'}` });
      }
      const d = Rank.data;
      if (d && Rank.enabled()) s.push({ c: '#5b2e91', art: Art.coin(d.rank.name), k: 'And you are now', t: `${d.rank.name}, level ${d.level}`, d: d.daily.current > 1 ? `With a ${d.daily.current}-day streak. See you tomorrow.` : 'See you tomorrow.', rain: true });
      return s;
    },

    async open(m, y) {
      this.slides = await this.build(m, y);
      if (!this.slides.length) { UI.toast(`No entries in ${Utils.monthLabel(m, y)} yet`, 'info'); return; }
      this.back = document.activeElement; this.at = 0;
      document.getElementById('story-bars').innerHTML = this.slides.map(() => '<i></i>').join('');
      UI.openModal('story'); this.show();
      document.getElementById('story-next').focus();
    },
    close() { UI.closeModal('story'); document.querySelector('.coin-rain')?.remove(); this.back?.focus?.(); },
    step(n) { const to = this.at + n; if (to >= this.slides.length) return this.close(); if (to >= 0) { this.at = to; this.show(); } },
    show() {
      const s = this.slides[this.at], $ = (id) => document.getElementById(id), last = this.at === this.slides.length - 1;
      $('story').style.setProperty('--page', s.c);
      $('story-card').innerHTML = `<div class="story-art">${s.art}</div><p class="story-k">${Utils.esc(s.k)}</p><h2 class="story-t">${Utils.esc(s.t)}</h2><p class="story-d">${Utils.esc(s.d)}</p>`;
      $('story-card').classList.remove('in'); void $('story-card').offsetWidth; $('story-card').classList.add('in');
      [...$('story-bars').children].forEach((b, i) => b.classList.toggle('on', i <= this.at));
      $('story-count').textContent = `${this.at + 1} of ${this.slides.length}`;
      $('story-prev').disabled = this.at === 0;
      $('story-next').textContent = last ? 'Done' : 'Next';
      if (last && s.rain) Fun.rain(26);
    },
    bind() {
      document.getElementById('story-next').onclick = () => this.step(1);
      document.getElementById('story-prev').onclick = () => this.step(-1);
      document.getElementById('story-close').onclick = () => this.close();
      // Tapping the picture moves on, tapping its left third goes back
      document.getElementById('story-card').onclick = (e) => { const b = e.currentTarget.getBoundingClientRect(); this.step(e.clientX - b.left < b.width / 3 ? -1 : 1); };
      document.addEventListener('keydown', (e) => {
        if (!document.getElementById('modal-story-backdrop').classList.contains('open')) return;
        if (e.key === 'ArrowRight') this.step(1); else if (e.key === 'ArrowLeft') this.step(-1);
        else if (e.key === 'Escape') this.close();
        else if (e.key === 'Tab') { const f = [...document.querySelectorAll('#story button:not(:disabled)')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      });
    },
  },
};
