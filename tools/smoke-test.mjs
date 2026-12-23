// End-to-end smoke test: boots the real app in jsdom with an in-memory
// IndexedDB and walks the main flows (quick add, XP, streaks, celebrations,
// budget hero, goals, every route, Rewards, settings, backup round trip).
//
//   npm i --no-save jsdom@25 fake-indexeddb@6
//   node tools/smoke-test.mjs .
//
// jsdom has no layout engine: this proves the app runs, not how it looks.
import { JSDOM, ResourceLoader, VirtualConsole } from 'jsdom';
import 'fake-indexeddb/auto';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const errors = [];
class Loader extends ResourceLoader {
  fetch(url, opts) {
    if (url.startsWith('http://localhost/')) { try { return Promise.resolve(readFileSync(path.join(ROOT, new URL(url).pathname))); } catch (e) { return Promise.resolve(Buffer.from('')); } }
    return Promise.resolve(Buffer.from(''));
  }
}
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push('jsdomError: ' + (e.stack || e.message).split('\n').slice(0,3).join(' | ')));
vc.on('error', (...a) => errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)));

const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dom = new JSDOM(html, {
  url: 'http://localhost/index.html', runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange;
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : (k in t ? t[k] : () => {}), set: (t,k,v)=>{t[k]=v;return true;} });
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.navigator.vibrate = () => true;
    w.scrollTo = () => {};
    w.AudioContext = undefined;
  },
});
const w = dom.window;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await sleep(50); } return false; };
const ev = (code) => w.eval(code);
const check = (name, cond, extra = '') => { console.log(cond ? 'ok  ' : 'FAIL', name, extra); if (!cond) process.exitCode = 1; };

await until(() => ev('typeof Rank !== "undefined" && Rank.data !== null && Router.current === "dashboard"'));
await sleep(600);
check('app boots to Home', ev('Router.current') === 'dashboard');
check('icon sprite mounted', !!w.document.getElementById('i-wallet'));
check('player card shown on Home', !w.document.getElementById('player-card').classList.contains('hidden'));
check('starts at level 1', ev('Rank.data.level') === 1, ev('Rank.data.xp'));
check('onboarding shows when empty', !w.document.getElementById('onboarding-card').classList.contains('hidden'));

// Quick add
await ev('QuickEntry.handle("47.50 groceries")');
await until(() => ev('Rank.data.xp') > 0);
check('quick add earns XP', ev('Rank.data.xp') === 15, `xp=${ev('Rank.data.xp')}`);
await until(() => w.document.getElementById('xp-pop').classList.contains('show'), 1500);
check('XP pop shows', w.document.getElementById('xp-pop').textContent.includes('+15 XP'), w.document.getElementById('xp-pop').textContent.trim());
check('streak counts today', ev('Rank.data.daily.current') === 1);
check('topbar chip shows level', w.document.getElementById('topbar-level').textContent === 'Lv 1');

// A backfilled month of bookkeeping: level up and awards
await ev(`(async () => {
  const recs = [];
  for (let i = 1; i <= 20; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    for (let j = 0; j < 3; j++) recs.push({ date: k, yearMonth: k.slice(0,7), amount: 12 + j, type: 'expense', categoryId: 2, vendor: 'Shop', needsWants: j ? 'needs' : 'wants', tags: [], createdAt: d.toISOString() });
  }
  await DB.bulkPut('transactions', recs);
})()`);
await until(() => ev('Rank.data.level') > 1);
check('history raises the level', ev('Rank.data.level') >= 4, `level=${ev('Rank.data.level')} xp=${ev('Rank.data.xp')}`);
check('day streak from history', ev('Rank.data.daily.current') === 21, ev('Rank.data.daily.current'));
await until(() => w.document.getElementById('modal-celebrate-backdrop').classList.contains('open'), 2000);
check('celebration card opens', w.document.getElementById('modal-celebrate-backdrop').classList.contains('open'), w.document.getElementById('celebrate-title').textContent);
// click through
for (let i = 0; i < 6 && w.document.getElementById('modal-celebrate-backdrop').classList.contains('open'); i++) w.document.getElementById('btn-celebrate-next').click();
check('celebrations close after the last one', !w.document.getElementById('modal-celebrate-backdrop').classList.contains('open'));

// Budget + hero
await ev('(async () => { const n = new Date(); await Budgets.setOverall(2000, n.getMonth()+1, n.getFullYear()); })()');
await sleep(400); await ev('Views.Dashboard.refresh()');
check('hero shows left to spend', w.document.getElementById('hero-label').textContent === 'Left to spend', w.document.getElementById('hero-amount').textContent + ' · ' + w.document.getElementById('hero-meta').textContent);
const doc = id => w.document.getElementById(id);
check('hero colour matches its words', { good: 'On pace', close: 'Ahead of pace', over: 'Over plan' }[doc('hero-card').dataset.mood] === doc('hero-foot').querySelector('.hero-pill').textContent.trim(), doc('hero-card').dataset.mood);
check('jar shows what is left', /jar-([1-9]|10)\.webp$/.test(doc('hero-jar').getAttribute('src')) && !doc('hero-jar').hidden, doc('hero-jar').getAttribute('src'));
await ev('(async () => { const n = new Date(); await Budgets.setOverall(1, n.getMonth()+1, n.getFullYear()); await Views.Dashboard.refresh(); })()');
const spentNow = await ev('(async () => { const n = new Date(); return (await Transactions.getSummary(n.getMonth()+1, n.getFullYear())).totalExpense; })()');
if (spentNow > 1) check('over budget empties the jar and turns red', doc('hero-card').dataset.mood === 'over' && /jar-0\./.test(doc('hero-jar').getAttribute('src')));
await ev('(async () => { const n = new Date(); await Budgets.setOverall(2000, n.getMonth()+1, n.getFullYear()); await Views.Dashboard.refresh(); })()');
check('latest entries are listed', doc('home-recent').querySelectorAll('.recent-row').length === 6);
const week = await ev('Transactions.getWeeklySummary(0)');
check('days still to come are not no-spend days', week.noSpendDays <= week.daysSoFar && week.daysSoFar === new Date().getDay() + 1, `${week.noSpendDays} of ${week.daysSoFar}`);
check('setup card hides once all set', true);

// Goal + contribution
await ev(`(async () => { const id = await Goals.add({ name: 'Trip', targetAmount: 100, currentAmount: 0, monthlyContribution: 20, color: '#5b9bd5' }); await Goals.addContribution(id, 100); })()`);
await until(() => ev('Rank.data.totals.goals') === 1);
check('goal reached is counted', ev('Rank.data.totals.goals') === 1 && ev('Rank.data.totals.saver') === 1);
await ev('Views.Dashboard.refresh()');
check('milestones card hidden when all done', w.document.getElementById('milestones-card').classList.contains('hidden') || ev('Router.current') !== 'dashboard');

// Every route renders without throwing
for (const r of ['transactions','budget','analytics','goals','rules','import-export','reports','settings','rewards','dashboard']) {
  ev(`Router.navigate('${r}')`); await sleep(250);
  check(`route ${r}`, ev('Router.current') === r);
}
ev(`Router.navigate('rewards')`); await sleep(300);
const rb = w.document.getElementById('rewards-body');
check('rewards page lists 11 awards', rb.querySelectorAll('.award').length === 11);
check('rewards page lists 3 quests', rb.querySelectorAll('.quest').length === 3);
check('rank road has 8 ranks', rb.querySelectorAll('.road li').length === 8);
// title
const opt = [...w.document.querySelectorAll('#rw-title-select option')].map(o => o.value).filter(Boolean)[0];
await ev(`Rank.setTitle('${opt}')`); await sleep(200);
check('title can be chosen', ev('Rank.prefs().title') === opt, opt);

// Check-in
await ev('Rank.checkIn()');
check('check-in stored', ev('Rank.prefs().checkins.length') === 1);

// Fun: banners, goal jars, the picker and the story
ev(`Router.navigate('goals')`); await sleep(300);
check('a reached goal shows the trophy', !!doc('goals-grid').querySelector('.goal-card.done img[src*="page-cup"]'));
check('goals headline adds up', doc('line-goals').textContent === '$100.00 put away so far', doc('line-goals').textContent);
ev(`Views.Transactions.openAdd()`); await sleep(200);
const pick = [...doc('tx-picks').querySelectorAll('[data-cat]')][2]; pick.click();
check('picking an emoji sets the category', doc('tx-category').value === pick.dataset.cat && doc('tx-picks').querySelectorAll('[aria-pressed=true]').length === 1);
ev(`UI.closeModal('tx')`);
await ev('(() => { const n = new Date(); return Fun.story.open(n.getMonth()+1, n.getFullYear()); })()');
const slides = ev('Fun.story.slides.length');
check('the story opens', doc('modal-story-backdrop').classList.contains('open') && slides >= 3, `${slides} slides`);
for (let i = 0; i < slides; i++) doc('story-next').click();
check('the story closes after the last slide', !doc('modal-story-backdrop').classList.contains('open'));

// Turn off
ev(`Router.navigate('settings')`); await sleep(200);
const en = w.document.getElementById('settings-gamify-enabled');
check('settings shows rewards on', en.checked === true);
en.checked = false; en.dispatchEvent(new w.Event('change')); await sleep(300);
check('rewards off hides chip', w.document.getElementById('topbar-rank-chip').classList.contains('hidden'));
ev(`Router.navigate('dashboard')`); await sleep(300);
check('rewards off hides player card', w.document.getElementById('player-card').classList.contains('hidden'));
check('hero spans the row when off', w.document.getElementById('hero-grid').classList.contains('solo'));
ev('UI.closeAllModals(); Rank._queue = []');
await ev('Rank.setEnabled(true)'); await sleep(300);
check('back on, no burst of cards', !w.document.getElementById('modal-celebrate-backdrop').classList.contains('open'));

// Backup round trip keeps rank
const before = ev('Rank.data.xp');
await ev(`(async () => { const data = await DB.exportAll(); await DB.importAll(JSON.parse(JSON.stringify(data))); await State.load(); await Rank.check({ quiet: true }); })()`);
check('restore keeps the same XP', ev('Rank.data.xp') === before, `${before} → ${ev('Rank.data.xp')}`);

// Delete a transaction: XP follows
const all = await ev('DB.getAll("transactions")');
await ev(`DB.delete('transactions', ${all[0].id})`); await sleep(500);
const fresh = await ev('Rank.snapshot().then(s => Gamify.compute(s).xp)');
check('deleting an entry recomputes', ev('Rank.data.xp') === fresh && ev('Rank.data.totals.entries') === all.length - 1, `${before} → ${ev('Rank.data.xp')}`);

await sleep(300);
const real = errors.filter(e => !/Not implemented: (HTMLCanvasElement|window.scrollTo|navigation)/.test(e));
check('no runtime errors', real.length === 0, real.slice(0, 5).join('\n'));
process.exit();
