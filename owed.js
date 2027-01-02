// ================================================================
// owed.js   |   "Sam owes me 20" → who owes what
// Money between people. It is neither spending nor income, so it is kept apart from the entries:
// a list of { id, who, amount, note, date }. An amount above 0 is owed to you, below 0 by you.
// ================================================================
const Owed = (() => {
  const low = (s) => String(s || '').trim().toLowerCase(), cents = (n) => Math.round(n * 100) / 100;
  const N = '[$£€₦₹¥]?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(?: dollars| bucks)?', WHO = "((?:my |the )?\\p{L}[\\p{L}'’.-]*(?: \\p{L}[\\p{L}'’.-]*){0,2}?)";
  const num = (v) => cents(Number(v.replace(/,/g, '')));
  const named = (who) => { const w = who.trim().replace(/^(?:my|the) /i, ''); return w.replace(/(^|[\s-])(\p{Ll})/gu, (_, a, c) => a + c.toUpperCase()); };
  const NOBODY = /^(?:i|me|we|us|you|it|that|this|who|what|how|nobody|they|bank|the bank|cash|money)$/i;

  /** Everyone with something open, the largest first. */
  function people(rows) {
    const by = new Map();
    for (const r of Array.isArray(rows) ? rows : []) {
      if (!r || !low(r.who) || !Number.isFinite(r.amount)) continue;
      const p = by.get(low(r.who)) ?? { who: r.who, amount: 0, rows: [] }; p.amount = cents(p.amount + r.amount); p.rows.push(r); by.set(low(r.who), p);
    }
    return [...by.values()].filter((p) => p.amount !== 0).map((p) => ({ ...p, rows: p.rows.sort((a, b) => `${b.date}${b.at || ''}`.localeCompare(`${a.date}${a.at || ''}`)) })).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount) || a.who.localeCompare(b.who));
  }
  const totals = (list) => ({ in: cents(list.reduce((s, p) => s + Math.max(0, p.amount), 0)), out: cents(list.reduce((s, p) => s + Math.max(0, -p.amount), 0)) });

  /**
   * What was typed: { add, who, note } for something new, { back, who } for money given back, where
   * `back` is null for all of it, or { ask, who }. Paying someone who has nothing open is an ordinary entry.
   */
  function read(typed, rows = []) {
    const text = String(typed || '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, ''), open = people(rows), find = (who) => open.find((p) => low(p.who) === low(named(who)));
    const go = (re) => text.match(new RegExp(`^(?:i )?(?:just )?${re}$`, 'iu')), FOR = '(?: (?:for|from|because of) (.+?))?';
    let m;
    if ((m = text.match(/^(?:who owes (?:me|us|who)(?: money)?|(?:who|what|how much) do i owe(?: (?:people|anyone|money))?|owed|debts?|ious?)\??$/i))) return { ask: true, who: '' };
    if ((m = text.match(new RegExp(`^(?:how much|what) (?:does ${WHO} owe me|do i owe ${WHO})\\??$`, 'iu')))) return { ask: true, who: named(m[1] || m[2]) };
    const made = (who, amount, way, note) => (NOBODY.test(who.trim()) || !(num(amount) > 0) ? null : { add: way * num(amount), who: find(who)?.who ?? named(who), note: (note || '').trim() });
    if ((m = go(`${WHO} (?:still )?owes? (?:me|us) ${N}${FOR}`))) return made(m[1], m[2], 1, m[3]);
    if ((m = go(`(?:lent|loaned|lend) ${WHO} ${N}${FOR}`))) return made(m[1], m[2], 1, m[3]);
    if ((m = go(`(?:lent|loaned|lend) ${N} to ${WHO}${FOR}`))) return made(m[2], m[1], 1, m[3]);
    if ((m = go(`(?:still )?owe ${WHO} ${N}${FOR}`))) return made(m[1], m[2], -1, m[3]);
    if ((m = go(`(?:still )?owed? ${N} to ${WHO}${FOR}`))) return made(m[2], m[1], -1, m[3]);
    if ((m = go(`(?:borrowed|borrow) ${N} from ${WHO}${FOR}`))) return made(m[2], m[1], -1, m[3]);
    // Given back, which only means something for someone on the list.
    const back = (who, amount, way) => { const p = find(who); return p && Math.sign(p.amount) === way && (!amount || num(amount) > 0) ? { back: amount ? num(amount) : null, who: p.who } : null; };
    if ((m = go(`${WHO} (?:paid|gave|sent) me(?: back)?(?: ${N})?(?: back)?`))) return back(m[1], m[2], 1);
    if ((m = go(`(?:got|received) ${N} (?:back )?from ${WHO}`))) return back(m[2], m[1], 1);
    if ((m = go(`${WHO} paid(?: ${N})?(?: back)?`))) return back(m[1], m[2], 1);
    if ((m = go(`(?:paid|gave|sent) ${WHO}(?: back)?(?: ${N})?(?: back)?`))) return back(m[1], m[2], -1);
    if ((m = go(`(?:paid|gave|sent)(?: back)? ${N} (?:back )?to ${WHO}`))) return back(m[2], m[1], -1);
    if ((m = go(`(?:${WHO} and i are even|(?:settled|settle)(?: up)? with ${WHO})`))) { const p = find(m[1] || m[2]); return p ? { back: null, who: p.who } : null; }
    return null;
  }
  /** The row that pays `back` off, all of it when null. Paying more than was open turns it round. */
  const settle = (rows, who, back) => { const p = people(rows).find((x) => low(x.who) === low(who)); return p ? { who: p.who, amount: cents(-Math.sign(p.amount) * (back ?? Math.abs(p.amount))) } : null; };
  return { people, totals, read, settle };
})();
if (typeof module !== 'undefined') module.exports = Owed;
