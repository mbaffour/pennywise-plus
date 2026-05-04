# PennyWise+

**Track smarter. Spend wiser.**

**[Launch App](https://mbaffour.github.io/pennywise-plus/) · [Read the Blog Post](https://mbaffour.github.io/pennywise-plus/blog.html)**

A fully client-side personal finance tracker that keeps all your data private in your browser. No accounts, no servers, no tracking.

---

## Features

- **Transaction tracking** — expenses & income with categories, tags, receipts, and smart labels
- **Quick Entry bar** — type `"47.50 groceries"` to instantly log a transaction
- **Monthly & weekly budgets** — per-category limits with progress bars and overspend alerts
- **Analytics** — spending trends, category breakdowns, merchant analysis, daily heatmap
- **Income vs Spending comparison** — see exactly what you made vs what you spent
- **Smart insights** — auto-generated observations about your spending patterns
- **Savings goals** — track progress toward any financial target
- **Auto-categorization rules** — merchants auto-match to categories
- **CSV import** — import bank exports with a 4-step guided wizard
- **JSON backup/restore** — full data export and one-click restore
- **Printable reports** — monthly summaries ready for PDF export
- **Light & dark theme** — dark by default, toggle in the sidebar
- **PWA** — install as a desktop/mobile app, works offline after first load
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

Use the Import/Export page to import bank CSVs. The wizard auto-detects columns.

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
| `Esc` | Close modal |

---

## File Structure

```
pennywise-plus/
├── index.html              # App shell and all views
├── style.css               # All styles and design tokens
├── app.js                  # All JavaScript logic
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
- **Chart.js 4** — interactive charts via CDN
- **Google Fonts** — JetBrains Mono + Inter via CDN
- **Service Worker** — offline caching (PWA)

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
