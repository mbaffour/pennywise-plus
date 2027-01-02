# PennyWise+

**Track smarter. Spend wiser.**

**[Launch App](https://mbaffour.github.io/pennywise-plus/) · [Read the Blog Post](https://mbaffour.github.io/pennywise-plus/blog.html)**

A fully client-side personal finance tracker that keeps all your data private in your browser. No accounts, no servers, no tracking.

---

## Features

- **Rewards** — a rank that grows with the habit: XP, coin ranks from Penny to Platinum, day and week streaks with freezes, three weekly quests, 11 tiered awards and titles. XP comes from keeping records and planning, never from how much you earn or spend. Switch it off in Settings.
- **Month story** — tap through your month: your regular place, your biggest buy, days with nothing spent and what you kept. It is on Home and in Reports
- **Reports** — weekly, monthly, quarterly, half-year and yearly summaries, each held against the one before, to print or save as a PDF
- **Savings** — add each place you keep money, such as the bank or cash at home, with what is already in it. Put in and take out as it happens, with a note if you like. What you put in comes out of that month’s income. An expense can be paid from any of them: pick it under “Paid from”, or type “car repair 400 from emergency fund”. See one lifetime total and how it changed. Typing “put 100 in emergency fund” works too
- **A jar for every goal** — drop coins in and watch it fill, with a trophy and a shower of coins when you get there
- **Tap an emoji to categorise** — the add form shows the categories you use most, and folds the rest away
- **Left to spend** — Home leads with what's left of this month's budget and a safe daily amount, with a jar of coins that empties as you spend, beside your rank. The card is green on pace, amber ahead of pace and red over budget
- **Transaction tracking** — expenses & income with categories, tags, receipts, and smart labels
- **Names to tap** — the add form offers the names you use most, with the last price, so a coffee is two taps
- **Name it, sort it, change it** — every expense and income has a name and a category, and you can make a new category while adding it. Tap any entry to change or delete it
- **Receipt scanning** — take a photo and get the store, date, total and items, each sorted into a category, to check before saving. It is read on your device (English, printed receipts); the first scan loads about 7 MB, then it works offline
- **Things you bought** — every scanned item, how often and at what price, under Analytics → By name
- **Quick Entry bar** — type `"47.50 groceries"` to instantly log a transaction
- **Monthly & weekly budgets** — per-category limits with progress bars and overspend alerts
- **Analytics** — spending trends, category breakdowns, merchant analysis, daily heatmap
- **Income vs Spending comparison** — see exactly what you made vs what you spent
- **Smart insights** — auto-generated observations about your spending patterns
- **Saving for something** — as many goals as you like, each with what you have and what is left to go. A goal can be kept in one of your accounts, which then shows how much of its money is set aside and how much is free. Move money between them in Put in and Take out, or type “move 200 from bank savings to trip”
- **Savings goals** — put money in, take it out, see every move, and read what a month it takes to get there in time
- **Auto-categorization rules** — merchants auto-match to categories
- **Sorts what you type** — "25 haircut" goes to Personal Care. Your own rules come first, then what you chose last time, then your category names, then a built-in list. It reads "2 pizzas 24", "gas 40 yesterday", "groceries 60 on 12/28" and "20 refund" too
- **Undo** — the button on every page lists what you added, changed or deleted last, in savings and everywhere else, with an Undo on each and a way to put it back. It is still there after closing the app. Typing “undo”, or Ctrl+Z, takes back the last one
- **Says what you mean** — “rent 1200 every month”, “groceries 82.40 and gas 35”, “groceries budget 400”, “put 100 in savings”. Fix things the same way: “change lunch to 15”, “no that was 45”, “delete lunch”, “rename coffee to latte”, “move chips to groceries”, “cancel netflix”, “undo”. Everything can be undone
- **Who owes who** — “sam owes me 20 for lunch”, “i owe ama 15”, “sam paid me back”. Kept apart, so it never counts as spending or income
- **Shared bills** — “dinner 48 split with sam” counts your half, and Sam owes you the other. “Split pizza 40 with 3 people” counts your part
- **Sums and dates as you say them** — “haircut 30 + 6 tip”, “coffee 4.50 x2”, “rent 900 on the 1st”, “twenty dollars on lunch”
- **When a month ends** — Home says how it went for a week, and Reports open on that month by themselves
- **Ask it** — type a question in the box at the top: “how much did I spend on food last month?”, “when did I last go to H-E-B?”, “can I afford 100?”. Answers are worked out on your device
- **Challenges** — 52 to take on: quiet days, the 52-week climb, eating the pantry, a subscription hunt and four bingo cards. Your entries tick many of them by themselves. Missing a day costs nothing. There is one small money move each day too
- **Refunds** — choose Refund when adding an entry, or type “refund 20 amazon”. It lowers what you spent in that category and gives the budget its money back, instead of counting as income
- **From your bank** — drop in the CSV your bank or card gives you. Columns, dates and signs are worked out, names are tidied, categories are filled in, and what is here already, card payments and transfers are left out. You check the list first, and the whole import can be undone. Files from Venmo, Cash App, PayPal and mobile money work too, with who it was with and what for
- **Bring in PennyWise+ Finance** — adds its entries, budgets, goals, rules and categories, straight from the same browser or from its backup file. Nothing here is replaced, and running it again adds only what is new
- **Your other devices** — one file, sent to yourself, keeps phone and computer the same. What was added, changed or deleted on either is joined, and a repeating bill is never there twice. No server
- **JSON backup/restore** — full data export and one-click restore
- **Printable reports** — monthly summaries ready for PDF export
- **Dark, ambient and light themes** — graphite dark by default, toggle in the sidebar
- **PWA** — install as a desktop/mobile app, works offline after first load; fonts, icons and charts are bundled, so nothing loads from another server
- **100% private** — all data stays in your browser's IndexedDB

---

## Quick Start (Local)

No build step required. Just open the file:

```bash
# Option 1: Open directly
open index.html

# Option 2: Serve locally (recommended for full PWA features)
npx serve .
# or
python -m http.server 8080
# then open http://localhost:8080
```

---

## Deploy to GitHub Pages

1. **Fork or create** a new GitHub repository
2. **Upload** all files to the repository root:
   - `index.html`
   - `style.css`
   - `app.js`
   - `sw.js`
   - `manifest.json`
   - `logo.png`
   - `sample_transactions.csv`
   - `README.md`
3. **Enable GitHub Pages:**
   - Go to **Settings → Pages**
   - Source: **Deploy from branch**
   - Branch: `main` → `/ (root)`
   - Click **Save**
4. Your app is live at: `https://yourusername.github.io/your-repo-name/`

> All paths are relative, so the app works from any subdirectory on GitHub Pages.

---

## Data & Privacy

- All data is stored in **IndexedDB** in your browser — nothing leaves your device
- **Export regularly** using the Backup button in the sidebar (saves a `.json` file)
- To restore: Import → Import/Export → Restore from Backup
- Clearing browser data or storage will erase your data — always keep a recent backup

---

## CSV Import Format

Use the Import/Export page to import bank CSVs. Columns are found by themselves, and can be changed if a file is unusual.

**Expected columns** (names flexible, auto-detected):

| Column | Description |
|--------|-------------|
| Date | Transaction date (MM/DD/YYYY or YYYY-MM-DD) |
| Amount | Transaction amount (positive or negative) |
| Description / Vendor | Merchant or payee name |
| Type | Optional: "debit"/"credit" or "expense"/"income" |
| Category | Optional: maps to app categories |

See `sample_transactions.csv` for a working example.

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `N` | New transaction |
| `Q` | Focus quick entry bar |
| `/` | Search transactions |
| `G` then `D` | Go to Dashboard |
| `G` then `T` | Go to Transactions |
| `G` then `B` | Go to Budget |
| `G` then `A` | Go to Analytics |
| `Ctrl/Cmd + S` | Quick backup download |
| `?` | Show shortcuts overlay |
| `G` then `W` | Go to Rewards |
| `Esc` | Close modal |

---

## File Structure

```
pennywise-plus/
├── index.html              # App shell and all views
├── style.css               # All styles and design tokens
├── app.js                  # App logic, views and the Rank presentation
├── gamify.js               # Rank engine: XP, levels, streaks, quests, awards (pure, derived)
├── icons.js                # Lucide icon sprite (generated by tools/build-icons.mjs)
├── art.js, art.css, art/   # 3D coins, medals, jars and page objects, rendered in Blender (tools/art)
├── undo.js                 # What was done, and taking it back
├── owed.js                 # Who owes who
├── sorter.js               # Picks the category for what you type
├── fun.js, fun.css         # Page banners, fun facts, the month story, coins, category picker
├── challenge.js            # Challenges, bingo and the move of the day (tested by tools/test-challenge.mjs)
├── carry.js                # Keeps devices the same with a file (tested by tools/test-carry.mjs)
├── finance-import.js       # Reads PennyWise+ Finance records (tested by tools/test-finance-import.mjs)
├── charts.js, charts.css   # Every chart, as HTML and SVG (shared with PennyWise+ Finance)
├── vendor/                 # The Inter font and the receipt reader, with their licenses
├── tools/                  # test-gamify.mjs, test-receipt.mjs, test-charts.mjs, smoke-test.mjs, build-icons.mjs
├── DESIGN.md               # Design rules and tokens
├── ATTRIBUTION.md          # Third-party licenses
├── sw.js                   # Service worker (offline support)
├── manifest.json           # PWA manifest
├── logo.png                # App logo
├── sample_transactions.csv # Example CSV for import testing
└── README.md               # This file
```

---

## Tech Stack

- **Vanilla HTML5, CSS3, JavaScript** — no frameworks, no build tools
- **IndexedDB** — reliable persistent browser storage
- **Charts** — made here with HTML and SVG, no library
- **Inter** — one typeface, bundled in `vendor/`
- **Lucide** — one monochrome icon set, as an inline sprite
- **Service Worker** — offline caching (PWA)

---

## Tests

```bash
node tools/test-gamify.mjs                      # rank engine, no dependencies
npm i --no-save jsdom@25 fake-indexeddb@6       # once, for the smoke test
node tools/smoke-test.mjs .                     # boots the app and walks the main flows
```

---

## Contributing

Contributions, bug reports, and feature requests are welcome.

- **[Report a bug](https://github.com/mbaffour/pennywise-plus/issues/new?template=bug_report.md)** — something broken or behaving unexpectedly
- **[Request a feature](https://github.com/mbaffour/pennywise-plus/issues/new?template=feature_request.md)** — an idea or improvement you'd like to see
- **[Ask a question](https://github.com/mbaffour/pennywise-plus/issues/new)** — anything else

To contribute code:

1. Fork the repo
2. Make your changes (all logic is in `app.js`, styles in `style.css`)
3. Test locally: `npx serve .` and open `http://localhost:3000`
4. Open a pull request with a clear description of what you changed and why

There's no build step — pure HTML/CSS/JS. No framework required.

---

## License

MIT License — use freely for personal use.

---

*PennyWise+ — Track smarter. Spend wiser.*
