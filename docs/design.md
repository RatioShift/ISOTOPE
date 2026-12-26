# DESIGN.md: Isotope Design System (v4, Four Cells)

This is the single source for tokens, components and logo. **Code blocks are canonical.** If prose and code disagree, stop and ask.

## Contents
1 Identity · 2 Architecture · 3 Colour · 4 Category colours · 5 Themes · 6 Typography · 7 Spacing & Layout · 8 Radius · 9 Elevation & Border · 10 Iconography · 11 Motion & State · 12 Components · 13 Logo · Appendices

## 1. Identity
**Isotope:** one mess, four kinds of money, four cells.

| Area | Principle |
|---|---|
| Logo | Unequal mass, fixed places |
| Type and icons | Same element, different mass |
| Spacing | Isotope bond: one unit (4px), different multiples |
| Radius | Same shape, different size |
| Elevation | Ground state: rest flat, rise only when excited |
| Motion | Excite, then decay |
| Components | One atom, many isotopes |

**Fixed quad order:** Meals (top left), Utility (top right), Seat rent (bottom left), Your bazar (bottom right).

**Never break these**
- Money owed is hollow, sent is striped, verified is solid. A word always accompanies the state.
- Only the manager's verification makes a payment solid.
- Components use tokens, not raw values.
- The logo is never themed or redrawn.
- No runtime CDN in production.
- Hit areas are 48×48 (calendar day 44×48). Figures are never truncated.

## 2. Architecture
- **Layers:** primitive → semantic (sections 3–11) → component (section 12). Components read semantic tokens only.
- **Naming:** component tokens are `--iso-{component}-{property}`; motion and state tokens also start with `--iso-`.
- **Theme switch:** light is `:root`; dark is `[data-theme="dark"]` on `<html>`. There is no `.dark` class.
- **CSS order:** follow document order, with 12.12 last. Custom properties resolve at computed-value time, so token order is free; rule order matters at equal specificity.

## 3. Colour Tokens (32 semantic)
| Group | Count | Prefix |
|---|---|---|
| Brand | 4 | `--brand-*` |
| Background | 6 | `--bg-*` |
| Text and icon | 5 | `--text-*`, `--icon-default` |
| Border | 4 | `--border-*`, `--divider-hairline` |
| Status | 8 | `--status-*` |
| Navigation | 5 | `--nav-*`, `--fab-*` |

```css
/* Isotope v4 : Four Cells. 32 semantic tokens */
:root {
  /* Brand */
  --brand-primary: #141F2C;
  --brand-primary-hover: #2C394A;
  --brand-primary-soft: #E6EAEF;
  --brand-secondary: #026C66;
  /* Background */
  --bg-canvas: #F2F4F6;
  --bg-surface: #FDFDFE;
  --bg-surface-elevated: #FFFFFF;
  --bg-surface-subtle: #E9ECEF;
  --bg-overlay: rgba(12, 17, 24, 0.50);
  --bg-header: rgba(242, 244, 246, 0.92);
  /* Text & icon */
  --text-primary: #131A24;
  --text-secondary: #3D444E;
  --text-muted: #5D646D;
  --text-inverse: #FFFFFF;
  --icon-default: #454E59;
  /* Border */
  --border-subtle: #E1E3E6;
  --border-strong: #7D848C;
  --border-focus: #345FCF;
  --divider-hairline: #E7E9EB;
  /* Status */
  --status-success-fg: #206B38;
  --status-success-bg: #DFF6E2;
  --status-warning-fg: #8B5014;
  --status-warning-bg: #FFEDD6;
  --status-danger-fg: #B32228;
  --status-danger-bg: #FEEAE9;
  --status-info-fg: #2C56A8;
  --status-info-bg: #E6EFFF;
  /* Navigation */
  --nav-bg: #FFFFFF;
  --nav-item-active: #141F2C;
  --nav-item-inactive: #5D646D;
  --fab-bg: #141F2C;
  --fab-fg: #FFFFFF;
}

[data-theme="dark"] {
  /* Brand */
  --brand-primary: #ECEFF2;
  --brand-primary-hover: #D0D5DB;
  --brand-primary-soft: #262C33;
  --brand-secondary: #6DCAC2;
  /* Background */
  --bg-canvas: #0A0C10;
  --bg-surface: #13161B;
  --bg-surface-elevated: #1D2126;
  --bg-surface-subtle: #23272C;
  --bg-overlay: rgba(0, 0, 0, 0.70);
  --bg-header: rgba(10, 12, 16, 0.92);
  /* Text & icon */
  --text-primary: #ECEFF2;
  --text-secondary: #BDC1C7;
  --text-muted: #9A9FA6;
  --text-inverse: #0E141D;
  --icon-default: #AFB5BC;
  /* Border */
  --border-subtle: #2A2E34;
  --border-strong: #727880;
  --border-focus: #86ACFF;
  --divider-hairline: #23272B;
  /* Status */
  --status-success-fg: #85CF95;
  --status-success-bg: #172F1D;
  --status-warning-fg: #EFB46F;
  --status-warning-bg: #3A2710;
  --status-danger-fg: #F58B88;
  --status-danger-bg: #451B1B;
  --status-info-fg: #95B5EE;
  --status-info-bg: #1A2844;
  /* Navigation */
  --nav-bg: #0F1216;
  --nav-item-active: #ECEFF2;
  --nav-item-inactive: #9A9FA6;
  --fab-bg: #ECEFF2;
  --fab-fg: #0E141D;
}
```

`--border-subtle` is decorative only; a control's boundary uses `--border-strong`. Status colours are for messages, not payment state.

## 4. Category Colours (12, plus 1 line colour)
```css
/* Logo cells (not part of the 32): one colour per kind of money */
:root {
  --cell-rent: #193BA1;
  --cell-rent-on: #FFFFFF;
  --cell-rent-soft: #E4EDFF;
  --cell-meals: #EDB345;
  --cell-meals-on: #2F1902;
  --cell-meals-soft: #FFEED0;
  --cell-bazar: #01635B;
  --cell-bazar-on: #FFFFFF;
  --cell-bazar-soft: #D4F5F0;
  --cell-utility: #B350AC;
  --cell-utility-on: #FFFFFF;
  --cell-utility-soft: #FAE8F8;
}
[data-theme="dark"] {
  --cell-rent: #81A8FF;
  --cell-rent-on: #040B22;
  --cell-rent-soft: #18274B;
  --cell-meals: #F7BC50;
  --cell-meals-on: #271300;
  --cell-meals-soft: #3C2607;
  --cell-bazar: #7EE7D9;
  --cell-bazar-on: #001613;
  --cell-bazar-soft: #00312C;
  --cell-utility: #D85891;
  --cell-utility-on: #1D030E;
  --cell-utility-soft: #451A2D;
}
```

The thirteenth token, `--cell-meals-line` (light `#A8720F`, dark `#F7BC50`), is declared in 9.1.

**Calculated contrast** (from the hex values)

| Theme · cell | `-on` on solid | `--text-primary` on soft | line on soft | line on surface |
|---|---|---|---|---|
| Light · Rent | 9.63 | 14.87 | 8.19 | 9.47 |
| Light · Meals | 8.83 | 15.32 | 3.62 | 4.07 |
| Light · Bazar | 7.15 | 15.09 | 6.17 | 7.03 |
| Light · Utility | **4.51** | 14.96 | 3.85 | 4.43 |
| Dark · Rent | 8.34 | 12.72 | 6.28 | 7.75 |
| Dark · Meals | 10.40 | 12.36 | 8.33 | 10.59 |
| Dark · Bazar | 12.74 | 12.33 | 9.70 | 12.36 |
| Dark · Utility | 5.34 | 12.65 | 3.98 | 4.94 |

Light Utility barely passes 4.5:1, so never tint or fade a solid Utility fill.

---

## 5. Themes

| Theme | Status |
|---|---|
| Four Cells | **Default** |
| Neel Orbit | Optional |
| Mulberry Nucleus | Optional |

**Locked for v4:** only Four Cells is defined (sections 3 and 4). Neel Orbit and Mulberry Nucleus are reserved and deferred: do not invent their values or ship a picker for them yet.

Themes change color tokens only. Typography is identical in every theme and in light and dark mode.

## 6. Typography Tokens (12 roles) — Final (V4)

### 6.1 Families
```css
:root {
  --font-sans: 'IBM Plex Sans Variable', 'IBM Plex Sans',
               'Noto Sans Bengali Variable', 'Noto Sans Bengali',
               system-ui, sans-serif;
}
```
- IBM Plex Sans renders Latin text and digits. Noto Sans Bengali renders Bangla and `৳`. Keep this order.
- No third family. Formulas do not use a monospace font.
- Both are under the SIL Open Font License. Self-host WOFF2 (Latin + Bengali subsets), precache them in the service worker, and use `font-display: swap`. No runtime CDN dependency.

### 6.2 Weights
| Token | Value | Use |
|---|---|---|
| `--weight-regular` | 400 | reading text |
| `--weight-medium` | 500 | labels, micro |
| `--weight-semibold` | 600 | titles, figures, buttons |
| `--weight-bold` | 700 | due figures, wordmark heavy `o` |
| `--weight-wordmark-light` | 200 | wordmark light `o` only |

No other weights, no italics, no faux styles (`font-synthesis: none`).

### 6.3 Scale
Sizes are in `rem` (base 16px) so the user's font-size setting is respected.

| Role | Size / line (px) | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 36 / 44 | 600 | -0.01em | The one hero figure on a screen (net due). Figures only |
| `kpi` | 24 / 32 | 600 | 0 | Meal rate, meal count, bazar total |
| `title-lg` | 20 / 30 | 600 | 0 | Page title, bottom sheet title, mess name |
| `title-md` | 17 / 26 | 600 | 0 | Card and section heading, header month |
| `body-lg` | 16 / 26 | 400 | 0 | Inputs, notices, long reading |
| `body` | 15 / 24 | 400 | 0 | Default text, list row titles |
| `amount` | 15 / 24 | 600 | 0 | Money and meal figures in rows and tables |
| `button` | 15 / 24 | 600 | 0 | Buttons, tabs, segmented control |
| `label` | 13 / 20 | 500 | 0 | Field labels, chips, copy action |
| `formula` | 13 / 22 | 400 | 0 | Calculation breakdowns |
| `caption` | 12 / 18 | 400 | 0 | Dates, helper text, metadata |
| `micro` | 11 / 16 | 500 | 0 | Bottom nav labels, badges. Bangla: 2 words max |

11px is the floor. Nothing is smaller.

**Desktop (`>= 768px`):** only `display` (44 / 52) and `title-lg` (24 / 34) change.

### 6.4 CSS
```css
:root {
  --display:  600 2.25rem/2.75rem var(--font-sans);
  --kpi:      600 1.5rem/2rem var(--font-sans);
  --title-lg: 600 1.25rem/1.875rem var(--font-sans);
  --title-md: 600 1.0625rem/1.625rem var(--font-sans);
  --body-lg:  400 1rem/1.625rem var(--font-sans);
  --body:     400 0.9375rem/1.5rem var(--font-sans);
  --amount:   600 0.9375rem/1.5rem var(--font-sans);
  --button:   600 0.9375rem/1.5rem var(--font-sans);
  --label:    500 0.8125rem/1.25rem var(--font-sans);
  --formula:  400 0.8125rem/1.375rem var(--font-sans);
  --caption:  400 0.75rem/1.125rem var(--font-sans);
  --micro:    500 0.6875rem/1rem var(--font-sans);
}
@media (min-width: 768px) {
  :root {
    --display:  600 2.75rem/3.25rem var(--font-sans);
    --title-lg: 600 1.5rem/2.125rem var(--font-sans);
  }
}

:root {
  --weight-regular: 400; --weight-medium: 500; --weight-semibold: 600;
  --weight-bold: 700; --weight-wordmark-light: 200;
}

body { font: var(--body); font-synthesis: none; }

.t-display  { font: var(--display); letter-spacing: -0.01em; }
.t-kpi      { font: var(--kpi); }
.t-title-lg { font: var(--title-lg); }
.t-title-md { font: var(--title-md); }
.t-body-lg, input, select, textarea { font: var(--body-lg); }
.t-body     { font: var(--body); }
.t-amount   { font: var(--amount); }
.t-button, button { font: var(--button); }
.t-label    { font: var(--label); }
.t-formula  { font: var(--formula); }
.t-caption  { font: var(--caption); }
.t-micro    { font: var(--micro); }

/* Keep LAST: the `font` shorthand resets font-variant-numeric */
body, input, select, textarea, button, [class^="t-"], [class*=" t-"] {
  font-variant-numeric: tabular-nums lining-nums;
}
.num { white-space: nowrap; }
```

### 6.5 Numbers and money
- Figures use Latin digits (0–9) everywhere, including inside Bangla sentences.
- `৳` sits before the number with no space: `৳1,250`. Negative: `−৳250` (U+2212).
- Lakh grouping: `৳1,23,456` via `Intl.NumberFormat('en-IN')`.
- Whole taka amounts show no decimals (`৳630`); amounts with paisa show 2 (`৳2,340.40`); meal rate always shows 2; meals show up to 1 (`12.5`). Calculate at full precision and round only for display.
- Wrap each figure with its `৳` or unit in `.num`; use a non-breaking space before units (`12.5 মিল`).
- Right-align figure columns.
- A figure is never truncated or ellipsized. The name or description beside it truncates instead.
- Due and credit are shown with a word or sign, never color alone.

Formula example (breaks only between terms):
`মিল রেট = ৳18,450 ÷ 352.5 = ৳52.34`

### 6.6 Bangla rules
- Set `lang="bn"` on Bangla content.
- Never apply `letter-spacing` to Bangla (including in `display`); it breaks the headline (মাত্রা) connection.
- No all-caps styling.
- Do not reduce line heights below the table, and give text containers `min-height`, not fixed `height`, so vowel signs and conjuncts are not clipped.

### 6.7 Text color pairing
| Text | Token |
|---|---|
| Titles, body, figures | `--text-primary` |
| Descriptions, labels | `--text-secondary` |
| Captions, metadata | `--text-muted` |
| On filled brand surfaces | `--text-inverse` |

### 6.8 Usage rules
- Components use role tokens only; no raw font sizes or weights.
- One `display` per screen at most.
- Zoom is never disabled; layouts must survive 200% text size.

### 6.9 Isotope identity
Idea: same element, different mass. Family and size stay fixed; weight changes.

**Mass (figure weight follows payment state)**

| Token | Weight | State | Label shown with it |
|---|---|---|---|
| `--mass-due` | 700 | unpaid | Due |
| `--mass-live` | 600 | sent, awaiting manager | Verifying |
| `--mass-settled` | 400 | verified by manager | Paid / Verified |

Applies to `display`, `kpi` and `amount` figures that have a payment state. Figures with no state (meal rate, bills list) keep their role weight. Weight never replaces the text label. The change animates over 600ms and is instant under `prefers-reduced-motion`.

```css
:root { --mass-due: 700; --mass-live: 600; --mass-settled: 400; }
/* declare after the .t-* role classes, or `font` overrides them */
.is-due     { font-weight: var(--mass-due); }
.is-live    { font-weight: var(--mass-live); }
.is-settled { font-weight: var(--mass-settled); }
/* the next two rules are superseded by 11.3 */
.is-due, .is-live, .is-settled { transition: font-weight .6s; }
@media (prefers-reduced-motion: reduce) {
  .is-due, .is-live, .is-settled { transition: none; }
}
```

**Wordmark**
- `Isotope` in IBM Plex Sans 600, tracking -0.01em; first `o` 200, second `o` 700.
- Used in the splash screen, month-complete screen and brand header. Never applied to other words.
- Export as SVG outlines for icons, print and share images. The four-cell logo is unchanged.

**Mass number (meals this month)**
- A superscript before a member or mess name: `⁴⁶You`, `²¹⁰Green House`.
- Style: `micro`, `--text-muted`, built with `<sup>` (not Unicode superscript characters).
- The mess number equals the sum of its members. Hidden when 0.
- Screen readers hear the full meaning, e.g. “You, 46 meals this month”.

### 6.10 Check on a real device
- [ ] `৳` aligns with Latin digits in `display`, `kpi`, `amount`
- [ ] `কৃ`, `ক্ষ্ম`, `ন্ত্রু`, `র্কি` are not clipped in any role
- [ ] Digit columns align in the transaction log
- [ ] Bangla stays readable at `micro` on a low-end Android phone
- [ ] Fonts load offline in the installed PWA
- [ ] The three mass weights and both wordmark `o`s are clearly different

---

## 7. Spacing & Layout Tokens

**Principle (Isotope bond):** one unit (4px), different multiples. The more closely two things are bonded, the closer they sit.

### 7.1 CSS
```css
:root {
  /* Primitives: used only to define semantic tokens */
  --space-0-5: .125rem; --space-1: .25rem; --space-2: .5rem;  --space-3: .75rem;
  --space-4: 1rem;      --space-5: 1.25rem; --space-6: 1.5rem; --space-8: 2rem;
  --space-10: 2.5rem;   --space-12: 3rem;

  /* Bond distance (between things) */
  --gap-tight: var(--space-1);     /* label ↔ value */
  --gap-related: var(--space-2);   /* icon ↔ text, chips */
  --gap-quad: var(--space-2);      /* Four Cells */
  --gap-card: clamp(.75rem, .5833rem + .7407vw, 1.25rem);      /* cards in one group */
  --gap-section: clamp(1.5rem, 1.1667rem + 1.4815vw, 2.5rem);   /* between groups */

  /* Inset (inside things) */
  --gutter: clamp(1rem, .6667rem + 1.4815vw, 2rem);
  --pad-card: clamp(1rem, .8333rem + .7407vw, 1.5rem);
  --pad-tile: var(--space-3);
  --pad-row-x: var(--space-4);     /* same as card: one text keyline */
  --pad-row-y: var(--space-2);
  --pad-sheet: var(--space-4);

  /* Sizes */
  --size-touch: 3rem;      /* 48: minimum hit area */
  --size-control: 3rem;    /* 48: button, input */
  --size-row: 3.5rem;      /* 56: list row min-height */
  --size-header: 3.5rem;   /* 56 */
  --size-nav: 4rem;        /* 64, excluding safe area */
  --size-fab: 3rem;        /* 48 */
  --size-icon: 1.5rem;     /* 24 */
  --size-avatar: 2rem;     /* 32 */

  /* Layout */
  --shell-max: 30rem;      /* 480: mobile UI on 480–767 */
  --content-max: 72rem;    /* 1152 */
  --sidebar-width: 16rem;  /* provisional until desktop design */
  --quad-columns: minmax(0,4fr) minmax(0,3fr);
  --quad-row-top: 5.5rem;  /* 88 min */
  --quad-row-bottom: 8rem; /* 128 min */
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --scroll-clearance: calc(var(--size-nav) + var(--safe-bottom) + var(--space-6));
}
/* snap fluid values back to the 4px grid */
@supports (width: round(1px, 1px)) {
  :root {
    --gutter: round(nearest, clamp(1rem, .6667rem + 1.4815vw, 2rem), .25rem);
    --pad-card: round(nearest, clamp(1rem, .8333rem + .7407vw, 1.5rem), .25rem);
    --gap-card: round(nearest, clamp(.75rem, .5833rem + .7407vw, 1.25rem), .25rem);
    --gap-section: round(nearest, clamp(1.5rem, 1.1667rem + 1.4815vw, 2.5rem), .25rem);
  }
}
@media (max-width: 359.98px) { :root { --gutter: .75rem; } }
```

### 7.2 Breakpoints
CSS variables do not work inside `@media`, so these are fixed constants.

| Width | Layout |
|---|---|
| `< 360px` | `--gutter` becomes 12px |
| `360–767px` | Mobile UI, bottom nav, 4 columns |
| `768–1023px` | Dashboard, 8 columns, grid gap `--gap-card` |
| `≥ 1024px` | Dashboard with sidebar, 12 columns, grid gap `--gap-card` |

### 7.3 Two UIs, one token set
The 48rem breakpoint changes the **structure**. `clamp()` changes the **size** smoothly inside each structure.

| Token | 360px | 768px | 1440px |
|---|---|---|---|
| `--gutter` | 16 | 24 | 32 |
| `--pad-card` | 16 | 20 | 24 |
| `--gap-card` | 12 | 16 | 20 |
| `--gap-section` | 24 | 32 | 40 |

Touch targets, control heights and the 4–8px gaps never scale.

```css
.page  { width: min(100% - 2 * var(--gutter), var(--content-max)); margin-inline: auto; }
.shell { min-height: 100dvh; padding-inline: max(0px, env(safe-area-inset-left)) max(0px, env(safe-area-inset-right)); }
.sheet { max-height: min(85dvh, 40rem); overflow-y: auto; }

/* desktop shell */
@media (min-width: 48rem) { .shell { display: grid; grid-template-columns: 5rem minmax(0, 1fr); } }
@media (min-width: 64rem) { .shell { grid-template-columns: clamp(15rem, 18vw, 18rem) minmax(0, 1fr); } }

/* cards flow without breakpoints */
.cards { display: grid; gap: var(--gap-card);
         grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }

/* Four Cells responds to its own width, not the screen */
.quad-wrap { container: quad / inline-size; }
.quad { display: grid; gap: var(--gap-quad); grid-template-columns: var(--quad-columns);
  /* fallback where cqi is unsupported */
  grid-template-rows: minmax(var(--quad-row-top), auto) minmax(var(--quad-row-bottom), auto); }
.quad { grid-template-rows: minmax(clamp(5.5rem, 26cqi, 8rem), auto) minmax(clamp(8rem, 38cqi, 11rem), auto); }
@container quad (min-width: 40rem) {
  .quad { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: minmax(8rem, auto); }
}
```
The sidebar widths above replace `--sidebar-width` and stay provisional until the desktop design.

### 7.4 Rules
- Components use semantic tokens. No raw px for spacing.
- Group spacing is at least double the spacing inside the group (12 → 24).
- Every tappable element has a 48×48 hit area, even if it looks smaller. Exception: calendar days, at least 44 wide × 48 tall.
- Use `min-height`, never fixed height, for rows, tiles, header and nav.
- Header adds `--safe-top`; nav and bottom sheet add `--safe-bottom`. Apply each inset once.
- Scroll areas under a fixed nav end with `--scroll-clearance`.
- A `.quad` always sits inside a `.quad-wrap`.
- A bottom sheet takes both classes: `.sheet` (size) and `.iso-sheet` (motion, 11.3).
- Quad order is fixed: Meals, Utility, Seat rent, Your bazar.
- Screen text aligns on two keylines: gutter (16) and gutter + card padding (32, plus any border).

### 7.5 Check on a real device
- [ ] 320px wide: quad figures do not clip
- [ ] 200% text size: nothing overlaps
- [ ] Gesture bar does not cover the nav in the installed PWA
- [ ] (+) and Copy are easy to hit with one thumb

---

## 8. Radius Tokens

**Principle: same shape, different size.** Isotope's signature corner is a ratio, so it stays the same shape at any size.

### 8.1 CSS
```css
:root {
  /* Scale */
  --radius-none: 0;
  --radius-xs: .125rem;  /* 2  */
  --radius-sm: .5rem;    /* 8  */
  --radius-md: .75rem;   /* 12 */
  --radius-lg: 1rem;     /* 16 */
  --radius-xl: 1.5rem;   /* 24 */
  --radius-full: 9999px;

  /* Isotope signature: soft 3/8, tight 1/8 (top right). Squares only */
  --radius-signature: 37.5% 12.5% 37.5% 37.5%;
  --radius-quad-outer: 2.25rem; /* 36 */

  /* Aliases: components use these */
  --radius-indicator: var(--radius-xs);
  --radius-chip: var(--radius-sm);
  --radius-control: var(--radius-md);
  --radius-card: var(--radius-lg);
  --radius-modal: var(--radius-xl);
  --radius-sheet: var(--radius-xl) var(--radius-xl) 0 0;
  --radius-pill: var(--radius-full);
  --radius-fab: var(--radius-signature);     /* 48px → 18 / 6 */
  --radius-avatar: var(--radius-signature);  /* 32px → 12 / 4 */
}

/* Four Cells: large corners on one diagonal */
.quad > * { border-radius: var(--radius-card); }
.quad > :nth-child(1) { border-top-left-radius: var(--radius-quad-outer); }
.quad > :nth-child(4) { border-bottom-right-radius: var(--radius-quad-outer); }

/* Wide quad: applies only inside a named container, so it cannot fall back to viewport size */
.quad-wrap { container: quad / inline-size; }
@container quad (min-width: 28rem) { .quad { --radius-quad-outer: 3rem; } }

.list-group { border-radius: var(--radius-card); overflow: clip; }
:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px; }
```

### 8.2 Component map
| Component | Token |
|---|---|
| Calendar meal mark, progress segment | `indicator` |
| Badge, chip, receipt thumbnail | `chip` |
| Button, input, select, segmented control, calendar day | `control` |
| Card, list group, quad tile, toast, desktop table frame | `card` |
| Dialog | `modal` |
| Bottom sheet | `sheet` |
| Toggle, grab handle, notification dot | `pill` |
| Member avatar (32px or larger) | `avatar` |
| Center (+) button | `fab` |
| Header, bottom nav, sidebar, table cells | `none` |

### 8.3 Rules
- **Concentric corners:** `inner = max(--radius-xs, outer − inset)`.
- The signature shape appears on the avatar and (+) only. Scarcity keeps it recognisable.
- The tight corner is always top right and is never mirrored.
- Radius does not change between themes or light and dark.

### 8.4 Logo and app icon
- The logo is an SVG asset with its own geometry. UI radius tokens never apply to it.
- Maskable PWA icon: full-bleed square background, mark no wider than **58%** of the canvas, so it stays inside the safe circle (radius 40% of icon width).
- Export separate `any` and `maskable` icons.
- Check 16 and 20px exports by eye: the mark must read as four cells.

---

## 9. Elevation & Border Tokens

**Principle: ground state.** An atom rests in its lowest energy state and rises only when excited. Isotope surfaces rest flat. Height is for things that float, cover or respond, and it goes back down.

### 9.1 CSS
```css
:root {
  --shadow-key: rgb(20 31 44 / .10);      /* brand navy, not pure black */
  --shadow-ambient: rgb(20 31 44 / .14);
  --cell-meals-line: #A8720F;             /* --cell-meals is only 1.7:1 as a line */

  --border-width: 1px;
  --border-width-state: 1.5px;
  --border-width-focus: 2px;
  --focus-offset: 2px;

  --z-sticky: 10; --z-fab: 20; --z-scrim: 30; --z-overlay: 40; --z-toast: 50;
}
[data-theme="dark"] {
  --shadow-key: rgb(0 0 0 / .40);
  --shadow-ambient: rgb(0 0 0 / .56);
  --cell-meals-line: #F7BC50;
}
/* declared on both so var() re-resolves in dark */
:root, [data-theme="dark"] {
  --elevation-ground: none;
  --elevation-lifted: 0 1px 2px var(--shadow-key), 0 1px 3px var(--shadow-ambient);
  --elevation-float:  0 2px 4px var(--shadow-key), 0 8px 16px var(--shadow-ambient);
  --elevation-over:   0 4px 8px var(--shadow-key), 0 16px 32px var(--shadow-ambient);
  /* not a 5th level: "over" cast upward, for bottom sheets */
  --elevation-sheet:  0 -4px 8px var(--shadow-key), 0 -16px 32px var(--shadow-ambient);

  --line-divider: var(--border-width) solid var(--divider-hairline); /* inside a group */
  --line-edge:    var(--border-width) solid var(--border-subtle);    /* edge of a surface */
  --line-control: var(--border-width) solid var(--border-strong);    /* edge of a control, 3:1+ */
}
```

### 9.2 Elevation map
| Level | Surface | Edge | Components |
|---|---|---|---|
| `ground` | `--bg-surface` | `--line-edge` | Card, list group, desktop table |
| `ground` | own fill | state border | Four Cells |
| `ground` | `--bg-header`, `--nav-bg` | `--line-edge` on the content side | Header (line only after scroll), bottom nav, sidebar |
| `lifted` | `--bg-surface-elevated` | none | Segmented thumb, toggle knob, pressed FAB |
| `float` | `--fab-bg` | transparent | Center (+) |
| `float` | `--bg-surface-elevated` | `--line-edge` | Menu, toast |
| `over` / `sheet` | `--bg-surface-elevated` + `--bg-overlay` | `--line-edge` | Dialog / bottom sheet |

There are four levels (`ground`, `lifted`, `float`, `over`). `--elevation-sheet` is `over` cast upward, not a fifth level.

### 9.3 State borders (Isotope identity)
Fill shows payment state; in forced-colors mode the **line carries the mass**.

| State | Normal | Forced colors |
|---|---|---|
| Due | soft fill + 1.5px cell-colour line | 3px solid |
| Verifying | stripes | dashed |
| Settled | solid fill | 1.5px solid |

The text label (Due, Verifying, Paid) is always shown. `.tile` is the base form; components use `.iso-charge` (12.3).

```css
.tile { border: var(--border-width-state) solid transparent; }
.tile.is-due { border-color: var(--line-cell); }
.k-rent    { --line-cell: var(--cell-rent); }
.k-meals   { --line-cell: var(--cell-meals-line); }
.k-bazar   { --line-cell: var(--cell-bazar); }
.k-utility { --line-cell: var(--cell-utility); }

.fab { border: var(--border-width) solid transparent; box-shadow: var(--elevation-float); }
.fab:active { box-shadow: var(--elevation-lifted); }

/* after the stripes background: paint them under the border too */
.tile.is-live { background-origin: border-box; }

/* fallback: ::backdrop gets :root variables only from Chrome 122, Safari 17.4 */
.scrim, dialog::backdrop { background: var(--bg-overlay, rgb(12 17 24 / .5)); }
.scrim { position: fixed; inset: 0; z-index: var(--z-scrim); }

@media (forced-colors: active) {
  .tile.is-due  { border-width: 3px; }
  .tile.is-live { border-style: dashed; }
  .tile.is-settled { border-color: CanvasText; }
}
```

### 9.4 Inputs and focus
```css
input, select, textarea { border: var(--line-control); }
[aria-invalid="true"] {
  border-color: var(--status-danger-fg);
  outline: 1px solid var(--status-danger-fg);
  outline-offset: -2px; /* plus an error message */
}
:focus-visible {
  outline: var(--border-width-focus) solid var(--border-focus);
  outline-offset: var(--focus-offset);
}
/* list groups clip overflow, so draw the ring inside */
.list-group :focus-visible { outline-offset: calc(-1 * var(--border-width-focus)); }
/* fixed header and nav must not hide the focused item */
html {
  scroll-padding-top: calc(var(--size-header) + var(--safe-top));
  scroll-padding-bottom: var(--scroll-clearance);
}
```

### 9.5 Rules
- Four Cells and cards never cast a shadow, at rest or on hover. Hover on a clickable card changes the edge to `--border-strong`.
- On a resting screen only the (+) floats. Thumbs and knobs are `lifted` inside their own track.
- A `showModal()` dialog sits in the top layer, above every `z-index`. Render a toast raised during it inside the dialog.
- Never rely on a shadow alone: floating layers also have an edge or a solid fill.
- In dark mode, surface tone shows height first; shadow only supports it.
- One overlay at a time: no dialog on top of a sheet.
- Do not use `box-shadow` as a border or focus ring (forced colors removes it). Do not animate shadows.
- Shadows fall straight down (light from above).

### 9.6 Basis
- WCAG 2.2: 1.4.11 non-text contrast, 2.4.11 focus not obscured (AA), 2.4.13 focus appearance (AAA, adopted here).
- NN/g eyetracking (2017): weak clickability cues slow people down, so controls keep a visible fill or line.
- Ramachandran (1988): people read shading as if lit from above.
- `--border-subtle` is decorative (about 1.1–1.4:1). It is never the only boundary of a control.

### 9.7 Check on a real device
- [ ] Card edges are visible outdoors on a low-end Android phone
- [ ] Sheet, toast and menu separate clearly in dark mode
- [ ] Unpaid Meals line is visible in light mode
- [ ] Windows contrast theme: three tile states stay different
- [ ] 1.5px state line still reads on a 1x screen

---

## 10. Iconography Tokens

**Principle: same element, different mass.** One icon set on one grid. A selected icon keeps its shape and gains weight. Icon weight shows selection only, never payment state.

### 10.1 Library
- **Lucide**, outline only, 24px grid, round caps and joins. ISC license (some icons MIT, from Feather): ship both notices.
- Inline SVG, only the icons used, bundled and precached. Pin an exact version that includes `bangladeshi-taka`. No icon font, no runtime CDN, no emoji as UI icons.

### 10.2 CSS
```css
:root {
  --size-icon-xs: 1rem;      /* 16: beside caption, label */
  --size-icon-sm: 1.25rem;   /* 20: button, chip, input, row trailing */
  /* --size-icon: 1.5rem     24: from section 7; nav, header, row leading */
  --size-icon-lg: 3rem;      /* 48: empty state */

  /* stroke in 24-grid units. Rendered px = stroke x size / 24:
     xs 1.5, sm 1.67, default 1.75, lg 2.5, active (24px) 2.25 */
  --icon-stroke-xs: 2.25;
  --icon-stroke-sm: 2;
  --icon-stroke: 1.75;
  --icon-stroke-lg: 1.25;
  --icon-stroke-active: 2.25; /* 24px selected */

  --icon-indicator-w: 1rem;
  --icon-indicator-h: .1875rem;
}
.icon { width: var(--size-icon); height: var(--size-icon); flex: none;
        fill: none; stroke: currentColor; stroke-width: var(--icon-stroke);
        stroke-linecap: round; stroke-linejoin: round; }
.icon-xs { width: var(--size-icon-xs); height: var(--size-icon-xs); stroke-width: var(--icon-stroke-xs); }
.icon-sm { width: var(--size-icon-sm); height: var(--size-icon-sm); stroke-width: var(--icon-stroke-sm); }
.icon-lg { width: var(--size-icon-lg); height: var(--size-icon-lg); stroke-width: var(--icon-stroke-lg); }

/* selected nav item: colour + mass + nucleus bar */
.nav-item { position: relative; color: var(--nav-item-inactive); }
.nav-item[aria-current="page"] { color: var(--nav-item-active); }
.nav-item[aria-current="page"] .icon { stroke-width: var(--icon-stroke-active); }
.nav-item[aria-current="page"]::before {
  content: ""; position: absolute; top: 0; left: calc(50% - var(--icon-indicator-w) / 2);
  width: var(--icon-indicator-w); height: var(--icon-indicator-h);
  border-radius: var(--radius-indicator); background: currentColor;
}

/* Cell glyph: position = category */
.cg { display: inline-grid; grid-template-columns: 13px 8px;
      grid-template-rows: 8px 13px; gap: 2px; flex: none; }
.cg i { border-radius: 2px; border: 1px solid var(--border-strong); }
.cg i:nth-child(1) { border-top-left-radius: 45%; }
.cg i:nth-child(4) { border-bottom-right-radius: 45%; }
.cg i.on { background: var(--line-cell); border-color: var(--line-cell); } /* --line-cell: section 9.3 */

@media (forced-colors: active) {
  .nav-item[aria-current="page"]::before { background: CanvasText; }
  .cg i { border-color: CanvasText; }
  .cg i.on { background: CanvasText; }
}
```

### 10.3 Cell glyph (Isotope identity)
The Four Cells layout shrunk to 23px. One cell is filled, in the fixed order:

| Position | Category | Picker icon |
|---|---|---|
| Top left | Meals | `utensils` |
| Top right | Utility | `zap` |
| Bottom left | Seat rent | `bed-single` |
| Bottom right | Your bazar | `shopping-basket` |

Use the glyph in lists and chips, the picker icon in add and choose screens. Never both on one row. The category name is always visible; the glyph is `aria-hidden`.

### 10.4 Icon map
| Use | Lucide |
|---|---|
| Home, Mess, Add, Calendar, More | `house`, `users`, `plus`, `calendar-days`, `ellipsis` |
| Due, Verifying, Settled | `circle-alert`, `clock`, `check` |
| Taka, receipt | `bangladeshi-taka`, `receipt-text` |
| Copy, edit, delete, share | `copy`, `pencil`, `trash-2`, `share-2` |
| Back, open, close, search | `arrow-left`, `chevron-right`, `x`, `search` |
| Notices, settings, photo | `bell`, `settings`, `camera` |

With the four picker icons in 10.3, the bundle is 25 icons. (+) is `plus`.

One meaning per icon, one icon per meaning.

### 10.5 Color
| Context | Token |
|---|---|
| Default | `--icon-default` |
| Beside text, inside buttons | `currentColor` |
| Nav | `--nav-item-active` / `--nav-item-inactive` |
| Status | `--status-*-fg` |

Cell colours are for the glyph and the cells, not for general icons.

### 10.6 Rules
- Icons have a text label. Only back, close, search and (+) may stand alone, each with an `aria-label` on the button.
- The center (+) is an `.iso-fab`, not a `.nav-item`: it never gets `aria-current`, so the nucleus bar cannot land on it.
- Production markup holds the inline SVG itself. No `<i data-lucide>` placeholders, and never set `textContent` on an icon node. CDN scripts are tolerated only in throwaway demos.
- Delete and other risky actions always show the word.
- Decorative SVG: `aria-hidden="true" focusable="false"`.
- Icon to text gap is `--gap-related`; every tappable icon has a 48×48 hit area.
- Never use dollar-sign icons for money. In running text use the `৳` character, not the icon.
- Active and inactive nav colours differ by only 2.8:1 (light) and 2.3:1 (dark), so keep the bar and weight.

### 10.7 Basis
- NN/g: few icons are universally understood, so labels stay visible.
- WCAG 2.2: 1.4.1 (not colour alone), 1.4.11 (3:1 for meaningful graphics), 1.1.1 (text alternatives).
- Viget icon test: outline and solid differ little on light backgrounds, so one outline set is enough. Hollow white-on-black was slightly slower, so check dark mode.

### 10.8 Check on a real device
- [ ] Selected tab is obvious at a glance, outdoors and in dark mode
- [ ] 16px icons stay clear on a 1x screen
- [ ] Test users name the glyph's category correctly once labels have taught it
- [ ] Icons load offline

---

## 11. Motion & State Tokens

**Principle: excite, then decay.** A touch excites an element; it returns to ground like a decaying isotope, fast first, then settling. All tokens start with `--iso-`.

### 11.1 Motion tokens
```css
:root {
  --iso-half-life: 75ms;                            /* every time is a multiple */
  --iso-t1:  var(--iso-half-life);                  /* 75: press */
  --iso-t2:  calc(var(--iso-half-life) * 2);        /* 150: exit, fade */
  --iso-t4:  calc(var(--iso-half-life) * 4);        /* 300: sheet, dialog */
  --iso-t8:  calc(var(--iso-half-life) * 8);        /* 600: mass shift only */
  --iso-t16: calc(var(--iso-half-life) * 16);       /* 1200: one orbit */
  --iso-t64: calc(var(--iso-half-life) * 64);       /* 4800: toast stays */

  /* 4 half-lives of exponential decay, fitted as a bezier */
  --iso-ease-decay: cubic-bezier(.2, .58, .44, .9); /* arrive */
  --iso-ease-emit:  cubic-bezier(.56, .1, .8, .42); /* leave: mirror of decay */

  --iso-motion-press: var(--iso-t1) var(--iso-ease-decay);
  --iso-motion-enter: var(--iso-t4) var(--iso-ease-decay);
  --iso-motion-exit:  var(--iso-t2) var(--iso-ease-emit);
  --iso-motion-mass:  var(--iso-t8) var(--iso-ease-decay);

  --iso-travel: 1;          /* 0 = no sliding */
  --iso-press-scale: .96;

  --iso-loader-delay: 1s;   /* show no loader before this */
  --iso-long-wait: 10s;     /* then explain and offer retry */
}
@media (prefers-reduced-motion: reduce) {
  :root { --iso-travel: 0; --iso-press-scale: 1; --iso-t8: 0ms; }
}
```

### 11.2 State tokens
```css
:root {
  --iso-excite-hover: 8%;
  --iso-excite-press: 12%;
  --iso-inert: .4;          /* disabled */
}
.iso-act {
  --iso-excite: 0%;         /* ground */
  background-image: linear-gradient(color-mix(in srgb, currentColor var(--iso-excite), transparent) 0 0);
  transition: transform var(--iso-motion-press);
}
@media (hover: hover) { .iso-act:hover { --iso-excite: var(--iso-excite-hover); } }
.iso-act:active { --iso-excite: var(--iso-excite-press); transform: scale(var(--iso-press-scale)); }
.iso-act:disabled, .iso-act[aria-disabled="true"] {
  --iso-excite: 0%; opacity: var(--iso-inert); transform: none; cursor: not-allowed;
}
```

| State | Signal | ARIA |
|---|---|---|
| Ground (rest) | none | — |
| Hover (mouse only) | 8% layer | — |
| Press | 12% layer + scale (rows: no scale) | — |
| Focus | outline, section 9.4 | — |
| Selected | `--brand-primary-soft` or nucleus bar | `aria-selected` / `aria-current` |
| Inert (disabled) | 40% opacity + reason in text | `disabled` / `aria-disabled` |
| Busy | orbit glyph, label stays | `aria-busy` |
| Error | section 9.4 border + message | `aria-invalid` |

Filled primary buttons use `--brand-primary-hover` on hover instead of the layer. `aria-disabled` only looks disabled: block the action in code too.

### 11.3 Signature motions
```css
/* Mass shift: replaces the .6s in section 6.9 */
.is-due, .is-live, .is-settled {
  transition: font-weight var(--iso-motion-mass), background-color var(--iso-motion-mass),
              color var(--iso-motion-mass), border-color var(--iso-motion-mass),
              transform var(--iso-motion-press); /* keeps press motion on .iso-act */
}

/* Orbit loader: the cell glyph lights clockwise */
.iso-orbit i { border: 0; background: currentColor; opacity: .25;
               animation: iso-orbit var(--iso-t16) infinite; }
.iso-orbit i:nth-child(2) { animation-delay: var(--iso-t4); }
.iso-orbit i:nth-child(4) { animation-delay: calc(var(--iso-t4) * 2); }
.iso-orbit i:nth-child(3) { animation-delay: calc(var(--iso-t4) * 3); }
@keyframes iso-orbit { 0% { opacity: 1; } 25%, 100% { opacity: .25; } }

/* Sheet: enters by decay, leaves by emission, twice as fast */
.iso-sheet { opacity: 0; translate: 0 calc(var(--iso-travel) * 100%);
  transition: opacity var(--iso-motion-exit), translate var(--iso-motion-exit),
              display var(--iso-t2) allow-discrete, overlay var(--iso-t2) allow-discrete; }
.iso-sheet[open] { opacity: 1; translate: 0 0;
  transition: opacity var(--iso-motion-enter), translate var(--iso-motion-enter); }
@starting-style { .iso-sheet[open] { opacity: 0; translate: 0 calc(var(--iso-travel) * 100%); } }

@media (forced-colors: active) { .iso-orbit i { background: CanvasText; } }
```

### 11.4 Rules
- Feedback starts at once. Motion never blocks the next tap.
- Animate `transform`, `translate` and `opacity`. The mass shift is the only exception. Never animate shadows.
- Only the loader loops. Verifying stripes stay still.
- The (+) shape never rotates (section 8.3); rotate only its icon.
- A toast is never the only record of an error or a payment.

### 11.5 Basis
- Nielsen: about 0.1s feels instant; past 1s the flow of thought breaks; 10s is the attention limit.
- NN/g: most UI animation belongs in 100–500ms. The 600ms mass shift is a deliberate exception that blocks nothing.
- WCAG 2.2: 2.2.2 pause, stop, hide; 2.3.1 three flashes; 2.3.3 animation from interactions (AAA, adopted).
- Material 3 state layers (about 8–10%) as the reference; Isotope uses steps of 4.

### 11.6 Check on a real device
- [ ] Press feedback is visible outdoors
- [ ] Sheet stays smooth on a low-end Android phone
- [ ] With reduced motion on, nothing slides or scales
- [ ] Orbit loader is visible in dark mode and contrast themes

---

## 12. Component Tokens

**Principle: one atom, many isotopes.** Every component is a shell (surface), a nucleus (content) and a charge (state). The shell changes; the grammar never does.

### 12.1 Isotope grammar (the identity)
| Mark | Rule | Seen in |
|---|---|---|
| **Charge** | Money owed is hollow, sent is striped, verified is solid | Cell tile, pay button, month glyph, badge |
| **Mass** | Unpaid figures are heavy, settled ones light (6.9) | Every figure with a state |
| **Quad** | Four categories, fixed order and position | Tiles, month glyph, cell glyph |
| **Equation** | A computed total shows how it was made | Due hero, meal rate, statement |
| **Nucleus bar** | Selection is a small bar plus weight | Nav, sidebar, tabs |
| **Signature shape** | Avatar and (+) only | Scarcity (8.3) |

Charge is for payments only. It never decorates, and it never means upload, sync or loading.

### 12.2 Architecture and naming
- Layers: primitive → semantic (sections 5–11) → **component**. Components read semantic tokens only.
- Name: `--iso-{component}-{property}`, state as a suffix.
- Tokenize only what a component decides for itself. Colour, type and motion stay semantic.
- Declare on `:root, [data-theme="dark"]` and on every theme selector, so `var()` re-resolves per theme.

```css
:root, [data-theme="dark"] {
  --iso-btn-h: var(--size-control);
  --iso-btn-pad-x: var(--space-5);
  --iso-btn-radius: var(--radius-control);

  --iso-field-h: var(--size-control);
  --iso-field-pad-x: var(--space-4);
  --iso-field-radius: var(--radius-control);
  --iso-field-bg: var(--bg-surface);

  --iso-chip-h: 2rem;
  --iso-chip-radius: var(--radius-chip);

  --iso-card-bg: var(--bg-surface);
  --iso-card-pad: var(--pad-card);
  --iso-card-radius: var(--radius-card);

  --iso-row-h: var(--size-row);
  --iso-day-w: 2.75rem;                 /* 44 */
  --iso-day-h: var(--size-touch);
  --iso-switch-w: 3.25rem;
  --iso-switch-h: 2rem;

  --iso-stripe-angle: 135deg;
  --iso-stripe-gap: 5px;
  --iso-stripe-end: 7px;

  --iso-month-a: 1rem;                  /* long side of a glyph cell */
  --iso-month-b: .625rem;               /* short side */
}

/* category binding; --line-cell comes from 9.3 */
.k-rent    { --iso-k: var(--cell-rent);    --iso-k-on: var(--cell-rent-on);    --iso-k-soft: var(--cell-rent-soft); }
.k-meals   { --iso-k: var(--cell-meals);   --iso-k-on: var(--cell-meals-on);   --iso-k-soft: var(--cell-meals-soft); }
.k-bazar   { --iso-k: var(--cell-bazar);   --iso-k-on: var(--cell-bazar-on);   --iso-k-soft: var(--cell-bazar-soft); }
.k-utility { --iso-k: var(--cell-utility); --iso-k-on: var(--cell-utility-on); --iso-k-soft: var(--cell-utility-soft); }
.k-all     { --iso-k: var(--brand-primary); --iso-k-on: var(--text-inverse);
             --iso-k-soft: var(--brand-primary-soft); --line-cell: var(--border-strong); }
```

Base `.iso-card` and `.iso-btn` use `:where()` (zero specificity), so a charge class can always set their fill and line.

### 12.3 Charge: the core component state
| State | Class | Fill | Line | Weight | Word | Forced colors |
|---|---|---|---|---|---|---|
| Not billed | none | surface | edge | role | — | edge |
| Due | `.is-due` | soft | 1.5px | 700 | Due | 3px |
| Verifying | `.is-live` | stripes | none | 600 | Verifying | dashed |
| Settled | `.is-settled` | solid | none | 400 | Paid / Verified / Credited | 1.5px |

```css
.iso-charge { border: var(--border-width-state) solid transparent;
              background-color: var(--iso-k-soft); color: var(--text-primary); }
.iso-charge.is-due, .iso-charge.is-live, .iso-charge.is-settled { font-weight: var(--weight-regular); }
.iso-charge.is-due { border-color: var(--line-cell); }

/* two layers, so .iso-act press does not erase the stripes */
.iso-charge.is-live {
  background-image:
    linear-gradient(color-mix(in srgb, currentColor var(--iso-excite, 0%), transparent) 0 0),
    repeating-linear-gradient(var(--iso-stripe-angle),
      var(--iso-k-soft) 0 var(--iso-stripe-gap),
      var(--line-cell) var(--iso-stripe-gap) var(--iso-stripe-end));
  background-origin: border-box;
}
/* text never sits on bare stripes */
.iso-charge.is-live .iso-plate { background: var(--iso-k-soft);
  border-radius: var(--radius-indicator); padding-inline: var(--space-1); }

/* solid fills get no tint layer: it pushes Utility text below 4.5:1 */
.iso-charge.is-settled { background-color: var(--iso-k); background-image: none; color: var(--iso-k-on); }
.iso-charge.is-settled.iso-act:active { border-color: var(--iso-k-on); }

.iso-charge.is-due .iso-figure     { font-weight: var(--mass-due); }
.iso-charge.is-live .iso-figure    { font-weight: var(--mass-live); }
.iso-charge.is-settled .iso-figure { font-weight: var(--mass-settled); }

@media (forced-colors: active) {
  .iso-charge.is-due  { border-width: 3px; }
  .iso-charge.is-live { border-style: dashed; border-color: CanvasText; }
  .iso-charge.is-settled { border-color: CanvasText; }
}

/* Verifying is aria-disabled, but must not look disabled (beats .iso-act in 11.2) */
.iso-charge.is-live[aria-disabled="true"] { opacity: 1; transform: none; cursor: default; }
```

**Honest-state rules**
- Only the manager's verification makes something solid. No optimistic "Paid".
- Rejected payment: back to Due, with the reason in a notice.
- Offline: stays Due with "Not sent yet". It is not Verifying.
- Part payment: stays Due and shows the remaining amount.

### 12.4 Actions
| Variant | Fill | Text | Line | Use |
|---|---|---|---|---|
| Primary | `--brand-primary` | `--text-inverse` | none | One per view |
| Secondary | transparent | `--text-primary` | `--line-control` | Alternative |
| Quiet | transparent | `--text-primary` | none, underlined | Copy, View statement |
| Danger | `--status-danger-bg` | `--status-danger-fg` | `--status-danger-fg` | Delete, Reject |

```css
:where(.iso-btn) { min-height: var(--iso-btn-h); padding: var(--space-2) var(--iso-btn-pad-x);
  display: inline-flex; align-items: center; justify-content: center; gap: var(--gap-related);
  border: var(--border-width) solid transparent; border-radius: var(--iso-btn-radius);
  font: var(--button); background-color: transparent; color: var(--text-primary); }
.iso-btn--primary { --iso-excite-hover: 0%; background-color: var(--brand-primary); color: var(--text-inverse); }
@media (hover: hover) { .iso-btn--primary:hover { background-color: var(--brand-primary-hover); } }
.iso-btn--secondary { border: var(--line-control); }
.iso-btn.iso-charge { font-weight: var(--weight-semibold); }
.iso-btn--quiet { text-decoration: underline; text-underline-offset: .2em; }
.iso-btn--danger { background-color: var(--status-danger-bg); color: var(--status-danger-fg);
  border-color: var(--status-danger-fg); }
.iso-icon-btn { width: var(--size-touch); height: var(--size-touch); display: grid;
  place-items: center; border: 0; background-color: transparent; border-radius: var(--radius-control); }
.iso-fab { width: var(--size-fab); height: var(--size-fab); display: grid; place-items: center;
  background-color: var(--fab-bg); color: var(--fab-fg); border-radius: var(--radius-fab); }
```
Add `.iso-act` to all of these; `.iso-fab` also takes `.fab` (9.3).

**Pay button (signature).** One element, three charges:

| Stage | Markup | Label |
|---|---|---|
| Due | `.iso-btn--primary` | I have paid by bKash |
| Sent | `.iso-btn.iso-charge.k-all.is-live`, label in `.iso-plate`, `aria-disabled="true"` | Verifying |
| Verified | `.iso-btn.iso-charge.k-all.is-settled` | Verified ✓ |

Verifying is not "disabled": never apply 40% opacity. Block double submit in code and announce the change with `role="status"`.

**Verify card (manager).** Member, amount at `--mass-live`, method and time, then Verify (primary) and Reject (danger). Reject asks for a reason.

### 12.5 Inputs
| Component | Spec |
|---|---|
| Field | Label above, always visible; `body-lg`; `--line-control`; helper or error below in `caption` |
| Amount field | `৳` fixed prefix, `kpi` size, `inputmode="decimal"`, right-aligned |
| Meal stepper | − value +, two 48px buttons, value in `kpi`; step follows mess setting; never below 0 |
| Segmented | Track `--bg-surface-subtle`, inset 4; thumb `lifted`, radius = control − 4 |
| Switch | 52×32, knob `lifted`, state also written (On / Off) |
| Checkbox / radio | 24px mark, whole row is the target |
| Copy field | Number in `amount` + quiet Copy; label becomes "Copied" |

```css
.iso-field { min-height: var(--iso-field-h); padding: var(--space-2) var(--iso-field-pad-x);
  background: var(--iso-field-bg); border: var(--line-control); border-radius: var(--iso-field-radius);
  color: var(--text-primary); }
/* .iso-field sets `border`, so restate the error colour */
.iso-field[aria-invalid="true"] { border-color: var(--status-danger-fg); }
.iso-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: var(--space-1);
  background: var(--bg-surface-subtle); border-radius: var(--radius-control); }
.iso-seg > * { min-height: var(--size-touch); border: 0; background: transparent;
  border-radius: calc(var(--radius-control) - var(--space-1)); }
.iso-seg > [aria-pressed="true"] { background: var(--bg-surface-elevated); box-shadow: var(--elevation-lifted); }
@media (forced-colors: active) { .iso-seg > [aria-pressed="true"] { outline: 2px solid; outline-offset: -2px; } }
```

### 12.6 Containers and data
```css
:where(.iso-card) { background: var(--iso-card-bg); border: var(--line-edge);
  border-radius: var(--iso-card-radius); padding: var(--iso-card-pad); }
.iso-row { min-height: var(--iso-row-h); padding: var(--pad-row-y) var(--pad-row-x);
  display: grid; grid-template-columns: auto minmax(0,1fr) auto; align-items: center;
  column-gap: var(--space-3); }
.iso-row + .iso-row { border-top: var(--line-divider); }
.iso-chip { position: relative; min-height: var(--iso-chip-h); padding-inline: var(--space-3);
  display: inline-flex; align-items: center; gap: var(--gap-related);
  border-radius: var(--iso-chip-radius); font: var(--label); }
:where(.iso-chip) { border: var(--line-control); } /* zero specificity, so charge wins */
button.iso-chip::after { content: ""; position: absolute; inset: -.5rem 0; }

/* Month glyph: a member's four payments at a glance */
.iso-month { display: inline-grid; gap: 2px;
  grid-template-columns: var(--iso-month-a) var(--iso-month-b);
  grid-template-rows: var(--iso-month-b) var(--iso-month-a); }
.iso-month i { border: 1.5px solid var(--line-cell); border-radius: var(--radius-xs); }
.iso-month i:nth-child(1) { border-top-left-radius: 45%; }
.iso-month i:nth-child(4) { border-bottom-right-radius: 45%; }
.iso-month i.is-live { background: repeating-linear-gradient(var(--iso-stripe-angle),
  transparent 0 2px, var(--line-cell) 2px 3.5px); }
.iso-month i.is-settled { background: var(--line-cell); }
.iso-month i.is-due { background: var(--iso-k-soft); }
.iso-month i:not(.is-due, .is-live, .is-settled) { border: 1px dotted var(--border-strong); } /* not billed */
@media (forced-colors: active) {
  .iso-month i { border-color: CanvasText; }
  .iso-month i.is-live { border-style: dashed; }
  .iso-month i.is-settled { background: CanvasText; }
}
```

| Component | Anatomy and rule |
|---|---|
| Cell tile | `.iso-card.iso-charge.k-*`: name, `kpi` figure, state word. Quad corners per 8.1 |
| Due hero | Caption "Your due · date" → `display` figure → **equation** |
| Equation | `formula`, `--text-secondary`: `2,410.40 + 630 − 700 = 2,340.40`; wraps between terms |
| Member row | Avatar, mass number + name, month glyph + "3 of 4" |
| Transaction row | Cell glyph, title + method · date, `amount` |
| Calendar day | 44×48; one 5px square per meal; bazar duty = 1.5px `--cell-bazar` line; selected = primary fill |
| Desktop table | Card frame, hairlines, figures right-aligned, sticky header |

Month glyph is `aria-hidden`; the row text names each unpaid category.

### 12.7 Navigation and overlays
| Component | Surface | Rule |
|---|---|---|
| Header | `--bg-header`, line after scroll | Month in `title-md`; one trailing action |
| Bottom nav | `--nav-bg` | 4 tabs + (+) centre; `micro` label; nucleus bar |
| Sidebar | `--nav-bg` | Same icons and order; bar moves to the leading edge |
| Bottom sheet | `sheet` | For choosing and entering. Has a close button, not drag only |
| Dialog | `over`, `modal` radius | Only to confirm what cannot be undone. Button names the act: "Delete entry" |
| Menu | `float` | 48px rows |
| Toast | `float`, `card` radius | Stays `--iso-t64`; with an action (Undo) it stays until dismissed |
| Notice | `--status-*-bg` + `--status-*-fg`, icon + word | Inline, persistent |
| Empty state | 48px icon, one sentence, one button | No illustration |
| Loader | `.iso-orbit` | After 1s only |
| Month complete | Four solid tiles + wordmark | The only celebration |

### 12.8 Tool export (DTCG 2025.10 sample)
```json
{
  "space": { "5": { "$type": "dimension", "$value": { "value": 20, "unit": "px" } } },
  "button": { "padding-x": { "$type": "dimension", "$value": "{space.5}" } }
}
```

### 12.9 Rules
- Hit area 48×48; calendar day 44×48. (WCAG needs 24; Isotope goes larger.)
- Status colours are for messages. Payment state uses cell colour + charge.
- Undo for reversible acts (a meal entry); confirm only for irreversible ones.
- No new variant unless an existing one cannot carry the meaning.
- Labels wrap; buttons and rows grow. Never truncate a figure.

### 12.10 Basis
- W3C Design Tokens Community Group, Format Module 2025.10: aliases and component references.
- WCAG 2.2: 1.4.1, 1.4.3, 1.4.11, 2.2.1, 2.5.7, 2.5.8 (2.5.5 as target).
- Fitts (1954): frequent actions are large and near the thumb.
- Palmer (1992), common region: related facts share one surface.
- Kivetz et al. (2006), goal gradient: an unfinished month glyph invites completion.
- Von Restorff (1933): one distinct (+) stands out because nothing copies it.
- Romaniuk, *Building Distinctive Brand Assets* (2018): assets must be unique and repeated consistently.

### 12.11 Check on a real device
- [ ] Press a Verifying tile: stripes stay
- [ ] Month glyph's three charges are distinct at arm's length, outdoors, in dark mode
- [ ] Greyscale screenshot: Due, Verifying, Settled still differ
- [ ] Logo hidden: people who have used the app pick the Isotope screen out of five similar apps
- [ ] Pay → Verifying → Verified works with TalkBack
- [ ] 320px wide and 200% text: nothing clips

### 12.12 Final layer (paste after all other CSS)
The `font` shorthand in component classes resets `font-variant-numeric`, so restore it last.

```css
body, input, select, textarea, button, [class^="t-"], [class*=" t-"], .iso-btn, .iso-chip {
  font-variant-numeric: tabular-nums lining-nums;
}
```

---

## 13. Logo & App Icon: Isotope Master Mark

**Idea:** one mess, four kinds of money, four cells. Unequal mass, fixed places. The mark is the app's map.

### 13.1 Anatomy (230 × 230 grid)
| Cell | Category | x, y | w × h | Large corner |
|---|---|---|---|---|
| 1 | Meals | 0, 0 | 130 × 80 | top left |
| 2 | Utility | 150, 0 | 80 × 80 | none |
| 3 | Seat rent | 0, 100 | 130 × 130 | none |
| 4 | Your bazar | 150, 100 | 80 × 130 | bottom right |

- Sides are 13 : 8. Gap 20. Small corners 25. Large corners are elliptical: 45% of width × 45% of height.
- The **shape** (not the colours) mirrors across the diagonal from top right to bottom left: cell 1 folds onto cell 4; cells 2 and 3 fold onto themselves.
- UI radius tokens never apply. The SVG is the source of truth; never redraw it.

**What makes it ours (keep all four):** unequal 13:8 cells, two opposite large corners, four fixed colours, fixed positions.

### 13.2 Brand tokens (never themed)
Theme colours (`--cell-*`) change with the theme (Neel Orbit and Mulberry Nucleus, both deferred) and with dark mode. The logo must not.

```css
:root {
  --iso-logo-meals: #EDB345;   --iso-logo-meals-rev: #F7BC50;
  --iso-logo-utility: #B350AC; --iso-logo-utility-rev: #D85891;
  --iso-logo-rent: #193BA1;    --iso-logo-rent-rev: #81A8FF;
  --iso-logo-bazar: #01635B;   --iso-logo-bazar-rev: #7EE7D9;
  --iso-logo-ink: #141F2C;     --iso-logo-paper: #FDFDFE;
  --iso-logo-clear: 80;        /* grid units: one short side */
}
```

### 13.3 Variants
| Variant | Use | File |
|---|---|---|
| **Master** (light colours on paper) | Default everywhere | `isotope-mark.svg` |
| Reverse | On ink or dark surfaces | `isotope-mark-reverse.svg` |
| One colour | Print, stamp, engraving | `isotope-mark-ink.svg` |

Never put the light colours on ink: rent is 1.7:1 and bazar 2.3:1 there.

### 13.4 Sizes and space
- Clear space: one short side (80/230 of the mark) on every side.
- Under 64px, snap to pixels (long / short / gap):

| Size | 16 | 20 | 24 | 32 | 48 |
|---|---|---|---|---|---|
| Cells | 9/5/2 | 11/7/2 | 14/8/2 | 18/11/3 | 27/17/4 |
| Small corner | square | 2 | 2 | 3 | 5 |

At 16px the two large corners are hand-set pixel steps, with no soft pixels at whole-number zoom. From 20px up they are 45% curves, anti-aliased by nature.

`favicon-16.svg` switches to the reverse colours in dark mode, so the blue and teal cells stay visible on a dark tab (where the browser supports it).

- Minimum: 16px on screen.

### 13.5 Wordmark and lockup
- `Isotope`, IBM Plex Sans 600, tracking −0.01em, first `o` 200, second `o` 700. Always Latin.
- Horizontal lockup: word baseline = mark bottom; cap height = long side (130); gap = short side (80).
- The word takes ink or paper, never a cell colour.
- Convert to outlines before shipping.

### 13.6 App icon and export
| File | Purpose | Mark width |
|---|---|---|
| `icon-192.png`, `icon-512.png` | `any` | 64% |
| `icon-maskable-512.png` | `maskable`, full bleed | 58% (inside the 40% safe radius) |
| `icon-monochrome-512.png` | `monochrome` | 58% |
| `apple-touch-icon.png` (180) | iOS home screen | 64% |
| `favicon-16.svg` | Browser tab | 100% |

The rounded tile on the `any` icons (radius 22%) belongs to the container, not the mark. Maskable and Apple icons are square, full bleed; the system masks them.

Favicon and Apple icon go in HTML, not in the manifest:

```html
<link rel="icon" href="/favicon-16.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
```

Manifest (PNG files are sRGB):

```json
"icons": [
  { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
  { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
  { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" },
  { "src": "/icon-monochrome-512.png", "sizes": "512x512", "type": "image/png", "purpose": "monochrome" }
]
```
Precache every file. A native Android wrapper needs its own foreground at 46% or less.

### 13.7 The mark and its UI relatives
| Thing | What it is | Colours |
|---|---|---|
| Master Mark | The brand. Always four solid cells | `--iso-logo-*` |
| Cell glyph `.cg` | Category label, one cell filled | theme |
| Month glyph `.iso-month` | Payment state: hollow, striped, solid | theme |
| `.iso-orbit` | Loader | current colour |

A hollow, striped or partly filled glyph is never used as the logo.

### 13.8 Motion
Once, on launch only: cells fade in clockwise (1, 2, 4, 3). It never delays the app. Reduced motion: static.

```css
:root {
  --iso-logo-fade: var(--iso-t2);     /* 150 */
  --iso-logo-stagger: var(--iso-t2);  /* 150; total 600 = --iso-t8 */
}
```
Easing: `--iso-ease-decay`.

### 13.9 Accessibility
- Mark alone: `role="img" aria-label="Isotope"`. Beside the wordmark: `aria-hidden="true"`.
- Forced colours: all four cells `CanvasText`.

### 13.10 Never
Rotate, mirror, stretch, outline, add shadow or gradient, swap or recolour cells, equalise the cells, close the gap, add a fifth element, put text inside, place on a busy photo.

### 13.11 Proof before lock
"Recognised without text" is earned by testing and consistent use. These are targets, not results.
- [ ] Unaided: show the mark among 5 other grid logos to users after 2 weeks; 8 of 10 say Isotope
- [ ] Greyscale and 16px: still picked correctly
- [ ] Draw from memory: users put the biggest cell (Seat rent, 130 × 130) bottom left
- [ ] Search DPDT (Bangladesh) and the WIPO Global Brand Database for similar marks

### 13.12 Basis
- Henderson & Cote (1998), *Journal of Marketing* 62(2): high-recognition logos are natural, harmonious, moderately elaborate.
- Romaniuk (2018), *Building Distinctive Brand Assets*: fame and uniqueness, built by repetition.
- W3C Web App Manifest: maskable safe zone and icon purposes.
- WCAG 2.2: 1.4.3 and 1.4.11 exempt logos; Isotope still checks contrast.

### 13.13 SVG sources (source of truth, verbatim)

**`isotope-mark.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#EDB345" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#B350AC" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#193BA1" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#01635B" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`isotope-mark-reverse.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#F7BC50" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#D85891" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#81A8FF" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#7EE7D9" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`isotope-mark-ink.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 230" role="img" aria-label="Isotope"><path fill="#141F2C" d="M58.5 0H105A25 25 0 0 1 130 25V55A25 25 0 0 1 105 80H25A25 25 0 0 1 0 55V36A58.5 36 0 0 1 58.5 0Z"/><path fill="#141F2C" d="M175 0H205A25 25 0 0 1 230 25V55A25 25 0 0 1 205 80H175A25 25 0 0 1 150 55V25A25 25 0 0 1 175 0Z"/><path fill="#141F2C" d="M25 100H105A25 25 0 0 1 130 125V205A25 25 0 0 1 105 230H25A25 25 0 0 1 0 205V125A25 25 0 0 1 25 100Z"/><path fill="#141F2C" d="M175 100H205A25 25 0 0 1 230 125V171.5A36 58.5 0 0 1 194 230H175A25 25 0 0 1 150 205V125A25 25 0 0 1 175 100Z"/></svg>
```

**`favicon-16.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" role="img" aria-label="Isotope"><style>@media (prefers-color-scheme:dark){.c0{fill:#F7BC50}.c1{fill:#D85891}.c2{fill:#81A8FF}.c3{fill:#7EE7D9}}</style><g class="c0" fill="#EDB345"><rect x="3" y="0" width="6" height="1"/><rect x="1" y="1" width="8" height="1"/><rect x="0" y="2" width="9" height="3"/></g><g class="c1" fill="#B350AC"><rect x="11" y="0" width="5" height="5"/></g><g class="c2" fill="#193BA1"><rect x="0" y="7" width="9" height="9"/></g><g class="c3" fill="#01635B"><rect x="11" y="7" width="3" height="9"/><rect x="14" y="7" width="1" height="8"/><rect x="15" y="7" width="1" height="6"/></g></svg>
```

### 13.14 PNG files (measured)
| File | Pixels | Corners | Mark width |
|---|---|---|---|
| `icon-192.png` | 192 | rounded tile, transparent corners | 64.6% |
| `icon-512.png` | 512 | rounded tile, transparent corners | 64.1% |
| `apple-touch-icon.png` | 180 | square, opaque, full bleed | 64.4% |
| `icon-maskable-512.png` | 512 | square, opaque, full bleed; farthest mark pixel at 38.4% radius | 58.2% |
| `icon-monochrome-512.png` | 512 | transparent background, white mark | 58.2% |

---

## Appendix A: Changes from the source files
| Where | Change | Why |
|---|---|---|
| 1–4 | Compiled from the CSS file and sections 5–13 | No text for 1–4 was supplied |
| 5, 13.2 | Other themes marked deferred | Lock the v4 scope |
| 6.4 | Added `--weight-*` declarations | Used in 12 but never declared |
| 7.3 | Added `display`, columns, gap and row fallback to `.quad` | Tokens existed but were never applied |
| 9.1, 12.2 | `.dark` → `[data-theme="dark"]` | Colour CSS uses the attribute, so dark shadows, lines and component tokens would not switch |
| 9.3 | Added forced-colours rule for settled; level count stated | Consistency with 12.3 |
| 10 | Stroke comment spelled out; icon count, FAB and markup rules | Clarity |
| 12.3 | Verifying keeps full opacity | `.iso-act[aria-disabled]` faded it to 40% |
| 12.5 | Error border restated on `.iso-field` | `.iso-field` overrode it |
| 12.6 | Chip border moved to `:where()` | It overrode the charge border |
| 12.12 | Tabular figures restored last | Component `font` shorthands reset them |
| 13 | Based on `LOGO.md`; the older copy (WA0021) was not used | `LOGO.md` is more complete |

## Appendix B: Open items
- **Calendar width:** 7 × 44px = 308px. At 320px the space between gutters is 296px; at 360px inside a padded card it is about 294px. Decide: calendar outside card padding, or narrower day cells on small screens.
- **System theme:** decide how `data-theme` follows `prefers-color-scheme` (the favicon already does), and add `color-scheme` for native controls.
- **Provisional:** sidebar widths, until the desktop design. The sidebar nucleus-bar CSS (leading edge) is not written yet.
- **Not produced:** Neel Orbit and Mulberry tokens; a full DTCG export (12.8 is a sample only).
- **Older Android WebView:** test `color-mix()`, `dvh`, container queries and `@starting-style`.
- **1.5px lines:** headless Chromium 159 paints a 1.5px border as 1 CSS px at device scales 1, 2 and 3, so `--border-width-state` looks as thick as `--border-width` there. State still differs by fill, colour and weight. Keep 1.5px or raise it to 2px (decide after a real-device check, 9.7). Other browsers not tested.
- **Device checks:** run the checklists in 6.10, 7.5, 9.7, 10.8, 11.6, 12.11 and 13.11. Test the favicon on real light and dark tabs.

## Appendix C: Notes for the HTML build
- Set `<html lang>` to the page's main language and mark the other language with `lang` on its elements.
- Use inline SVG icons and self-hosted fonts.
- Wrap every `.quad` in `.quad-wrap`.
- Do not carry over old demo classes (`.logo`, `.vault`, `.av`) or old CSS strings.
