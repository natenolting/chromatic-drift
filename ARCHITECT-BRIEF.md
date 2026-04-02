# ARCHITECT-BRIEF.md

## Step 2 — Two-canvas architecture + ColorField

### Context
- Project: Chromatic Drift — fxhash generative art, p5.js + fxhash SDK
- Read CLAUDE.md before touching anything. All fxhash rules apply.
- `sketch.js` already has boilerplate + `Grid`/`Cell` classes. Build on it, do not replace it.
- `1000.json` = array of 1000 palettes (each an array of hex strings)
- `palette-names.json` = array of 1000 name strings, index-aligned with `1000.json`

### What to build

**1. Load palette data via `preload()`**
- Add a `preload()` function to `sketch.js`. p5.js calls this before `setup()` — use it to load both JSON files.
- Declare two module-level variables: `let palettes;` and `let paletteNames;`
- In `preload()`: `palettes = loadJSON('1000.json')` and `paletteNames = loadJSON('palette-names.json')`
- In `setup()`, select the index: `const paletteIndex = Math.floor(fxrand() * 1000)`
- The active palette is `palettes[paletteIndex]` — an array of hex color strings
- The active name is `paletteNames[paletteIndex]` — a string like "Earthy Copper"
- Flag: palette index selection via `fxrand()` must happen in `setup()`, not `preload()`, to preserve deterministic PRNG order.

**2. Two-canvas setup in `setup()`**
- `pg` already exists in the boilerplate — keep it, this is the background canvas
- Add `elementsCanvas`: a second `createGraphics()` at the same dimensions as `pg` (respect `isPortrait`)
- Do NOT call `background()` on `elementsCanvas` — it must start fully transparent
- Both canvases created after `isPortrait` is determined

**3. `ColorField` class**
Add to `sketch.js` below the Grid system block, above `canvasSize()`.

Properties (all set in constructor via `fxrand()`):
- `coverage` — float 0–1, target fraction of canvas to paint. Range: 0.3–0.95.
- `cellSize` — integer, rect-based sampling cell size. Range: 4–8px.
- `noiseScale` — float, Perlin noise frequency. Range: 0.0008–0.003.
- `noiseOffsetX`, `noiseOffsetY` — float, noise field offset via `fxrand() * 999`
- `color` — the dominant palette color: parse the first hex string from the active palette into an RGB array `[r, g, b]`
- `threshold` — derived from `coverage`: higher coverage = lower threshold. Map `coverage` linearly: threshold = `1 - coverage`.

Method: `draw(g)`
- Takes a p5 graphics buffer `g` as argument (will be called with `pg`)
- Sets `g.noStroke()`
- Iterates over the canvas in steps of `cellSize`
- At each cell center, samples `noise(x * noiseScale + noiseOffsetX, y * noiseScale + noiseOffsetY)`
- If noise value > `threshold`: fills the cell rect with `color` at full opacity
- Uses `g.fill(r, g_val, b)` and `g.rect(x, y, cellSize, cellSize)`

**4. Coverage measurement utility**
Add a standalone function `measureCoverage(canvas)`:
- Calls `canvas.loadPixels()`
- Samples every 8th pixel (both x and y)
- Counts pixels where alpha > 0
- Returns ratio: covered / total sampled
- Flag: must be called AFTER elements draw to `elementsCanvas`, not against `pg`

**5. Wire up in `draw()`**
Inside the `if (!pgReady)` block:
- Determine `isPortrait` via `fxrand()` (probability 0.25 portrait)
- Select palette index: `Math.floor(fxrand() * 1000)`
- Instantiate `ColorField` with the selected palette's first color and call `colorField.draw(pg)`
- For now, log `measureCoverage(elementsCanvas)` to console (elements canvas will be empty — this is a baseline check)
- Set `$fx.features({ "Palette": paletteNames[paletteIndex] })`
- Then `$fx.preview()` and `noLoop()`

### Constraints
- `fxrand()` only — no `Math.random()`, no `random()`
- All randomness consumed in a fixed, deterministic order
- Do not call `pg.background()` again after `setup()` — ColorField paints over it
- p5.js noise() is available globally — no import needed

### Definition of done
- `ColorField` draws a noise-threshold color field to `pg`
- `elementsCanvas` exists and is transparent
- `measureCoverage()` function exists and returns a float
- Palette name is set as an fxhash feature
- Page renders without errors in browser (open `index.html` via Live Server port 5501)
- Write `REVIEW-REQUEST.md` when done

---

## Step 3 — Flat ColorField + element loop scaffold

### Context
- Step 2 is complete and reviewed. Build on the current `sketch.js`.
- Read `sketch.js` before touching it — know what's there.

### What to build

**1. Simplify `ColorField`**

The noise loop in `ColorField` is replaced with a flat fill. Remove the noise-related constructor properties and simplify the class:

Constructor — keep only:
- `coverage` — float 0–1, range 0.3–0.95, via `fxrand()`
- `color` — RGB array `[r, g, b]`, passed in (no change)
- `threshold` — derived: `1 - this.coverage` (no change)

Remove from constructor: `cellSize`, `noiseScale`, `noiseOffsetX`, `noiseOffsetY`

`draw(g)` method — replace the entire noise loop with a single flat fill:
```js
draw(g) {
    const [r, g_val, b] = this.color;
    g.background(r, g_val, b);
}
```

**2. Element loop scaffold in `draw()`**

Inside the `if (!pgReady)` block, after `colorField.draw(pg)`, replace any existing element/coverage code with this scaffold:

```js
const elements = [
    null, // placeholder 1
    null, // placeholder 2
    null, // placeholder 3
];

for (const element of elements) {
    if (element) element.draw(elementsCanvas);
    if (measureCoverage(elementsCanvas) >= colorField.threshold) break;
}

// Composite elements onto pg
const pgW = isPortrait ? fullHeight : fullWidth;
const pgH = isPortrait ? fullWidth : fullHeight;
pg.image(elementsCanvas, 0, 0, pgW, pgH);
```

Flag: `pgW`/`pgH` are already computed above in `draw()` during palette parsing — do not recompute, reuse the existing variables.

**3. No other changes**

Do not touch `measureCoverage`, `preload`, `setup`, `Grid`, `Cell`, or anything else.

### Constraints
- `fxrand()` call order must not change — `isPortrait` first, `paletteIndex` second, `ColorField` constructor third
- Removing the noise constructor properties changes how many `fxrand()` calls `ColorField` consumes — that is intentional and acceptable at this stage (no tokens minted yet)

### Definition of done
- `ColorField.draw()` fills `pg` with a flat solid color
- Element loop scaffold exists with 3 null placeholders
- `measureCoverage` is called after each element slot
- `elementsCanvas` is composited onto `pg` after the loop
- Browser renders a solid color background with no errors
- Write `REVIEW-REQUEST.md` when done

---

## Step 4 — Grid instantiation

### Context
- Steps 2 and 3 are complete. `Grid` and `Cell` classes already exist in `sketch.js`.
- `pgW` and `pgH` are computed in `draw()` — use them for grid dimensions.

### What to build

**1. Module-level grid variable**
Add `let grid;` alongside the other module-level `let` declarations.

**2. Instantiate grid in `draw()`**
Inside the `if (!pgReady)` block, after `colorField.draw(pg)` and before the element loop:

```js
const cols = 4 + Math.floor(fxrand() * 13); // 4–16 inclusive
const rows = Math.round(cols * (pgH / pgW));
grid = new Grid(cols, rows, 0, 0, pgW, pgH);
```

Flag: this adds one `fxrand()` call. It must come after the `ColorField` constructor's `fxrand()` call — do not reorder.

### Constraints
- `fxrand()` only
- Do not instantiate `Grid` in `setup()` — `pgW`/`pgH` are not available there
- Column range 4–16 is intentional and tunable later

### Definition of done
- `let grid;` declared at module level
- `grid` instantiated in `draw()` after ColorField, before element loop
- `grid.cells` is populated with correct `x`, `y`, `w`, `h` values
- No other changes
- Write `REVIEW-REQUEST.md` when done
