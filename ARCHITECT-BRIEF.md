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

---

## Step 5 — Palette expansion via suggestColor

### Context
- Steps 2–4 complete. Build on current `sketch.js`.
- `colors.html` contains a `suggestColor(pal)` function using `chroma.js` — do NOT use chroma. Port the logic using pure JS color math (see below).
- The expanded palette replaces the raw loaded palette for all downstream use.

### What to build

**1. Color math helpers — add as a block in `sketch.js` below the Grid system, above ColorField**

```js
// ─── Color math (no external dependencies) ───────────────────────────────────

function hexLuminance(hex) {
    const r = parseInt(hex.slice(1,3),16)/255;
    const g = parseInt(hex.slice(3,5),16)/255;
    const b = parseInt(hex.slice(5,7),16)/255;
    const lin = c => c > 0.04045 ? Math.pow((c+0.055)/1.055, 2.4) : c/12.92;
    const R = lin(r), G = lin(g), B = lin(b);
    return R*0.2126729 + G*0.7151522 + B*0.0721750;
}

function hexToLch(hex) {
    const r = parseInt(hex.slice(1,3),16)/255;
    const g = parseInt(hex.slice(3,5),16)/255;
    const b = parseInt(hex.slice(5,7),16)/255;
    const lin = c => c > 0.04045 ? Math.pow((c+0.055)/1.055,2.4) : c/12.92;
    const R = lin(r), G = lin(g), B = lin(b);
    const X = R*0.4124564 + G*0.3575761 + B*0.1804375;
    const Y = R*0.2126729 + G*0.7151522 + B*0.0721750;
    const Z = R*0.0193339 + G*0.1191920 + B*0.9503041;
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787*t + 16/116;
    const L = 116*f(Y) - 16;
    const a = 500*(f(X/0.95047) - f(Y));
    const bv = 200*(f(Y) - f(Z/1.08883));
    const C = Math.sqrt(a*a + bv*bv);
    let H = Math.atan2(bv, a)*180/Math.PI;
    if (H < 0) H += 360;
    return [L, C, H];
}

function lchToHex(L, C, H) {
    const rad = H*Math.PI/180;
    const a = C*Math.cos(rad), bv = C*Math.sin(rad);
    const fy = (L+16)/116, fx = a/500+fy, fz = fy-bv/200;
    const f3 = t => t*t*t > 0.008856 ? t*t*t : (t - 16/116)/7.787;
    const X = f3(fx)*0.95047, Y = f3(fy), Z = f3(fz)*1.08883;
    const lin2srgb = c => c > 0.0031308 ? 1.055*Math.pow(c,1/2.4)-0.055 : 12.92*c;
    const toHex = c => Math.round(Math.max(0,Math.min(1,lin2srgb(c)))*255).toString(16).padStart(2,'0');
    const Rv =  X*3.2404542 - Y*1.5371385 - Z*0.4985314;
    const Gv = -X*0.9692660 + Y*1.8760108 + Z*0.0415560;
    const Bv =  X*0.0556434 - Y*0.2040259 + Z*1.0572252;
    return `#${toHex(Rv)}${toHex(Gv)}${toHex(Bv)}`;
}

// Port of suggestColor() from colors.html — same algorithm, no chroma dependency.
// Finds the largest hue gap in the palette and suggests a color at its midpoint.
// Iterative: call repeatedly, passing the updated palette each time.
function suggestColor(pal) {
    const DARK_THRESHOLD  = 0.10;
    const LIGHT_THRESHOLD = 0.60;
    const lums = pal.map(hexLuminance);
    const hasDark  = lums.some(l => l < DARK_THRESHOLD);
    const hasLight = lums.some(l => l > LIGHT_THRESHOLD);
    const lchs = pal.map(hexToLch);
    const hues = lchs.map(lch => lch[2]).sort((a, b) => a - b);
    let maxGap = 0, gapStart = hues[hues.length - 1];
    for (let i = 0; i < hues.length; i++) {
        const gap = (hues[(i+1) % hues.length] - hues[i] + 360) % 360;
        if (gap > maxGap) { maxGap = gap; gapStart = hues[i]; }
    }
    const novelH = (gapStart + maxGap/2) % 360;
    const avgC = lchs.reduce((s, lch) => s + lch[1], 0) / lchs.length;
    if (!hasDark)  return lchToHex(18, Math.min(avgC*0.9, 45), novelH);
    if (!hasLight) return lchToHex(92, Math.min(avgC*0.3, 18), novelH);
    const avgL = lchs.reduce((s, lch) => s + lch[0], 0) / lchs.length;
    return lchToHex(avgL, avgC, novelH);
}

// ─────────────────────────────────────────────────────────────────────────────
```

**2. Palette expansion in `draw()`**

Inside the `if (!pgReady)` block, after the hex→RGB parse and before `ColorField` is instantiated:

```js
// Expand palette with 1–3 suggested colors (iterative — each call sees the updated set)
const expandCount = 1 + Math.floor(fxrand() * 3); // 1, 2, or 3
const activePalette = [...palette[paletteIndex]];
for (let i = 0; i < expandCount; i++) {
    activePalette.push(suggestColor(activePalette));
}
```

`activePalette` is a local variable in `draw()`. All downstream code in this block that needs palette colors should use `activePalette` (an array of hex strings).

**3. Update ColorField instantiation**

`ColorField` currently receives a pre-parsed `[r, g_val, b]`. Update the hex parse to use `activePalette[0]` instead of `palette[paletteIndex][0]`.

**4. fxrand() call order**

New order in `draw()`:
1. `isPortrait` — unchanged, set in `setup()`
2. `paletteIndex` — unchanged, set in `setup()`
3. `ColorField` constructor (`coverage`) — unchanged
4. `cols` for grid — unchanged
5. `expandCount` — new, `1 + Math.floor(fxrand() * 3)`

`suggestColor()` is deterministic — no `fxrand()` inside it.

### Constraints
- `fxrand()` only — `suggestColor()` must not call `fxrand()` or any random function
- `activePalette` starts as a shallow copy of `palette[paletteIndex]` — do not mutate the loaded `palettes` array
- Color math helpers are pure functions — no side effects, no globals

### Definition of done
- `hexLuminance`, `hexToLch`, `lchToHex`, `suggestColor` added to `sketch.js`
- `activePalette` built in `draw()` with 1–3 expansions
- `ColorField` uses `activePalette[0]`
- Browser renders without errors
- Write `REVIEW-REQUEST.md` when done

---

## Step 6 — GrainElement: first textural element

### Context
- Steps 1–5 complete and reviewed. Build on current `sketch.js`.
- The Project Owner made exploratory edits directly to `sketch.js` that are now locked in as canonical. Read the file before touching anything — know exactly what's there.
- The element loop is now a `while` loop (not `for...of`). It randomly selects from the `elements` array via `fxrand()` and runs up to `MAX_ELEMENT_DRAWS = 50` iterations.
- `activePalette` is a local variable in `draw()`, built after `expandCount`. It is available to pass into element constructors.

### Locked-in changes from Project Owner (do not revert)
- Line 276: `palette[Math.floor(fxrand() * palette.length)]` — random palette color for ColorField (fxrand() call #3, before ColorField constructor)
- Line 286: `4 + Math.floor(fxrand() * 50)` — cols range 4–53 inclusive
- The while loop element structure

### What to build

**1. `GrainElement` class — add below `ColorField`, above `measureCoverage`**

```js
class GrainElement {
    constructor(activePalette, pgW, pgH) {
        this.palette = activePalette;
        this.pgW = pgW;
        this.pgH = pgH;
        this.grainSize = 2 + Math.floor(fxrand() * 5); // 2–6px
        this.density = 30 + Math.floor(fxrand() * 51); // 30–80 rects per draw call
    }

    draw(g) {
        g.noStroke();
        for (let i = 0; i < this.density; i++) {
            const hex = this.palette[Math.floor(fxrand() * this.palette.length)];
            const sh = hex.replace('#', '');
            const sr = parseInt(sh.substring(0, 2), 16);
            const sg = parseInt(sh.substring(2, 4), 16);
            const sb = parseInt(sh.substring(4, 6), 16);
            g.fill(sr, sg, sb);
            g.rect(
                fxrand() * this.pgW,
                fxrand() * this.pgH,
                this.grainSize,
                this.grainSize
            );
        }
    }
}
```

**2. Instantiate `GrainElement` and populate the `elements` array**

After `activePalette` is built and before the while loop, replace the current `elements` array:

```js
const grain = new GrainElement(activePalette, pgW, pgH);
const elements = [grain, grain, grain];
```

Flag: `grain` is the same instance in all three slots. The while loop's random selection will still pick randomly, which is fine — each `draw()` call is stateless (no accumulated state on the instance beyond constructor values).

**3. Remove debug console.log calls**

Remove both:
- `console.log(\`Palette: ...\`)` 
- `console.log(grid)`

No debug logging ships.

**4. Update fxrand() call order comment**

Update the inline comments in `draw()` to reflect the current order:

```
// fxrand() call 3: random palette color index for ColorField
// fxrand() call 4: ColorField constructor (coverage)
// fxrand() call 5: cols for grid
// fxrand() call 6: expandCount
// fxrand() call 7: GrainElement constructor (grainSize)
// fxrand() call 8: GrainElement constructor (density)
// fxrand() calls 9+: while loop (element selection + grain positions/colors per draw)
```

### Constraints
- `fxrand()` only — no `Math.random()` anywhere in `GrainElement`
- `GrainElement` constructor must consume exactly 2 `fxrand()` calls (`grainSize`, `density`) — no more, no less
- `GrainElement.draw()` must use `fxrand()` for all random values inside the loop
- Do not touch `Grid`, `Cell`, `ColorField`, `measureCoverage`, `preload`, `setup`, `windowResized`, or `keyPressed`
- Do not change the while loop structure or `MAX_ELEMENT_DRAWS`

### Definition of done
- `GrainElement` class added to `sketch.js` in the specified location
- `elements` array populated with the `grain` instance in all three slots
- Both `console.log` calls removed
- fxrand() call order comments updated
- Browser renders a solid color background covered in scattered grain rects from the palette
- Write `REVIEW-REQUEST.md` when done

---

## Step 7 — GridLineElement: grid-based line texture

### Context
- Step 6 complete and committed. Build on current `sketch.js`.
- `grid` is a module-level variable, instantiated in `draw()` before elements. It is a `Grid` instance with `cols`, `rows`, `cells[]`, and `cellAt(col, row)` method.
- Each `Cell` has: `x`, `y`, `w`, `h`, `col`, `row`.
- `activePalette` is a local in `draw()`, passed into element constructors.
- `GrainElement` is already in place. `GridLineElement` is a second element type added to the same `elements` array.

### What to build

**1. `GridLineElement` class — add below `GrainElement`, above `measureCoverage`**

```js
class GridLineElement {
    constructor(grid, activePalette) {
        this.grid = grid;
        this.palette = activePalette;
        this.lineWeight = 2 + Math.floor(fxrand() * 7); // 2–8px
    }

    draw(g) {
        // Pick one color for all lines in this call
        const hex = this.palette[Math.floor(fxrand() * this.palette.length)];
        const sh = hex.replace('#', '');
        const sr = parseInt(sh.substring(0, 2), 16);
        const sg = parseInt(sh.substring(2, 4), 16);
        const sb = parseInt(sh.substring(4, 6), 16);

        // Pick a random rectangular area of the grid (in cell units)
        const colCount = this.grid.cols;
        const rowCount = this.grid.rows;
        const startCol = Math.floor(fxrand() * colCount);
        const startRow = Math.floor(fxrand() * rowCount);
        const areaW = 1 + Math.floor(fxrand() * (colCount - startCol)); // at least 1 col
        const areaH = 1 + Math.floor(fxrand() * (rowCount - startRow)); // at least 1 row
        const endCol = startCol + areaW - 1;
        const endRow = startRow + areaH - 1;

        g.stroke(sr, sg, sb);
        g.strokeWeight(this.lineWeight);
        g.noFill();

        // Horizontal lines: one per row in area, at each row's center Y
        for (let row = startRow; row <= endRow; row++) {
            const leftCell  = this.grid.cellAt(startCol, row);
            const rightCell = this.grid.cellAt(endCol,   row);
            const y = leftCell.y + leftCell.h / 2;
            g.line(leftCell.x, y, rightCell.x + rightCell.w, y);
        }

        // Vertical lines: one per col in area, at each col's center X
        for (let col = startCol; col <= endCol; col++) {
            const topCell    = this.grid.cellAt(col, startRow);
            const bottomCell = this.grid.cellAt(col, endRow);
            const x = topCell.x + topCell.w / 2;
            g.line(x, topCell.y, x, bottomCell.y + bottomCell.h);
        }
    }
}
```

**2. Instantiate `GridLineElement` in `draw()` and update `elements` array**

Replace the existing `const elements = [grain, grain, grain];` line with:

```js
// fxrand() call 9: GridLineElement constructor (lineWeight)
const gridLines = new GridLineElement(grid, activePalette);
const elements = [grain, gridLines, grain];
```

Flag: `[grain, gridLines, grain]` gives grain a 2-in-3 probability and gridLines 1-in-3. This is intentional.

**3. Update fxrand() call order comment above the elements block**

Replace the existing `// fxrand() calls 7–8` comment block with:

```js
// fxrand() calls 7–8: GrainElement constructor (grainSize, density)
// fxrand() call 9: GridLineElement constructor (lineWeight)
// fxrand() calls 10+: while loop (element selection + per-element draw calls)
```

### Constraints
- `fxrand()` only — no `Math.random()` anywhere in `GridLineElement`
- Constructor: exactly 1 `fxrand()` call (`lineWeight`)
- `draw()`: exactly 5 `fxrand()` calls per invocation — color index, startCol, startRow, areaW, areaH — in that order
- `g.noFill()` must be called before drawing lines (GrainElement sets fill state on the buffer)
- Do not touch `GrainElement`, `Grid`, `Cell`, `ColorField`, `measureCoverage`, `preload`, `setup`, `windowResized`, or `keyPressed`
- Do not change the while loop structure

### Definition of done
- `GridLineElement` class added below `GrainElement`, above `measureCoverage`
- `gridLines` instantiated in `draw()` after `grain`; `elements` array is `[grain, gridLines, grain]`
- fxrand() call order comment updated
- Browser renders grain texture with grid line overlays in random areas
- Write `REVIEW-REQUEST.md` when done

---

## Step 8 — GridLineElement: cell-relative stroke weight

### Context
- Step 7 complete and committed. Build on current `sketch.js`.
- `GridLineElement` constructor currently sets `this.lineWeight = 2 + Math.floor(fxrand() * 7)` — a fixed 2–8px range.
- `grid` is passed into the constructor and has `grid.cells[0].w` available (cell width is uniform across the grid).

### What to change

**One line change in `GridLineElement` constructor:**

Replace:
```js
this.lineWeight = 2 + Math.floor(fxrand() * 7); // 2–8px
```

With:
```js
const cellW = this.grid.cells[0].w;
this.lineWeight = 1 + Math.floor(fxrand() * Math.floor(cellW / 2)); // 1–(cellW/2)px
```

Flag: `this.grid` must be assigned before `lineWeight` is computed — move `this.grid = grid` above the lineWeight line if it isn't already. Check the constructor body order before editing.

### Constraints
- Constructor still consumes exactly 1 fxrand() call — no change to call count
- Do not touch draw(), the elements array, any other class, or any other file
- Update the JSDoc comment on lineWeight to reflect the new range: `// 1 to floor(cellW/2) px`

### Definition of done
- `GridLineElement` constructor computes `lineWeight` from cell width
- Exactly 1 fxrand() call still in constructor
- JSDoc comment updated
- No other changes
- Write `REVIEW-REQUEST.md` when done

---

## Step 9 — Unique element instances per slot

### Context
- Step 8 complete and committed. Build on current `sketch.js`.
- Current `draw()` instantiates one `grain` and one `gridLines` variable, then puts `grain` in two slots: `[grain, gridLines, grain]`. Both grain slots share the same instance, so `grainSize` and `density` are identical across calls.
- Fix: each array slot must be its own independent constructor call so constructor-time fxrand() properties differ per slot.

### What to change

**In `draw()`, replace the current element instantiation block.**

Current:
```js
// fxrand() calls 7–8: GrainElement constructor (grainSize, density)
const grain = new GrainElement(activePalette, pgW, pgH);
// fxrand() call 9: GridLineElement constructor (lineWeight)
const gridLines = new GridLineElement(grid, activePalette);
// fxrand() calls 10+: while loop (element selection + per-element draw calls)
const elements = [grain, gridLines, grain];
```

Replace with:
```js
// fxrand() calls 7–8:   GrainElement slot 0 constructor (grainSize, density)
// fxrand() call  9:     GridLineElement slot 1 constructor (lineWeight)
// fxrand() calls 10–11: GrainElement slot 2 constructor (grainSize, density)
// fxrand() calls 12+:   while loop (element selection + per-element draw calls)
const elements = [
    new GrainElement(activePalette, pgW, pgH),
    new GridLineElement(grid, activePalette),
    new GrainElement(activePalette, pgW, pgH),
];
```

### Constraints
- Remove the `const grain` and `const gridLines` named variables — they are no longer needed
- Do not change the while loop, element class definitions, or any other code
- Constructor call order must be preserved: GrainElement slot 0 → GridLineElement slot 1 → GrainElement slot 2

### Definition of done
- `elements` array contains 3 independently constructed instances
- Named `grain` and `gridLines` variables removed
- fxrand() call order comment updated
- No other changes
- Write `REVIEW-REQUEST.md` when done

---

## Step 10 — Roll-based element selection in while loop

### Context
- Steps 8–9 committed. Build on current `sketch.js`.
- The while loop currently pre-builds an `elements` array outside the loop and randomly picks from it. Replace this with a `roll` + `switch` pattern inside the loop — each iteration instantiates a fresh element of the rolled type.
- There are currently 2 element types: GrainElement (roll=1) and GridLineElement (roll=2).
- The comment `// As more elements are added: increase roll range and add a new case.` must be present above the switch to guide future extension.

### What to change

**Remove** the pre-loop elements array block (the 8 lines starting with `// fxrand() calls 7–8:`).

**Replace** the while loop body with roll + switch:

```js
const MAX_ELEMENT_DRAWS = 50;
let drawCount = 0;
while (measureCoverage(elementsCanvas) < colorField.threshold && drawCount < MAX_ELEMENT_DRAWS) {
    // Roll selects element type. Range: 1–<number of element types>.
    // As more elements are added: increase roll range and add a new case.
    const roll = 1 + Math.floor(fxrand() * 2); // 1 or 2
    let element;
    switch (roll) {
        case 1:
            element = new GrainElement(activePalette, pgW, pgH);
            break;
        case 2:
            element = new GridLineElement(grid, activePalette);
            break;
    }
    element.draw(elementsCanvas);
    drawCount++;
}
```

**Update** the fxrand() comment block above the while loop to:
```js
// fxrand() calls 7+: while loop — each iteration: roll (1 call) +
//   constructor calls for chosen element + draw() calls
```

### Constraints
- Remove the pre-loop `elements` array entirely — no dead array left behind
- Remove the `if (element)` guard — element is always assigned since switch covers all roll values
- `fxrand()` only — no `Math.random()`
- Do not touch element class definitions, ColorField, grid instantiation, expandCount, or anything outside the while loop block

### Definition of done
- Pre-loop elements array removed
- While loop body uses roll + switch to instantiate and draw a fresh element each iteration
- `element.draw(elementsCanvas)` called unconditionally (no `if (element)` guard)
- fxrand() comment updated
- Browser renders correctly
- Write `REVIEW-REQUEST.md` when done

---

## Step 11 — WaveElement: sinusoidal wave band

### Context
- Step 10 committed. Build on current `sketch.js`.
- Inspired by the sweeping sinusoidal wave bands in the reference paintings — thick filled ribbons flowing horizontally across the canvas.
- Add WaveElement below GridLineElement, above measureCoverage.
- Update the roll range from 2 to 3 and add case 3 in the while loop switch.

### What to build

**1. `WaveElement` class — add below `GridLineElement`, above `measureCoverage`**

```js
class WaveElement {
    /**
     * @param {string[]} activePalette - Array of hex color strings.
     * @param {number} pgW - Width of the target graphics buffer.
     * @param {number} pgH - Height of the target graphics buffer.
     */
    constructor(activePalette, pgW, pgH) {
        this.palette = activePalette;
        this.pgW = pgW;
        this.pgH = pgH;
        // fxrand() #1: color index
        const hex = this.palette[Math.floor(fxrand() * this.palette.length)];
        const sh = hex.replace('#', '');
        this.r = parseInt(sh.substring(0, 2), 16);
        this.g = parseInt(sh.substring(2, 4), 16);
        this.b = parseInt(sh.substring(4, 6), 16);
        // fxrand() #2: vertical center of the wave band (full canvas height range)
        this.yCenter = fxrand() * pgH;
        // fxrand() #3: amplitude — 2%–8% of canvas height
        this.amplitude = pgH * (0.02 + fxrand() * 0.06);
        // fxrand() #4: frequency — 1.0–4.0 full cycles across the canvas width
        this.frequency = 1 + fxrand() * 3;
        // fxrand() #5: band thickness — 2%–10% of canvas height
        this.thickness = pgH * (0.02 + fxrand() * 0.08);
    }

    /**
     * Draws a filled sinusoidal wave band across the full canvas width.
     * No fxrand() calls inside draw().
     * @param {p5.Graphics} g - The graphics buffer to draw onto.
     */
    draw(g) {
        const step = 4; // px per vertex — balances smoothness and performance at 4K
        const half = this.thickness / 2;

        g.noStroke();
        g.fill(this.r, this.g, this.b);
        g.beginShape();

        // Top edge: left to right
        for (let x = 0; x <= this.pgW; x += step) {
            const y = this.yCenter - half +
                this.amplitude * Math.sin((2 * Math.PI * this.frequency * x) / this.pgW);
            g.vertex(x, y);
        }

        // Bottom edge: right to left
        for (let x = this.pgW; x >= 0; x -= step) {
            const y = this.yCenter + half +
                this.amplitude * Math.sin((2 * Math.PI * this.frequency * x) / this.pgW);
            g.vertex(x, y);
        }

        g.endShape(CLOSE);
    }
}
```

**2. Update the while loop switch — add case 3 and increase roll range**

In `draw()`, change:
```js
const roll = 1 + Math.floor(fxrand() * 2); // 1 or 2
```
to:
```js
const roll = 1 + Math.floor(fxrand() * 3); // 1, 2, or 3
```

Add case 3 to the switch (before `default`):
```js
case 3:
    element = new WaveElement(activePalette, pgW, pgH);
    break;
```

### Constraints
- `fxrand()` only — no `Math.random()` in `WaveElement`
- Constructor consumes exactly 5 fxrand() calls in the order listed
- `draw()` must consume zero fxrand() calls — all randomness is in constructor
- `CLOSE` is a p5.js global constant — no import needed
- Do not touch GrainElement, GridLineElement, or any code outside the class and the switch block

### Definition of done
- `WaveElement` class added below `GridLineElement`, above `measureCoverage`
- Roll range updated to 3, case 3 added to switch
- Browser renders wave bands compositing over grain/grid texture
- Write `REVIEW-REQUEST.md` when done

---

## Step 12 — TopoContourElement: concentric oval contour lines

### Context
- Step 11 committed. Build on current `sketch.js`.
- Inspired by the green mound with tightly packed parallel curved lines in the reference paintings — like a topographic map cross-section.
- Add TopoContourElement below WaveElement, above measureCoverage.
- Update roll range from 3 to 4 and add case 4 in the while loop switch.

### What to build

**1. `TopoContourElement` class — add below WaveElement, above measureCoverage**

```js
class TopoContourElement {
    /**
     * @param {string[]} activePalette - Array of hex color strings.
     * @param {number} pgW - Width of the target graphics buffer.
     * @param {number} pgH - Height of the target graphics buffer.
     */
    constructor(activePalette, pgW, pgH) {
        this.pgW = pgW;
        this.pgH = pgH;
        // fxrand() #1: color index
        const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
        const sh = hex.replace('#', '');
        this.r = parseInt(sh.substring(0, 2), 16);
        this.g = parseInt(sh.substring(2, 4), 16);
        this.b = parseInt(sh.substring(4, 6), 16);
        // fxrand() #2: center X
        this.cx = fxrand() * pgW;
        // fxrand() #3: center Y
        this.cy = fxrand() * pgH;
        // fxrand() #4: base radius — 5%–25% of the shorter canvas dimension
        const minDim = Math.min(pgW, pgH);
        this.baseRadius = minDim * (0.05 + fxrand() * 0.20);
        // fxrand() #5: ring count — 4–16 rings
        this.ringCount = 4 + Math.floor(fxrand() * 13);
        // fxrand() #6: ring spacing — 0.3–0.8 of baseRadius / ringCount
        this.ringSpacing = (this.baseRadius / this.ringCount) * (0.3 + fxrand() * 0.5);
        // fxrand() #7: aspect ratio — 0.4–1.0 (squish vertically for mound feel)
        this.aspectY = 0.4 + fxrand() * 0.6;
    }

    /**
     * Draws concentric ellipses radiating from a center point — topographic contour feel.
     * Consumes zero fxrand() calls — all randomness is in the constructor.
     * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
     */
    draw(g) {
        g.noFill();
        g.stroke(this.r, this.g, this.b);
        g.strokeWeight(2);

        for (let i = 1; i <= this.ringCount; i++) {
            const rx = this.ringSpacing * i;
            const ry = rx * this.aspectY;
            g.ellipse(this.cx, this.cy, rx * 2, ry * 2);
        }
    }
}
```

**2. Update the while loop switch — add case 4 and increase roll range**

Change:
```js
const roll = 1 + Math.floor(fxrand() * 3); // 1, 2, or 3
```
to:
```js
const roll = 1 + Math.floor(fxrand() * 4); // 1, 2, 3, or 4
```

Add case 4 to the switch (before `default`):
```js
case 4:
    element = new TopoContourElement(activePalette, pgW, pgH);
    break;
```

### Constraints
- `fxrand()` only — no `Math.random()` in `TopoContourElement`
- Constructor consumes exactly 7 fxrand() calls in the listed order
- `draw()` consumes zero fxrand() calls
- Do not touch any other element classes or code outside the class and switch block

### Definition of done
- `TopoContourElement` class added below WaveElement, above measureCoverage
- Roll range updated to 4, case 4 added to switch
- Browser renders concentric oval rings compositing over existing textures
- Write `REVIEW-REQUEST.md` when done

---

## Step 13 — Organic/painterly noise perturbation for WaveElement, TopoContourElement, GridLineElement

### Context
- Step 12 committed. Build on current `sketch.js`.
- All three element classes need Perlin noise perturbation added to give their geometry organic, painterly feel.
- p5.js globals `noise()`, `cos()`, `sin()`, `TWO_PI`, `CLOSE` are available in global mode — no imports needed.
- Read each class before editing it. Do not guess at current line numbers.

### What to change

---

#### A. WaveElement

**Constructor — add 2 fxrand() calls after existing 5, at the end:**
```js
// fxrand() #6: noise field offset — makes each instance unique
this.noiseOffset = fxrand() * 999;
// fxrand() #7: wobble amount — 1%–3% of canvas height
this.noiseAmount = pgH * (0.01 + fxrand() * 0.02);
```

**draw() — modify both vertex loops to add noise wobble to y:**

In the top edge loop, replace:
```js
const y =
    this.yCenter -
    half +
    this.amplitude *
        Math.sin((2 * Math.PI * this.frequency * x) / this.pgW);
g.vertex(x, y);
```
With:
```js
const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset) - 0.5) * 2;
const y =
    this.yCenter -
    half +
    this.amplitude *
        Math.sin((2 * Math.PI * this.frequency * x) / this.pgW) +
    wobble;
g.vertex(x, y);
```

In the bottom edge loop, replace:
```js
const y =
    this.yCenter +
    half +
    this.amplitude *
        Math.sin((2 * Math.PI * this.frequency * x) / this.pgW);
g.vertex(x, y);
```
With:
```js
const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset) - 0.5) * 2;
const y =
    this.yCenter +
    half +
    this.amplitude *
        Math.sin((2 * Math.PI * this.frequency * x) / this.pgW) +
    wobble;
g.vertex(x, y);
```

Flag: Both edges use the same `noise(x * 0.001 + this.noiseOffset)` call with the same x — this shifts the whole band together, preserving band thickness while creating organic center wobble.

---

#### B. TopoContourElement

**Constructor — add 2 fxrand() calls after existing 7, at the end:**
```js
// fxrand() #8: noise field offset
this.noiseOffset = fxrand() * 999;
// fxrand() #9: wobble amount — 5%–20% of baseRadius
this.noiseAmount = this.baseRadius * (0.05 + fxrand() * 0.15);
```

**draw() — replace `g.ellipse()` call with a custom vertex path per ring:**

Replace the entire for loop body with:
```js
draw(g) {
    g.noFill();
    g.stroke(this.r, this.g, this.b);
    g.strokeWeight(2);

    const steps = 64;
    for (let i = 1; i <= this.ringCount; i++) {
        const rx = this.ringSpacing * i;
        const ry = rx * this.aspectY;
        g.beginShape();
        for (let s = 0; s <= steps; s++) {
            const angle = (TWO_PI * s) / steps;
            const radialWobble =
                this.noiseAmount *
                (noise(
                    cos(angle) * 0.5 + this.noiseOffset,
                    sin(angle) * 0.5 + i * 0.15
                ) -
                    0.5) *
                2;
            g.vertex(
                this.cx + (rx + radialWobble) * cos(angle),
                this.cy + (ry + radialWobble * this.aspectY) * sin(angle)
            );
        }
        g.endShape(CLOSE);
    }
}
```

Flag: The noise inputs `cos(angle) * 0.5 + noiseOffset` and `sin(angle) * 0.5 + i * 0.15` vary per angle and per ring index — each ring gets its own unique wobble shape.

---

#### C. GridLineElement

**Constructor — add 3 properties after existing lineWeight line:**
```js
// fxrand() #2: noise field offset
this.noiseOffset = fxrand() * 999;
// fxrand() #3: wobble amount — 5%–20% of cell width
this.noiseAmount = cellW * (0.05 + fxrand() * 0.15);
// Step size for vertex sampling along lines — coarser for large cells
this.lineStep = Math.max(4, Math.floor(cellW / 8));
```

Flag: `noiseOffset` and `noiseAmount` consume fxrand() calls #2 and #3 in the constructor (after `lineWeight` which is call #1). `lineStep` is derived — no fxrand() call.

**draw() — replace `g.line()` calls with vertex path loops:**

Replace:
```js
g.line(leftCell.x, y, rightCell.x + rightCell.w, y);
```
With:
```js
g.beginShape();
for (let lx = leftCell.x; lx <= rightCell.x + rightCell.w; lx += this.lineStep) {
    const wobble = this.noiseAmount * (noise(lx * 0.001 + this.noiseOffset, row * 0.1) - 0.5) * 2;
    g.vertex(lx, y + wobble);
}
g.endShape();
```

Replace:
```js
g.line(x, topCell.y, x, bottomCell.y + bottomCell.h);
```
With:
```js
g.beginShape();
for (let ly = topCell.y; ly <= bottomCell.y + bottomCell.h; ly += this.lineStep) {
    const wobble = this.noiseAmount * (noise(col * 0.1, ly * 0.001 + this.noiseOffset) - 0.5) * 2;
    g.vertex(x + wobble, ly);
}
g.endShape();
```

---

### fxrand() call summary (additions only)

| Class | New calls | Purpose |
|-------|-----------|---------|
| WaveElement | +2 (calls #6–7) | noiseOffset, noiseAmount |
| TopoContourElement | +2 (calls #8–9) | noiseOffset, noiseAmount |
| GridLineElement | +2 (calls #2–3, after lineWeight) | noiseOffset, noiseAmount |

### Constraints
- `noise()`, `cos()`, `sin()`, `TWO_PI`, `CLOSE` are p5.js globals — do not import or redefine
- All new fxrand() calls go at the END of their respective constructor (after existing calls)
- `lineStep` in GridLineElement is derived — zero fxrand() calls
- draw() methods must consume zero fxrand() calls
- Do not touch the element switch, GrainElement, ColorField, grid, or any other code

### Definition of done
- All three classes have noise perturbation added
- Vertex paths replace `g.line()` in GridLineElement
- Vertex paths replace `g.ellipse()` in TopoContourElement
- Noise wobble added to both edges in WaveElement
- Browser renders organic, irregular forms instead of perfect geometry
- Write `REVIEW-REQUEST.md` when done

---

## Step 14 — TopoContourElement: grid area containment + per-ring stroke weight variation

### Context
- Step 13 committed. Build on current `sketch.js`.
- Read `TopoContourElement` fully before editing — do not guess line numbers.

### Changes

#### 1. Add `grid` parameter to constructor

Change signature: `constructor(activePalette, pgW, pgH, grid)`  
Store as `this.grid = grid`.

#### 2. Replace cx/cy absolute fxrand() with grid-area-relative fxrand()

Replace the existing fxrand() calls for `cx` and `cy` with a grid area selection block, inserted **before** them. New fxrand() order in constructor:

```
fxrand() #1:  color index          (unchanged)
fxrand() #2:  startCol             (NEW — Math.floor(fxrand() * grid.cols))
fxrand() #3:  startRow             (NEW — Math.floor(fxrand() * grid.rows))
fxrand() #4:  areaW                (NEW — 1 + Math.floor(fxrand() * (grid.cols - startCol)))
fxrand() #5:  areaH                (NEW — 1 + Math.floor(fxrand() * (grid.rows - startRow)))
fxrand() #6:  cx within area       (replaces old cx — areaPixX + fxrand() * areaPixW)
fxrand() #7:  cy within area       (replaces old cy — areaPixY + fxrand() * areaPixH)
fxrand() #8:  baseRadius           (unchanged)
fxrand() #9:  ringCount            (unchanged)
fxrand() #10: ringSpacing          (unchanged)
fxrand() #11: aspectY              (unchanged)
fxrand() #12: noiseOffset          (unchanged)
fxrand() #13: noiseAmount          (unchanged)
fxrand() #14: minStrokeWeight      (NEW — 1 + Math.floor(fxrand() * 3), range 1–3)
fxrand() #15: maxStrokeWeight      (NEW — minStrokeWeight + 1 + Math.floor(fxrand() * 5), range min+1 to min+5)
```

Compute area pixel bounds from grid cells in constructor:
```js
const endCol = startCol + areaW - 1;
const endRow = startRow + areaH - 1;
const topLeft = grid.cellAt(startCol, startRow);
const bottomRight = grid.cellAt(endCol, endRow);
this.areaX = topLeft.x;
this.areaY = topLeft.y;
this.areaW = bottomRight.x + bottomRight.w - topLeft.x;
this.areaH = bottomRight.y + bottomRight.h - topLeft.y;
```

Then derive cx/cy:
```js
this.cx = this.areaX + fxrand() * this.areaW;
this.cy = this.areaY + fxrand() * this.areaH;
```

#### 3. Per-ring stroke weight in draw()

Remove the single `g.strokeWeight(2)` before the loop.  
Inside the ring loop, set per-ring weight interpolated from max (inner) to min (outer):
```js
const t = (i - 1) / Math.max(1, this.ringCount - 1); // 0 at innermost, 1 at outermost
g.strokeWeight(this.maxStrokeWeight * (1 - t) + this.minStrokeWeight * t);
```

#### 4. Clip draw to grid area using drawingContext

Wrap the entire ring loop in draw() with a clip:
```js
g.drawingContext.save();
g.drawingContext.beginPath();
g.drawingContext.rect(this.areaX, this.areaY, this.areaW, this.areaH);
g.drawingContext.clip();

// ... existing ring loop ...

g.drawingContext.restore();
```

#### 5. Update switch case 4

```js
case 4:
    element = new TopoContourElement(activePalette, pgW, pgH, grid);
    break;
```

#### 6. Update default fallback (if it also instantiates TopoContourElement — check first)

The default uses GrainElement, no change needed.

### Flags
- Flag: `areaW` / `areaH` naming collision — constructor already declares `this.areaW` / `this.areaH` for pixel dimensions. The local `areaW` / `areaH` cell-count variables must be renamed to avoid shadowing (e.g. `cellsW`, `cellsH`) before assigning to `this.areaW` / `this.areaH`.
- Flag: `g.drawingContext` is the raw HTML5 Canvas 2D context on a p5.Graphics object. `save()`/`clip()`/`restore()` follow standard Canvas API — no p5 wrapper. This is the correct approach.
- Flag: draw() must remain zero fxrand() calls. The per-ring strokeWeight uses only `this.minStrokeWeight`, `this.maxStrokeWeight`, `i`, and `this.ringCount` — no fxrand().

### Definition of done
- TopoContourElement constructor accepts `grid` as 4th arg
- Rings are clipped to a randomly selected grid area
- Center (cx, cy) is always within that area
- Each ring has a distinct strokeWeight tapering from maxStrokeWeight (innermost) to minStrokeWeight (outermost)
- Total constructor fxrand() count is 15
- draw() fxrand() count remains 0
- Switch case 4 passes `grid`
- Write `REVIEW-REQUEST.md` when done

---

## Step 15 — TopoContourElement: remove hard clip, contain by geometry sizing

### Context
- Step 14 committed. Build on current `sketch.js`.
- The drawingContext clip produces a visible hard edge at the area boundary. Replace with geometry-based containment: size rings to fit the area naturally.
- Read TopoContourElement constructor and draw() before editing. Do not guess line numbers.

### Changes

#### 1. Constructor — change baseRadius to use area dimensions

Replace:
```js
const minDim = Math.min(pgW, pgH);
this.baseRadius = minDim * (0.05 + fxrand() * 0.2);
```
With:
```js
const minDim = Math.min(this.areaW, this.areaH);
this.baseRadius = minDim * (0.05 + fxrand() * 0.2);
```

`this.areaW` and `this.areaH` are already set before this line — no reordering needed.

#### 2. draw() — remove drawingContext clip block

Remove these five lines entirely:
```js
g.drawingContext.save();
g.drawingContext.beginPath();
g.drawingContext.rect(this.areaX, this.areaY, this.areaW, this.areaH);
g.drawingContext.clip();
// ... (ring loop stays) ...
g.drawingContext.restore();
```

The ring loop itself is unchanged. Only the save/clip/restore wrapper is removed.

### fxrand() count
- Constructor: 15 (unchanged — only the `minDim` source changes, not fxrand() call count)
- draw(): 0 (unchanged)

### Definition of done
- No `drawingContext` calls remain in TopoContourElement
- `baseRadius` is sized relative to `this.areaW`/`this.areaH`
- All other constructor and draw() logic unchanged
- Write `REVIEW-REQUEST.md` when done

---

## Step 16 — RingScatterElement: scattered stroked circles across a grid area

### Context
- Step 15 committed. Build on current `sketch.js`.
- New element class. Read the file to find the correct insertion point (after TopoContourElement closing separator, before measureCoverage).
- Follows the same grid area + palette pattern as GridLineElement and TopoContourElement.

### Class structure

```js
class RingScatterElement {
    constructor(activePalette, pgW, pgH, grid)
    draw(g)
}
```

### Constructor — fxrand() calls

```
#1: color index — one color for all circles in this instance
#2: startCol — Math.floor(fxrand() * grid.cols)
#3: startRow — Math.floor(fxrand() * grid.rows)
#4: cellsW   — 1 + Math.floor(fxrand() * (grid.cols - startCol))
#5: cellsH   — 1 + Math.floor(fxrand() * (grid.rows - startRow))
#6: count    — 5 + Math.floor(fxrand() * 21)  → 5–25 circles
```

Compute area pixel bounds from grid (same as TopoContourElement):
```js
const endCol = startCol + cellsW - 1;
const endRow = startRow + cellsH - 1;
const topLeft = grid.cellAt(startCol, startRow);
const bottomRight = grid.cellAt(endCol, endRow);
const areaX = topLeft.x;
const areaY = topLeft.y;
const areaW = bottomRight.x + bottomRight.w - topLeft.x;
const areaH = bottomRight.y + bottomRight.h - topLeft.y;
```

Then loop `count` times to build `this.circles` array — each circle gets 4 fxrand() calls:
```js
this.circles = [];
const minDim = Math.min(areaW, areaH);
for (let i = 0; i < this.count; i++) {
    this.circles.push({
        cx: areaX + fxrand() * areaW,
        cy: areaY + fxrand() * areaH,
        radius: minDim * (0.01 + fxrand() * 0.08),  // 1%–9% of area minDim
        weight: 1 + fxrand() * 4,                    // 1–5px stroke
    });
}
```

Total fxrand() per constructor: 6 + count * 4. Variable but deterministic for any given hash.

### draw()

Zero fxrand() calls. Iterate `this.circles`, set strokeWeight per circle, draw ellipse:
```js
draw(g) {
    g.noFill();
    g.stroke(this.r, this.g, this.b);
    for (const c of this.circles) {
        g.strokeWeight(c.weight);
        g.ellipse(c.cx, c.cy, c.radius * 2, c.radius * 2);
    }
}
```

### Switch update

- Increment roll range from `fxrand() * 4` to `fxrand() * 5` — produces {1,2,3,4,5}
- Add `case 5: element = new RingScatterElement(activePalette, pgW, pgH, grid); break;` before `default`

### Flag
- No noise perturbation on this element — plain circles. The scatter pattern is the texture.
- `g.ellipse()` takes (x, y, w, h) in p5.js — pass `c.radius * 2` for both w and h.
- Variable fxrand() count per instance is acceptable — for any given token hash, `count` is fixed, so total calls per instance is deterministic.

### Definition of done
- RingScatterElement class inserted after TopoContourElement, before measureCoverage
- Constructor builds `this.circles` array with per-circle cx, cy, radius, weight
- draw() iterates circles, sets strokeWeight per circle, draws ellipse
- Roll range updated to 5, case 5 added
- Write `REVIEW-REQUEST.md` when done

---

## Step 17 — RingScatterElement: organic noise perturbation per circle

### Context
- Step 16 committed. Build on current `sketch.js`.
- RingScatterElement circles currently use `g.ellipse()` — perfect geometry. Replace with noise-perturbed vertex paths, same approach as TopoContourElement rings.
- Read RingScatterElement constructor and draw() before editing. Do not guess line numbers.

### Changes

#### 1. Constructor — add noiseOffset and noiseAmount per circle

Each circle object in `this.circles` currently has: `{ cx, cy, radius, weight }`.  
Add two more fxrand() calls per circle (after weight):

```js
this.circles.push({
    cx: areaX + fxrand() * areaW,
    cy: areaY + fxrand() * areaH,
    radius: minDim * (0.01 + fxrand() * 0.08),
    weight: 1 + fxrand() * 4,
    noiseOffset: fxrand() * 999,                      // unique noise position per circle
    noiseAmount: minDim * (0.005 + fxrand() * 0.02),  // 0.5%–2.5% of area minDim
});
```

Per-circle fxrand() count increases from 4 to 6. Total constructor: 6 + count * 6.

#### 2. draw() — replace g.ellipse() with 32-step noise-perturbed vertex path

Replace:
```js
g.ellipse(c.cx, c.cy, c.radius * 2, c.radius * 2);
```
With:
```js
g.beginShape();
for (let s = 0; s <= 32; s++) {
    const angle = (s / 32) * TWO_PI;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const wobble = c.noiseAmount * (noise(cosA * 2 + c.noiseOffset, sinA * 2) - 0.5) * 2;
    g.vertex(c.cx + cosA * (c.radius + wobble), c.cy + sinA * (c.radius + wobble));
}
g.endShape(CLOSE);
```

32 steps (vs 64 in TopoContourElement) — circles are smaller so fewer vertices needed.

### Flags
- draw() must remain zero fxrand() calls. noise() is a p5 global — no fxrand() consumed.
- Cache cosA/sinA per vertex (same efficiency fix as TopoContourElement).
- No changes to roll range, switch, or any other class.

### Definition of done
- Each circle in this.circles has noiseOffset and noiseAmount
- draw() uses beginShape/vertex/endShape(CLOSE) per circle with 32-step noise wobble
- cosA/sinA cached per vertex to avoid redundant trig
- draw() fxrand() count remains 0
- Write `REVIEW-REQUEST.md` when done

---

## Step 18 — Widen size ranges for RingScatterElement and TopoContourElement

### Context
- Steps 16–17 committed. Build on current `sketch.js`.
- Both elements are currently too small. Expand ranges so instances can appear very large or very small.
- Two one-line changes. Build directly — no plan needed.

### Changes

**RingScatterElement** — in the constructor circle loop, change:
```js
radius: minDim * (0.01 + fxrand() * 0.08),
```
To:
```js
radius: minDim * (0.005 + fxrand() * 0.5),
```
Range: 0.5%–50.5% of area minDim (was 1%–9%).

**TopoContourElement** — in the constructor, change:
```js
this.baseRadius = minDim * (0.05 + fxrand() * 0.2);
```
To:
```js
this.baseRadius = minDim * (0.02 + fxrand() * 0.5);
```
Range: 2%–52% of area minDim (was 5%–25%).

### Flags
- fxrand() call counts unchanged — only the multiplier constants change.
- No other changes to either class.
- Write `REVIEW-REQUEST.md` when done.

---

## Step 19 — RingScatterElement: per-segment stroke weight variation along each circle

### Context
- Steps 16–18 committed. Build on current `sketch.js`.
- Currently each circle has a single `weight` applied uniformly. Replace with per-segment strokeWeight driven by noise — the stroke should swell thick and thin around each ring.
- Read RingScatterElement constructor and draw() before editing.

### Changes

#### 1. Constructor — replace `weight` with `minWeight`, `maxWeight`, `strokeNoiseOffset`

In the `this.circles.push({...})` block, replace:
```js
weight: 1 + fxrand() * 4,                  // 1–5px stroke
```
With:
```js
minWeight: 0.5 + fxrand() * 2,             // 0.5–2.5px (thin end)
maxWeight: 3 + fxrand() * 10,              // 3–13px (thick end)
strokeNoiseOffset: fxrand() * 999,          // unique noise seed for stroke variation
```

Per-circle fxrand() count increases from 6 to 8. Total constructor: 6 + count * 8.

#### 2. draw() — replace beginShape/vertex/endShape with per-segment line calls

Replace the inner circle rendering block:
```js
g.strokeWeight(c.weight);
g.beginShape();
for (let s = 0; s <= 32; s++) {
    const angle = (s / 32) * TWO_PI;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const wobble = c.noiseAmount * (noise(cosA * 2 + c.noiseOffset, sinA * 2) - 0.5) * 2;
    g.vertex(c.cx + cosA * (c.radius + wobble), c.cy + sinA * (c.radius + wobble));
}
g.endShape(CLOSE);
```
With:
```js
// Precompute all 32 vertices with shape wobble
const pts = [];
for (let s = 0; s < 32; s++) {
    const angle = (s / 32) * TWO_PI;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const wobble = c.noiseAmount * (noise(cosA * 2 + c.noiseOffset, sinA * 2) - 0.5) * 2;
    pts.push([c.cx + cosA * (c.radius + wobble), c.cy + sinA * (c.radius + wobble)]);
}
// Draw 32 segments with per-segment stroke weight from noise
for (let s = 0; s < 32; s++) {
    const wt = noise(s * 0.15 + c.strokeNoiseOffset);
    g.strokeWeight(c.minWeight + (c.maxWeight - c.minWeight) * wt);
    const next = (s + 1) % 32;
    g.line(pts[s][0], pts[s][1], pts[next][0], pts[next][1]);
}
```

### Flags
- draw() remains zero fxrand() calls — noise() only.
- `s * 0.15` steps through noise space at a rate that produces ~4–5 thick/thin cycles per ring — painterly, not too regular.
- cosA/sinA are local to the vertex precomputation loop; no need to cache across both loops.
- No changes to roll range, switch, or any other class.

### Definition of done
- Each circle uses minWeight, maxWeight, strokeNoiseOffset instead of weight
- draw() precomputes pts array then draws g.line() segments with per-segment strokeWeight
- draw() fxrand() count remains 0
- Write `REVIEW-REQUEST.md` when done

---

## Step 20 — Cell-relative stroke weight for TopoContourElement and RingScatterElement

### Context
- Step 19 committed. Build on current `sketch.js`.
- Both classes currently use fixed pixel ranges for stroke weight. Scale them to cell size (matching GridLineElement: up to cellW/2).
- Read exact lines for both classes before editing.

### Changes

#### TopoContourElement constructor

Add before the minStrokeWeight line:
```js
const cellW = grid.cells[0].w;
```

Replace:
```js
this.minStrokeWeight = 1 + Math.floor(fxrand() * 3);
this.maxStrokeWeight = this.minStrokeWeight + 1 + Math.floor(fxrand() * 5);
```
With:
```js
this.minStrokeWeight = 1;
this.maxStrokeWeight = 1 + Math.floor(fxrand() * Math.floor(cellW / 2));
```

Net fxrand change: −1 (was 2, now 1). Total constructor fxrand: 14.

#### RingScatterElement constructor

After the existing area pixel bounds block, `const minDim = Math.min(areaW, areaH)` is already there. Add on the next line:
```js
const cellW = grid.cells[0].w;
```

In the circle push block, replace:
```js
minWeight: 0.5 + fxrand() * 2,             // 0.5–2.5px (thin end)
maxWeight: 3 + fxrand() * 10,              // 3–13px (thick end)
```
With:
```js
minWeight: 1,                               // 1px (thin end, fixed)
maxWeight: 1 + fxrand() * Math.floor(cellW / 2), // up to cellW/2 (thick end)
```

Net fxrand change per circle: −1 (was 2 for weights, now 1). Total constructor: 6 + count * 7.

### Flags
- `grid.cells[0].w` is safe — grid always has ≥ 4 cols and ≥ 1 row at instantiation time.
- No changes to draw() in either class.
- No changes to roll range, switch, or any other class.

### Definition of done
- TopoContourElement minStrokeWeight fixed at 1; maxStrokeWeight scales to cellW/2
- RingScatterElement per-circle minWeight fixed at 1; maxWeight scales to cellW/2
- Constructor fxrand counts updated in comments
- Write `REVIEW-REQUEST.md` when done

---

## Step 21 — ZigzagMountainElement: layered triangular peak silhouettes

### Context
- Step 20 committed. Build on current `sketch.js`.
- New element class. Filled silhouette layers of triangular mountain peaks contained within a selected grid area, drawn back-to-front.

### Class: ZigzagMountainElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index into activePalette → parse hex to `{r, g, b}`
- #2–#5: grid area selection — same pattern as TopoContourElement/RingScatterElement:
  - #2: topLeft col index (0 → cols-1)
  - #3: topLeft row index (0 → rows-1)
  - #4: width in cells (1 → cols - topLeftCol)
  - #5: height in cells (1 → rows - topLeftRow)
  - Compute pixel bounds: `areaX, areaY, areaW, areaH` from grid cells
- #6: layerCount — `2 + Math.floor(fxrand() * 3)` → 2–4 layers
- Per layer (4 fxrand each, back to front):
  - #A: peakCount — `3 + Math.floor(fxrand() * 8)` → 3–10 peaks per layer
  - #B: baseHeight — fraction of areaH: `0.2 + fxrand() * 0.6` → layer fills 20%–80% of area height
  - #C: heightVariance — `0.1 + fxrand() * 0.4` → peak-to-peak height swing as fraction of baseHeight
  - #D: noiseOffset — `fxrand() * 999` → unique Perlin seed per layer
- Total fxrand: 6 + layerCount * 4

**Store on `this`:**
- `this.r, this.g, this.b` (color)
- `this.areaX, this.areaY, this.areaW, this.areaH`
- `this.layers` — array of `{peakCount, baseHeight, heightVariance, noiseOffset}` objects (back to front order — largest baseHeight first so back layers are tallest)

**Sort layers after building:** sort `this.layers` by `baseHeight` descending so tallest (background) layers draw first.

### draw(g) method

- `g.noStroke()` — pure filled silhouettes, no outline
- For each layer in `this.layers`:
  - Set `g.fill(this.r, this.g, this.b, alpha)` — alpha: back layers more transparent (lerp 120→220 based on layer index)
  - Compute peak Y positions: for each peak `i` in 0..peakCount-1:
    - `x = this.areaX + (i / (peakCount - 1)) * this.areaW`
    - `peakH = layer.baseHeight * this.areaH`
    - `wobble = noise(i * 0.3 + layer.noiseOffset) * layer.heightVariance * peakH`
    - `y = (this.areaY + this.areaH) - peakH - wobble` (peaks hang down from top of peak band)
  - Build polygon: `g.beginShape()` → vertex at each peak point → add valley vertices between peaks at `y + peakH * 0.4` → close bottom edge with two corners at `(areaX, areaY+areaH)` and `(areaX+areaW, areaY+areaH)` → `g.endShape(CLOSE)`
  - Valley x positions: midpoint between adjacent peaks

### Roll integration
- Extend roll range from `fxrand() * 5` to `fxrand() * 6`
- Add `case 6:` to the switch — instantiate `new ZigzagMountainElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `ZigzagMountainElement` class after `RingScatterElement` (before the `measureCoverage` function or wherever RingScatterElement ends)
- Update switch roll range line only — no other changes to the while loop

### Flags
- Valley depth: valleys sit at `peakH * 0.4` below the peak baseline — this produces a clean triangular silhouette without needing separate valley fxrand calls
- `g.noStroke()` — no outline; Chromatic Drift uses stroke-based elements elsewhere; filled silhouettes create a contrasting register
- Alpha transparency on back layers creates a sense of depth/recession using only the one palette color
- `peakCount - 1` denominator: guard with `Math.max(1, peakCount - 1)` to avoid divide-by-zero if peakCount = 1

### Definition of done
- `ZigzagMountainElement` class present after `RingScatterElement`
- Constructor stores all layer data; draw() consumes zero fxrand()
- Roll range updated to 6; case 6 dispatches ZigzagMountainElement
- Constructor fxrand count commented: `6 + layerCount * 4`
- Write `REVIEW-REQUEST.md` when done

### Builder Plan

**What is being built:**
- New class `ZigzagMountainElement` inserted after `RingScatterElement` in `sketch.js`
- Roll range line changed from `fxrand() * 5` to `fxrand() * 6`; `case 6:` added to switch

**Key implementation decisions:**
- Constructor: grid area selection via 4 fxrand calls (same pattern as TopoContourElement); then layerCount fxrand, then per-layer loop building `this.layers[]`; sort by baseHeight descending after loop
- draw(): alpha lerp formula: `Math.round(120 + (layerIdx / Math.max(1, this.layers.length - 1)) * 100)` where layerIdx 0 = back (120) → last = front (220)
- Polygon: `beginShape()` → bottom-left corner → alternate peak/valley vertices across width → bottom-right corner → `endShape(CLOSE)`
- Valley y = `(this.areaY + this.areaH) - layer.baseHeight * this.areaH * 0.6` (fixed per layer, not per-peak, keeps valleys consistent)
- Valley x = midpoint between adjacent peak x positions
- Peak y uses noise wobble from brief; valley y is fixed (no wobble on valleys — keeps silhouette readable)
- `Math.max(1, peakCount - 1)` guard on denominator

**No uncertainties.**

---

## Step 23 — StippleFieldElement: scattered filled dot clusters in a grid area

### Context
- Step 22 committed. Build on current `sketch.js`.
- New element class. Randomly scattered filled circles (dots) of varying radius across a selected grid area. Pure fill, no stroke — different visual register from all existing stroke-based elements.

### Class: StippleFieldElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index → parse hex to `{r, g, b}` (same pattern as all other elements)
- #2–#5: grid area selection — same 4-call pattern as HatchBandElement/ZigzagMountainElement
- #6: dotCount — `100 + Math.floor(fxrand() * 401)` → 100–500 dots
- Per dot (3 fxrand each, #7+):
  - x: `areaX + fxrand() * areaW`
  - y: `areaY + fxrand() * areaH`
  - r: `1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 8))` — 1 to cellW/8 px radius

**Store on `this`:** `r, g, b`, `dots[]` array of `{x, y, r}` objects

**Total constructor fxrand: 6 + dotCount * 3. draw() fxrand: 0.**

### draw(g) method

- `g.noStroke()`
- `g.fill(this.r, this.g, this.b)`
- For each dot: `g.ellipse(dot.x, dot.y, dot.r * 2, dot.r * 2)`

### Roll integration
- Extend roll range from `fxrand() * 7` to `fxrand() * 8`
- Add `case 8:` dispatching `new StippleFieldElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `StippleFieldElement` class after `HatchBandElement` (before the separator + `measureCoverage`)
- Update roll range line and add case 8 only — no other changes

### Flags
- `dot.r * 2` — p5 `ellipse()` takes diameter not radius; multiply by 2
- `Math.floor(grid.cells[0].w / 8)` — if result is 0 (very dense grids), radius = 1 (minimum). This is safe.
- dotCount * 3 fxrand calls is large (up to 1500); all in constructor, draw() = 0

### Definition of done
- `StippleFieldElement` class present after `HatchBandElement`
- Constructor fxrand count commented: `6 + dotCount * 3`
- Roll range updated to 8; case 8 dispatches StippleFieldElement
- Write `REVIEW-REQUEST.md` when done

---

## Step 22 — HatchBandElement: horizontal bands of dense parallel wavy lines

### Context
- Step 21 committed. Build on current `sketch.js`.
- New element class. Dense parallel horizontal lines filling a selected grid area, each line slightly wavy via Perlin noise. Pure stroke, no fill — different visual register from all existing filled/ring elements.

### Class: HatchBandElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index → parse hex to `{r, g, b}` (same pattern as all other elements)
- #2–#5: grid area selection — same 4-call pattern as ZigzagMountainElement/RingScatterElement:
  - startCol, startRow, cellsW, cellsH → compute `areaX, areaY, areaW, areaH`
- #6: lineSpacing — `Math.max(2, Math.floor(fxrand() * Math.floor(grid.cells[0].h / 4)))` — scales to cell height; range: 2 to cellH/4 px
- #7: noiseAmount — pixels of vertical wobble per vertex: `2 + fxrand() * Math.floor(grid.cells[0].h / 8)`
- #8: noiseOffset — `fxrand() * 999` — unique Perlin position per instance
- #9: maxWeight — `1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 2))` — cell-relative, matches other elements
- #10: strokeNoiseOffset — `fxrand() * 999` — separate noise seed for per-line stroke variation

**Store on `this`:** `r, g, b`, `areaX, areaY, areaW, areaH`, `lineSpacing`, `noiseAmount`, `noiseOffset`, `maxWeight`, `strokeNoiseOffset`

**Total constructor fxrand: 10. draw() fxrand: 0.**

### draw(g) method

- `g.noFill()`
- Compute `lineStep = Math.max(4, Math.floor(this.areaW / 80))` — vertex density along each line; no fxrand
- Compute `lineCount = Math.floor(this.areaH / this.lineSpacing)`
- For each line `li` in 0..lineCount-1:
  - Compute per-line stroke weight: `wt = noise(li * 0.1 + this.strokeNoiseOffset)` → `g.strokeWeight(1 + (this.maxWeight - 1) * wt)`
  - `g.stroke(this.r, this.g, this.b)`
  - `baseY = this.areaY + li * this.lineSpacing`
  - `g.beginShape()`
  - For each vertex `x` stepping from `this.areaX` to `this.areaX + this.areaW` by `lineStep`:
    - `wobble = (noise(x * 0.002 + this.noiseOffset + li * 0.07) - 0.5) * 2 * this.noiseAmount`
    - `g.vertex(x, baseY + wobble)`
  - Add final vertex at `(this.areaX + this.areaW, baseY + wobble_at_end)` — Flag: ensure last x = `this.areaX + this.areaW` exactly
  - `g.endShape()`

### Roll integration
- Extend roll range from `fxrand() * 6` to `fxrand() * 7`
- Add `case 7:` dispatching `new HatchBandElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `HatchBandElement` class after `ZigzagMountainElement` (before the separator + `measureCoverage`)
- Update roll range line and add case 7 only — no other changes to while loop

### Flags
- `(noise(...) - 0.5) * 2` centers wobble around 0 so lines stay on their baseline — do not use raw `noise()` which is always positive
- `lineStep` computed in draw() from `this.areaW` — no fxrand; deterministic
- Last vertex must land exactly at `this.areaX + this.areaW` (not at the last step increment) to avoid lines ending short of the area edge

### Definition of done
- `HatchBandElement` class present after `ZigzagMountainElement`
- Constructor fxrand count: 10; draw() fxrand: 0
- Roll range updated to 7; case 7 dispatches HatchBandElement
- Constructor fxrand count commented: `10`
- Write `REVIEW-REQUEST.md` when done

### Builder Plan

**What is being built:**
- New class `HatchBandElement` inserted after `ZigzagMountainElement` in `sketch.js`
- Roll range line changed from `fxrand() * 6` to `fxrand() * 7`; `case 7:` added to switch

**Key implementation decisions:**
- Constructor: 10 fxrand calls — color (#1), grid area (#2–#5), lineSpacing (#6), noiseAmount (#7), noiseOffset (#8), maxWeight (#9), strokeNoiseOffset (#10)
- draw(): lineStep from `Math.max(4, Math.floor(this.areaW / 80))`; final vertex at exact `this.areaX + this.areaW`; wobble centered via `(noise(...) - 0.5) * 2`; per-line strokeWeight from noise lerp
- Insertion point: after `ZigzagMountainElement` closing `}`, before the separator + measureCoverage

**No uncertainties.**

---

## Step 24 — SpiralCoilElement: tightly-wound outward spiral with calligraphic stroke weight

### Context
- Step 23 committed. Build on current `sketch.js`.
- New element class. An Archimedean spiral radiating from a center point within a selected grid area. Per-segment stroke weight variation via noise — same calligraphic technique as RingScatterElement. No fill.

### Class: SpiralCoilElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index → parse hex to `{r, g, b}`
- #2–#5: grid area selection — same 4-call pattern as all recent elements
- #6: cx — `areaX + fxrand() * areaW` — center x within area
- #7: cy — `areaY + fxrand() * areaH` — center y within area
- #8: turns — `3 + Math.floor(fxrand() * 6)` → 3–8 full rotations
- #9: maxRadius — `Math.min(areaW, areaH) * (0.1 + fxrand() * 0.4)` → 10%–50% of min area dimension
- #10: noiseAmount — `maxRadius * (0.01 + fxrand() * 0.05)` → 1%–6% of maxRadius for radial wobble
- #11: noiseOffset — `fxrand() * 999`
- #12: maxWeight — `1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 2))` — cell-relative ceiling
- #13: strokeNoiseOffset — `fxrand() * 999`

**Store on `this`:** `r, g, b`, `cx`, `cy`, `turns`, `maxRadius`, `noiseAmount`, `noiseOffset`, `maxWeight`, `strokeNoiseOffset`

**Total constructor fxrand: 13. draw() fxrand: 0.**

### draw(g) method

- `g.noFill()`
- `g.stroke(this.r, this.g, this.b)`
- Compute `totalSteps = this.turns * 64` — 64 vertices per full rotation
- Pre-compute `pts[]` array of `[x, y]` for each step `i` in 0..totalSteps:
  - `theta = (i / totalSteps) * this.turns * TWO_PI`
  - `rBase = (i / totalSteps) * this.maxRadius` — linear growth from 0 to maxRadius
  - `wobble = (noise(theta * 0.3 + this.noiseOffset) - 0.5) * 2 * this.noiseAmount`
  - `r = rBase + wobble`
  - `pts[i] = [this.cx + r * Math.cos(theta), this.cy + r * Math.sin(theta)]`
- Draw as individual `g.line()` segments (same pattern as RingScatterElement):
  - For `i` in 0..totalSteps-1:
    - `wt = noise(i * 0.05 + this.strokeNoiseOffset)`
    - `g.strokeWeight(1 + (this.maxWeight - 1) * wt)`
    - `g.line(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1])`

### Roll integration
- Extend roll range from `fxrand() * 8` to `fxrand() * 9`
- Add `case 9:` dispatching `new SpiralCoilElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `SpiralCoilElement` class after `StippleFieldElement` (before the separator + `measureCoverage`)
- Update roll range line and add case 9 only

### Flags
- `pts` has `totalSteps + 1` entries (indices 0..totalSteps inclusive) so that `pts[totalSteps]` exists for the final `g.line()` call at `i = totalSteps - 1`
- `(noise(...) - 0.5) * 2` centers wobble around 0 — same pattern as HatchBandElement
- `TWO_PI` is a p5.js global — available in draw()
- `Math.cos` / `Math.sin` — standard JS, not p5 — correct to use directly

### Definition of done
- `SpiralCoilElement` class present after `StippleFieldElement`
- Constructor fxrand count: 13; draw() fxrand: 0; both commented
- Roll range updated to 9; case 9 dispatches SpiralCoilElement
- Write `REVIEW-REQUEST.md` when done

---

## Step 25 — DripElement: stalactite drips hanging from the top of a grid area

### Context
- Step 24 committed. Build on current `sketch.js`.
- New element class. 3–14 filled teardrop/stalactite shapes hanging from the top edge of a selected grid area. Filled shapes, no stroke. Each drip has a slight lateral sway from noise.

### Class: DripElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index → parse hex to `{r, g, b}` (standard pattern)
- #2–#5: grid area selection — standard 4-call pattern
- #6: dripCount — `3 + Math.floor(fxrand() * 12)` → 3–14 drips
- Per drip (4 fxrand each, #7+):
  - cx: `areaX + fxrand() * areaW`
  - len: `areaH * (0.1 + fxrand() * 0.6)` → 10%–70% of area height
  - halfW: `Math.max(2, Math.floor(fxrand() * Math.floor(grid.cells[0].w / 6)))` → up to cellW/6 px half-width
  - noiseOffset: `fxrand() * 999`

**Store on `this`:** `r, g, b`, `areaY` (needed in draw for top-edge attachment), `drips[]` array of `{cx, len, halfW, noiseOffset}`

**Total constructor fxrand: 6 + dripCount * 4. draw() fxrand: 0.**

### draw(g) method

- `g.noStroke()`
- `g.fill(this.r, this.g, this.b)`
- For each drip:
  - Compute swayed center: `const ccx = drip.cx + (noise(drip.noiseOffset) - 0.5) * drip.halfW * 0.5`
  - Draw teardrop outline using `g.beginShape()` / `g.curveVertex()` / `g.endShape(CLOSE)`:
    ```
    g.beginShape()
    g.curveVertex(ccx, this.areaY)                                         // anchor
    g.curveVertex(ccx - drip.halfW * 0.3,  this.areaY)                    // top-left
    g.curveVertex(ccx - drip.halfW,        this.areaY + drip.len * 0.30)  // widest left
    g.curveVertex(ccx - drip.halfW * 0.5,  this.areaY + drip.len * 0.65) // narrowing left
    g.curveVertex(ccx - drip.halfW * 0.1,  this.areaY + drip.len * 0.90) // near tip left
    g.curveVertex(ccx,                     this.areaY + drip.len)         // tip
    g.curveVertex(ccx + drip.halfW * 0.1,  this.areaY + drip.len * 0.90) // near tip right
    g.curveVertex(ccx + drip.halfW * 0.5,  this.areaY + drip.len * 0.65) // narrowing right
    g.curveVertex(ccx + drip.halfW,        this.areaY + drip.len * 0.30)  // widest right
    g.curveVertex(ccx + drip.halfW * 0.3,  this.areaY)                    // top-right
    g.curveVertex(ccx, this.areaY)                                         // anchor
    g.endShape(CLOSE)
    ```

### Roll integration
- Extend roll range from `fxrand() * 9` to `fxrand() * 10`
- Add `case 10:` dispatching `new DripElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `DripElement` class after `SpiralCoilElement` (before the separator + `measureCoverage`)
- Update roll range line and add case 10 only

### Flags
- `this.areaY` must be stored on `this` — used in draw() as the top-edge attachment y
- `curveVertex()` requires the first and last calls to be anchors (Catmull-Rom) — they shape the curve but are not drawn; the spec above includes them explicitly
- `(noise(drip.noiseOffset) - 0.5)` — p5's noise() returns 0–1; subtracting 0.5 centers the sway around 0
- `halfW` minimum 2 — `Math.max(2, ...)` guard for tiny cells

### Definition of done
- `DripElement` class present after `SpiralCoilElement`
- Constructor fxrand count: `6 + dripCount * 4`; draw() fxrand: 0; both commented
- Roll range updated to 10; case 10 dispatches DripElement
- Write `REVIEW-REQUEST.md` when done

---

## Step 26 — ConcentricArcElement: concentric half-ring arcs radiating upward from area bottom

### Context
- Step 25 committed. Build on current `sketch.js`.
- New element class. Concentric half-circle arcs drawn with stroke (no fill), radiating upward from a center point at the bottom of a selected grid area. Per-arc stroke weight variation (thick inner → thin outer). Perlin noise radial wobble per vertex. Closely modeled on TopoContourElement but arc is half-circle (PI radians) and center is anchored at bottom of area.

### Class: ConcentricArcElement

**Constructor params:** `(activePalette, pgW, pgH, grid)`

**fxrand() sequence (constructor only, draw() = 0):**
- #1: color index → parse hex to `{r, g, b}`
- #2–#5: grid area selection — standard 4-call pattern → compute `areaX, areaY, areaW, areaH`
- #6: cx — `areaX + fxrand() * areaW` — horizontal center within area
- #7: ringCount — `5 + Math.floor(fxrand() * 16)` → 5–20 rings
- #8: innerRadius — `Math.min(areaW, areaH) * (0.03 + fxrand() * 0.1)` → 3%–13% of min dim
- #9: ringSpacing — `Math.min(areaW, areaH) * (0.03 + fxrand() * 0.1)` → spacing between rings
- #10: noiseOffset — `fxrand() * 999`
- #11: noiseAmount — `Math.min(areaW, areaH) * (0.005 + fxrand() * 0.02)` → 0.5%–2.5% radial wobble
- #12: maxWeight — `1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 2))` — cell-relative ceiling

**Store on `this`:** `r, g, b`, `cx`, `cy` (= `areaY + areaH` — derived, not fxrand), `ringCount`, `innerRadius`, `ringSpacing`, `noiseOffset`, `noiseAmount`, `maxWeight`

**Total constructor fxrand: 12. draw() fxrand: 0.**

### draw(g) method

- `g.noFill()`
- `g.stroke(this.r, this.g, this.b)`
- 64 vertices per arc
- For each ring `i` in 0..ringCount-1:
  - `radius = this.innerRadius + i * this.ringSpacing`
  - Stroke weight lerp — thick inner, thin outer: `t = i / Math.max(1, this.ringCount - 1)`; `g.strokeWeight(this.maxWeight * (1 - t) + 1 * t)`
  - `g.beginShape()`
  - For each vertex `v` in 0..64:
    - `angle = PI + (v / 64) * PI` — from PI (left) through 3PI/2 (up) to TWO_PI (right)
    - `wobble = (noise(v * 0.1 + this.noiseOffset + i * 0.3) - 0.5) * 2 * this.noiseAmount`
    - `r = radius + wobble`
    - `g.vertex(this.cx + r * Math.cos(angle), this.cy + r * Math.sin(angle))`
  - `g.endShape()` — no CLOSE (open arc, not a filled shape)

### Roll integration
- Extend roll range from `fxrand() * 10` to `fxrand() * 11`
- Add `case 11:` dispatching `new ConcentricArcElement(activePalette, pgW, pgH, grid)`

### Placement in sketch.js
- Add `ConcentricArcElement` class after `DripElement` (before the separator + `measureCoverage`)
- Update roll range line and add case 11 only

### Flags
- `cy = areaY + areaH` — bottom of the area — NOT an fxrand call; derived from grid area
- Arc angles PI → TWO_PI in p5.js (y-down) produce an upward-opening semicircle: PI=left, 3PI/2=upward, TWO_PI=right ✅
- `(noise(...) - 0.5) * 2` centers wobble around 0 — same pattern as HatchBandElement and SpiralCoilElement
- No `endShape(CLOSE)` — arcs are open paths (stroked lines, not filled shapes)
- `TWO_PI`, `PI` are p5.js globals available in draw()

### Definition of done
- `ConcentricArcElement` class present after `DripElement`
- Constructor fxrand count: 12; draw() fxrand: 0; both commented
- Roll range updated to 11; case 11 dispatches ConcentricArcElement
- Write `REVIEW-REQUEST.md` when done
