// ================================================================
// sorter.js   |   "25 haircut" → Personal Care
// Your rules, then what you chose last time, then your category names, then the
// words below, then the shops the app came with. Whole words only.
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
    [16, 'gifts?|gift cards?|presents?|donations?|charity|tithes?|offering|bouquet|flowers'],
    [8, '(gas|light|water|power|energy|electric|electricity|heating|phone|cell|trash|sewer|internet|cable) (bill|company|co)|phone plan|electric|electricity|internet|wifi|broadband|utility|utilities|sewer|comcast|xfinity|verizon|t ?mobile|at t|atandt|atnt|centerpoint'],
    [10, 'flights?|airfare|airlines?|plane( tickets?)?|hotels?|motels?|airbnb|hostel|rental car|car rental|rent a car|luggage|passport|cruise|vacation|disney(land| world)'],
    [11, 'gym( membership)?|yoga|crossfit|pilates|fitness|workouts?|personal trainer|protein powder'],
    [12, 'hair ?cuts?|hair|barber|salon|braids|nails?|manicure|pedicure|spa|massage|shampoo|conditioner|deodorant|toothpaste|toothbrush|razors?|lotion|makeup|skin ?care|perfume|cologne|cosmetics?|lashes'],
    [7, 'phone case|charger|headphones|earbuds|laptop|electronics|clothes|clothing|shoes?|sneakers|shirts?|t shirt|jeans|pants|dress|jacket|coat|hoodie|socks|underwear|furniture|ikea|home depot|lowes|ebay|etsy|best ?buy|mall|toys?|detergent|laundry|paper towels?|toilet paper|cleaning supplies|trash bags'],
    [1, 'fast food|uber ?eats|door ?dash|grubhub|restaurants?|cafes?|lunch|dinner|breakfast|brunch|take ?out|pizzas?|sushi|burgers?|tacos?|burritos?|sandwich(es)?|noodle bar|ramen|wings|boba|latte|cappuccino|espresso|ice cream|starbucks|chipotle|mcdonalds?|dominos?|kfc|subway|chick ?fil ?a|wendys|whataburger|taco bell|burger king|popeyes|panera|dunkin'],
    [2, 'coffee (beans|grounds|pods)|bottled water|h e b'],
    [1, 'coffees?'],
    [9, 'tuition|text ?books?|books?|school( supplies)?|courses?|class(es)?|udemy|coursera|(exam|student|application) fees?'],
    [6, 'movies?|cinema|concerts?|(movie|concert|game) tickets?|video games?|games?|steam|theat(er|re)|bowling|museum|zoo|arcade|xbox|playstation|nintendo'],
    [3, 'gas|gasoline|petrol|fuel|diesel|taxi|cab|bus|trains?|metro|transit|parking( tickets?)?|tolls?|car (wash|payment|insurance|repair|note)|auto (insurance|repair)|oil change|tires?|mechanic|bp|valero'],
    [4, 'rent|mortgage|lease|hoa|landlord|(home|renters?) insurance|plumber|electrician'],
    [5, 'doctors?|dentist|dental|pharmacy|hospital|clinic|urgent care|medical|medicine|medication|prescriptions?|copay|therap(y|ist)|vitamins?|eye exam|contact lenses|health insurance|tylenol|advil|ibuprofen'],
    [13, 'subscriptions?|(monthly|annual) plan|memberships?|icloud|youtube|chatgpt'],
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
  return { pick, byRule, byWord, byName, chosen };
})();
if (typeof module !== 'undefined') module.exports = Sorter;
