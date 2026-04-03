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
