// ================================================================
// statement.js   |   A file from a bank or card → entries
// Finds the heading row, the separator, the columns, the order of day and month, and which
// sign means spending. Payments to a card and transfers are not spending, so they are left out.
// ================================================================
const Statement = (() => {
  const pad = (n) => String(n).padStart(2, '0'), norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // ── Text → rows ──
  function cells(text, sep) {
    const rows = []; let row = [], cur = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cur += c; else if (text[i + 1] === '"') { cur += '"'; i++; } else quoted = false; }
      else if (c === '"' && !cur.trim()) { quoted = true; cur = ''; }
      else if (c === sep) { row.push(cur.trim()); cur = ''; }
      else if (c === '\n') { row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    row.push(cur.trim()); rows.push(row);
    return rows.filter((r) => r.some(Boolean));
  }
  const DATE = /\bdate\b|^(posted|booked|datum|fecha)$/i, MONEY = /\b(amount|debits?|credits?|withdrawals?|deposits?|total|charges?|money (in|out)|paid (in|out)|value|betrag|importe)\b/i, WHO = /\b(description|merchant|payee|vendor|name|details?|memo|narrative|transaction|reference)\b/i;
  function parse(input) {
    const text = String(input).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const sep = [',', ';', '\t', '|'].map((s) => { const wide = cells(text.slice(0, 6000), s).map((r) => r.length).filter((n) => n > 1); return { s, n: wide.length * Math.min(4, Math.max(0, ...wide)) }; }).sort((a, b) => b.n - a.n)[0].s;
    const all = cells(text, sep), top = all.slice(0, 40), dated = (r) => r.some((c) => dateOf(c) || dateOf(c, true));
    const known = top.findIndex((r) => r.length > 1 && r.some((c) => DATE.test(c)) && r.some((c) => MONEY.test(c)) && !dated(r));
    // Headings in words not known here: a row without a number, right above the first row with a day.
    const at = known >= 0 ? known : top.findIndex((r, i) => r.length > 1 && !/\d/.test(r.join('')) && all[i + 1]?.length === r.length && dated(all[i + 1]));
    const width = Math.max(0, ...all.map((r) => r.length)), headers = at >= 0 ? all[at] : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
    return { headers, rows: all.slice(at + 1).filter((r) => r.length > 1), named: known >= 0, sep };
  }

  // ── Values ──
  /** "($1,234.50)", "45.00-", "1.234,50" and "−12" as signed numbers. */
  function money(text) {
    let s = String(text ?? '').replace(/[−–]/g, '-').replace(/\s/g, '');
    const minus = /^\(.*\)$/.test(s) || /^[^\d]*-/.test(s) || /-$|dr$/i.test(s);
    s = s.replace(/[^\d.,]/g, '');
    if (!/\d/.test(s)) return NaN;
    if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    const n = Number(s);
    return minus ? -n : n;
  }
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function dateOf(text, dayFirst = false) {
    const s = String(text ?? '').trim(); let y, m, d, p;
    if ((p = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/)) || (p = s.match(/^((?:19|20)\d{2})(\d{2})(\d{2})$/))) [, y, m, d] = p;
    else if ((p = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/))) { [, m, d, y] = p; if (dayFirst) [m, d] = [d, m]; }
    else if ((p = s.match(/^(\d{1,2})[ -]([a-z]{3})[a-z]*\.?[ ,-]+(\d{4}|\d{2})\b/i))) { [, d, m, y] = p; m = MONTHS.indexOf(m.toLowerCase()) + 1; }
    else if ((p = s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})\b/i))) { [, m, d, y] = p; m = MONTHS.indexOf(m.toLowerCase()) + 1; }
    else return null;
    y = +y < 100 ? 2000 + +y : +y; m = +m; d = +d;
    return m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate() ? `${y}-${pad(m)}-${pad(d)}` : null;
  }
  // Day or month first? A number over 12 settles it; otherwise points and semicolons are the European way.
  function dayFirst(values, sep) {
    let first = 0, second = 0, dots = 0;
    for (const v of values) { const p = String(v ?? '').trim().match(/^(\d{1,2})([-/.])(\d{1,2})\2\d{2,4}/); if (!p) continue; if (+p[1] > 12) first++; if (+p[3] > 12) second++; if (p[2] === '.') dots++; }
    return first !== second ? first > second : dots > 0 || sep === ';';
  }

  // ── Which column is what ──
  const SIDES = /^(debits?|credits?|dr|cr|income|expenses?)$/i;
  function detect({ headers, rows, named }) {
    const some = rows.slice(0, 60), col = (i) => some.map((r) => r[i] ?? ''), idx = headers.map((_, i) => i), share = (i, test) => { const v = col(i).filter(Boolean); return v.length ? v.filter(test).length / v.length : 0; };
    const isDate = (i) => share(i, (v) => dateOf(v) || dateOf(v, true)) > (named ? 0.4 : 0.8), isMoney = (i) => share(i, (v) => /^[-+($€£\s\d.,)−]+(cr|dr)?$/i.test(v) && Number.isFinite(money(v))) > 0.8 && !isDate(i);
    const first = (tests, ok = () => true) => { for (const t of tests) { const i = idx.find((k) => t.test(headers[k].trim()) && ok(k)); if (i !== undefined) return i; } return -1; };
    const map = { date: -1, amount: -1, debit: -1, credit: -1, vendor: -1, type: -1, category: -1 };
    map.type = idx.find((i) => share(i, (v) => SIDES.test(v)) > 0.9) ?? -1;
    map.date = named ? first([/^trans(action|\.)? ?date$/i, /^date$/i, /\bdate\b/i, DATE], isDate) : idx.find(isDate) ?? -1;
    if (map.date < 0) map.date = idx.find(isDate) ?? -1;
    const sum = (i) => i !== map.type && (!some.length || !col(i).some(Boolean) || isMoney(i));
    map.debit = first([/\b(debits?|withdrawals?|money out|paid out)\b/i, /^charges?$/i], sum); map.credit = first([/\b(credits?|deposits?|money in|paid in)\b/i, /^payments?$/i], (i) => sum(i) && i !== map.debit);
    if (map.debit < 0 || map.credit < 0) map.debit = map.credit = -1;
    else map.amount = -1;
    if (map.debit < 0) map.amount = named ? first([/^amount/i, /\bamount\b/i, /\b(total|value|betrag|importe|charges?|debits?|credits?)\b/i], isMoney) : -1;
    if (map.debit < 0 && map.amount < 0) map.amount = idx.find((i) => isMoney(i) && !/balance/i.test(headers[i]) && share(i, (v) => /[.,]\d{2}\D*$/.test(v)) > 0.5) ?? idx.find((i) => isMoney(i) && !/balance/i.test(headers[i])) ?? -1;
    map.category = first([/categor/i]);
    const words = (i) => ![map.date, map.amount, map.type, map.category, map.debit, map.credit].includes(i) && !isDate(i) && share(i, (v) => /\p{L}{2}/u.test(v)) > 0.5;
    map.vendor = named ? first([/^(description|merchant|merchant name|payee|vendor)$/i, /\b(description|merchant|payee|vendor|beneficiary)\b/i, /^name$/i, WHO], words) : -1;
    if (map.vendor < 0) map.vendor = idx.filter(words).sort((a, b) => col(b).join('').length - col(a).join('').length)[0] ?? -1;
    // Venmo, Cash App and mobile money say who it was with in columns of their own.
    const named1 = (t, not = -1) => idx.find((i) => i !== not && t.test(headers[i].trim()) && col(i).some((v) => /\p{L}{2}/u.test(v))) ?? -1;
    map.from = named1(/^from(?: name)?$/i); map.to = named1(/^to(?: name)?$/i, map.from); map.note = named1(/^(notes?|ref|reason)$/i);
    map.people = map.from >= 0 && map.to >= 0;
    const other = named1(/sender|recipient|receiver/i);
    if (!map.people && (other >= 0 || (map.vendor >= 0 && /\bid\b/i.test(headers[map.vendor])))) map.vendor = other >= 0 && share(other, (v) => /\p{L}{2}/u.test(v)) > 0.5 && col(other).filter(Boolean).length >= some.length / 2 ? other : map.note >= 0 ? map.note : map.vendor;
    return map;
  }

  // ── Names ──
  /** "SQ *BLUE BOTTLE #1234 OAKLAND CA" as "Blue Bottle Oakland". */
  function tidy(raw) {
    let s = String(raw || '').replace(/\s+/g, ' ').trim();
    const keep = s;
    s = s.replace(/\s[sp]?\d{6,}\scard\s\d{4}$/i, '').replace(/\s[sp]\d+\scard\s\d{4}$/i, '');
    s = s.replace(/^(?:(?:pos|debit|credit|check ?card|visa|recurring|card|ach|external)\s)*(?:purchase|payment|debit|withdrawal)?\s*(?:authorized on \d\d\/\d\d|(?:at|to|from)\b)?\s*(?=\S*[a-z])/i, (m) => (/\b(pos|card|checkcard|visa|ach|purchase|debit|authorized)\b/i.test(m) ? '' : m))
      .replace(/^(?:sq|tst|sp|pp|paypal|ic|py|cko)\s?\*\s?/i, '').replace(/\*[a-z0-9]{5,}$/i, '').replace(/\s(?:ppd|web|ccd|tel) id\b.*$/i, '').replace(/\s?(?:#|no\.?|store)\s?\d+.*$/i, '').replace(/\s\+?[\d-]*\d{3}-\d{4}.*$/, '').replace(/(?:\s(?=\S*\d)[A-Z0-9*-]{5,})+.*$/, '').replace(/\s\d{3,}$/, '').replace(/\s[A-Z]{2}(?: US)?$/, '').replace(/[\s*,-]+$/, '').trim();
    if (s.length < 2) s = keep;
    return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s/&(.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\.(Com|Net|Org)\b/g, (x) => x.toLowerCase()).replace(/'S\b/g, "'s") : s;
  }

  const MOVED = /\b(?:transfer (?:to|from)|online transfer|xfer|internal transfer)\b|\b(?:credit ?card|crd|card)\b.*\b(?:payment|pymt|pmt|autopay|epay)\b|\b(?:payment|pymt|pmt) to\b.*\b(?:card|crd)\b|\b(?:amex|american express|discover|capital one|chase|citi\w*|barclay\w*|synchrony|bk of amer\w*)\b.*\b(?:e-?pay\w*|autopay|auto ?pmt|pymt|pmt|ach pmt|payment|crcardpmt)\b/i;
  // Venmo, Cash App and PayPal: money going to or from the person's own bank.
  const OWN_MOVE = /^(?:(?:standard|instant) transfer|cash (?:in|out)|general withdrawal(?: - bank account)?|bank deposit to pp account\s*|user initiated withdrawal)$/i;
  const PAID_CARD = /\b(?:payment|autopay|pymt|pmt)\b|thank you/i, EARNED = /\b(?:payroll|salary|direct dep\w*|deposit|interest paid|dividend|dir dep|wages?)\b/i;

  // Money back for something bought. Cash back, interest and tax refunds are income; a returned payment is neither.
  const BACK = /\brefund(?:ed)?\b|\breturns?\b(?! (?:payment|check|cheque|item|fee))|\breversal\b|\bmerchandise credit\b/i, NOT_BACK = /\btax|\birs\b|\btreas|cash ?back|reward|interest|dividend|statement credit|\bbonus\b/i;

  /** Every row as an entry. `plus` is 'out' when a plain number is a purchase, as on a card statement. */
  function read({ rows, sep }, map, plus) {
    // The one on every row is the person whose file this is; the other one is who it was with.
    const names = map.people ? rows.flatMap((r) => [r[map.from], r[map.to]]).filter(Boolean) : [], often = (n) => names.filter((x) => x === n).length, me = [...new Set(names)].sort((a, b) => often(b) - often(a))[0], sure = me && often(me) > 1 && often(me) >= rows.filter((r) => r[map.from] || r[map.to]).length;
    const whoOf = (r) => { if (!map.people) return r[map.vendor]; const from = r[map.from] || '', to = r[map.to] || '', out = money(r[map.amount]) < 0; const who = sure ? (from === me ? to : from) : out ? to || from : rows.some((x) => money(x[map.amount]) < 0) ? from || to : to || from, note = map.note >= 0 ? r[map.note] : ''; return [note, who].filter(Boolean).join(note && who ? ', ' : ''); };
    const order = dayFirst(rows.map((r) => r[map.date]), sep), sided = map.type >= 0 && rows.some((r) => SIDES.test(r[map.type] ?? ''));
    const list = rows.map((r, row) => {
      const date = dateOf(r[map.date], order), raw = String(whoOf(r) || r.find((c) => OWN_MOVE.test(c)) || '').replace(/\s+/g, ' ').trim(), said = { row, date, raw, vendor: tidy(raw), bankCategory: map.category >= 0 ? r[map.category] || '' : '' };
      if (map.debit >= 0 && map.credit >= 0) {
        const out = money(r[map.debit]), into = money(r[map.credit]);
        return out ? { ...said, amount: Math.abs(out), type: 'expense' } : { ...said, amount: Math.abs(into) || 0, type: 'income' };
      }
      const n = money(r[map.amount]), side = sided ? (r[map.type] ?? '').toLowerCase() : '';
      return { ...said, n, amount: Math.abs(n) || 0, type: /^(d|e)/.test(side) ? 'expense' : /^(c|i)/.test(side) ? 'income' : map.people && sure && r[map.from] && r[map.to] && !rows.some((x) => money(x[map.amount]) < 0) ? (r[map.from] === me ? 'expense' : 'income') : undefined };
    });
    const open = list.filter((e) => e.type === undefined && e.amount), up = open.filter((e) => e.n > 0), down = open.filter((e) => e.n < 0);
    // Purchases outnumber everything else, unless the words say that a plain number came in.
    // A card's own word for a purchase settles it.
    const sale = open.find((e) => rows[e.row].some((c) => /^(sale|purchase)$/i.test(c)));
    const guess = !open.length ? undefined : sale ? (sale.n < 0 ? 'in' : 'out') : up.some((e) => EARNED.test(e.raw)) ? 'in' : down.some((e) => PAID_CARD.test(e.raw) && !up.some((o) => PAID_CARD.test(o.raw))) && up.length >= down.length ? 'out' : up.length > down.length ? 'out' : 'in';
    const thanks = list.some((e) => e.type === 'income' && /\bpayment\b.*thank/i.test(e.raw));
    const means = plus ?? guess, card = thanks || means === 'out' || rows.some((r) => r.some((c) => /^(sale|purchase)$/i.test(c)));
    for (const e of open) e.type = (e.n > 0) === (means === 'out') ? 'expense' : 'income';
    // The app's own file writes a refund as an expense with a minus.
    const own = sided && rows.some((r) => /^expense$/i.test(r[map.type] ?? '') && money(r[map.amount]) > 0);
    for (const e of list) {
      e.amount = Math.round(e.amount * 100) / 100;
      e.skip = !e.date || !e.amount ? 'unread' : rows[e.row].some((c) => OWN_MOVE.test(c)) ? 'moved' : MOVED.test(e.raw) || (card && e.type === 'income' && (PAID_CARD.test(e.raw) || rows[e.row].some((c) => /^payment$/i.test(c)))) ? 'moved' : null;
      if (own && e.type === 'expense' ? e.n < 0 : e.type === 'income' && !e.skip && !NOT_BACK.test(e.raw) && !EARNED.test(e.raw) && (card || BACK.test(e.raw))) { e.type = 'expense'; e.refund = true; }
      delete e.n;
    }
    return { entries: list, plus: means };
  }

  /** What is here already: the same row from an earlier import, or the same sum typed in by hand up to 4 days before. Each entry answers for one row. */
  function match(entries, existing) {
    const used = new Set(), days = (a, b) => Math.round((new Date(`${a}T12:00`) - new Date(`${b}T12:00`)) / 864e5), by = new Map();
    for (const t of existing) { const k = `${t.type}|${t.amount.toFixed(2)}`; by.set(k, [...(by.get(k) || []), t]); }
    // Refunds used to come in as income, so either one answers for the other.
    const take = (e, test) => { const n = e.amount.toFixed(2), t = (e.type === 'expense' && !e.refund ? [`expense|${n}`] : [`expense|-${n}`, `income|${n}`]).flatMap((k) => by.get(k) || []).filter((x) => !used.has(x) && test(x)).sort((a, b) => Math.abs(days(e.date, a.date)) - Math.abs(days(e.date, b.date)))[0]; if (t) used.add(t); return t; };
    const open = entries.filter((e) => e.date && e.amount && e.skip !== 'moved');
    for (const e of open) { const t = take(e, (x) => x.date === e.date && (x.bankText === e.raw || norm(x.vendor) === norm(e.raw) || norm(x.vendor) === norm(e.vendor))); if (t) { e.skip = 'here'; e.same = t; } }
    for (const e of open) if (!e.skip) { const t = take(e, (x) => !x.bankText && days(e.date, x.date) >= -1 && days(e.date, x.date) <= 4); if (t) { e.skip = 'typed'; e.same = t; } }
    return entries;
  }
  return { parse, detect, read, match, money, dateOf, tidy };
})();
if (typeof module !== 'undefined') module.exports = Statement;
