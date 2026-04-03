# BUILD-LOG.md

Tracks completed steps, deploys, and known gaps.

---

## Steps

| Step | Description | Status | Date |
|------|-------------|--------|------|
| 1 | Grid system (Cell + Grid classes) | ✅ Complete | 2026-04-02 |
| 2 | Two-canvas architecture + ColorField | ✅ Complete | 2026-04-02 |
| 3 | Flat ColorField + element loop scaffold | ✅ Complete | 2026-04-02 |
| 4 | Grid instantiation | ✅ Complete | 2026-04-02 |
| 5 | Palette expansion via suggestColor | ✅ Complete | 2026-04-02 |
| 6 | GrainElement: first textural element | ✅ Complete | 2026-04-03 |
| 7 | GridLineElement: grid-based line texture | ✅ Complete | 2026-04-03 |
| 8 | GridLineElement: cell-relative stroke weight | ✅ Complete | 2026-04-03 |
| 9 | Unique element instances per slot | ✅ Complete | 2026-04-03 |
| 10 | Roll-based element selection in while loop | ✅ Complete | 2026-04-03 |
| 11 | WaveElement: sinusoidal wave band | ✅ Complete | 2026-04-03 |
| 12 | TopoContourElement: concentric oval contour lines | ✅ Complete | 2026-04-03 |
| 13 | Perlin noise perturbation for WaveElement, TopoContourElement, GridLineElement | ✅ Complete | 2026-04-03 |
| 14 | TopoContourElement: grid area containment + per-ring stroke weight variation | ✅ Complete | 2026-04-03 |
| 15 | TopoContourElement: remove hard clip, contain rings by geometry sizing | ✅ Complete | 2026-04-03 |
| 16 | RingScatterElement: scattered stroked circles across a grid area | ✅ Complete | 2026-04-03 |
| 17 | RingScatterElement: organic noise perturbation per circle | ✅ Complete | 2026-04-03 |
| 18 | Widen size ranges for RingScatterElement and TopoContourElement | ✅ Complete | 2026-04-03 |
| 19 | RingScatterElement: per-segment stroke weight variation | ✅ Complete | 2026-04-03 |
| 20 | Cell-relative stroke weight for TopoContourElement and RingScatterElement | ✅ Complete | 2026-04-03 |
| 21 | ZigzagMountainElement: layered triangular peak silhouettes | ✅ Complete | 2026-04-03 |
| 22 | HatchBandElement: horizontal bands of dense parallel wavy lines | ✅ Complete | 2026-04-03 |
| 23 | StippleFieldElement: scattered filled dot clusters in a grid area | ✅ Complete | 2026-04-03 |
| 24 | SpiralCoilElement: Archimedean spiral with calligraphic stroke weight | ✅ Complete | 2026-04-03 |
| 25 | DripElement: stalactite drips hanging from top of grid area | ✅ Complete | 2026-04-03 |
| 26 | ConcentricArcElement: concentric half-ring arcs radiating upward | ✅ Complete | 2026-04-03 |


---

## Known Gaps

- Additional element types beyond GrainElement and GridLineElement not yet defined
- Element weighting / selection logic not yet formalized
- `if (element)` guard in while loop is dead code (all slots non-null) — harmless, cleanup deferred
- Palette trait breakpoints not decided
- Vignette pass undecided

## Step 2 — Files Changed

- `sketch.js` — added `preload()`, `palettes`/`paletteNames` module vars, `elementsCanvas`, `ColorField` class, `measureCoverage()` function; wired all into `setup()` and `draw()`

## Step 2 — Key Decisions

- `isPortrait` and `paletteIndex` are both consumed in `setup()` using `fxrand()` in that order, preserving deterministic PRNG sequence
- `paletteIndex` is stashed on `window._paletteIndex` so `draw()` can reference it without re-consuming a random value
- `elementsCanvas` is created with no `background()` call, leaving it fully transparent
- `measureCoverage()` samples every 8th pixel as specified; console.log of baseline (0.0) is in `draw()` per brief
- Portrait probability is 0.25 (fxrand() < 0.25) — brief says "probability 0.25 portrait"

## Step 2 — Review Fixes (2026-04-02)

Applied four Must Fix items from Richard's review:

1. `window._paletteIndex` removed — replaced with module-level `let paletteIndex` declared alongside other module vars; assigned directly in `setup()`, referenced directly in `draw()`.
2. `console.log('elementsCanvas coverage:', ...)` removed from `draw()`.
3. `measureCoverage(elementsCanvas)` call removed from `draw()` — function retained for Step 3 use.
4. `isPortrait = fxrand() < 0.25` moved to before the first `canvasSize()` / `createCanvas()` call so the initial canvas is created at the correct orientation dimensions; `resizeCanvas` call after orientation set is no longer needed and was removed.

## Step 3 — Files Changed

- `sketch.js` — simplified `ColorField` (removed noise properties, replaced draw loop with flat `g.background()`); added element loop scaffold with 3 null placeholders and `elementsCanvas` composite in `draw()`

## Step 3 — Key Decisions

- `ColorField` constructor now takes only `paletteColor` — `pgW`/`pgH` args dropped since the flat fill needs no dimensions
- Element loop calls `measureCoverage(elementsCanvas)` after each slot (including null slots where nothing was drawn) — baseline will always be 0.0 until real elements are added; this is intentional for the scaffold stage
- `pg.image(elementsCanvas, 0, 0, pgW, pgH)` reuses the already-computed `pgW`/`pgH` locals from `draw()` as specified in the brief

## Step 4 — Files Changed

- `sketch.js` — added `let grid;` at module level; instantiated `Grid` in `draw()` after `colorField.draw(pg)` and before the element loop

## Step 4 — Key Decisions

- `cols` range is 4–16 inclusive via `Math.floor(fxrand() * 13)` — produces integers 0–12, added to 4
- `rows` derived from `cols` and aspect ratio: `Math.round(cols * (pgH / pgW))` — maintains proportional grid
- Grid instantiated with `pgW`/`pgH` from the already-computed locals in `draw()`, as specified
- `fxrand()` for `cols` comes after `ColorField` constructor's `fxrand()` call — order preserved

## Step 5 — Files Changed

- `sketch.js` — added `hexLuminance`, `hexToLch`, `lchToHex`, `suggestColor` color math helpers (lines 74–147); added `activePalette` expansion block in `draw()` after grid instantiation

## Step 5 — Key Decisions

- Color math helpers placed as a block below Grid system, above ColorField, per brief layout
- `suggestColor()` is a pure function — zero `fxrand()` calls inside it; all randomness is in `expandCount` only
- `activePalette` is a shallow copy (`[...palette]`) — the loaded `palettes` array is never mutated
- `expandCount` fxrand() call (call #5) comes after `cols` (call #4) and after `ColorField` constructor (call #3) — order matches brief
- `ColorField` still receives `palette[0]` parsed to RGB — equivalent to `activePalette[0]` since expansions are pushed, not prepended; `activePalette` is available for downstream element use in later steps
- No debug logging added

## Step 6 — Files Changed

- `sketch.js` — added `GrainElement` class; replaced null elements array with grain instance; removed two console.log calls; updated fxrand() call order comments

## Step 6 — Key Decisions

- `GrainElement` placed between ColorField and measureCoverage, consistent with class layout convention
- Same `grain` instance used in all three elements slots — stateless draw() makes this safe; random selection in while loop still produces varied call timing
- fxrand() call order: call 3 = random color index (user change), call 4 = ColorField coverage, call 5 = cols, call 6 = expandCount, calls 7–8 = GrainElement constructor (grainSize, density), calls 9+ = while loop body
- cols comment corrected to "4–53 inclusive" to match user's `fxrand() * 50` change

## Step 13 — Files Changed

- `sketch.js` — WaveElement constructor: added noiseOffset (fxrand #6) and noiseAmount (fxrand #7); draw() top/bottom edge loops: added per-vertex wobble via noise()
- `sketch.js` — TopoContourElement constructor: added noiseOffset (fxrand #8) and noiseAmount (fxrand #9); draw(): replaced g.ellipse() with 64-step beginShape/vertex loop with radial wobble
- `sketch.js` — GridLineElement constructor: added noiseOffset (fxrand #2), noiseAmount (fxrand #3), lineStep; draw(): replaced g.line() calls with beginShape/vertex loops with perpendicular wobble

## Step 13 — Key Decisions

- Both WaveElement edges use the same noise(x * 0.001 + noiseOffset) value — preserves band thickness while adding organic center displacement
- TopoContourElement uses 2D noise(cos(angle)*2 + noiseOffset, sin(angle)*2 + i*0.3) — ring index offset ensures adjacent rings wobble independently
- GridLineElement lineStep = Math.max(4, Math.floor(cellW / 8)) — caps vertex density for performance at large cell sizes; floor of 4 ensures visible smoothness at small cells
- All three draw() methods consume zero fxrand() calls — noise() is deterministic from p5's seeded noise state, not PRNG

## Step 14 — Files Changed

- `sketch.js` — TopoContourElement constructor: added `grid` param; grid area selection (fxrand #2–#5); cx/cy remapped to area-relative (fxrand #6–#7); fxrand #8–#13 renumbered; added minStrokeWeight (fxrand #14) and maxStrokeWeight (fxrand #15)
- `sketch.js` — TopoContourElement draw(): removed fixed strokeWeight(2); added drawingContext clip to area; per-ring strokeWeight interpolated from max (inner) to min (outer)
- `sketch.js` — switch case 4: passes `grid` as 4th argument to TopoContourElement

## Step 14 — Key Decisions

- Local cell-count vars named `cellsW`/`cellsH` to avoid shadowing `this.areaW`/`this.areaH` (pixel dimensions)
- Stroke weight lerp: `t = (i-1) / Math.max(1, ringCount-1)` — handles ringCount=1 edge case; thickest ring innermost, thinnest outermost
- drawingContext.save()/clip()/restore() wraps the full ring loop — rings that extend beyond the area are hard-clipped
- Total constructor fxrand() count: 15; draw() fxrand() count: 0

## Step 20 — Files Changed

- `sketch.js` — TopoContourElement constructor: added `const cellW = grid.cells[0].w`; replaced fixed minStrokeWeight with `1` and maxStrokeWeight with `1 + Math.floor(fxrand() * Math.floor(cellW / 2))`
- `sketch.js` — RingScatterElement constructor: added `const cellW = grid.cells[0].w` after minDim; per-circle maxWeight changed to `1 + Math.floor(fxrand() * Math.floor(cellW / 2))` (floored for consistency with TopoContourElement)

## Step 20 — Key Decisions

- `cellW = grid.cells[0].w` computed once in each constructor — same pattern as GridLineElement
- Max stroke weight ceiling: `Math.floor(cellW / 2)` — matches the "half a cell's width" spec; `Math.floor` ensures integer pixel values
- minWeight fixed at 1 (thinnest visible stroke); noise lerp drives the full range up to maxWeight per segment/ring
- TopoContourElement constructor fxrand() count: 14 (maxStrokeWeight replaces the previous fixed 2 — no new fxrand call added; fxrand count unchanged from Step 14)
- RingScatterElement per-circle fxrand count: 7 (maxWeight was already fxrand — value range changed, not call count)

---

## Deploy History

| Step | Commit | Date |
|------|--------|------|
| 1 | 9083c51 (initial commit, scaffold + grid) | 2026-04-02 |
| 6 | c613201 | 2026-04-03 |
| 7 | 392d768 | 2026-04-03 |
| 8–9 | 401b0ac | 2026-04-03 |
| 10 | f6bff84 | 2026-04-03 |
| 11 | fcc0b23 | 2026-04-03 |
| 12 | 3656331 | 2026-04-03 |
| 13 | 459b7f6 | 2026-04-03 |
| 14–15 | 6339780, e07cbfa | 2026-04-03 |
| 16–18 | 29db6a4 | 2026-04-03 |
| 19 | 6aaabb5 | 2026-04-03 |
| 20 | 7310d66 | 2026-04-03 |
| 21 | ab63edb | 2026-04-03 |
| 22 | cedbc81 | 2026-04-03 |
| 23 | e9913cc | 2026-04-03 |
| 24 | 79d9700 | 2026-04-03 |
| 25 | 9bf3893 | 2026-04-03 |
| 26 | 0921135 | 2026-04-03 |
| 14 | 6339780 | 2026-04-03 |
| 15 | e07cbfa | 2026-04-03 |
