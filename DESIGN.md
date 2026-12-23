---
name: PennyWise+
description: A private money tracker that feels like a paid app. Graphite pages, a Home in colour, big plain numbers, and a rank that grows with the habit.
version: 2.0
colors:
  accent: "#f5a623"
  background: "#0b0b0d"
  surface: "#151518"
  surface-2: "#1d1d21"
  surface-3: "#2b2b31"
  border: "#24242a"
  text: "#f5f5f7"
  text-2: "#a9a9b3"
  text-3: "#8b8b96"
  income: "#3ec488"
  expense: "#f0605d"
  savings: "#62a9ec"
  warning: "#f0b13a"
  bronze: "#c98b5b"
  silver: "#b9c0cc"
  gold: "#e9bd4c"
  platinum: "#9fe3dc"
typography:
  family: Inter (bundled, vendor/)
  page-title: { size: 1.75rem, weight: 700, letterSpacing: -0.02em }
  hero-number: { size: 2.375rem, weight: 700, letterSpacing: -0.03em }
  card-title: { size: 1rem, weight: 650 }
  body: { size: 15px, weight: 400 }
  supporting: { size: 13px, weight: 400–500, color: text-2 }
rounded: { tag: 6px, input: 10px, button: 12px, card: 16px, sheet: 20px }
---

# PennyWise+ design rules

These apply to every piece of UI. The working tokens are at the top of `style.css`.

## Identity

A calm, private money tracker in the class of the paid apps people budget with.
Graphite pages, one amber accent for actions, big plain numbers, and a Home in
colour. Playful, never noisy: things move when
the person does something, and nothing glows. Every element earns its place.

## Colour

- **Amber (`--accent`)** is for the one thing to press, and for your own progress (XP, streak, today's dot).
- **Green and red** mean money in and money out, and over or under a plan. They are not decoration: totals stay white, and only a negative result turns red.
- **Chosen** (tabs, segments, the active nav item) is white on graphite, not amber.
- **Metals** (`--bronze`, `--silver`, `--gold`, `--platinum`) belong to rank and awards only.
- **Home is in colour, and every colour says something.** The hero is one flat colour for how the month is going: green on pace, amber ahead of pace, red over budget, blue for a week. The words on it always say the same thing. Each total has its own tint, and each category tile uses the category's own colour.
- **Every page has its own colour and 3D object** (`--page` in `fun.css`), used by its banner, its menu icon and its tab. The banner's headline is one true thing from the person's records. Budget uses the hero colours instead.
- Budget envelopes, goals, rules and tiles use the category's or goal's own colour, mixed into the surface so text keeps its contrast.
- The hero redefines the text and surface variables, so anything put inside it stays readable.
- Always use CSS variables. No gradients, no glows, no coloured side stripes.

## Type

- One family, **Inter**, bundled in `vendor/`. `--font-mono` still exists as a name and resolves to Inter.
- **Sentence case** everywhere. No uppercase labels, no positive letter-spacing.
- Numbers use tabular figures. Nothing a person needs to read is under 12px.

## Layout

- Desktop: 240px sidebar, content up to 1120px. Phone (≤768px): top bar with rank chip, bottom tab bar, dialogs as bottom sheets.
- Home leads with the month: **Left to spend** (or net saved when there's no budget) beside the **player card**, then the four totals, the biggest categories as tiles, and the latest entries.
- With a budget set, Home draws the month's running spend against an even pace to it.
- A new install shows only the welcome and setup steps. On phones the top bar names the page, so the page does not repeat it, and transaction filters fold behind one button.
- Lists are rows with hairlines inside one card.

## Icons

One monochrome set, **Lucide**, from `icons.js`. Use `Icon('name')` in JS or
`<svg class="i"><use href="#i-name"/></svg>` in HTML. To add one, add its name
to `tools/build-icons.mjs` and re-run it. Category emoji are the person's own
data and stay as they chose them.

## Rank and rewards

- Everything is **derived** from records (`gamify.js`): delete an entry and its XP goes; restore a backup and the rank comes back.
- XP rewards **the habit, never the money**: recording, tagging, planning, saving on purpose. Nothing scales with income, balance or spending, and every source has a daily cap.
- A month only counts as "under budget" if it was tracked on at least 6 days, so not logging never looks like not spending.
- Streaks forgive: a "Nothing to log today" check-in keeps a no-spend day lit, and every 7 days in a row saves a freeze (max 2).
- The streak's flame has four stages by colour (1, 7, 30 and 100 days: `--flame-*`). It is a look, not a bonus, so no XP is tied to it.
- Rewards names the single closest reward (`nextUp()` in `gamify.js`), so there is always one clear next step.
- Celebrations are a card with a short chime and a light buzz, once per level or award tier. Coins rain for the big ones only: a goal reached, a new rank, a gold award or better, a new flame, the end of a story. One coin flips when an entry is saved. Coins can be turned off in Settings, and reduced motion turns them off too. Sound and vibration can be turned off, and so can the whole layer.

## Receipts

- Nothing read from a photo is saved until the person has checked it. The receipt's total wins over the lines, and any difference is shown.
- `gamify.js`, `icons.js`, `receipt.js`, `receipt.css` and `vendor/ocr/` are the same in PennyWise+ Finance. Change both together.

## Fun facts and the month story

- `Facts` in `fun.js` works out every line, and `tools/test-fun.mjs` checks it. If the records cannot back a line up, leave it out: a "regular" needs two visits, a "big day" needs three weeks and a clear lead, and days still to come never count.
- Be warm about what happened and never scold. Overspending is stated plainly with a way forward.
- A story moves only when tapped or by the arrow keys. It never plays by itself.

## Charts

`charts.js` and `charts.css` draw every chart with HTML and SVG. The same two files ship in PennyWise+ and PennyWise+ Finance: change both together.

- **One colour per meaning.** Income is blue, spending amber, money kept green, a shortfall red. Income and spending are not green and red, because many people cannot tell those apart.
- **Lengths before slices.** Ranked bars in one colour for "which is biggest". A ring only for shares of one total, with five parts at most and the rest as "Other".
- **Every chart can be read.** Point, tap or use the arrow keys. The figure above the chart changes, and a table is there for screen readers.
- **Movement shows change.** Bars go from the old value to the new one, and a number rolls only when it changed. Nothing loops, and reduced motion turns it all off.
- No gradients, glow, 3D or second y-axis.

## 3D art

- 3D is for rank coins, earned medals, jars, and one object per page (`page-*.webp`, from `tools/art/props.py`). Charts, buttons and icons stay flat.
- The jar holds what is left of the month's plan, in eleven steps (`art/jar-0` to `jar-10`). It is empty only when nothing is left. With no budget it shows the share of income kept. It repeats the figure beside it, so it is hidden from screen readers.
- Rendered in Blender by `tools/art/`. Transparent, no shadow, and readable in light and dark.
- A spin plays once, on a new rank or level or when the coin is pressed, and lands on the still image. With reduced motion, or if the frames cannot load, only the still shows.
- Locked ranks show a faded coin; locked awards stay a flat ring.
