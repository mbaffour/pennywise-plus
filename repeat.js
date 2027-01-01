// ================================================================
// repeat.js   |   Which repeating entries are due, and on what day
// Entries of one bill share a seriesId. What is known about a series lives in the
// `repeats` setting: { [seriesId]: { last, stopped } }. `last` is the latest day it was
// added for, so a copy that was deleted is skipped once and not brought back.
// ================================================================
const Repeat = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const plusDays = (key, n) => { const d = new Date(`${key}T12:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const daysApart = (a, b) => Math.abs(Math.round((new Date(`${a}T12:00`) - new Date(`${b}T12:00`)) / 864e5));
  const monthEnd = (y, m) => new Date(y, m, 0).getDate();
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const keyOf = (t) => t.seriesId || `alone:${t.id}`;

  // The day after `last` it comes round again. A bill on the 31st is on the 28th in February, and back on the 31st in March.
  function nextAfter(last, every, day) {
    if (every === 'weekly') return plusDays(last, 7);
    if (every === 'biweekly') return plusDays(last, 14);
    let [y, m] = last.split('-').map(Number);
    if (every === 'yearly') y += 1; else { m += 1; if (m > 12) { m = 1; y += 1; } }
    return `${y}-${pad(m)}-${pad(Math.min(day, monthEnd(y, m)))}`;
  }

  // Every series that still goes on: its latest entry, the day last covered and the next day.
  function series(all, repeats = {}) {
    const by = new Map();
    for (const t of all) if (t.seriesId || (t.recurring && t.recurringInterval)) by.set(keyOf(t), [...(by.get(keyOf(t)) || []), t]);
    return [...by].map(([id, list]) => {
      const on = list.filter((t) => t.recurring && t.recurringInterval).sort((a, b) => a.date.localeCompare(b.date));
      if (!on.length || repeats[id]?.stopped) return null;
      const latest = on[on.length - 1], dayOf = (t) => Number(t.date.slice(8)), [y, m] = latest.date.split('-').map(Number);
      const most = Math.max(...on.map(dayOf)), day = dayOf(latest) === monthEnd(y, m) ? most : dayOf(latest);
      const last = [latest.date, repeats[id]?.last || ''].sort().pop();
      return { id, latest, last, day, every: latest.recurringInterval, next: nextAfter(last, latest.recurringInterval, day) };
    }).filter(Boolean);
  }

  // Entries from before there were series: which belong to one bill. A new price is
  // the same bill, unless one month held both (two plans from one shop).
  function unnamed(all) {
    const by = new Map();
    for (const t of all) if (t.recurring && t.recurringInterval && !t.seriesId) {
      const k = `${norm(t.vendor)}|${t.type}|${t.recurringInterval}${norm(t.vendor) ? '' : `|${t.categoryId}|${t.amount}`}`;
      by.set(k, [...(by.get(k) || []), t]);
    }
    return [...by.values()].flatMap((list) => {
      const perMonth = new Map(); let both = false;
      for (const t of list) { const ym = t.date.slice(0, 7), seen = perMonth.get(ym); if (seen !== undefined && seen !== t.amount) both = true; perMonth.set(ym, t.amount); }
      if (!both) return [list];
      const split = new Map(); for (const t of list) split.set(t.amount, [...(split.get(t.amount) || []), t]);
      return [...split.values()];
    });
  }

  // The latest time it came round before `floor`: from there it goes on, without inventing older ones.
  function before(date, every, floor) {
    const day = Number(date.slice(8)); let last = date;
    for (let n = nextAfter(last, every, day), i = 0; n < floor && i < 2000; i++, n = nextAfter(n, every, day)) last = n;
    return last;
  }

  // What to add today. Time away is caught up with, each on its own day.
  function due(all, today, repeats = {}) {
    const add = [], state = {};
    for (const s of series(all, repeats)) {
      let { last, next } = s, n = 0;
      for (; next <= today && n < 400; n++, last = next, next = nextAfter(next, s.every, s.day)) {
        const near = s.every === 'monthly' || s.every === 'yearly' ? 5 : 1;
        // Typed in by hand already: that was the payment.
        const typed = all.some((t) => keyOf(t) !== s.id && !t.recurring && t.type === s.latest.type && norm(t.vendor) && norm(t.vendor) === norm(s.latest.vendor) && t.amount === s.latest.amount && daysApart(t.date, next) <= near);
        if (!typed) add.push({ from: s.latest, date: next, id: s.id });
      }
      if (n) state[s.id] = { ...repeats[s.id], last };
    }
    return { add, state };
  }

  // What comes in the days after today, soonest first.
  function upcoming(all, today, days, repeats = {}) {
    const end = plusDays(today, days), out = [];
    for (const s of series(all, repeats)) for (let d = s.next, n = 0; d <= end && n < 60; n++, d = nextAfter(d, s.every, s.day)) if (d > today) out.push({ date: d, entry: s.latest, id: s.id });
    for (const t of all) if (t.date > today && t.date <= end) out.push({ date: t.date, entry: t, id: keyOf(t), written: true });
    return out.sort((a, b) => a.date.localeCompare(b.date) || b.entry.amount - a.entry.amount);
  }
  return { due, upcoming, series, unnamed, before, nextAfter };
})();
if (typeof module !== 'undefined') module.exports = Repeat;
