# Herald brand files

Source: `herald-logo.png` (1254×1254), supplied by levithefirst. Every file below is derived from it.
The mark was vectorized by hand from the PNG (`scripts/brand/generate.py`); the wordmark is Source Serif 4 SemiBold, outlined to paths so it renders without the font.
Raster files are rendered from the SVGs with `scripts/brand/render.cjs` (Playwright).

| File | Size | Status |
|---|---|---|
| `herald-logo.png` | 1254×1254 | original from levithefirst |
| `herald-icon.svg` | 1:1, viewBox 900 | final (vectorized from the original) |
| `herald-icon-dark.svg` | 1:1, door `#F6F1EC`, seal `#E1535A` | final |
| `herald-wordmark.svg` | HERALD, Source Serif 4 600 | final |
| `herald-lockup.svg` | mark + wordmark, light bg | final |
| `herald-lockup-dark.svg` | mark + wordmark, dark bg | final |
| `favicon.ico` | 16/32/48 | final |
| `icon-192.png`, `icon-512.png` | 192, 512 | final |
| `apple-touch-icon.png` | 180 | final |
| `og-image.png` | 1200×630 | final, also the Encode project image |

To replace any file: drop a new file with the same name. No code change needed. `pnpm brand:check` fails if a file is missing or an SVG still says PLACEHOLDER in its `<metadata>`.
