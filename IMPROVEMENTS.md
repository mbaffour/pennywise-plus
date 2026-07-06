# Improvements

This document summarizes the fixes and additive features introduced on the
`claude/tool-improvements` branch. All changes are local-only (no new runtime
dependencies) and preserve existing behavior.

## Fixes

- **Service worker precache is no longer atomic** (`sw.js`). The `install`
  handler previously used `cache.addAll(ASSETS)`, which is all-or-nothing: if a
  single request failed (for example, the cross-origin Chart.js / Google Fonts
  CDN being unreachable), the entire precache was aborted and the app got no
  offline caching at all. It now caches each asset independently via
  `Promise.allSettled(ASSETS.map(a => cache.add(a)))`, so a failed CDN request
  no longer prevents the local app shell from being cached.

- **Removed a stray committed image**. A ~1.5 MB `ChatGPT Image May 4, 2026,
  12_20_46 AM.png` was committed at the repo root, unreferenced anywhere in the
  code, and byte-identical to the in-use `logo.png`. It was removed with
  `git rm` to reduce repo weight. `logo.png` (the asset actually referenced by
  `index.html`, `manifest.json`, and `sw.js`) is untouched.

## New features

- **Date-range filter for the transaction list** (`index.html`, `app.js`).
  Two native date inputs ("From date" / "To date") were added to the
  Transactions filter bar. They feed new `dateStart` / `dateEnd` fields on
  `State.txFilters`, which `Transactions.getFiltered()` applies alongside the
  existing search/category/type/payment/month filters. Either bound is optional
  (open-ended ranges work), and the existing "Clear" button resets them.

- **Filter-aware CSV export** (`app.js`). The "↓ CSV" button on the
  Transactions view now exports exactly the rows matching the active filters
  (including the new date range), rather than always dumping every transaction.
  When no filter is active it falls back to exporting everything, so behavior is
  unchanged for the empty-filter case. The full-backup CSV export on the
  Import / Export screen still exports all transactions. The success toast now
  reports the exported row count.

## Notes on the suggested feature set

The task suggested CSV export, a date-range filter, and a recurring /
quick-duplicate template. Two of the three were already implemented in the app
and were left in place rather than duplicated:

- **CSV export** already existed (`App.exportCSV`, wired to both the
  Import / Export screen and the Transactions view). It was enhanced to respect
  the active filters (see above) instead of being re-created.
- **Recurring templates and quick-duplicate** already existed
  (`Transactions.duplicate`, the per-row "Duplicate" action, and
  `Transactions.applyRecurring` for monthly recurring transactions). No change
  was needed.

So the net new user-facing feature is the date-range filter, plus the
filter-aware export improvement that pairs with it.

## Licensing

An MIT `LICENSE` file was added (no license file previously existed in the
repository).
