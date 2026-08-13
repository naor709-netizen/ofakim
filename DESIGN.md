# Design

Visual system for the Ofakim portal. Strategy lives in [PRODUCT.md](PRODUCT.md); this file is how it looks.

Tokens are defined once in [src/app/globals.css](src/app/globals.css). Nothing below should ever be hardcoded in a component.

## Theme

**Light only.** The scene: a parent standing outside a school gate at 8am with the sun on their phone, and a clerk at a municipal desk under fluorescent light. Both are in bright ambient light, reading in short bursts. Dark mode would serve neither, and a city service that inverts on some devices and not others fails its own consistency test.

Register is **product** — the design serves the task. Color strategy is **Restrained**: neutral surfaces, with department color used as identification and state, never as decoration.

## Color

### Neutrals

The body surface is a near-white tinted a few thousandths toward the municipal blue, not toward warm. The old `#FAFAF7` cream is retired: cream reads as "editorial template", and the portal's warmth comes from content and department color, not from a beige page.

| Token | Value | Use |
|---|---|---|
| `--paper` | `oklch(0.985 0.004 250)` | Page background |
| `--paper2` | `oklch(0.965 0.006 250)` | Sunken areas, toolbars, table stripes |
| `--surface` | `#FFFFFF` | Cards, panels, inputs, modals |
| `--ink` | `oklch(0.22 0.012 260)` | Primary text, headings |
| `--ink2` | `oklch(0.42 0.010 260)` | Secondary text, descriptions — **4.5:1 minimum** |
| `--ink3` | `oklch(0.55 0.010 260)` | Metadata, placeholders — passes AA on `--surface` |
| `--ink4` | `oklch(0.72 0.008 260)` | Dividers, disabled glyphs. **Never text.** |
| `--line` | `oklch(0.22 0.012 260 / 0.12)` | Borders, 1px hairlines |

`--ink3` is the muted floor. Anything lighter than it is decoration, not text. `--ink4` on white is 2.9:1 and is banned for copy including placeholders.

### Departments

The three department hues are municipal identity and are preserved. Each has a `-d` (dark) variant that is the *only* one allowed to carry text on a light surface, and `-ll` (lightest) for tinted backgrounds.

| Department | Base | Text-safe dark | Tint |
|---|---|---|---|
| Education / מנהל החינוך | `--edu` `#185FA5` | `--edu-d` `#0C447C` | `--edu-ll` `#E6F1FB` |
| Youth / מחלקת הנוער | `--youth` `#C24F27` | `--youth-d` `#8C3718` | `--youth-ll` `#FAECE7` |
| Residents / תושבים | `--parent` `#12805D` | `--parent-d` `#0B5D44` | `--parent-ll` `#E1F5EE` |

`--youth` and `--parent` are darkened from their previous values (`#D85A30`, `#1D9E75`), which failed 4.5:1 for white text on a filled button. Base is now safe as a button fill; `-d` is for text on light.

**Color is never the only signal.** A department-colored surface always carries its Hebrew name; a category chip always carries its label. Red/green color blindness costs nothing.

### State

One vocabulary, used identically everywhere.

| State | Treatment |
|---|---|
| Hover | Surface steps one level (`--surface` → `--paper2`); filled buttons go to their `-d` |
| Focus | `0 0 0 3px` ring in `--focus` (`oklch(0.55 0.18 250 / 0.45)`), never `outline: none` without a replacement |
| Active | `transform: scale(0.98)`, 100ms |
| Disabled | `--paper2` fill, `--ink3` text, `cursor: not-allowed`, `aria-disabled` |
| Selected | Department tint fill + 1px department border |
| Error | `--danger` `#B3261E` (4.6:1 on white), tint `#FDECEA` |
| Success | `--parent-d`, tint `--parent-ll` |
| Warning | `--warning` `#8A5A00`, tint `#FDF3E0` |

`--accent` (`#FFD23F`) is reserved for the "today" marker and live indicators. It is not a text color and not a button fill.

## Typography

**One family: Heebo.** Rubik and JetBrains Mono are removed — Rubik and Heebo are both geometric Hebrew sans and pairing them was contrast-free noise, and the mono was carrying an all-caps Latin eyebrow style that has no place in a Hebrew municipal service. Hierarchy comes from weight and size within one family, which also cuts two webfont downloads on mobile.

Fixed rem scale, ratio ≈1.2. Not fluid: a clamp-scaled heading that shrinks inside a panel looks worse, not more responsive.

| Role | Size | Weight | Line height |
|---|---|---|---|
| `--t-display` | 2.25rem (36px) | 700 | 1.15 |
| `--t-h1` | 1.75rem (28px) | 700 | 1.2 |
| `--t-h2` | 1.375rem (22px) | 600 | 1.25 |
| `--t-h3` | 1.125rem (18px) | 600 | 1.35 |
| `--t-body` | 1rem (16px) | 400 | 1.6 |
| `--t-sm` | 0.875rem (14px) | 400 | 1.5 |
| `--t-xs` | 0.75rem (12px) | 500 | 1.4 |

- Display is capped at 36px. This is a portal, not a poster.
- 16px is the body floor and the input floor — anything smaller triggers iOS zoom-on-focus.
- Numerals use `font-feature-settings: 'tnum'` so dates and counts align in columns.
- `text-wrap: balance` on h1–h3, `text-wrap: pretty` on prose. Prose caps at 70ch.
- **No all-caps Latin eyebrows.** Hebrew has no uppercase; tracked-out Latin labels above Hebrew headings were pure imported chrome.

## Space & Shape

4px base scale: `--s1` 4 · `--s2` 8 · `--s3` 12 · `--s4` 16 · `--s5` 24 · `--s6` 32 · `--s7` 48 · `--s8` 64.

Radii: `--r-sm` 8 · `--r-md` 12 · `--r-lg` 16 · `--r-xl` 22. Pills use `--r-full`.

Elevation is restrained — borders do most of the work:
- `--e1` `0 1px 2px rgb(16 24 40 / 0.06)` — resting cards
- `--e2` `0 4px 16px rgb(16 24 40 / 0.08)` — dropdowns, popovers
- `--e3` `0 12px 40px rgb(16 24 40 / 0.16)` — modals

z-index is a named scale, never an arbitrary number: `--z-sticky` 100 · `--z-dropdown` 200 · `--z-backdrop` 300 · `--z-modal` 310 · `--z-toast` 400.

## Layout

- Content max width `--w-content` 1160px; prose `--w-prose` 70ch.
- Responsive behavior is **structural**, not fluid type: the Gantt becomes a scrollable month strip, the top bar collapses its secondary actions into a menu, filter rows become a horizontal scroller.
- Breakpoints: 480 / 768 / 1024.
- Grid for 2D (the Gantt matrix, the month grid). Flex + wrap for everything else.
- Touch targets ≥44px on every interactive element, on every breakpoint.

## Components

Every interactive component ships all seven states: default, hover, focus, active, disabled, loading, error. Half a component is not a component.

- **Button** — `.btn`, variants `primary` / `edu` / `youth` / `parent` / `ghost` / `danger`, sizes `sm` / `md` / `lg`. One shape everywhere; the save button looks the same on every screen.
- **Chip / Tag** — category and department labels. Text always present, color always secondary.
- **Field** — label above control, help text below, error text replacing help and wired with `aria-describedby` + `aria-invalid`.
- **Card** — 1px border, `--e1`, `--r-lg`. Never nested. Used when a unit is genuinely separable, not as default packaging.
- **EventCard** — the workhorse: date block, name, place, age chips. One component shared by the home page, the calendar and search results, so an event looks the same everywhere.
- **Empty state** — says what goes here and offers the action that fills it. Never "אין נתונים".
- **Skeleton** — shimmer blocks matching final layout. No centered spinners inside content.

## Motion

150–250ms, `--ease-out` `cubic-bezier(0.2, 0.8, 0.2, 1)`. Motion conveys state change, feedback, or reveal — nothing else.

- No page-load choreography. The portal loads into a task.
- Staggered entrance is allowed only for a genuinely new list of results (≤40ms per item, capped at 6).
- Content is visible by default; a reveal enhances an already-rendered element and never gates it.
- `@media (prefers-reduced-motion: reduce)` collapses every transition to an instant state change or a 100ms crossfade.

## RTL

`dir="rtl"` and `lang="he"` on `<html>`. Logical properties only — `margin-inline-start`, `inset-inline-end`, `padding-block`. No `left` / `right` in layout code.

Directional icons (arrows, chevrons, back) point right-to-left: "forward" is `←`. Latin strings and numbers stay LTR inside RTL flow via `dir="ltr"` on the specific span, never on a container.

## Banned in this project

- Cream / sand / beige page backgrounds
- Decorative blur blobs (`SoftBlob`) and any background element that carries no information
- Emoji used as iconography or as a button's only label
- All-caps tracked Latin eyebrows above sections
- Gradient text (`background-clip: text`)
- Colored side-stripe borders (`border-inline-start: 4px solid …`)
- Technical status chrome in resident-facing UI ("Connected · Supabase realtime", route lists in the footer)
- Equal-weight card grids used to avoid deciding what matters
- Any text color lighter than `--ink3`
