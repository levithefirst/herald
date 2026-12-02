# Herald brand tokens

Source: `HERALD_BRAND.md` (contrast-checked), copied verbatim, except where redesign 3 remapped link, ok, warn and no (old values noted in the tables) and added text-muted, rule and seal-soft. Implemented in `app/globals.css` as CSS variables on `:root` (vellum) and `.dark` (hall), mapped in `@theme`.

## Light ("vellum"), default for `/`, `/receipts`, `/agents`

| Token | Hex |
|---|---|
| bg | `#F7F3ED` |
| surface | `#FFFFFF` |
| surface-2 | `#F1EBE3` |
| border | `#857C7A` |
| divider | `#E6DFD8` |
| text | `#1A1416` |
| text-2 | `#5C5355` |
| seal | `#9E1C2B` |
| seal-hover | `#B32838` |
| on-seal text | `#F7F3ED` |
| link | `#1A1416` (was `#8A1020`; links are ink, underlined) |
| ok | `#1A1416` (was `#1C7A42`; see redesign 3) |
| warn | `#1A1416` (was `#8B6700`) |
| no | `#9E1C2B` (was `#A8321A`; now the seal) |
| text-muted | `#5C5355` |
| rule | `rgba(26,20,22,.12)` |
| seal-soft | `rgba(158,28,43,.10)` |

## Dark ("hall"), for `/door`

| Token | Hex |
|---|---|
| bg | `#120E10` |
| surface | `#1C1618` |
| surface-2 | `#261E21` |
| border | `#6F6766` |
| divider | `#322A2C` |
| text | `#F6F1EC` |
| text-2 | `#B3AAA8` |
| seal | `#E1535A` |
| seal-hover | `#E8666C` |
| on-seal text | `#16080A` |
| link | `#F6F1EC` (was `#FF8A8E`) |
| ok | `#F6F1EC` (was `#5EDB81`) |
| warn | `#F6F1EC` (was `#F0CF4C`) |
| no | `#E1535A` (was `#F97C3D`; now the seal) |
| text-muted | `#B3AAA8` |
| rule | `rgba(246,241,236,.12)` |
| seal-soft | `rgba(225,83,90,.10)` |

## Contrast rules

- Never dark text on the light seal.
- Never ivory text on the dark seal `#E1535A`.
- Never raw `#9E1C2B` on the dark bg.

## Type

- Headings, wordmark, and the verdict words **ADMITTED / REFUSED**: Source Serif 4 (fallback Newsreader, Georgia). CSS var `--font-serif`.
- UI, receipts, code: IBM Plex Sans / IBM Plex Mono (fallback Inter, system-ui). CSS vars `--font-sans`, `--font-mono`.
- Note: `HERALD_BRAND.md`'s sample Tailwind config maps `sans` to the serif by mistake. Herald uses `--font-serif` for the serif and `--font-sans` for Plex.

## Mark

A door left ajar (wide left leaf, slim right jamb, narrow vertical gap) with a solid round seal in the gap. Flat, two colours. Files and status: `public/brand/README.md`.

## Redesign 3: the door and the verdict (Dec 2026)

### Rules

- **Seal budget.** Seal red is used for four things only: the word REFUSED (and a failed check's "no"), the seal in the mark, the one primary button on a screen, and focus rings (2px outline, 2px offset). ADMITTED is ink. The old green, amber and orange status colours now map to ink or seal (table above), so older components follow without code changes.
- **Surfaces.** Flat. Corners 0 to 2px (every Tailwind `rounded-*` resolves to 2px), no shadows, no glows, no gradients. 1px rules (`rule`, about 12% ink); a full-ink 1px rule opens a list or a ledger.
- **One primary per screen.** On `/door` the header button steps down to ghost, because the docked "Run live test" is the primary there.
- **No icons** of trumpets, shields, lions, crowns, keys, padlocks or ticks, and no emoji. Check results end in a plain mono word: yes, no, skip.

### Type scale

| Role | Font | Size | Weight | Line height | Tracking |
|---|---|---|---|---|---|
| Verdict | Source Serif 4 | `clamp(3.5rem, 12vw, 9rem)`, sized to its stage with container units so ADMITTED always fits | 600, uppercase | 1 | .02em |
| H1 (`.t-display`) | Source Serif 4 | `clamp(2.5rem, 5.5vw + 1rem, 6rem)` | 500 | 1.04 | -0.015em |
| H2 (`.t-h2`) | Source Serif 4 | `clamp(1.9rem, 2.5vw + 1rem, 3rem)` | 500 | 1.1 | -0.01em |
| Body (`.t-body`) | IBM Plex Sans | 18px, max 60ch | 400 | 1.6 | 0 |
| Mono / labels (`.t-mono`, `.t-label`) | IBM Plex Mono | 13 to 14px, labels uppercase | 400 | 1.5 | .06em on labels |

Figures are tabular (`.tnum`) wherever numbers line up. Fonts are self-hosted with `next/font` (Latin, `display: swap`); only the serif 500 and Plex Sans 400 are preloaded.

### Space and layout

Spacing steps 4 to 128px. Sections pad 128px on desktop and 80px on phones. Max width 1200px; gutters 24px, and 20px side margins at 412px.

### Motion

Check lines arrive 180ms each, a 6px slide, 220ms apart. The verdict fades in over 240ms from scale .98. The seal presses 1.06 to 1 over 160ms on REFUSED. The door leaf rests at 8 degrees and opens to 28 on ADMITTED (420ms, perspective 800px). Nothing loops, and `prefers-reduced-motion` turns all of it off. Both verdict words always sit in the same grid cell and swap by opacity, so the verdict never shifts the layout.

### What I took from the reference sites

- **Polar** (polar.sh, looked at live): a dark, left-aligned hero with a small, quiet headline and a second line in grey; the product's own UI right under the hero instead of an illustration; numbered modules (01 Usage Billing, 02 Charge, 03 Understand and so on), one of them with a terminal panel of real CLI commands; a big link footer. Herald takes the numbered modules with real terminal output and the "show the product right away" hero. It doesn't take the pill buttons (Herald stays square), the testimonials or the pricing table.
- **Cognesense**: a large, tightly tracked display headline (about 80px at 1440 and 45px at 412), 18px body, uppercase mono navigation, square outlined buttons and a large footer. Herald takes the mono labels, the square buttons and the scale contrast between a big serif headline and small mono labels. It doesn't take the photo background, Inter or the cookie banner.

## Redesign 4: the hall, the ledger, the seal (2 Dec 2026)

Same tokens, same type. What changes (see `docs/ART-DIRECTION.md`):

- **Depth.** Paper surfaces lift in three steps (`--paper-1/2/3`): a hairline, a card, a plate. In the hall the shadows turn into 1px light rims. Corners stay 0 to 2px. No glows, no glass.
- **Artefacts, not paragraphs.** Each section carries one real object drawn from stored data: the receipt slip (perforated edge), the tx card, the eleven-step rail, the redacted ID papers, the chain tickets, the money table.
- **The wax seal** may stamp ADMITTED on the hero slip, the one place it is embossed (radial shading). Seal red otherwise keeps redesign 3's budget plus folio numerals.
- **Motion.** One set piece per page: the admission on `/` (door, light, slip lines, seal, tx card; plays once, about 3.4s) and the doorway light on `/door`. Reduced motion shows the finished scene. Transform and opacity only.
