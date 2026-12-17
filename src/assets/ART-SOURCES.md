# Artwork provenance

- `nanhai-aa-jianguo-v1.webp`, `nanhai-aa-guoyu-v1.webp`, `nanhai-aa-shiyou-v1.webp` — original anti-aircraft vehicle illustrations generated for this project with OpenAI image generation on 2026-12-17; no external images were used as inputs. The generated transparent PNGs were trimmed and converted to WebP. The three factions use distinct hull shapes, palettes, and sensor silhouettes in the field, command card, and selection preview.
- `nanhai-mine-v1.webp`, `nanhai-ruins-v1.webp` — original transparent game illustrations generated for this project with OpenAI image generation on 2026-12-17; no external images were used as inputs. They depict the replenishing mine and salvageable building ruins.

## Coverage and provenance gaps

- `src/v2/art-manifest.ts` is the active V2 art coverage manifest. It maps every unit and building type to an atlas cell or dedicated illustration and lists every raster image loaded by the V2 renderer.
- `tests/art-assets.test.mjs` checks that every gameplay type is covered, cells are in range and unique, and every listed file is a non-truncated PNG/WebP. The V2 browser E2E separately verifies the rendered art paths used during play.
- The following live artwork files are present and tracked, but this repository does not contain their generation prompts, source inputs, or per-file license/rights review. Their first-added Git commits establish repository history only; they are not proof of external provenance or license clearance:
  - `nanhai-building-atlas-v3.png`, `nanhai-building-atlas-industrial-v1.webp`, `nanhai-building-atlas-modern-v1.webp`, `nanhai-building-atlas-renewable-v1.webp` — first added in `0c7052d` and `80937e8`.
  - `nanhai-units-atlas-{jianguo,guoyu,shiyou}-v1.png`, `nanhai-units-atlas-{jianguo,guoyu,shiyou}-modern-v1.webp` — first added in `c6107f5` and `80937e8`.
  - `nanhai-faction-portraits-v1.png` — first added in `3969531`.
  - `nanhai-resource-atlas-v1.webp`, `nanhai-landscape-atlas-v1.webp`, `nanhai-terrain-texture-v1.webp` — first added in `80937e8`.
- Structural coverage is now regression-tested. Human review of visual quality, faction recognition, accessibility at game zoom, and per-file provenance is still open; passing the manifest test does not replace that review.
