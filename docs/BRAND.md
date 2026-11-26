# Herald brand tokens

Source: `HERALD_BRAND.md` (contrast-checked). Copied verbatim. Implemented in `app/globals.css` as CSS variables on `:root` (vellum) and `.dark` (hall), mapped in `@theme`.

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
| link/focus | `#8A1020` |
| ok | `#1C7A42` |
| warn | `#8B6700` |
| no | `#A8321A` |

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
| link/focus | `#FF8A8E` |
| ok | `#5EDB81` |
| warn | `#F0CF4C` |
| no | `#F97C3D` |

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
