# Review Request — Step 13
Date: 2026-04-03
Ready for Review: YES

## Step
Step 13 — Perlin noise perturbation for WaveElement, TopoContourElement, GridLineElement

## Files Changed

- `sketch.js` — WaveElement constructor (~line 344): added noiseOffset and noiseAmount (fxrand #6, #7)
- `sketch.js` — WaveElement draw() (~line 362): top and bottom edge vertex loops gain per-vertex wobble
- `sketch.js` — TopoContourElement constructor (~line 420): added noiseOffset and noiseAmount (fxrand #8, #9)
- `sketch.js` — TopoContourElement draw() (~line 434): replaced g.ellipse() with 64-step beginShape/vertex loop with radial wobble
- `sketch.js` — GridLineElement constructor (~line 265): added noiseOffset, noiseAmount (fxrand #2, #3), lineStep
- `sketch.js` — GridLineElement draw() (~line 296): replaced g.line() calls with beginShape/vertex loops using perpendicular wobble

## Changes

1. **WaveElement noise** — noiseOffset seeds a unique position in noise space; noiseAmount scales wobble to 1%–3% of pgH; same noise value applied to both edges at the same x so band thickness is preserved
2. **TopoContourElement noise** — g.ellipse() replaced with 64-vertex custom path; 2D noise with per-ring z-offset ensures rings wobble independently; noiseAmount is 5%–20% of baseRadius
3. **GridLineElement noise** — g.line() replaced with vertex loops stepped at lineStep px; horizontal lines wobble in Y, vertical lines wobble in X; lineStep derived from cellW for density-appropriate performance

## fxrand() additions per class

- WaveElement: +2 (noiseOffset, noiseAmount) → 7 total in constructor
- TopoContourElement: +2 (noiseOffset, noiseAmount) → 9 total in constructor
- GridLineElement: +2 (noiseOffset, noiseAmount) → 3 total in constructor

## Open Questions

None.
