# Product

## Register

product

## Users

Three audiences share one portal, and the split between them is the whole design problem.

**Residents (parents, teens, grandparents) — the largest group, the least patient.**
They arrive from a WhatsApp forward on a phone, mid-errand, asking one question: *what is happening for my kid, and when?* They have no account and should never need one. Many read Hebrew only, some at a basic level. They will not learn an interface — the answer has to be on the first screen without a tap.

**Education staff (מנהל החינוך) and Youth staff (מחלקת הנוער) — a few dozen people.**
Municipal employees planning a school year. They work in longer sittings, usually at a desk but sometimes from a phone in the field, and their job is to lay out and adjust an annual Gantt: add an event, move a date, fix an age group. They own their own department's row and nothing else. They are not technical and turn over between years, so anything that needs explaining will be done wrong.

**Admins — one or two people.**
Approve new staff, watch the audit log, manage venues and categories, export for reports.

The device split is not clean: every audience uses both phone and desktop, so every surface is responsive on its own terms — the calendar is phone-first, the Gantt is desktop-first, and neither breaks on the other.

## Product Purpose

One municipal calendar for Ofakim's education and youth departments, published once and read everywhere.

Today the year lives in spreadsheets, WhatsApp groups and paper; parents find out about a camp registration after it closed, and two departments book the same hall on the same night. This portal is the single place where a department publishes its year and a resident reads it.

Success is measurable and unglamorous:
- A resident lands on the home page and sees this week's events without clicking, logging in, or filtering.
- A staff member adds an event in under a minute and it is public immediately.
- Exactly one login screen exists in the product, and only staff ever see it.
- No one can write to the calendar because they guessed a colleague's email address.

## Brand Personality

**Municipal, warm, plainspoken.**

The voice of a good clerk who knows your name: correct and reliable first, friendly second. It is an official service — the city's name is on it and a parent should trust a date they read here — but it is about children's lives, so it must not read like a tax form.

- **Hebrew that a 12-year-old and a grandmother both parse.** Short sentences. Nouns over jargon. No English chrome ("SSO", "realtime", "dashboard") in resident-facing text; internal system vocabulary stays internal.
- **Confidence without decoration.** Say the date, name the place, say who to call. Rank information rather than dressing it up.
- **Warmth carried by content, not ornament.** Photographs of real events, department color, generous spacing and clear type — not emoji, not blurred blobs, not stickers.

## Anti-references

- **The current landing page.** Three equal cards, a slogan hero, and zero actual events. It asks the visitor to choose a door before showing them anything worth walking through. The information is the product; the doors are plumbing.
- **The current auth sprawl.** Five entry screens across two competing identity systems. The rebuild ships exactly one, for staff only.
- **Israeli municipal websites of the 2010s.** Dense link lists, table-based layout, six typefaces, a marquee, PDFs where a page should be. Warmth is the antidote — but not at the cost of the seriousness those sites at least had.
- **Startup-SaaS dashboard chrome.** Big gradient hero metrics, "Connected · Supabase realtime" status strips, decorative blur blobs, emoji as iconography, mono-font eyebrows on every section. Currently present and being removed. This is a city service, not a product launch.
- **Consumer social-calendar apps.** Infinite feed, engagement bait, notification pressure. Residents come to answer a question and leave.

## Design Principles

1. **Answer before you ask.** The first screen shows real events happening now. Filtering, choosing an audience, and logging in are all things a visitor may do *after* getting value, never before.
2. **The resident never logs in.** Public information is public. Any gate on the resident path is a bug. Personalization, if it exists, is device-local and optional.
3. **One door for staff, locked properly.** A single login, real identity, and permission enforced in the database — not in React. If a check can be bypassed by editing localStorage, it is not a check.
4. **Rank ruthlessly.** Every screen has one job — this week, this year, this event. Equal-weight grids of cards are an admission that we didn't decide what matters.
5. **Hebrew and RTL are the design, not a translation layer.** Type, numerals, dates, icon direction and reading order are designed right-to-left from the start.
6. **Everyone gets in.** WCAG AA is the floor for a municipal service, on every surface, including the staff tools.

## Accessibility & Inclusion

Target: **WCAG 2.1 AA**, per Israeli Standard 5568 (mandatory for municipal services).

- Body text ≥ 4.5:1 contrast, large text ≥ 3:1 — including placeholders, muted metadata, and text on department-colored surfaces.
- Full keyboard operation with visible focus, correct tab order in RTL, no keyboard traps in modals; skip-to-content link.
- Semantic HTML and ARIA so a screen reader announces headings, landmarks, form errors and live region updates in Hebrew (`lang="he"`, `dir="rtl"`).
- Department and category color is never the only carrier of meaning — always paired with a label, so red/green color blindness costs nothing.
- Every animation has a `prefers-reduced-motion` alternative.
- Touch targets ≥ 44px; text scales to 200% without loss of content or horizontal scroll.
- A published accessibility statement page, as the standard requires.
