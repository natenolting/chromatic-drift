# Review Feedback — Step 2
Date: 2026-04-02
Ready for Builder: YES

## Must Fix

- [sketch.js:193] — `window._paletteIndex` used to pass `paletteIndex` from `setup()` to `draw()`. Arch has resolved this: replace with a module-level `let paletteIndex` declared alongside the other module-level vars (lines 12–20). Remove the `window._paletteIndex` assignment in `setup()` and the `const paletteIndex = window._paletteIndex` retrieval in `draw()`. Set the module-level var directly in `setup()`.

- [sketch.js:221] — `console.log('elementsCanvas coverage:', measureCoverage(elementsCanvas))` is in production draw code. Arch has resolved this: remove the line. No debug logging ships.

## Should Fix

- [sketch.js:178 and 214–215] — `isPortrait` is set in `setup()` after `canvasSize()` is called on line 173. On the first call to `canvasSize()` (line 173), `isPortrait` is still `false` (its declaration default). The canvas is created at landscape dimensions, then immediately resized at line 196–197 after `isPortrait` is set. The resize corrects the display canvas, and `pg` / `elementsCanvas` are created after the flag is set (lines 184–190), so the off-screen buffers are correct. However, the initial `createCanvas` call is wasted work and the pattern is fragile. Recommendation: move the `isPortrait` assignment to before the first `canvasSize()` call so the initial `createCanvas` is correct on first try.

- [sketch.js:221] — `measureCoverage(elementsCanvas)` is called when `elementsCanvas` has had no background set and nothing drawn to it. At that point every pixel has alpha 0, so the function returns 0.0 every time. Even if the log were kept for debug purposes the measurement is meaningless at this call site. When coverage measurement is needed in a future step, it must be called after content has been drawn to `elementsCanvas`.

- [sketch.js:209] — `palette[0]` is accessed without a guard. If `palettes[paletteIndex]` is undefined (e.g., malformed JSON, index out of range) or the palette array is empty, this throws and halts rendering silently. Recommendation: add a fallback or an early-exit guard before accessing `palette[0]`.

## Escalate to Architect

None. All open questions from Bob's REVIEW-REQUEST.md have been resolved by Arch.

## Cleared

Lines 74–128 (`ColorField` class and `measureCoverage` function): class structure is sound, `fxrand()` used exclusively for all random values, no `Math.random()` or `Date` usage, noise sampling and threshold logic are correct, `cellSize` range [4, 9) matches the brief's "4–8px" intent, `draw(g)` draws only to the passed buffer and does not touch global state. Lines 138–141 (`preload()`): correct use of p5.js `loadJSON` for both data files. Lines 166–169 (`preload` function body): compliant. `$fx.features()` called before `$fx.preview()` on lines 223–226: correct order per CLAUDE.md rules.

---

## Second-Pass Review — 2026-04-02

All four Must Fix items from the first pass are verified correct and complete.

**Fix 1 — module-level `let paletteIndex` [sketch.js:18, 178, 200]**
Confirmed. Declared at module scope (line 18), assigned in `setup()` (line 178) after `isPortrait` to preserve `fxrand()` call order, referenced directly in `draw()` (line 200). No `window._paletteIndex` remains anywhere in the file.

**Fix 2 — `console.log` removed [sketch.js:draw()]**
Confirmed. No `console.log` call exists anywhere in the file.

**Fix 3 — `measureCoverage` call removed from `draw()` [sketch.js:draw()]**
Confirmed. No call site in `draw()`. Function definition retained at lines 140–157 with correct JSDoc for future use. No dead call remains.

**Fix 4 — `isPortrait` timing [sketch.js:172–182]**
Confirmed. `isPortrait` is set on line 175, the first statement of `setup()`, before `canvasSize()` is called on line 181. `paletteIndex` is set second (line 178), preserving `fxrand()` call order. The erroneous `resizeCanvas` block in `setup()` has been removed; `resizeCanvas` now appears only in `windowResized()`, which is correct.

No regressions introduced. All previously cleared sections (lines 74–128, 138–141, 214–217) are unchanged.

**Ready for Builder: YES. Signal Arch — Step 2 is clear.**

---

## Step 3 Review — 2026-04-02

**Reviewer**: Richard
**Step**: 3 — Flat ColorField + element loop scaffold
**Status**: APPROVED — no fixes required

### Spec Compliance

**ColorField simplification** — PASS. Constructor retains only `coverage`, `color`, and `threshold`. All four noise properties (`cellSize`, `noiseScale`, `noiseOffsetX`, `noiseOffsetY`) are absent. `draw(g)` is the single `g.background(r, g_val, b)` call specified. No deviation.

**Element loop scaffold** — PASS. Three null placeholders present. Loop uses `for...of`, guards element draw behind `if (element)`, calls `measureCoverage(elementsCanvas)` after each slot, breaks when coverage meets threshold. Matches spec verbatim.

**Composite step** — PASS. `pg.image(elementsCanvas, 0, 0, pgW, pgH)` reuses the `pgW`/`pgH` variables already computed earlier in `draw()`. No redundant recomputation. Spec flag honored.

**Untouched sections** — PASS. `measureCoverage`, `preload`, `setup`, `Grid`, `Cell`, and all surrounding code show no modification.

### fxrand() Call Order

PASS — order is correct and unbroken:

1. `isPortrait = fxrand() < 0.25` — `setup()` line 148
2. `paletteIndex = Math.floor(fxrand() * 1000)` — `setup()` line 151
3. `new ColorField([r, g_val, b])` — constructor consumes one `fxrand()` call for `coverage`, in `draw()` line 184

No fxrand() calls appear between these three points. Deterministic order intact.

### Drift Check

NONE. No features, classes, variables, or behaviors added beyond Step 3 scope.

### Debug Logging

PASS. No `console.log` calls in any changed region. The Step 2 baseline coverage log is confirmed absent.

### Logic Correctness

The loop runs all 3 iterations on every render at this stage. `elementsCanvas` is always blank, so `measureCoverage` always returns 0, which never reaches `colorField.threshold` (minimum threshold is 0.05 since coverage tops at 0.95). Break never fires. This is correct inert baseline behavior — no real elements exist yet.

**Bob's Open Question 1** — No null guard needed before `measureCoverage`. Measuring an empty canvas is harmless and the spec does not require the guard. When real elements are added the measurement will reflect actual drawn content. No action needed.

**Bob's Open Question 2** — Acknowledged for awareness. No action needed now.

### Advisory (pre-existing, out of Step 3 scope)

`pgW`/`pgH` are computed in both `setup()` (lines 159–160) and `draw()` (lines 181–182). The Step 3 composite correctly reuses the `draw()`-local variables. The duplication between the two functions is pre-existing and outside this review's scope — flagged for a future cleanup step.

**Ready for Builder: YES. Signal Arch — Step 3 is clear.**

---

## Step 4 Review — 2026-04-02

**Reviewer**: Richard
**Step**: 4 — Grid instantiation
**Status**: APPROVED — no fixes required

### Check 1 — `let grid;` at module level

PASS. Line 14: `let grid;` declared alongside the other module-level `let` declarations (`pg`, `elementsCanvas`, `isPortrait`, `pgReady`, `paletteIndex`). No issues.

### Check 2 — Instantiation order in `draw()`

PASS. Order confirmed:

1. Line 185: `new ColorField([r, g_val, b])` — constructor (fxrand() consumed inside).
2. Line 186: `colorField.draw(pg)` — draw call.
3. Line 188: `cols` computed via `fxrand()`.
4. Line 189: `rows` derived (no fxrand()).
5. Line 190: `grid = new Grid(cols, rows, 0, 0, pgW, pgH)` — assigned.
6. Line 192: element loop begins.

Grid instantiation falls after ColorField construction and draw, and before the element loop. fxrand() call order is preserved.

### Check 3 — `cols` range 4–16 inclusive

PASS. Formula: `4 + Math.floor(fxrand() * 13)`

- `fxrand()` returns [0, 1).
- `fxrand() * 13` → [0, 13).
- `Math.floor(...)` → 0–12 inclusive.
- `4 + 0 = 4` (min), `4 + 12 = 16` (max).

Range is exactly 4–16 inclusive. Math is correct.

### Check 4 — `rows` formula

PASS. Formula: `Math.round(cols * (pgH / pgW))`

`pgW` and `pgH` are set at lines 182–183 with portrait swap applied. Multiplying `cols` by the height-to-width ratio correctly derives row count for square cells.

### Check 5 — No other changes

PASS. Only lines 14 and 188–190 are affected. No other logic, constants, function signatures, or surrounding code was modified.

### fxrand() Call Order — cumulative

1. `isPortrait = fxrand() < 0.25` — `setup()` line 148
2. `paletteIndex = Math.floor(fxrand() * 1000)` — `setup()` line 151
3. `new ColorField([r, g_val, b])` — constructor (coverage), `draw()` line 185
4. `cols = 4 + Math.floor(fxrand() * 13)` — `draw()` line 188

Order intact. No drift introduced.

**Ready for Builder: YES. Signal Arch — Step 4 is clear.**
