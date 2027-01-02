// ================================================================
// sorter.js   |   "25 haircut" → Personal Care
// Your rules, then what you chose last time, then your category names, then the
// words below, then the shops the app came with. Whole words only.
// read() gets the amount, the day and the direction out of "2 pizzas 24 yesterday".
// ================================================================
const Sorter = (() => {
  const norm = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const whole = (words) => new RegExp(`(^| )(${words})(?= |$)`, 'u');
  const MISC = 17, INCOME = 18;

  // [category id, words]. First match wins, so what is particular stands above what is general.
  const WORDS = [
    [17, '(dog|cat|pet|puppy|kitten)s? ?(food|treats?|toys?|litter|bed|sitter|walker|groom\\w*|insurance|supplies)|vet|veterinar\\w+|kitty litter|business cards?'],
    [15, '(student|car|auto|personal|home|payday)? ?loans?( payment)?|credit card( payment| bill)?|debt'],
    [14, 'savings?|roth|ira|401k|invest(ing|ments?)?|emergency fund'],
    [16, 'church|donated|remittance|western union|sent to (my )?(mom|mum|dad|mama|papa|sister|brother|parents)|gifts?|gift cards?|presents?|donations?|charity|tithes?|offering|bouquet|flowers'],
    [8, 'airtime|data bundles?|(gas|light|water|power|energy|electric|electricity|heating|phone|cell|trash|sewer|internet|cable) (bill|company|co)|phone plan|electric|electricity|internet|wifi|broadband|utility|utilities|sewer|comcast|xfinity|verizon|t ?mobile|at t|atandt|atnt|centerpoint'],
    [10, 'flights?|airfare|airlines?|plane( tickets?)?|hotels?|motels?|airbnb|hostel|rental car|car rental|rent a car|luggage|passport|cruise|vacation|disney(land| world)'],
    [11, 'gym( membership)?|yoga|crossfit|pilates|fitness|workouts?|personal trainer|protein powder'],
    [12, 'hair ?cuts?|hair|barber|salon|braids|nails?|manicure|pedicure|spa|massage|shampoo|conditioner|deodorant|toothpaste|toothbrush|razors?|lotion|makeup|skin ?care|perfume|cologne|cosmetics?|lashes'],
    [7, 'temu|shein|ali ?express|dollar (tree|general)|five below|phone case|charger|headphones|earbuds|laptop|electronics|clothes|clothing|shoes?|sneakers|shirts?|t shirt|jeans|pants|dress|jacket|coat|hoodie|socks|underwear|furniture|ikea|home depot|lowes|ebay|etsy|best ?buy|mall|toys?|detergent|laundry|paper towels?|toilet paper|cleaning supplies|trash bags'],
    [1, 'snack|chips|crisps|cookies?|candy|chocolates?|donuts?|doughnuts?|popcorn|smoothies?|milkshake|fries|fast food|uber ?eats|door ?dash|grubhub|restaurants?|cafes?|lunch|dinner|breakfast|brunch|take ?out|pizzas?|sushi|burgers?|tacos?|burritos?|jollof|waakye|banku|kenkey|fufu|shawarma|sandwich(es)?|noodle bar|ramen|wings|boba|latte|cappuccino|espresso|ice cream|starbucks|chipotle|mcdonalds?|dominos?|kfc|subway|chick ?fil ?a|wendys|whataburger|taco bell|burger king|popeyes|panera|dunkin'],
    [2, 'coffee (beans|grounds|pods)|bottled water|h e b'],
    [1, 'coffees?'],
    [9, 'gre|toefl|ielts|tuition|conference( registration)?|lab supplies|printing|text ?books?|books?|school( supplies)?|courses?|class(es)?|udemy|coursera|(exam|student|application) fees?'],
    [6, 'movies?|cinema|concerts?|(movie|concert|game) tickets?|video games?|games?|steam|theat(er|re)|bowling|museum|zoo|arcade|xbox|playstation|nintendo'],
    [3, 'gas|gasoline|petrol|fuel|diesel|taxi|cab|bus|trains?|metro|transit|parking( tickets?)?|tolls?|car (wash|payment|insurance|repair|note)|auto (insurance|repair)|oil change|tires?|mechanic|bp|valero'],
    [4, 'rent|mortgage|lease|hoa|landlord|(home|renters?) insurance|plumber|electrician'],
    [5, 'doctors?|dentist|dental|pharmacy|hospital|clinic|urgent care|medical|medicine|medication|prescriptions?|copay|therap(y|ist)|vitamins?|eye exam|contact lenses|health insurance|tylenol|advil|ibuprofen'],
    [13, 'google one|subscriptions?|(monthly|annual) plan|memberships?|icloud|youtube|chatgpt'],
    [2, 'grocer(y|ies)|supermarket|market|aldi|lidl|costco|trader joes?|publix|safeway|milk|eggs?|bread|cheese|fruits?|vegetables?|veggies|meat|chicken|beef|fish|rice|apples|bananas|snacks|food'],
    [8, 'phone|cable|water'],
  ].map(([id, words]) => [id, whole(words)]);

  // A rule is part of a name, or a /pattern/. The app's own rules must start a word, and the
  // short ones must end one too, so "Apple" is not in "apples" nor "HEB" in "Hebrew".
  function follows(rule, text, ours) {
    const p = String(rule.merchantPattern || ''), v = String(text || '').toLowerCase();
    if (!p) return false;
    if (p.startsWith('/') && p.lastIndexOf('/') > 0) { try { return new RegExp(p.slice(1, p.lastIndexOf('/')), p.slice(p.lastIndexOf('/') + 1)).test(v); } catch { return false; } }
    return ours ? new RegExp(`(^|[^a-z])${esc(p.toLowerCase())}${p.length < 6 ? '(?![a-z])' : ''}`).test(v) : v.includes(p.toLowerCase());
  }
  // `defaults` are the rules the app came with; one that was changed counts as the person's own.
  function byRule(rules, text, defaults = [], which = 'all') {
    const isOurs = (r) => defaults.some((d) => d.merchantPattern === r.merchantPattern && d.categoryId === r.categoryId);
    const on = rules.filter((r) => r.isActive), own = on.filter((r) => !isOurs(r)), ours = on.filter(isOurs);
    const hit = (which !== 'ours' && own.find((r) => follows(r, text, false))) || (which !== 'own' && ours.find((r) => follows(r, text, true)));
    return hit ? hit.categoryId : null;
  }

  // What the person last chose for exactly this. A guess they never touched teaches nothing, and
  // from before guesses were marked, neither does Miscellaneous.
  function chosen(past, vendor, type) {
    const n = norm(vendor); let best = null;
    if (n) for (const t of past) {
      if (t.type !== type || t.receiptId || t.catBy === 'guess' || (!t.catBy && t.categoryId === MISC) || norm(t.vendor) !== n) continue;
      if (!best || t.date > best.date || (t.date === best.date && String(t.createdAt || '') >= String(best.createdAt || ''))) best = t;
    }
    return best?.categoryId ?? null;
  }

  // "Pets" for "pet food", "Car stuff" for "car wash". Built-in names count only whole.
  const EMPTY = new Set(['and', 'the', 'for', 'care', 'stuff', 'things', 'other', 'misc', 'money', 'expenses', 'costs', 'bills', 'my', 'our', 'new']);
  const one = (w) => (w.length > 3 && !w.endsWith('ss') ? w.replace(/s$/, '') : w);
  function byName(categories, text) {
    const said = norm(text).split(' ').map(one), line = ` ${said.join(' ')} `;
    const names = categories.filter((c) => c.id !== MISC && c.id !== INCOME).map((c) => ({ c, words: norm(c.name).split(' ').filter(Boolean).map(one) })).filter((x) => x.words.length);
    return (names.find((x) => line.includes(` ${x.words.join(' ')} `))
      || names.find((x) => x.c.isCustom && x.words.some((w) => w.length > 2 && !EMPTY.has(w) && said.includes(w))))?.c.id ?? null;
  }
  const byWord = (text) => { const t = norm(text); return WORDS.find(([, re]) => re.test(t))?.[0] ?? null; };

  function pick({ text, vendor, type = 'expense', rules = [], defaults = [], past = [], categories = [] }) {
    const there = (id) => (id != null && categories.some((c) => c.id === id) ? id : null);
    const known = there(byRule(rules, text, defaults, 'own')) ?? there(chosen(past, vendor, type));
    if (known != null) return known;
    if (type === 'income') return there(INCOME) ?? MISC;
    return there(byName(categories, text)) ?? there(byWord(text)) ?? there(byRule(rules, text, defaults, 'ours')) ?? MISC;
  }
  // ── What was typed → amount, day, direction and what is left ──
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WEEKDAY = 'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?', MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const MONEY_IN = /\b(income|salary|pay ?che(ck|que)|pay ?day|payroll|revenue|freelance|tax refund|reimburse\w*|cash ?back|got paid|paid me|bonus|sold|dividends?)\b|^\+/i;
  // "20 from mom", "Sam sent me 50", "made 80 babysitting".
  const WHO = '(?:my |the )?(?:mom|mum|mama|mother|dad|papa|father|parents|grandma|grandpa|aunt|auntie|uncle|sister|brother|wife|husband|boss|work|job|client|friend|roommate)s?';
  const GIVEN = new RegExp(`^(?:interest|dividends?)(?: (?:earned|paid|income))? [$£€₦₹¥]?[\\d.,]+$|^(?:i )?(?:deposited|cashed)(?: an?| my)? (?:check|cheque)\\b|^(?:check|cheque) deposit(?:ed)?\\b|^(?:venmo|zelle|cash ?app|paypal|momo)(?: [$£€₦₹¥]?[\\d.,]+)? from [a-z][a-z'-]*(?: [a-z][a-z'-]*)?(?: [$£€₦₹¥]?[\\d.,]+)?$|^(?:gift|money|cash|birthday money|allowance)(?: [$£€₦₹¥]?[\\d.,]+)? from ${WHO}(?: [$£€₦₹¥]?[\\d.,]+)?$|\\b(?:sent|gave|paid|lent|owed) me\\b|^(?:i )?(?:earned|made)\\b|\\b(?:wages?|stipend|commission|scholarship|pension)\\b|^(?:i )?(?:got |received )?[$£€₦₹¥]?[\\d.,]+ (?:dollars |bucks )?from ${WHO}$|^from ${WHO} [$£€₦₹¥]?[\\d.,]+$`, 'i');
  const moneyIn = (text) => MONEY_IN.test(text) || GIVEN.test(text);
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const back = (today, n) => { const d = new Date(`${today}T12:00`); d.setDate(d.getDate() - n); return keyOf(d); };
  // The last time that day of the year came round.
  function dayOf(month, day, today, year) {
    for (const y of year ? [year] : [Number(today.slice(0, 4)), Number(today.slice(0, 4)) - 1]) {
      const d = new Date(y, month - 1, day, 12);
      if (d.getMonth() === month - 1 && d.getDate() === day && keyOf(d) <= today) return keyOf(d);
    }
    return null;
  }
  // "rent 1200 every month on the 1st", "gym 30 a month", "cleaner 60 every 2 weeks". "Monthly plan 9" says what it is,
  // not that it comes back, so the word counts only after something, or with "every".
  function repeats(text, today) {
    const EVERY = [['biweekly', '(?:every|each) (?:other|2|two|second) weeks?|bi-?weekly|fortnightly|every fortnight'], ['weekly', '(?:every|each|a|per) week|weekly'], ['monthly', '(?:every|each|a|per) month|monthly'], ['yearly', '(?:every|each|a|per) year|yearly|annually']];
    let every = null, day = null;
    const on = text.match(new RegExp(` (?:every|each) (${WEEKDAY})(?= )`, 'i'));
    if (on && /\d/.test(text)) { every = 'weekly'; text = text.replace(on[0], ' '); day = back(today, (new Date(`${today}T12:00`).getDay() - DAYS.indexOf(on[1].slice(0, 3).toLowerCase()) + 7) % 7); }
    for (const [name, words] of EVERY) {
      if (every) break;
      const m = text.match(new RegExp(` (?:${words})(?= )`, 'i'));
      if (!m || (m.index < 1 && !/every|each/i.test(m[0])) || !/\d/.test(text.replace(m[0], ' '))) continue;
      // "parking pass monthly 40" and "40 monthly parking pass": only at the end, or before its day.
      if (!/every|each/i.test(m[0]) && !/^ (?:(?:on |from )(?:the )?\d{1,2}(?:st|nd|rd|th)? |starting .*)?$/i.test(text.slice(m.index + m[0].length))) continue;
      every = name; text = text.replace(m[0], ' ');
    }
    if (every === 'monthly') {
      const m = text.match(/ (?:on |from )?(?:the )?(\d{1,2})(?:st|nd|rd|th)(?: of (?:the |every |each )?month)?(?= )/i) || text.match(/ on (?:the )?(\d{1,2})(?= $)/i);
      if (m && +m[1] >= 1 && +m[1] <= 31 && /\d/.test(text.replace(m[0], ' '))) { const [y, mo] = today.split('-').map(Number); text = text.replace(m[0], ' '); day = keyOf(new Date(y, mo - 1, Math.min(+m[1], new Date(y, mo, 0).getDate()), 12)); }
    }
    return { text, every, day };
  }

  // Sums and words people write for a price: "30 + 6 tip", "4.50 x2", "twenty bucks", "ghs 50".
  const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const COIN = '(?:dollars?|bucks|cedis?|naira|euros?|pounds?|quid)', WORD = `(?:${[...ONES.slice(1), ...TENS.slice(2), 'an? hundred', 'hundred'].join('|')})`;
  function wordsToNumber(s) {
    let sum = 0;
    for (const w of s.toLowerCase().split(/[\s-]+/)) { if (w === 'hundred') sum = (sum || 1) * 100; else if (TENS.indexOf(w) > 1) sum += TENS.indexOf(w) * 10; else if (ONES.includes(w)) sum += ONES.indexOf(w); }
    return sum;
  }
  function easy(typed) {
    const money = (n) => String(Math.round(n * 100) / 100), P = '([$£€₦₹¥]?)(\\d+(?:\\.\\d+)?)';
    let s = ` ${String(typed || '').replace(/[^\S\n]+/g, ' ').trim()} `;
    if (!/\d/.test(s)) s = s.replace(new RegExp(` (${WORD}(?:[ -]${WORD})*) (?=${COIN} )`, 'i'), (m, w) => ` ${wordsToNumber(w)} `).replace(new RegExp(`( (?:spent|paid) )(${WORD}(?:[ -]${WORD})*)(?= (?:on|for|at) )`, 'i'), (m, a, w) => `${a}${wordsToNumber(w)}`);
    s = s.replace(/ (?:ghs|gh₵|gh¢|usd|eur|gbp|ngn|cad) ?(?=\d)/gi, ' ').replace(/(\d) ?(?:ghs|cedis?|naira|ngn|eur|gbp|cad)(?= )/gi, '$1').replace(/₵(?=\d)/g, '');
    s = s.replace(new RegExp(` ${P} (?:\\+|plus|and|with) (?:an? )?${P} tip(?= )`, 'i'), (_, a, b, c, d) => ` ${a || c}${money(+b + +d)}`).replace(new RegExp(` ${P}(?: ?\\+ ?[$£€₦₹¥]?\\d+(?:\\.\\d+)?)+(?= )`, 'g'), (m, a) => ` ${a}${money(m.split('+').reduce((n, x) => n + Number(x.replace(/[^\d.]/g, '')), 0))}`);
    // "2x4 lumber 12" is a size: one side has to look like a price.
    const each = (n, sign, v) => ((sign || /\.\d\d$/.test(v)) && +n > 0 ? ` ${sign}${money(n * v)}` : null);
    return s.replace(new RegExp(` ${P} ?[x×] ?(\\d{1,2})(?= )`, 'i'), (m, a, b, n) => each(n, a, b) ?? m).replace(new RegExp(` (\\d{1,2}) ?[x×] ?${P}(?= )`, 'i'), (m, n, a, b) => each(n, a, b) ?? m).trim();
  }

  // "groceries 82.40 and gas 35" is two entries. Only when every part has one price and a name, so "mac and cheese 12" stays one.
  function lines(typed, today) {
    const whole = easy(typed), cut = whole.split(/\s*(?:;|\n|,(?!\d{3}(?:\D|$))|\s(?:and|&|then|plus)\s)\s*/i).map((p) => p.replace(/^and /i, '').trim()).filter(Boolean);
    // "Amazon 23.99 and 14.50": the same place twice.
    const twice = cut.length > 1 && /^\p{L}[^\d]* [$£€₦₹¥]?\d+(?:\.\d+)?$/u.test(cut[0]) && cut.slice(1).every((p) => /^[$£€₦₹¥]?\d+(?:\.\d+)?$/.test(p)), parts = twice ? cut.map((p, i) => (i ? `${cut[0].replace(/ \S+$/, '')} ${p}` : p)) : cut;
    // "Water 30 electricity 60 internet 50": three or more, each with its price.
    if (parts.length < 2) { const run = /^(?:\p{L}[\p{L}' ]*? [$£€₦₹¥]?\d+(?:\.\d+)?(?: |$)){3,}$/u.test(whole) ? whole.match(/\p{L}[\p{L}' ]*? [$£€₦₹¥]?\d+(?:\.\d+)?/gu) : null; return run && !/\b(?:size|day|week|room|no|number|aisle|unit|for|to|from|at) \d/i.test(whole) ? run : [whole]; }
    const one = parts.every((p) => { const nums = p.replace(/\b\d{1,2}(?:st|nd|rd|th)\b/gi, '').match(/\d[\d,]*(?:\.\d+)?/g) || []; return nums.length === 1 && /\p{L}{2}/u.test(p); });
    const reads = one ? parts.map((p) => read(p, today)) : [];
    if (!one || reads.some((r) => !r || !r.rest)) return [whole];
    // "lunch 12 and uber 9 yesterday": one day said is the day of them all.
    const dated = reads.filter((r) => r.date), word = whole.match(/\b(day before yesterday|yesterday|last night)\b/i)?.[0];
    return dated.length === 1 && word ? parts.map((p, i) => (reads[i].date ? p : `${p} ${word}`)) : parts;
  }

  // "groceries budget 400", "budget 150 for eating out", "set my budget to 2200": a plan, and nothing spent.
  function budget(typed, categories) {
    const text = ` ${String(typed || '').replace(/\s+/g, ' ').trim()} `, N = '[$£€₦₹¥]?(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)(k)?(?: dollars| bucks)?', END = '(?: (?:a|per|each|every|this) month| monthly)? $';
    const go = (re, n, what) => { const m = text.match(new RegExp(re + END, 'i')); return m && { amount: Number(m[n].replace(/,/g, '')) * (m[n + 1] ? 1000 : 1), what: m[what] || '' }; };
    const SET = '^ (?:please )?(?:set |make |change |raise |lower )?(?:my |the |a |our )?', hit = go(`${SET}(.*?) ?budget (?:to |of |at |is |= ?|for )?${N}`, 2, 1) || go(`${SET}budget (?:of |to )?${N}(?: (?:for|on) (?:my |the )?(.+?))?`, 1, 3) || go(`^ ${N} (?:monthly )?budget(?: (?:for|on) (?:my |the )?(.+?))?`, 1, 3)
      || go(`^ (?:i )?(?:want to |wanna |need to |will |should |have to |try to )?(?:only )?(?:spend|pay) (?:(?:less than|under|at most|no more than|not more than|up to|only|max) )${N}(?: (?:for|on) (?:my |the )?(.+?))?`, 1, 3) || go(`^ (?:i )?(?:want to |need to )?(?:keep|limit|cap) (?:my |the )?(.+?) (?:spending )?(?:under|below|to|at|less than) ${N}`, 2, 1)
      || (() => { const m = text.match(new RegExp(`${SET}budget (?:for|on) (?:my |the )?(.+?) (?:to |of |at |is |= ?)?${N}${END}`, 'i')); return m && { amount: Number(m[2].replace(/,/g, '')) * (m[3] ? 1000 : 1), what: m[1] }; })();
    if (!hit || !(hit.amount > 0)) return null;
    const what = hit.what.trim().replace(/^(?:set |my |the )+/i, '');
    if (!what || /^(?:overall|total|monthly|month|whole|entire|spending)$/i.test(what)) return { amount: hit.amount, category: null };
    const eating = what.replace(/\b(?:eating|dining) out\b/i, 'restaurants').replace(/^food$/i, 'restaurants');
    const category = byName(categories, eating) ?? byWord(eating);
    return category != null && categories.some((c) => c.id === category) ? { amount: hit.amount, category } : null;
  }

  /**
   * Something about an entry already made: "change lunch to 15", "no that was 45", "delete lunch",
   * "cancel netflix", "find kroger". An empty `what` is the entry made last.
   */
  function fix(typed) {
    const text = String(typed || '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '').replace(/^please /i, ''), N = '[$£€₦₹¥]?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(?: dollars| bucks)?';
    const num = (v) => Number(v.replace(/,/g, '')), name = (v) => { const w = v.trim().replace(/^(?:the|my|that|last) (?=.)/i, '').replace(/ (?:entry|one|price|amount|subscription|payments?)$/i, ''); return /^(?:it|that|this|last|last one|entry|one|price|amount|the last)$/i.test(w) ? '' : w; };
    let m = text.match(new RegExp(`^(?:change|make|correct|fix|update|edit|set) (.+?) (?:(?:from ${N} )?(?:to|into|be)) ${N}$`, 'i')) || text.match(new RegExp(`^(?:make|change) (it|that)()(?: to)? ${N}$`, 'i'));
    if (m) return { do: 'amount', what: name(m[1]), amount: num(m[3]), ...(m[2] ? { was: num(m[2]) } : {}) };
    m = text.match(new RegExp(`^(?:(?:no|nope|sorry|oops|actually|wait|i meant)[, ]+)+(?:(.+?) (?:was|is|should be|should have been) )?(?:actually )?${N}(?:,? not ${N})?$`, 'i')) || text.match(new RegExp(`^(.+?) (?:should be|should have been|was actually|is actually) ${N}(?:,? not ${N})?$`, 'i')) || text.match(new RegExp(`^(.+?) (?:was|is|cost) ${N},? not ${N}$`, 'i'));
    if (m) return { do: 'amount', what: name(m[1] || ''), amount: num(m[2]), ...(m[3] ? { was: num(m[3]) } : {}) };
    // "Rent is now 950" is about what it costs, and nothing was paid by saying so.
    if ((m = text.match(new RegExp(`^(.+?) (?:is now|is going to be|will be|went up to|went down to|goes up to|increased to|now costs) ${N}(?: (?:a|per|every) (?:month|week|year))?$`, 'i')))) return { do: 'price', what: name(m[1]), amount: num(m[2]) };
    if (/\d/.test(text)) return null;
    if ((m = text.match(/^(?:move|recategori[sz]e|file|put|switch|change) (.+?) (?:to|in|into|under|as) (?:the |my )?(.+?)(?: category)?$/i))) return { do: /^change/i.test(text) ? 'name' : 'move', what: name(m[1]), to: m[2] };
    if ((m = text.match(/^rename (.+?) (?:to|as) (.+)$/i))) return { do: 'name', what: name(m[1]), to: m[2] };
    if ((m = text.match(/^(?:delete|remove|erase|get rid of) (.+)$/i))) return { do: 'delete', what: name(m[1]) };
    if ((m = text.match(/^(?:i )?(?:just )?(?:cancel(?:l?ed)?|stop(?:ped)?|unsubscribed?(?: from)?|ended)(?: paying(?: for)?)? (.+)$/i) || text.match(/^(.+?) (?:is |was |got )?(?:cancell?ed|stopped|has ended)$/i))) return { do: 'stop', what: name(m[1]) };
    if ((m = text.match(/^(?:search|find|look for|look up|show|show me|list)(?: for)?(?: all)? (?:my )?(.+)$/i))) return { do: 'find', what: m[1].replace(/^(?:me|all|my) /i, '') };
    return null;
  }

  function read(typed, today) {
    // "1200rent" and "$12lunch": the price is what comes before the letters. "1st" and "5k" are left alone.
    let text = ` ${easy(typed).replace(/(^|\s)([$£€₦₹¥]?\d+(?:\.\d+)?)(\p{L}{4,})/gu, '$1$2 $3').replace(/(\p{L}):(?= )/gu, '$1').replace(/\s+/g, ' ').trim()} `, date = null, every = null;
    ({ text, every, day: date } = repeats(text, today));
    text = text.replace(/^ (?:i )?(?:got|received) (\S+) back(?: from)? /i, ' $1 refund from ');
    const refund = (/\brefund(ed)?\b/i.test(text) && !/\b(tax(es)?|irs|income)\b/i.test(text)) || /^ (?:i )?returned\b(?!.*\bfees?\b)/i.test(text);
    const tags = [], income = !refund && moneyIn(text.trim()) && !(/\btax(es)?\b/i.test(text) && !/refund/i.test(text));
    const take = (re, use) => { if (date) return; const m = text.match(re); const found = m && use(m); if (found) { date = found; text = text.replace(m[0], ' '); } };
    text = text.replace(/ #([\p{L}\p{N}_-]*\p{L}[\p{L}\p{N}_-]*)(?= )/gu, (_, tag) => { tags.push(tag); return ''; });
    take(/ (\d{1,2}|an?|one|two|three|four|five|six) (day|week)s? ago(?= )/i, (m) => back(today, (+m[1] || { two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1].toLowerCase()] || 1) * (/week/i.test(m[2]) ? 7 : 1)));
    take(/ (?:the )?day before yesterday(?= )/i, () => back(today, 2)); take(/ (?:yesterday|last night)(?= )/i, () => back(today, 1)); take(/ (?:today|tonight)(?= )/i, () => today);
    take(/ (?:on )?(\d{4})-(\d{1,2})-(\d{1,2})(?= )/, (m) => dayOf(+m[2], +m[3], today, +m[1]));
    take(/ (on )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?= )/i, (m) => (!m[1] && !m[4] && /^(1\/2|1\/3|2\/3|1\/4|3\/4)$/.test(`${m[2]}/${m[3]}`) ? null : dayOf(+m[2], +m[3], today, m[4] ? +m[4] + (m[4].length < 3 ? 2000 : 0) : 0)));
    take(new RegExp(` (?:on )?(${MONTH})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?= )`, 'i'), (m) => (/\d/.test(text.replace(m[0], '')) ? dayOf(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2], today) : null));
    take(new RegExp(` (?:on )?(\\d{1,2})(?:st|nd|rd|th)? (${MONTH})(?= )`, 'i'), (m) => (/\d/.test(text.replace(m[0], '')) ? dayOf(MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1], today) : null));
    // "Rent 900 due on the 28th": the next time it is the 28th.
    take(/ due (?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)(?= )/i, (m) => {
      if (!/\d/.test(text.replace(m[0], ' '))) return null;
      for (let i = 0; i < 3; i++) { const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + i, +m[1], 12); if (d.getDate() === +m[1] && keyOf(d) >= today) return keyOf(d); }
      return null;
    });
    // "Rent 900 on the 1st": the last time it was the 1st.
    take(/ (?:on |since )the (\d{1,2})(?:st|nd|rd|th)(?! (?:floor|street|st|ave|avenue|of|hole|day|birthday)\b)(?= )/i, (m) => {
      if (!/\d/.test(text.replace(m[0], ' '))) return null;
      for (let i = 0; i < 3; i++) { const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, +m[1], 12); if (d.getDate() === +m[1] && keyOf(d) <= today) return keyOf(d); }
      return null;
    });
    // "Ruby Tuesday" and "Black Friday" are not days.
    take(new RegExp(`(^|[^ ]*) (?:(on|last) )?(${WEEKDAY})(?= $)|^( )(?:(on|last) )?(${WEEKDAY})(?= )`, 'i'), (m) => {
      if (/^(ruby|black|tgi|good|happy|taco|cyber|the|casual)$/i.test(m[1] || '')) return null;
      const n = (new Date(`${today}T12:00`).getDay() - DAYS.indexOf((m[3] || m[6]).slice(0, 3).toLowerCase()) + 7) % 7; text = m[1] ? text.replace(m[0], ` ${m[1]}${m[0]}`) : text;
      return back(today, n || (/last/i.test(m[2] || m[5] || '') ? 7 : 0));
    });

    // Every number that could be the price. A currency sign settles it, then cents, then its place.
    const found = [], RE = /(^| )([-+−]?)([$£€₦₹¥]?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)([$£€₦₹¥]| ?(?:dollars?|bucks|usd|euros?|pounds?|quid)(?= )|k(?= )|[.,](?= ))?(?= )/gi;
    for (let m; (m = RE.exec(text));) {
      const k = /^k$/i.test(m[5] || ''), n = Number(m[4].replace(/,/g, '')), at = m.index + m[1].length, sign = Boolean(m[3]) || (Boolean(m[5]) && !k && !/^[.,]$/.test(m[5]));
      if (!(n > 0) || (k && n >= 100 && !sign) || /(\bsize|\bno\.?|\bnumber|#) $/i.test(text.slice(0, at))) continue;
      found.push({ value: k ? n * 1000 : n, at, end: m.index + m[0].length, rank: sign ? 3 : /\.\d{1,2}$/.test(m[4]) ? 2 : k ? 0 : 1 });
      RE.lastIndex = m.index + m[0].length;
    }
    if (!found.length) return null;
    const top = Math.max(...found.map((f) => f.rank)), list = found.filter((f) => f.rank === top), first = list[0], last = list[list.length - 1];
    const opens = first.at <= 1, closes = last.end >= text.length - 1;
    // "Split pizza 40 with 2 friends": how many people there were is not the price.
    const people = (f) => /^ ?(?:friends?|people|others|guys|kids|of us|coworkers|roommates|persons?)\b/i.test(text.slice(f.end)), fit = list.filter((f) => !people(f));
    const pick = list.length === 1 ? first : fit.length === 1 ? fit[0] : opens && closes ? (first.value > last.value ? first : last) : opens ? first : last;
    let rest = ` ${text.slice(0, pick.at)}${text.slice(pick.end)} `.replace(/\s+/g, ' '), pay = null;
    rest = rest.replace(/ (?:with|by|on) (?:my |the )?card $/i, ' ').replace(/ (?:with |by |in |on )?(cash|debit|credit)(?: card)? $/i, (_, way) => { pay = way.toLowerCase(); return ' '; });
    rest = rest.trim().replace(/^(?:i )?(?:just )?(?:spent|paid|bought|got)(?= |$)(?! paid)/i, '').trim().replace(/^(?:on|for|at) /i, '').replace(/^(?:an?|some) (?=\p{L}{2})/iu, '').replace(/ (?:on|for|at|from|to|was|cost)$/i, '').trim();
    rest = rest.replace(/ (?:for|on|at) (?=(?:at|from|on|in|to) )/i, ' ');                // "shoes for 80 at target"
    if (/^ (?:i )?paid /i.test(text)) rest = rest.replace(/^(\p{L}+) back$/iu, '$1');
    if (income) rest = rest.replace(/^(?:i |we )?(?:got paid|earned|made|received)(?: (?:for|from|by|at|on))?(?= |$)/i, '').trim().replace(/^(.+?) (?:sent|gave|paid|lent|owed) me(?: back)?(?: (?:for|from) (.+))?$/i, (_, who, why) => why || `from ${who}`) || (/\bpaid\b/i.test(rest) ? 'paycheck' : '');
    if (refund) rest = ` ${rest} `.replace(/ (?:a )?(?:refund(?:ed)?|returned)(?: (?:from|for|on|at|by|of))?(?= )/gi, '').trim() || rest;
    rest = rest.replace(/^(?:withdrew|atm|atm withdrawal|took out cash)(?: cash)?(?: (?:from |at )?(?:the )?atm)?$/i, 'cash withdrawal');
    return { amount: Math.round(pick.value * 100) / 100, date, type: income ? 'income' : 'expense', refund, rest, tags, pay, ...(every ? { every } : {}) };
  }
  // "Put 100 in savings", "took 50 from emergency fund for the car", "100 to savings", "have 5000 in savings".
  // Only with a place that is known, so "put 40 gas in car" stays what it is.
  function saving(typed, pots = []) {
    const text = ` ${String(typed || '').replace(/\s+/g, ' ').trim()} `, N = '[$£€₦₹¥]?((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)(k)?(?: dollars| bucks)?';
    const bare = (s) => norm(s).replace(/^(?:my|the|our) /, '').replace(/ (?:savings?|fund|account|pot|jar)$/, ''), money = (m, k) => Math.round(Number(m.replace(/,/g, '')) * (k ? 1000 : 1) * 100) / 100;
    const place = (s) => { const n = norm(s).replace(/^(?:my|the|our) /, ''), pot = pots.find((p) => norm(p) === n) ?? pots.find((p) => bare(p) === bare(n)); return pot ? { pot } : /^(?:savings?|savings? account)$/.test(n) ? { pot: null } : null; };
    const at = (s) => { const whole = place(s); if (whole) return { ...whole, note: '' }; const m = s.match(/^(.+?) (?:for|because of|to pay(?: for)?) (.+)$/i), p = m && place(m[1]); return p ? { ...p, note: m[2] } : null; };
    const verb = (words, preps) => text.match(new RegExp(`^ (?:i )?(?:${words}) ${N} (?:more )?(?:${preps}) (.+?) $`, 'i'));
    const has = text.match(new RegExp(`^ (?:i )?(?:have|got|already have|already saved) ${N} (?:in|saved in) (.+?) $`, 'i'));
    if (has && /\b(savings?|bank|fund)\b/i.test(has[3])) return { start: true, name: /^(?:my |the )?savings?$/i.test(has[3]) ? 'Savings' : has[3].replace(/^(?:my|the) /i, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase()), amount: money(has[1], has[2]) };
    const to = verb('put|add|added|move|moved|transfer|transferred|deposit|deposited|save|saved|sent|send', 'to|in|into|for|toward|towards'), from = verb('take|took|withdrew|withdraw|pull|pulled|draw|drew|used?|moved?|transferred', 'from|out of|out from'), m = to || from;
    const p = m && at(m[3]); if (p) return { way: to ? 1 : -1, amount: money(m[1], m[2]), ...p };
    // A place for savings that is not here yet.
    const fresh = m && m[3].match(/^(?:my |the |our )?(\p{L}[\p{L}' -]{1,30}? (?:fund|savings?|savings account|piggy bank|nest egg))$/iu);
    if (fresh && !/\b(?:mutual|index|hedge)\b/i.test(fresh[1])) return { way: to ? 1 : -1, amount: money(m[1], m[2]), fresh: fresh[1].replace(/^\p{Ll}/u, (c) => c.toUpperCase()), note: '' };
    const s = text.match(new RegExp(`^ (?:i )?(?:saved?|(?:to |into )?savings?) ${N} $|^ ${N} (?:to |in |into )?(?:my )?(?:savings?|saved) $`, 'i'));
    return s ? { way: 1, amount: money(s[1] || s[3], s[2] || s[4]), pot: pots.find((x) => /^savings?$/.test(norm(x))) ?? null, note: '' } : null;
  }
  // "Move 200 from bank savings to trip": both are known places.
  function transfer(typed, pots = []) {
    const m = String(typed || '').trim().match(/^(?:i )?(?:move|moved|transfer|transferred|put|send|sent|take|took|set aside) [$£€₦₹¥]?([\d,]+(?:\.\d+)?)(k)? (?:from|out of) (.+?) (?:and put it in|to|into|in|for|towards?) (.+)$/i);
    if (!m) return null;
    const find = (s) => { const n = norm(s).replace(/^(?:my|the|our) /, ''), bare = (t) => norm(t).replace(/ (?:savings?|fund|account)$/, ''); return pots.find((p) => norm(p) === n) ?? pots.find((p) => bare(p) === bare(n)); };
    const from = find(m[3]), to = find(m[4]), amount = Math.round(Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) * 100) / 100;
    return from && to && from !== to && amount > 0 ? { from, to, amount } : null;
  }
  // "Car repair 400 from emergency fund", "spent 50 from savings on shoes": an expense, and the place that paid for it.
  function source(typed, pots = []) {
    const m = String(typed || '').trim().match(/^(.*?) (?:from|out of|using|with) ((?:my |the |our )?.+?)(?: (?:for|on) (.+))?$/i);
    if (!m || !pots.length || !/\d/.test(m[1])) return null;
    const plain = (s) => norm(s).replace(/^(?:my|the|our) /, ''), n = plain(m[2]), pot = pots.find((p) => norm(p) === n) ?? (/^savings?$/.test(n) ? (pots.length === 1 ? pots[0] : null) : undefined);
    return pot === undefined || !/\p{L}{2}/u.test(m[1] + (m[3] || '')) ? null : { text: `${m[1].replace(/^(?:i )?(?:spent|paid|used) /i, '')}${m[3] ? ` ${m[3]}` : ''}`, pot };
  }
  // "Lunch with Sam", not "Lunch With Sam".
  const title = (s) => String(s).replace(/(^|[\s-])(\p{Ll}[^\s-]*)/gu, (m, a, w, at) => (at > 0 && /^(?:with|w\/.*|and|for|at|in|on|of|the|to|a|an|from|by|or)$/.test(w) ? m : a + w[0].toUpperCase() + w.slice(1)));
  /**
   * "Dinner 48 split with sam", "split pizza 40 with 3 people": what your own part is. `names` owe theirs to you.
   * The text left is the entry, with your part as its price.
   */
  function split(typed, today) {
    const text = ` ${easy(typed).replace(/[.!]+$/, '')} `;
    if (!/ (?:split|shared|sharing|halved) /i.test(text)) return null;
    let names = [], ways = 0, rest = text.replace(/,? (?:and|then) (?=split |shared )/i, ' ');
    const some = text.match(/ (?:with|between|among) (?:(\d{1,2}|two|three|four|five|six)(?: (?:other )?(?:friends?|people|others|guys|coworkers|roommates|persons?|of us))(?= )|(\d{1,2})(?= $))/i), way = text.match(/ (\d{1,2}|two|three|four|five|six)[ -]ways?(?= )/i), count = (v) => (/\d/.test(v) ? +v : ONES.indexOf(v.toLowerCase()));
    if (way) { ways = count(way[1]); rest = rest.replace(way[0], ' '); }
    else if (some && /\d/.test(text.replace(some[0], ' '))) { ways = count(some[1] || some[2]) + (/^ with/i.test(some[0]) && !/of us/i.test(some[0]) ? 1 : 0); rest = rest.replace(some[0], ' '); }
    else {
      const who = text.match(/ with ((?:my )?\p{L}[\p{L}'’]*(?:(?:,? and |, | & )(?:my )?\p{L}[\p{L}'’]*)*)(?= )/iu); if (!who) return null;
      names = who[1].split(/,? and |, | & /i).map((n) => n.replace(/^my /i, '')).filter((n) => !/^(?:me|a|the|friends?|people|others|everyone|cash|card)$/i.test(n)).map((n) => n.replace(/^\p{Ll}/u, (c) => c.toUpperCase()));
      if (!names.length) return null;
      ways = names.length + 1; rest = rest.replace(who[0], ' ');
    }
    if (ways < 2 || ways > 20) return null;
    rest = rest.replace(/ (?:split|shared|sharing|halved)(?: (?:it|equally|evenly|the bill))?(?= )/gi, ' ').replace(/\s+/g, ' ').trim();
    const said = read(rest, today);
    if (!said || said.type !== 'expense' || said.refund || !said.rest) return null;
    const each = Math.floor(said.amount * 100 / ways + 1e-6) / 100, mine = Math.round((said.amount - each * (ways - 1)) * 100) / 100;
    return { total: said.amount, each, mine, ways, names, text: rest, what: title(said.rest) };
  }
  return { read, split, easy, lines, fix, budget, title, saving, transfer, source, moneyIn, pick, byRule, byWord, byName, chosen };
})();
if (typeof module !== 'undefined') module.exports = Sorter;
