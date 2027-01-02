// ================================================================
// ask.js   |   "how much did I spend on food last month?" → an answer
// Reads the question, finds the entries it is about, and says it in a line. Nothing leaves the device.
// ================================================================
const Ask = (() => {
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const pad = (n) => String(n).padStart(2, '0'), key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, at = (day) => new Date(`${day}T12:00`);
  const plus = (day, n) => { const d = at(day); d.setDate(d.getDate() + n); return key(d); }, endOf = (ym) => key(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0, 12));
  const tidy = (s) => s.replace(/\s+/g, ' ').trim(), words = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean), stem = (w) => (w.length > 3 && !w.endsWith('ss') ? w.replace(/(ies|y)$/, 'i').replace(/s$/, '') : w);

  // `week` is the first day of this week, as the rest of the app has it.
  function span(text, today, week) {
    const y = +today.slice(0, 4), ym = today.slice(0, 7), prev = key(new Date(y, +today.slice(5, 7) - 2, 1, 12)).slice(0, 7), IN = '\\b(?:(?:in|over|for|during|on) )?(?:the )?';
    let m = text.match(new RegExp(`${IN}(today|yesterday|(?:this|last|past) (?:week|month|year))\\b`, 'i'));
    if (m) {
      const say = m[1].toLowerCase().replace('past', 'last');
      const [from, to] = { today: [today, today], yesterday: [plus(today, -1), plus(today, -1)], 'this week': [week, today], 'last week': [plus(week, -7), plus(week, -1)], 'this month': [`${ym}-01`, today], 'last month': [`${prev}-01`, endOf(prev)], 'this year': [`${y}-01-01`, today], 'last year': [`${y - 1}-01-01`, `${y - 1}-12-31`] }[say];
      return { rest: tidy(text.replace(m[0], ' ')), from, to, say };
    }
    if ((m = text.match(new RegExp(`${IN}(?:last|past) (\\d{1,3}) (day|week|month)s?\\b`, 'i'))) && +m[1]) return { rest: tidy(text.replace(m[0], ' ')), from: plus(today, 1 - m[1] * { day: 1, week: 7, month: 30 }[m[2].toLowerCase()]), to: today, say: `in the last ${m[1]} ${m[2].toLowerCase()}${+m[1] === 1 ? '' : 's'}` };
    if ((m = text.match(new RegExp(`\\b(?:in|during|for) (${MONTHS.join('|')})(?: (20\\d\\d))?\\b`, 'i')))) {
      const n = pad(MONTHS.indexOf(m[1].toLowerCase()) + 1), own = m[2] ? +m[2] : `${y}-${n}` <= ym ? y : y - 1, end = endOf(`${own}-${n}`);
      return { rest: tidy(text.replace(m[0], ' ')), from: `${own}-${n}-01`, to: end < today ? end : today, say: `in ${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${own === y ? '' : ` ${own}`}` };
    }
    if ((m = text.match(/\b(?:(?:in|during|for) )(20\d\d)\b/i))) return { rest: tidy(text.replace(m[0], ' ')), from: `${m[1]}-01-01`, to: +m[1] < y ? `${m[1]}-12-31` : today, say: `in ${m[1]}` };
    return { rest: text };
  }

  const KINDS = [
    ['top', /^(?:(?:what(?:['’]?s| is| are)|show)? ?(?:my )?(?:top|biggest|main|most expensive) (?:spending )?(?:categor(?:y|ies)|expenses by category)|where (?:does|did|is|has) (?:all )?my money (?:go|going|went|gone)|what (?:do|did) (?:i|we) spend (?:the )?most(?: money)? on|(?:spending )?(?:by category|breakdown))\b/i],
    ['list', /^what (?:did|have) (?:i|we) (?:buy|bought|pay for|paid for|get|purchased?)\b/i],
    ['paid', /^(?:did|have) (?:i|we) (?:already )?(?:pay|paid|buy|bought|get|got|cover|covered)\b(?: for)?/i],
    ['left', /^(?:am|are) (?:i|we) (?:over ?spending|over(?: my)? budget|on (?:track|budget)|spending too much|doing (?:ok(?:ay)?|well|good|fine))\b|^how am i doing\b/i],
    ['afford', /^(?:can|could) (?:i|we) (?:still )?(?:afford|spend|buy)\b/i],
    ['left', /^(?:how much|what)(?:['’]?s| is| do i| do we| have i| have we| can i| can we)?\b.*?\b(?:left|remaining|still spend|can (?:i|we) (?:still )?spend)\b|^how much (?:more )?can (?:i|we) (?:still )?spend\b/i],
    ['saved', /^how much (?:did|have|do) (?:i|we) (?:saved?|keep|kept)\b/i],
    ['income', /^(?:how much|what) (?:did|do|have|has) (?:i|we) (?:make|made|earn(?:ed)?|get paid|been paid|bring in)\b|^how much (?:was|is) (?:my|our) income\b|^(?:total )?income\??$/i],
    ['last', /^(?:when (?:did|was|have)\b(?: (?:i|we|my|our|the))*(?: last)?|(?:when was )?(?:the )?last time(?: (?:i|we))?|how long since(?: (?:i|we))?|last)\b/i],
    ['times', /^how (?:many times|often|many)\b/i],
    ['average', /^(?:what(?:['’]?s| is| was) )?(?:(?:my|the|our) )?(?:average|avg|usual)\b/i],
    ['biggest', /^(?:what(?:['’]?s| is| was|re| are) )?(?:(?:my|the|our) )?(?:biggest|largest|most expensive|highest)\b/i],
    ['spent', /^(?:how much|what)\b.*?\b(?:spen[dt]|cost|pay|paid|go|went|is|was)\b|^(?:total |money )?spen[dt](?:ing)?(?: (?:on|at|for))?\b|^(?:how much|total)\b/i],
  ];
  const SKIP = new Set('a an the i we my our me did do does have has had was were is are it been on at in for of to from with and go went gone buy bought get got pay paid spend spent spending visit take took taken see saw ate eat use used per month week year day average avg usual total much many money time times last entry entries purchase purchases expense expenses thing things cost costs bill out all there any over so far now still left remaining budget make made what how when which whats yet already track overspending doing am can could ok okay well good fine'.split(' '));

  function read(typed, today, week) {
    const text = tidy(String(typed || '').replace(/[?!.]+$/, '')), asked = /\?\s*$/.test(typed) || /^(?:how|when|where|am i|are we|did i|did we|have i|have we|what(?:['’]?s| (?:is|was|did|can|do))|can i|can we|could i)\b/i.test(text);
    // "Groceries last month" has no price, so it asks. It is only kept when something answers to it.
    const loose = !asked && !/\d/.test(text) && !KINDS.some(([, re]) => re.test(text)) && /(?:today|yesterday|this week|last week|this month|last month|this year|last year)$/i.test(text) && / /.test(text);
    const kind = KINDS.find(([, re]) => re.test(text))?.[0] ?? (asked || loose ? 'spent' : null);
    if (!kind) return null;
    const { rest, ...when } = span(text, today, week);
    if (['top', 'list'].includes(kind)) { const more = words(rest.replace(KINDS.find(([k]) => k === kind)[1], ' ')).filter((w) => !SKIP.has(w)); if (kind === 'top' || !more.length) return { kind, topic: '', ...when }; }
    if (kind === 'afford') { const n = rest.match(/(\d[\d,]*(?:\.\d+)?)/); return n ? { kind, amount: Number(n[1].replace(/,/g, '')) } : null; }
    if (!asked && /\d/.test(rest)) return null;                       // "spent 20 on lunch" is an entry
    const eating = rest.replace(/\b(?:eating|eat|ate|dining) out\b/i, 'restaurants').replace(/\bgo out to eat\b/i, 'restaurants'), topic = words(eating.replace(KINDS.find(([k]) => k === kind)[1], (m) => m.replace(/\b(?:how|when|what|whats|much|many|often|last|biggest|largest|most|expensive|highest|average|avg|usual|long|since|income|save|saved|keep|kept|earn|earned|can)\b/gi, ' '))).filter((w) => !SKIP.has(w));
    if (loose && !topic.length) return null;
    const daily = kind === 'average' && /\b(?:per|a|each|every) day\b|\bdaily\b/i.test(text);
    if (!asked && !['biggest', 'average'].includes(kind) && !topic.length && !when.from && !/\bspend(?:ing)?\b/i.test(text)) return null;
    return { kind, topic: topic.filter((w) => !daily || w !== 'daily').join(' '), ...when, ...(loose ? { loose } : {}), ...(daily ? { daily } : {}) };
  }

  // A category by its name, else the entries with the words in them, else the category the words belong to.
  function about(topic, { all, categories, sort }) {
    if (!topic) return { name: '', test: () => true };
    const own = words(topic).map(stem), inside = (text) => { const w = words(text).map(stem); return own.every((o) => w.some((x) => x === o || (o.length > 3 && x.startsWith(o)))); };
    const byCat = (c) => c && { name: c.name, category: c.id, test: (t) => t.categoryId === c.id }, cat = categories.find((c) => inside(c.name));
    if (cat) return byCat(cat);
    const has = (t) => inside(t.vendor) || inside(t.notes) || (t.tags || []).some(inside), part = (t) => (t.items || []).filter((i) => inside(i.name));
    const any = all.find(has) || all.find((t) => part(t).length);
    if (any) return { name: any && inside(any.vendor) && words(any.vendor).length === own.length ? any.vendor : topic, search: topic.length > 4 && !topic.endsWith('ss') ? topic.replace(/s$/, '') : topic, test: (t) => has(t) || part(t).length > 0, of: (t) => (has(t) ? t.amount : Math.min(t.amount, part(t).reduce((s, i) => s + (Number(i.amount) || 0), 0))) };
    return byCat(categories.find((c) => c.id === sort?.(topic))) || { name: topic, test: () => false, none: true };
  }

  function answer(q, data) {
    const { today, money, day, plan } = data, n = (c, w) => `${c} ${c === 1 ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`}`, cap = (s) => s && s[0].toUpperCase() + s.slice(1);
    if (q.kind === 'afford' || (q.kind === 'left' && !q.topic)) {
      if (!plan) {
        // No budget: what came in this month, less what went out, still says something.
        const own = data.all.filter((t) => t.date >= `${today.slice(0, 7)}-01` && t.date <= today), into = own.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0), net = into - own.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0) - (data.saved || 0);
        if (into > 0) return q.kind === 'left' ? { title: net >= 0 ? `${money(net)} left of what came in this month` : `${money(-net)} more out than in this month`, note: 'With a monthly budget this can say how much a day.', go: 'budget' } : { title: net >= q.amount ? `Yes, ${money(net)} is left of what came in this month` : `That is more than what is left this month`, note: net >= q.amount ? `${money(net - q.amount)} would be left. Bills still to come are not counted.` : `${net > 0 ? `${money(net)} is left` : 'Nothing is left'} of what came in.`, go: 'budget' };
      }
      if (!plan) return { title: 'Set a monthly budget first', note: 'Then this can say what is left to spend.', go: 'budget' };
      const free = plan.left - plan.due, each = (v) => `${money(Math.max(0, v) / plan.days)} a day for ${n(plan.days, 'day')}`, bills = plan.due ? ` after ${money(plan.due)} of bills` : '';
      if (q.kind === 'left') return { title: free >= 0 ? `${money(free)} left this month${bills}` : `${money(-free)} over this month${bills}`, note: free >= 0 ? cap(each(free)) : `The plan was ${money(plan.budget)}.`, go: 'budget' };
      return free >= q.amount ? { title: `Yes, it fits your budget`, note: `${money(free - q.amount)} would be left${bills}: ${each(free - q.amount)}.`, go: 'budget' } : { title: `Not within this month's budget`, note: free > 0 ? `There is ${money(free)} left${bills}, so it is ${money(q.amount - free)} too much.` : `Nothing is left${bills}.`, go: 'budget' };
    }
    const type = q.kind === 'income' ? 'income' : 'expense', rows = data.all.filter((t) => t.type === type && t.date <= today), on = about(q.kind === 'saved' ? '' : q.topic, { ...data, all: rows }), of = on.of || ((t) => t.amount);
    const always = ['last', 'biggest'].includes(q.kind) && !q.from, from = q.from || (always ? '0000' : q.kind === 'average' ? null : `${today.slice(0, 7)}-01`), to = q.to || today, say = q.say || (always ? '' : 'this month'), on2 = on.name ? ` on ${on.name}` : '';
    const mine = rows.filter(on.test).sort((a, b) => a.date.localeCompare(b.date) || String(a.createdAt).localeCompare(String(b.createdAt))), within = mine.filter((t) => t.date >= from && t.date <= to), sum = (l) => Math.max(0, l.reduce((s, t) => s + of(t), 0)), buys = within.filter((t) => t.amount > 0), last = mine.filter((t) => t.amount > 0).pop();
    const show = { search: on.search || '', categoryId: on.category || '', type, dateStart: q.from || (always || q.kind === 'average' ? '' : from), dateEnd: q.to || '' }, one = (t) => `${money(of(t))}${t.vendor && t.vendor !== on.name ? ` at ${t.vendor}` : ''}, ${day(t.date)}`;
    if (on.none) return { none: true, title: `Nothing here about “${q.topic}”`, note: 'Not in your entries, notes, tags or receipts.' };
    if (q.kind === 'top') {
      const by = new Map(); for (const t of within) by.set(t.categoryId, (by.get(t.categoryId) || 0) + t.amount);
      const list = [...by].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), whole = sum(within), name = (id) => data.categories.find((c) => c.id === id)?.name || 'Other';
      return list.length ? { title: `${name(list[0][0])}: ${money(list[0][1])} ${say}`.trim(), note: `${Math.round(list[0][1] / whole * 100)}% of ${money(whole)}.${list.length > 1 ? ` Then ${list.slice(1, 5).map(([id, v]) => `${name(id)} ${money(v)}`).join(', ')}.` : ''}`, show: { ...show, categoryId: list[0][0] } } : { title: `Nothing spent ${say}`.trim(), note: last ? `The last was ${one(last)}.` : 'Nothing logged yet.' };
    }
    if (q.kind === 'list' && buys.length) { const names = buys.slice().reverse().map((t) => `${t.vendor || data.categories.find((c) => c.id === t.categoryId)?.name || 'No name'} ${money(of(t))}`); return { title: `${n(buys.length, 'thing')}${on2} ${say}, ${money(sum(within))}`, note: `${names.slice(0, 6).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}.`, show }; }
    if (q.kind === 'paid') { const t = buys[buys.length - 1]; return t ? { title: `Yes, ${day(t.date)}: ${money(of(t))}`, note: `${t.vendor || on.name}${buys.length > 1 ? `. ${n(buys.length, 'time')} ${say}` : ''}.`, show } : { title: `Not ${say}`.trim(), note: last ? `The last was ${one(last)}.` : `Nothing${on2} yet.` }; }
    if (q.kind === 'left') {
      const b = data.budgets.find((x) => x.categoryId === on.category);
      if (!b) return { title: `No budget for ${on.name}`, note: `${money(sum(within))} spent ${say}.`, go: 'budget' };
      const left = b.amount - sum(within); return { title: left >= 0 ? `${money(left)} left for ${on.name}` : `${money(-left)} over on ${on.name}`, note: `${money(sum(within))} of ${money(b.amount)} spent this month.`, show };
    }
    if (q.kind === 'saved') {
      const into = data.all.filter((t) => t.type === 'income' && t.date >= from && t.date <= to).reduce((s, t) => s + t.amount, 0), out = within.reduce((s, t) => s + t.amount, 0), net = into - out;
      if (!into) return { title: `No income added ${say}`.trim(), note: out ? `${money(out)} went out, so what was kept is not known.` : 'Nothing logged yet.' };
      return { title: net >= 0 ? `${money(net)} kept ${say}` : `${money(-net)} more out than in ${say}`, note: `${money(into)} in, ${money(out)} out.` };
    }
    if (q.kind === 'last') { const t = buys[buys.length - 1]; return t ? { title: `${cap(data.ago(t.date))}: ${money(of(t))}${t.vendor ? ` at ${t.vendor}` : on2}`, note: `${day(t.date)}. ${n(mine.filter((x) => x.amount > 0).length, 'time')} in all.`, show: { ...show, dateStart: '', dateEnd: '' } } : { title: `Nothing${on2} ${say}`.trim(), note: last ? `The last was ${one(last)}.` : 'Nothing logged yet.' }; }
    if (q.daily) {
      // From the first day of the span, or the first entry ever when that is later, up to today.
      const begin = [q.from || `${today.slice(0, 7)}-01`, rows.reduce((a, t) => (t.date < a ? t.date : a), today)].sort().pop(), days = Math.max(1, Math.round((at(to) - at(begin)) / 864e5) + 1), all = sum(mine.filter((t) => t.date >= begin && t.date <= to));
      return { title: `${money(all / days)} a day${on2} ${q.say || 'this month'}`, note: `${money(all)} over ${n(days, 'day')}.`, show: { ...show, dateStart: begin } };
    }
    if (q.kind === 'average') {
      // Whole months only, and only from the first entry on: a month not tracked is not a month of nothing.
      const first = rows.reduce((a, t) => (t.date < a ? t.date : a), today).slice(0, 7), months = []; for (let i = 1; i <= 6; i++) { const ym = key(new Date(+today.slice(0, 4), +today.slice(5, 7) - 1 - i, 1, 12)).slice(0, 7); if (ym >= first) months.push(ym); }
      if (!months.length) return { title: `${money(sum(mine.filter((t) => t.date.startsWith(today.slice(0, 7)))))}${on2} so far this month`, note: 'An average needs one whole month.', show };
      const total = sum(mine.filter((t) => months.includes(t.date.slice(0, 7)))); return { title: `${money(total / months.length)} a month${on2}`, note: `Over the last ${n(months.length, 'whole month')}.`, show };
    }
    if (!buys.length) return { title: `${type === 'income' ? 'No income' : 'Nothing spent'}${on2} ${say}`.trim(), note: last ? `The last was ${one(last)}.` : 'Nothing logged yet.' };
    const top = buys.reduce((a, t) => (of(t) > of(a) ? t : a));
    if (q.kind === 'biggest') return { title: `${money(of(top))}${top.vendor ? ` at ${top.vendor}` : ''}`, note: `${day(top.date)}. The biggest${on2} ${say || 'so far'}.`.replace(/\s+/g, ' '), show };
    if (q.kind === 'times') return { title: `${n(buys.length, 'time')}${on2} ${say}`, note: `${money(sum(within))} in all, ${money(sum(within) / buys.length)} each.`, show };
    return { title: `${money(sum(within))}${type === 'income' ? ' came in' : on2} ${say}`, note: within.length === 1 ? `One entry${top.vendor && top.vendor !== on.name ? `: ${top.vendor}` : ''}, ${day(top.date)}.` : `${n(within.length, 'entry')}. The biggest was ${one(top)}.`, show };
  }
  return { read, answer };
})();
if (typeof module !== 'undefined') module.exports = Ask;
