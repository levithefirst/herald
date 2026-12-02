# Herald art direction (redesign 4, 2 Dec 2026): the hall, the ledger, the seal

One line: an agent's papers are laid on vellum at the door of a lit hall, checked line by line, paid for, and sealed in red wax. The receipt is the product, so the receipt is the art.

Why redesign 3 failed: flat, rule-only blocks with small visuals read as "elementary". Every section was a heading plus paragraph. Fix the cause: give each section one real artefact (the receipt slip, the tx card, the eleven-step rail, the redacted papers), drawn with paper depth, on a precise 12-column grid.

Refs, one job each (each better than the bar sites, Secondline and Day One):
1. Hero: Column (column.com, LIBRARY "Fintech"). Real data cards layered over one field. Translated: the hall door as a lit plate, with the real receipt slip and the real tx card stacked over it at three depths. Not taking: the map, the blue.
2. Type: Stripe Press (press.stripe.com). A book serif used monumentally, objects with printed craft. Translated: Source Serif 4 at up to 7.5rem, tight leading, folio numerals, Plex Mono marginalia. Not taking: book covers, 3D.
3. Rhythm: Mercury (mercury.com, LIBRARY "Fintech"). Layered surfaces, calm pacing, one dark band that feels like a room. Translated: vellum, then the hall (dark) for the live door and the proof, then vellum again. Not taking: photography, gradients.

Type: Source Serif 4 (500 display, 600 verdicts), IBM Plex Sans, IBM Plex Mono. Self-hosted with next/font.
Tokens: BRAND.md verbatim (vellum light, hall dark). One accent, the wax seal #9E1C2B (#E1535A in the hall). Added: paper shadows (three steps), the slip's perforated edge, the wax seal's emboss.
Signature motion (one per page): the admission. On load the door leaf swings open, light falls on the vellum, the slip prints its eleven lines, and the seal stamps ADMITTED (about 3.4s, plays once). Reduced motion: the finished scene.
Icons: none. Typographic marks and the door mark only.
Section order (home): hero plate, the problem, the eleven checks (rail), the hall band (live door replay + the paid transaction as a flow), what Herald never sees (redacted papers), check it on the chain (tx cards), try it (the desk), for your API, closer.

Must not look like: redesign 3 (flat 1px rules, heading plus paragraph blocks), Herald v1 (dark, amber, Archivo caps), Augur (Plex on olive paper, phone mock), Skald (clay paper storybook), Secondline (teal SaaS dashboard), Day One (isometric green blocks), a generic SaaS hero.

---

# Earlier: redesign 2 (27 Nov 2026)

Source of truth: `docs/BRAND.md`. Vellum light by default, hall dark for `/door` and the live door panel. Source Serif 4 for headings and the verdict words, IBM Plex Sans and Plex Mono for UI, receipts and code. One accent: the wax seal (`#9E1C2B` on vellum, `#E1535A` in the hall).

Art direction in one line: a herald's desk at the door of a hall, where every agent's papers are checked on vellum, the door swings open, and the wax seal says ADMITTED.

## Three references, one job each

1. **Aman** (aman.com, LIBRARY.md "Local / hospitality"): the doorman's restraint. Letter-spaced Plex Mono labels, generous margins, nothing shouts. Used for type rhythm and the header.
2. **Modern Treasury** (moderntreasury.com, LIBRARY.md "Fintech"): an animated flow that shows money moving from A to B. Used for the hero: badge, person, door, payment, seal, as one loop.
3. **Aesop** (aesop.com, LIBRARY.md "E-commerce"): editorial pacing, serif plus sans, muted paper palette. Used for the section rhythm below the hero: numbered chapters, double rules, long human paragraphs.

## Hero

Editorial split. Left: the pitch set in Source Serif at display size, sentence case. Right: the hall door from the logo, drawn large. Three receipt slips tick in (badge checked, a person stands behind it, 7 CCD paid), the wide leaf swings open on its hinge with light from the hall, a figure steps into the gap, and a wax seal stamps ADMITTED. CSS transforms and opacity only, 9 second loop. With reduced motion it shows the finished scene.

## Must not look like

- The dark, amber, wide-grotesk version shipped earlier today (Archivo, all caps, lamp amber).
- Augur's site (getaugur.vercel.app).
- A generic SaaS hero: centered sans headline, black pill, glowing dashboard.
