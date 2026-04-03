// p5.js + fxhash Sketch
// $fx.hash  — unique hash per iteration
// $fx.rand  — deterministic PRNG seeded from hash (use instead of random())

// Helper: deterministic random using fxhash
const fxrand = $fx.rand;

// full size output, 4K
const fullWidth = 3840;
const fullHeight = 2160;

let pg;
let elementsCanvas;
let grid;
// Tracks canvas orientation for the current token — set in setup() before pg is created.
// canvasSize() reads this to produce the correct aspect ratio for the display canvas.
let isPortrait = false;
let pgReady = false;
let paletteIndex;

let palettes;
let paletteNames;

// ─── Grid system ──────────────────────────────────────────────────────────────

class Cell {
	constructor(x, y, w, h, col, row) {
		this.x = x;
		this.y = y;
		this.w = w;
		this.h = h;
		this.col = col;
		this.row = row;
	}
}

class Grid {
	constructor(cols, rows, x = 0, y = 0, w = fullWidth, h = fullHeight) {
		this.cols = cols;
		this.rows = rows;
		this.x = x;
		this.y = y;
		this.w = w;
		this.h = h;
		this.cells = [];
		this._build();
	}

	_build() {
		const cellW = this.w / this.cols;
		const cellH = this.h / this.rows;
		for (let row = 0; row < this.rows; row++) {
			for (let col = 0; col < this.cols; col++) {
				this.cells.push(
					new Cell(
						this.x + col * cellW,
						this.y + row * cellH,
						cellW,
						cellH,
						col,
						row,
					),
				);
			}
		}
	}

	// Returns the cell at a given column and row index.
	cellAt(col, row) {
		return this.cells[row * this.cols + col];
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── Color math (no external dependencies) ───────────────────────────────────

function hexLuminance(hex) {
	const r = parseInt(hex.slice(1, 3), 16) / 255;
	const g = parseInt(hex.slice(3, 5), 16) / 255;
	const b = parseInt(hex.slice(5, 7), 16) / 255;
	const lin = (c) =>
		c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
	const R = lin(r),
		G = lin(g),
		B = lin(b);
	return R * 0.2126729 + G * 0.7151522 + B * 0.072175;
}

function hexToLch(hex) {
	const r = parseInt(hex.slice(1, 3), 16) / 255;
	const g = parseInt(hex.slice(3, 5), 16) / 255;
	const b = parseInt(hex.slice(5, 7), 16) / 255;
	const lin = (c) =>
		c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
	const R = lin(r),
		G = lin(g),
		B = lin(b);
	const X = R * 0.4124564 + G * 0.3575761 + B * 0.1804375;
	const Y = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
	const Z = R * 0.0193339 + G * 0.119192 + B * 0.9503041;
	const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
	const L = 116 * f(Y) - 16;
	const a = 500 * (f(X / 0.95047) - f(Y));
	const bv = 200 * (f(Y) - f(Z / 1.08883));
	const C = Math.sqrt(a * a + bv * bv);
	let H = (Math.atan2(bv, a) * 180) / Math.PI;
	if (H < 0) H += 360;
	return [L, C, H];
}

function lchToHex(L, C, H) {
	const rad = (H * Math.PI) / 180;
	const a = C * Math.cos(rad),
		bv = C * Math.sin(rad);
	const fy = (L + 16) / 116,
		fx = a / 500 + fy,
		fz = fy - bv / 200;
	const f3 = (t) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
	const X = f3(fx) * 0.95047,
		Y = f3(fy),
		Z = f3(fz) * 1.08883;
	const lin2srgb = (c) =>
		c > 0.0031308 ? 1.055 * Math.pow(c, 1 / 2.4) - 0.055 : 12.92 * c;
	const toHex = (c) =>
		Math.round(Math.max(0, Math.min(1, lin2srgb(c))) * 255)
			.toString(16)
			.padStart(2, "0");
	const Rv = X * 3.2404542 - Y * 1.5371385 - Z * 0.4985314;
	const Gv = -X * 0.969266 + Y * 1.8760108 + Z * 0.041556;
	const Bv = X * 0.0556434 - Y * 0.2040259 + Z * 1.0572252;
	return `#${toHex(Rv)}${toHex(Gv)}${toHex(Bv)}`;
}

/**
 * Pure function — no fxrand() or randomness inside.
 * Port of suggestColor() from colors.html — same algorithm, no chroma dependency.
 * Finds the largest hue gap in the palette and suggests a color at its midpoint.
 * Iterative: call repeatedly, passing the updated palette each time.
 * @param {string[]} pal - Array of hex color strings.
 * @returns {string} A suggested hex color string.
 */
function suggestColor(pal) {
	const DARK_THRESHOLD = 0.1;
	const LIGHT_THRESHOLD = 0.6;
	const lums = pal.map(hexLuminance);
	const hasDark = lums.some((l) => l < DARK_THRESHOLD);
	const hasLight = lums.some((l) => l > LIGHT_THRESHOLD);
	const lchs = pal.map(hexToLch);
	const hues = lchs.map((lch) => lch[2]).sort((a, b) => a - b);
	let maxGap = 0,
		gapStart = hues[hues.length - 1];
	for (let i = 0; i < hues.length; i++) {
		const gap = (hues[(i + 1) % hues.length] - hues[i] + 360) % 360;
		if (gap > maxGap) {
			maxGap = gap;
			gapStart = hues[i];
		}
	}
	const novelH = (gapStart + maxGap / 2) % 360;
	const avgC = lchs.reduce((s, lch) => s + lch[1], 0) / lchs.length;
	if (!hasDark) return lchToHex(18, Math.min(avgC * 0.9, 45), novelH);
	if (!hasLight) return lchToHex(92, Math.min(avgC * 0.3, 18), novelH);
	const avgL = lchs.reduce((s, lch) => s + lch[0], 0) / lchs.length;
	return lchToHex(avgL, avgC, novelH);
}

// ─────────────────────────────────────────────────────────────────────────────

// ─── ColorField ───────────────────────────────────────────────────────────────

/**
 * Fills a p5 graphics buffer with a flat solid color derived from the dominant palette entry.
 * Coverage and threshold properties are retained for use by the element loop.
 */
class ColorField {
	/**
	 * @param {number[]} paletteColor - RGB array [r, g, b] parsed from the dominant palette hex.
	 */
	constructor(paletteColor) {
		// Target fraction of canvas to paint: 0.3–0.95
		this.coverage = 0.3 + fxrand() * 0.65;

		// Dominant palette color as [r, g, b]
		this.color = paletteColor;

		// Higher coverage = lower threshold (used by element loop break condition)
		this.threshold = 1 - this.coverage;
	}

	/**
	 * Fills the given p5 graphics buffer with a flat solid background color.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (pg).
	 */
	draw(g) {
		const [r, g_val, b] = this.color;
		g.background(r, g_val, b);
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── GrainElement ─────────────────────────────────────────────────────────────

/**
 * Textural element that scatters small colored rectangles onto a graphics buffer.
 * Each draw() call places `density` rects at random positions using colors drawn
 * from the active palette. Intended to be called repeatedly by the element loop.
 */
class GrainElement {
	/**
	 * @param {string[]} activePalette - Array of hex color strings (expanded palette).
	 * @param {number} pgW - Width of the target graphics buffer.
	 * @param {number} pgH - Height of the target graphics buffer.
	 */
	constructor(activePalette, pgW, pgH) {
		this.palette = activePalette;
		this.pgW = pgW;
		this.pgH = pgH;
		this.grainSize = 2 + Math.floor(fxrand() * 5); // 2–6px
		this.density = 30 + Math.floor(fxrand() * 51); // 30–80 rects per draw call
	}

	/**
	 * Scatters `density` grain rects onto the given graphics buffer.
	 * All positions and color selections use fxrand() for determinism.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noStroke();
		for (let i = 0; i < this.density; i++) {
			const hex = this.palette[Math.floor(fxrand() * this.palette.length)];
			const sh = hex.replace("#", "");
			const sr = parseInt(sh.substring(0, 2), 16);
			const sg = parseInt(sh.substring(2, 4), 16);
			const sb = parseInt(sh.substring(4, 6), 16);
			g.fill(sr, sg, sb);
			g.rect(
				fxrand() * this.pgW,
				fxrand() * this.pgH,
				this.grainSize,
				this.grainSize,
			);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── GridLineElement ──────────────────────────────────────────────────────────

/**
 * Textural element that draws horizontal and vertical lines through cell centers
 * within a randomly selected rectangular area of the grid. All lines in one
 * draw() call share a single color chosen at draw time.
 */
class GridLineElement {
	/**
	 * @param {Grid} grid - The instantiated grid (module-level var).
	 * @param {string[]} activePalette - Array of hex color strings (expanded palette).
	 */
	constructor(grid, activePalette) {
		this.grid = grid;
		this.palette = activePalette;
		const cellW = this.grid.cells[0].w;
		this.lineWeight = 1 + Math.floor(fxrand() * Math.floor(cellW / 2)); // 1 to floor(cellW/2) px
		// fxrand() #2: noise offset — unique position in noise space per element
		this.noiseOffset = fxrand() * 999;
		// fxrand() #3: noise amount — 5%–20% of cell width
		this.noiseAmount = cellW * (0.05 + fxrand() * 0.15);
		this.lineStep = Math.max(4, Math.floor(cellW / 8));
	}

	/**
	 * Draws grid lines through cell centers in a random area of the grid.
	 * Consumes exactly 5 fxrand() calls: color index, startCol, startRow, areaW, areaH.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		// fxrand() #1 of 5: pick one color for all lines in this call
		const hex = this.palette[Math.floor(fxrand() * this.palette.length)];
		const sh = hex.replace("#", "");
		const sr = parseInt(sh.substring(0, 2), 16);
		const sg = parseInt(sh.substring(2, 4), 16);
		const sb = parseInt(sh.substring(4, 6), 16);

		// fxrand() #2–5 of 5: random rectangular area of the grid (in cell units)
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
			const leftCell = this.grid.cellAt(startCol, row);
			const rightCell = this.grid.cellAt(endCol, row);
			const y = leftCell.y + leftCell.h / 2;
			g.beginShape();
			for (let x = leftCell.x; x <= rightCell.x + rightCell.w; x += this.lineStep) {
				const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset, y * 0.001) - 0.5) * 2;
				g.vertex(x, y + wobble);
			}
			g.endShape();
		}

		// Vertical lines: one per col in area, at each col's center X
		for (let col = startCol; col <= endCol; col++) {
			const topCell = this.grid.cellAt(col, startRow);
			const bottomCell = this.grid.cellAt(col, endRow);
			const x = topCell.x + topCell.w / 2;
			g.beginShape();
			for (let yv = topCell.y; yv <= bottomCell.y + bottomCell.h; yv += this.lineStep) {
				const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset, yv * 0.001) - 0.5) * 2;
				g.vertex(x + wobble, yv);
			}
			g.endShape();
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── WaveElement ──────────────────────────────────────────────────────────────

/**
 * Textural element that draws a filled sinusoidal wave band across the full
 * canvas width. Color, vertical position, amplitude, frequency, thickness,
 * noise offset, and noise amount are all set in the constructor.
 * draw() is deterministic — no fxrand() inside.
 */
class WaveElement {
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
		const sh = hex.replace("#", "");
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2: vertical center of the wave band
		this.yCenter = fxrand() * pgH;
		// fxrand() #3: amplitude — 2%–8% of canvas height
		this.amplitude = pgH * (0.02 + fxrand() * 0.06);
		// fxrand() #4: frequency — 1.0–4.0 full cycles across the canvas width
		this.frequency = 1 + fxrand() * 3;
		// fxrand() #5: band thickness — 2%–10% of canvas height
		this.thickness = pgH * (0.02 + fxrand() * 0.08);
		// fxrand() #6: noise offset — unique position in noise space per element
		this.noiseOffset = fxrand() * 999;
		// fxrand() #7: noise amount — 1%–3% of canvas height
		this.noiseAmount = pgH * (0.01 + fxrand() * 0.02);
	}

	/**
	 * Draws a filled sinusoidal wave band across the full canvas width.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		const step = 4; // px per vertex — balances smoothness and performance at 4K
		const half = this.thickness / 2;

		g.noStroke();
		g.fill(this.r, this.g, this.b);
		g.beginShape();

		// Top edge: left to right
		for (let x = 0; x <= this.pgW; x += step) {
			const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset) - 0.5) * 2;
			const y =
				this.yCenter -
				half +
				this.amplitude *
					Math.sin((2 * Math.PI * this.frequency * x) / this.pgW) +
				wobble;
			g.vertex(x, y);
		}

		// Bottom edge: right to left
		for (let x = this.pgW; x >= 0; x -= step) {
			const wobble = this.noiseAmount * (noise(x * 0.001 + this.noiseOffset) - 0.5) * 2;
			const y =
				this.yCenter +
				half +
				this.amplitude *
					Math.sin((2 * Math.PI * this.frequency * x) / this.pgW) +
				wobble;
			g.vertex(x, y);
		}

		g.endShape(CLOSE);
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── TopoContourElement ───────────────────────────────────────────────────────

/**
 * Textural element that draws concentric ellipses radiating from a random
 * center point — evoking topographic contour lines or a mound cross-section.
 * All randomness is in the constructor; draw() is deterministic.
 */
class TopoContourElement {
	/**
	 * @param {string[]} activePalette - Array of hex color strings.
	 * @param {number} pgW - Width of the target graphics buffer.
	 * @param {number} pgH - Height of the target graphics buffer.
	 * @param {Grid} grid - The instantiated grid (module-level var).
	 */
	constructor(activePalette, pgW, pgH, grid) {
		this.pgW = pgW;
		this.pgH = pgH;
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace("#", "");
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as GridLineElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		this.areaX = topLeft.x;
		this.areaY = topLeft.y;
		this.areaW = bottomRight.x + bottomRight.w - topLeft.x;
		this.areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: center X — random within area
		this.cx = this.areaX + fxrand() * this.areaW;
		// fxrand() #7: center Y — random within area
		this.cy = this.areaY + fxrand() * this.areaH;
		// fxrand() #8: base radius — 5%–25% of the shorter area dimension
		const minDim = Math.min(this.areaW, this.areaH);
		this.baseRadius = minDim * (0.02 + fxrand() * 0.5);
		// fxrand() #9: ring count — 4–16 rings
		this.ringCount = 4 + Math.floor(fxrand() * 13);
		// fxrand() #10: ring spacing — 0.3–0.8 of baseRadius / ringCount
		this.ringSpacing =
			(this.baseRadius / this.ringCount) * (0.3 + fxrand() * 0.5);
		// fxrand() #11: aspect ratio — 0.4–1.0 (squish vertically for mound feel)
		this.aspectY = 0.4 + fxrand() * 0.6;
		// fxrand() #12: noise offset — unique position in noise space per element
		this.noiseOffset = fxrand() * 999;
		// fxrand() #13: noise amount — 5%–20% of baseRadius
		this.noiseAmount = this.baseRadius * (0.05 + fxrand() * 0.15);
		const cellW = grid.cells[0].w;
		this.minStrokeWeight = 1; // 1px (thin end, fixed)
		// fxrand() #14: max stroke weight — up to half cell width (innermost rings)
		this.maxStrokeWeight = 1 + Math.floor(fxrand() * Math.floor(cellW / 2));
	}

	/**
	 * Draws concentric wobbly rings contained within the selected grid area by geometry sizing.
	 * Each ring is a 64-vertex custom path with Perlin noise radial perturbation
	 * and an independently set stroke weight tapering from thick (inner) to thin (outer).
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noFill();
		g.stroke(this.r, this.g, this.b);

		const steps = 64;
		for (let i = 1; i <= this.ringCount; i++) {
			const t = (i - 1) / Math.max(1, this.ringCount - 1); // 0 = innermost, 1 = outermost
			g.strokeWeight(this.maxStrokeWeight * (1 - t) + this.minStrokeWeight * t);
			const rx = this.ringSpacing * i;
			const ry = rx * this.aspectY;
			g.beginShape();
			for (let s = 0; s <= steps; s++) {
				const angle = (s / steps) * TWO_PI;
				const cosA = Math.cos(angle);
				const sinA = Math.sin(angle);
				const wobble = this.noiseAmount * (noise(cosA * 2 + this.noiseOffset, sinA * 2 + i * 0.3) - 0.5) * 2;
				g.vertex(this.cx + cosA * (rx + wobble), this.cy + sinA * (ry + wobble * this.aspectY));
			}
			g.endShape(CLOSE);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

// ─── RingScatterElement ───────────────────────────────────────────────────────

/**
 * Textural element that scatters stroked circles of varying sizes across a
 * randomly selected grid area. All circle positions, radii, and stroke weights
 * are computed in the constructor. draw() is deterministic — no fxrand() inside.
 */
class RingScatterElement {
	/**
	 * @param {string[]} activePalette - Array of hex color strings.
	 * @param {number} pgW - Width of the target graphics buffer.
	 * @param {number} pgH - Height of the target graphics buffer.
	 * @param {Grid} grid - The instantiated grid (module-level var).
	 */
	constructor(activePalette, pgW, pgH, grid) {
		this.pgW = pgW;
		this.pgH = pgH;
		// fxrand() #1: color index — one color for all circles in this instance
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace("#", "");
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as GridLineElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		const areaX = topLeft.x;
		const areaY = topLeft.y;
		const areaW = bottomRight.x + bottomRight.w - topLeft.x;
		const areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: circle count — 5–25
		this.count = 5 + Math.floor(fxrand() * 21);
		// fxrand() #7+ (7 per circle): cx, cy, radius, maxWeight, strokeNoiseOffset, noiseOffset, noiseAmount
		const cellW = grid.cells[0].w;
		const minDim = Math.min(areaW, areaH);
		this.circles = [];
		for (let i = 0; i < this.count; i++) {
			this.circles.push({
				cx: areaX + fxrand() * areaW,
				cy: areaY + fxrand() * areaH,
				radius: minDim * (0.005 + fxrand() * 0.5), // 0.5%–50.5% of area minDim
				minWeight: 1,                               // 1px (thin end, fixed)
				maxWeight: 1 + Math.floor(fxrand() * Math.floor(cellW / 2)), // up to cellW/2 (thick end)
				strokeNoiseOffset: fxrand() * 999,         // unique noise seed for stroke variation
				noiseOffset: fxrand() * 999,               // unique noise position per circle
				noiseAmount: minDim * (0.005 + fxrand() * 0.02), // 0.5%–2.5% of area minDim
			});
		}
	}

	/**
	 * Draws scattered stroked circles across the selected grid area.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noFill();
		g.stroke(this.r, this.g, this.b);
		for (const c of this.circles) {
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
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * ZigzagMountainElement — layered triangular peak silhouettes contained within a selected grid area.
 * Layers are sorted back-to-front by baseHeight (tallest first = background). Each layer is a filled
 * polygon with Perlin noise–wobbled peak heights and per-layer alpha for depth recession.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 6 + layerCount * 4
 */
class ZigzagMountainElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as RingScatterElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		this.areaX = topLeft.x;
		this.areaY = topLeft.y;
		this.areaW = bottomRight.x + bottomRight.w - topLeft.x;
		this.areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: layer count — 2–4
		const layerCount = 2 + Math.floor(fxrand() * 3);
		// fxrand() #7+ (4 per layer): peakCount, baseHeight, heightVariance, noiseOffset
		this.layers = [];
		for (let i = 0; i < layerCount; i++) {
			this.layers.push({
				peakCount:      3 + Math.floor(fxrand() * 8),  // 3–10 peaks per layer
				baseHeight:     0.2 + fxrand() * 0.6,           // 20%–80% of areaH
				heightVariance: 0.1 + fxrand() * 0.4,           // 10%–50% wobble swing
				noiseOffset:    fxrand() * 999,                  // unique Perlin seed per layer
			});
		}
		// Sort back-to-front: tallest baseHeight draws first (background)
		this.layers.sort((a, b) => b.baseHeight - a.baseHeight);
	}

	/**
	 * Draws layered mountain silhouettes onto the given graphics buffer.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noStroke();
		const layerCount = this.layers.length;
		for (let li = 0; li < layerCount; li++) {
			const layer = this.layers[li];
			// Alpha lerp: back layers (li=0) → 120, front (li=layerCount-1) → 220
			const alpha = Math.round(120 + (li / Math.max(1, layerCount - 1)) * 100);
			g.fill(this.r, this.g, this.b, alpha);
			const peakCount = layer.peakCount;
			const peakH = layer.baseHeight * this.areaH;
			// Valley y is fixed per layer at 60% of peakH above the bottom edge
			const valleyY = (this.areaY + this.areaH) - peakH * 0.6;
			g.beginShape();
			// Bottom-left anchor
			g.vertex(this.areaX, this.areaY + this.areaH);
			for (let i = 0; i < peakCount; i++) {
				const peakX = this.areaX + (i / Math.max(1, peakCount - 1)) * this.areaW;
				const wobble = noise(i * 0.3 + layer.noiseOffset) * layer.heightVariance * peakH;
				const peakY = (this.areaY + this.areaH) - peakH - wobble;
				g.vertex(peakX, peakY);
				// Valley between this peak and next
				if (i < peakCount - 1) {
					const nextPeakX = this.areaX + ((i + 1) / Math.max(1, peakCount - 1)) * this.areaW;
					g.vertex((peakX + nextPeakX) / 2, valleyY);
				}
			}
			// Bottom-right anchor
			g.vertex(this.areaX + this.areaW, this.areaY + this.areaH);
			g.endShape(CLOSE);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * HatchBandElement — dense parallel horizontal lines filling a selected grid area.
 * Each line is slightly wavy via Perlin noise. Per-line stroke weight varies via noise.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 10
 */
class HatchBandElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as ZigzagMountainElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		this.areaX = topLeft.x;
		this.areaY = topLeft.y;
		this.areaW = bottomRight.x + bottomRight.w - topLeft.x;
		this.areaH = bottomRight.y + bottomRight.h - topLeft.y;
		const cellH = grid.cells[0].h;
		const cellW = grid.cells[0].w;
		// fxrand() #6: line spacing — scales to cell height; 2 to cellH/4 px
		this.lineSpacing = Math.max(2, Math.floor(fxrand() * Math.floor(cellH / 4)));
		// fxrand() #7: noise amount — pixels of vertical wobble per vertex
		this.noiseAmount = 2 + fxrand() * Math.floor(cellH / 8);
		// fxrand() #8: noise offset — unique Perlin position per instance
		this.noiseOffset = fxrand() * 999;
		// fxrand() #9: max stroke weight — cell-relative ceiling matches other elements
		this.maxWeight = 1 + Math.floor(fxrand() * Math.floor(cellW / 2));
		// fxrand() #10: stroke noise offset — separate Perlin seed for per-line weight variation
		this.strokeNoiseOffset = fxrand() * 999;
	}

	/**
	 * Draws horizontal hatching lines across the selected grid area.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noFill();
		g.stroke(this.r, this.g, this.b);
		const lineStep = Math.max(4, Math.floor(this.areaW / 80));
		const lineCount = Math.floor(this.areaH / this.lineSpacing);
		for (let li = 0; li < lineCount; li++) {
			const wt = noise(li * 0.1 + this.strokeNoiseOffset);
			g.strokeWeight(1 + (this.maxWeight - 1) * wt);
			const baseY = this.areaY + li * this.lineSpacing;
			g.beginShape();
			for (let x = this.areaX; x < this.areaX + this.areaW; x += lineStep) {
				const wobble = (noise(x * 0.002 + this.noiseOffset + li * 0.07) - 0.5) * 2 * this.noiseAmount;
				g.vertex(x, baseY + wobble);
			}
			// Final vertex at exact right edge of area
			const wobbleEnd = (noise((this.areaX + this.areaW) * 0.002 + this.noiseOffset + li * 0.07) - 0.5) * 2 * this.noiseAmount;
			g.vertex(this.areaX + this.areaW, baseY + wobbleEnd);
			g.endShape();
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * StippleFieldElement — scattered filled dots of varying radius across a selected grid area.
 * Pure fill, no stroke — contrasts with the stroke-based texture elements.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 6 + dotCount * 3
 */
class StippleFieldElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as HatchBandElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		const areaX = topLeft.x;
		const areaY = topLeft.y;
		const areaW = bottomRight.x + bottomRight.w - topLeft.x;
		const areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: dot count — 100–500
		const dotCount = 100 + Math.floor(fxrand() * 401);
		// fxrand() #7+ (3 per dot): x, y, radius
		const maxRadius = Math.floor(grid.cells[0].w / 8);
		this.dots = [];
		for (let i = 0; i < dotCount; i++) {
			this.dots.push({
				x: areaX + fxrand() * areaW,
				y: areaY + fxrand() * areaH,
				r: 1 + Math.floor(fxrand() * Math.max(1, maxRadius)), // 1 to cellW/8 px
			});
		}
	}

	/**
	 * Draws scattered filled dots across the selected grid area.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noStroke();
		g.fill(this.r, this.g, this.b);
		for (const dot of this.dots) {
			g.ellipse(dot.x, dot.y, dot.r * 2, dot.r * 2);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * SpiralCoilElement — an Archimedean spiral radiating outward from a center point
 * within a selected grid area. Per-segment noise-driven stroke weight produces
 * a calligraphic thick-to-thin variation across the coil.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 13
 */
class SpiralCoilElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as StippleFieldElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		const areaX = topLeft.x;
		const areaY = topLeft.y;
		const areaW = bottomRight.x + bottomRight.w - topLeft.x;
		const areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6–#7: center point within area
		this.cx = areaX + fxrand() * areaW;
		this.cy = areaY + fxrand() * areaH;
		// fxrand() #8: turns — 3–8 full rotations
		this.turns = 3 + Math.floor(fxrand() * 6);
		// fxrand() #9: max radius — 10%–50% of min area dimension
		this.maxRadius = Math.min(areaW, areaH) * (0.1 + fxrand() * 0.4);
		// fxrand() #10: noise amount — 1%–6% of maxRadius for radial wobble
		this.noiseAmount = this.maxRadius * (0.01 + fxrand() * 0.05);
		// fxrand() #11: noise offset — unique Perlin position per instance
		this.noiseOffset = fxrand() * 999;
		// fxrand() #12: max stroke weight — cell-relative ceiling
		this.maxWeight = 1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 2));
		// fxrand() #13: stroke noise offset — separate Perlin seed for weight variation
		this.strokeNoiseOffset = fxrand() * 999;
	}

	/**
	 * Draws a tightly-wound Archimedean spiral with per-segment noise-driven stroke weight.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noFill();
		g.stroke(this.r, this.g, this.b);
		const totalSteps = this.turns * 64;
		// Pre-compute all vertices (totalSteps + 1 points, indices 0..totalSteps)
		const pts = [];
		for (let i = 0; i <= totalSteps; i++) {
			const theta = (i / totalSteps) * this.turns * TWO_PI;
			const rBase = (i / totalSteps) * this.maxRadius;
			const wobble = (noise(theta * 0.3 + this.noiseOffset) - 0.5) * 2 * this.noiseAmount;
			const r = rBase + wobble;
			pts.push([this.cx + r * Math.cos(theta), this.cy + r * Math.sin(theta)]);
		}
		// Draw as individual segments with per-segment stroke weight
		for (let i = 0; i < totalSteps; i++) {
			const wt = noise(i * 0.05 + this.strokeNoiseOffset);
			g.strokeWeight(1 + (this.maxWeight - 1) * wt);
			g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * DripElement — stalactite drips hanging from the top edge of a selected grid area.
 * Each drip is a filled teardrop shape with a slight noise-driven lateral sway.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 6 + dripCount * 4
 */
class DripElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as SpiralCoilElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		const areaX = topLeft.x;
		this.areaY = topLeft.y; // stored — used in draw() as top-edge attachment
		const areaW = bottomRight.x + bottomRight.w - topLeft.x;
		const areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: drip count — 3–14
		const dripCount = 3 + Math.floor(fxrand() * 12);
		// fxrand() #7+ (4 per drip): cx, len, halfW, noiseOffset
		this.drips = [];
		for (let i = 0; i < dripCount; i++) {
			this.drips.push({
				cx:          areaX + fxrand() * areaW,
				len:         areaH * (0.1 + fxrand() * 0.6),                           // 10%–70% of area height
				halfW:       Math.max(2, Math.floor(fxrand() * Math.floor(grid.cells[0].w / 6))), // up to cellW/6
				noiseOffset: fxrand() * 999,
			});
		}
	}

	/**
	 * Draws stalactite drips hanging from the top edge of the selected grid area.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noStroke();
		g.fill(this.r, this.g, this.b);
		for (const drip of this.drips) {
			// Slight lateral sway from noise — centered around 0
			const ccx = drip.cx + (noise(drip.noiseOffset) - 0.5) * drip.halfW * 0.5;
			const y0 = this.areaY;
			const len = drip.len;
			const hw = drip.halfW;
			g.beginShape();
			g.curveVertex(ccx,              y0);                    // anchor
			g.curveVertex(ccx - hw * 0.3,   y0);                    // top-left
			g.curveVertex(ccx - hw,         y0 + len * 0.30);       // widest left
			g.curveVertex(ccx - hw * 0.5,   y0 + len * 0.65);       // narrowing left
			g.curveVertex(ccx - hw * 0.1,   y0 + len * 0.90);       // near tip left
			g.curveVertex(ccx,              y0 + len);               // tip
			g.curveVertex(ccx + hw * 0.1,   y0 + len * 0.90);       // near tip right
			g.curveVertex(ccx + hw * 0.5,   y0 + len * 0.65);       // narrowing right
			g.curveVertex(ccx + hw,         y0 + len * 0.30);       // widest right
			g.curveVertex(ccx + hw * 0.3,   y0);                    // top-right
			g.curveVertex(ccx,              y0);                    // anchor
			g.endShape(CLOSE);
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * ConcentricArcElement — concentric half-circle arcs radiating upward from the bottom
 * of a selected grid area. Stroke weight tapers from thick (inner) to thin (outer).
 * Perlin noise radial wobble per vertex. No fill.
 * Consumes zero fxrand() in draw().
 * Constructor fxrand() count: 12
 */
class ConcentricArcElement {
	/**
	 * @param {string[]} activePalette - Expanded palette of hex color strings.
	 * @param {number} pgW - Width of the pg graphics buffer in pixels.
	 * @param {number} pgH - Height of the pg graphics buffer in pixels.
	 * @param {Grid} grid - The active grid instance.
	 */
	constructor(activePalette, pgW, pgH, grid) {
		// fxrand() #1: color index
		const hex = activePalette[Math.floor(fxrand() * activePalette.length)];
		const sh = hex.replace('#', '');
		this.r = parseInt(sh.substring(0, 2), 16);
		this.g = parseInt(sh.substring(2, 4), 16);
		this.b = parseInt(sh.substring(4, 6), 16);
		// fxrand() #2–#5: grid area selection — same pattern as DripElement
		const startCol = Math.floor(fxrand() * grid.cols);
		const startRow = Math.floor(fxrand() * grid.rows);
		const cellsW = 1 + Math.floor(fxrand() * (grid.cols - startCol));
		const cellsH = 1 + Math.floor(fxrand() * (grid.rows - startRow));
		const endCol = startCol + cellsW - 1;
		const endRow = startRow + cellsH - 1;
		const topLeft = grid.cellAt(startCol, startRow);
		const bottomRight = grid.cellAt(endCol, endRow);
		const areaX = topLeft.x;
		const areaY = topLeft.y;
		const areaW = bottomRight.x + bottomRight.w - topLeft.x;
		const areaH = bottomRight.y + bottomRight.h - topLeft.y;
		// fxrand() #6: horizontal center within area
		this.cx = areaX + fxrand() * areaW;
		// cy anchored at area bottom — derived, no fxrand
		this.cy = areaY + areaH;
		// fxrand() #7: ring count — 5–20
		this.ringCount = 5 + Math.floor(fxrand() * 16);
		// fxrand() #8: inner radius — 3%–13% of min area dimension
		this.innerRadius = Math.min(areaW, areaH) * (0.03 + fxrand() * 0.1);
		// fxrand() #9: ring spacing — 3%–13% of min area dimension
		this.ringSpacing = Math.min(areaW, areaH) * (0.03 + fxrand() * 0.1);
		// fxrand() #10: noise offset — unique Perlin position per instance
		this.noiseOffset = fxrand() * 999;
		// fxrand() #11: noise amount — 0.5%–2.5% radial wobble
		this.noiseAmount = Math.min(areaW, areaH) * (0.005 + fxrand() * 0.02);
		// fxrand() #12: max stroke weight — cell-relative ceiling
		this.maxWeight = 1 + Math.floor(fxrand() * Math.floor(grid.cells[0].w / 2));
	}

	/**
	 * Draws concentric upward-opening half-circle arcs from the bottom of the grid area.
	 * Consumes zero fxrand() calls — all randomness is in the constructor.
	 * @param {p5.Graphics} g - The graphics buffer to draw onto (elementsCanvas).
	 */
	draw(g) {
		g.noFill();
		g.stroke(this.r, this.g, this.b);
		for (let i = 0; i < this.ringCount; i++) {
			const radius = this.innerRadius + i * this.ringSpacing;
			// Stroke weight: thick inner (i=0) → thin outer (i=ringCount-1)
			const t = i / Math.max(1, this.ringCount - 1);
			g.strokeWeight(this.maxWeight * (1 - t) + 1 * t);
			g.beginShape();
			for (let v = 0; v <= 64; v++) {
				// PI (left) → 3PI/2 (upward) → TWO_PI (right) — upward-opening arc
				const angle = PI + (v / 64) * PI;
				const wobble = (noise(v * 0.1 + this.noiseOffset + i * 0.3) - 0.5) * 2 * this.noiseAmount;
				const r = radius + wobble;
				g.vertex(this.cx + r * Math.cos(angle), this.cy + r * Math.sin(angle));
			}
			g.endShape(); // no CLOSE — open arc path
		}
	}
}

// ──────────────────────────────────────────────────────────────────────────────

/**
 * Measures the fraction of non-transparent pixels in a p5 graphics buffer.
 * Sample every 8th pixel in both axes for performance.
 * Must be called after elements have been drawn to the target canvas.
 * @param {p5.Graphics} canvas - The graphics buffer to measure.
 * @returns {number} Ratio of covered (alpha > 0) pixels to total sampled.
 */
function measureCoverage(canvas) {
	canvas.loadPixels();
	const step = 8;
	let covered = 0;
	let total = 0;

	for (let y = 0; y < canvas.height; y += step) {
		for (let x = 0; x < canvas.width; x += step) {
			const idx = 4 * (y * canvas.width + x);
			if (canvas.pixels[idx + 3] > 0) {
				covered++;
			}
			total++;
		}
	}

	return covered / total;
}

function canvasSize() {
	// Swap base dimensions for portrait orientation.
	const baseW = isPortrait ? fullHeight : fullWidth;
	const baseH = isPortrait ? fullWidth : fullHeight;
	const scale = Math.min(windowWidth / baseW, windowHeight / baseH);
	return { w: Math.floor(baseW * scale), h: Math.floor(baseH * scale) };
}

function preload() {
	palettes = loadJSON("1000.json");
	paletteNames = loadJSON("palette-names.json");
}

function setup() {
	// Determine orientation: 0.25 probability of portrait.
	// Must be set before the first canvasSize() call so the initial createCanvas is correct.
	isPortrait = fxrand() < 0.25;

	// Select palette index deterministically (fxrand() call order: isPortrait first, paletteIndex second).
	paletteIndex = Math.floor(fxrand() * 1000);

	// Create display canvas scaled to fit the window.
	const { w, h } = canvasSize();
	createCanvas(w, h).parent("canvas-container");
	noLoop();

	// Off-screen full-resolution buffer (swap W/H for portrait).
	const pgW = isPortrait ? fullHeight : fullWidth;
	const pgH = isPortrait ? fullWidth : fullHeight;
	pg = createGraphics(pgW, pgH);
	pg.background("#fff");

	// Second off-screen buffer — transparent, for elements layer.
	elementsCanvas = createGraphics(pgW, pgH);
}

function draw() {
	// Render to pg once.
	if (!pgReady) {
		background("#fff");

		const palette = palettes[paletteIndex];

		const pgW = isPortrait ? fullHeight : fullWidth;
		const pgH = isPortrait ? fullWidth : fullHeight;

		// fxrand() call 3: random color index from palette for ColorField
		const hex = palette[Math.floor(fxrand() * palette.length)].replace("#", "");
		const r = parseInt(hex.substring(0, 2), 16);
		const g_val = parseInt(hex.substring(2, 4), 16);
		const b = parseInt(hex.substring(4, 6), 16);

		// fxrand() call 4: ColorField constructor (coverage)
		const colorField = new ColorField([r, g_val, b]);
		colorField.draw(pg);

		// fxrand() call 5: cols for grid
		const cols = 4 + Math.floor(fxrand() * 50); // 4–53 inclusive
		const rows = Math.round(cols * (pgH / pgW));
		grid = new Grid(cols, rows, 0, 0, pgW, pgH);

		// fxrand() call 6: expandCount — expand palette with 1–3 suggested colors
		// suggestColor() is pure — no fxrand() inside it
		const expandCount = 1 + Math.floor(fxrand() * 3); // 1, 2, or 3
		const activePalette = [...palette];
		for (let i = 0; i < expandCount; i++) {
			activePalette.push(suggestColor(activePalette));
		}

		// Palette bar: one swatch per activePalette color across the bottom of elementsCanvas
		const barHeight = 80;
		const swatchW = pgW / activePalette.length;
		elementsCanvas.noStroke();
		for (let i = 0; i < activePalette.length; i++) {
			const sh = activePalette[i].replace("#", "");
			const sr = parseInt(sh.substring(0, 2), 16);
			const sg = parseInt(sh.substring(2, 4), 16);
			const sb = parseInt(sh.substring(4, 6), 16);
			elementsCanvas.fill(sr, sg, sb, 255);
			elementsCanvas.rect(i * swatchW, pgH - barHeight, swatchW, barHeight);
		}

		// fxrand() calls 7+: while loop — each iteration: roll (1 call) +
		//   constructor calls for chosen element + draw() calls
		const MAX_ELEMENT_DRAWS = 50;
		let drawCount = 0;
		while (
			measureCoverage(elementsCanvas) < colorField.threshold &&
			drawCount < MAX_ELEMENT_DRAWS
		) {
			// Roll selects element type. Range: 1–<number of element types>.
			// As more elements are added: increase roll range and add a new case.
			const roll = 1 + Math.floor(fxrand() * 11); // 1–11
			let element;
			switch (roll) {
				case 1:
					element = new GrainElement(activePalette, pgW, pgH);
					break;
				case 2:
					element = new GridLineElement(grid, activePalette);
					break;
				case 3:
					element = new WaveElement(activePalette, pgW, pgH);
					break;
				case 4:
					element = new TopoContourElement(activePalette, pgW, pgH, grid);
					break;
				case 5:
					element = new RingScatterElement(activePalette, pgW, pgH, grid);
					break;
				case 6:
					element = new ZigzagMountainElement(activePalette, pgW, pgH, grid);
					break;
				case 7:
					element = new HatchBandElement(activePalette, pgW, pgH, grid);
					break;
				case 8:
					element = new StippleFieldElement(activePalette, pgW, pgH, grid);
					break;
				case 9:
					element = new SpiralCoilElement(activePalette, pgW, pgH, grid);
					break;
				case 10:
					element = new DripElement(activePalette, pgW, pgH, grid);
					break;
				case 11:
					element = new ConcentricArcElement(activePalette, pgW, pgH, grid);
					break;
				default:
					element = new GrainElement(activePalette, pgW, pgH);
					break;
			}
			element.draw(elementsCanvas);
			drawCount++;
		}

		// Composite elements onto pg
		pg.image(elementsCanvas, 0, 0, pgW, pgH);

		$fx.features({
			"Palette": paletteNames[paletteIndex],
			"Orientation": isPortrait ? "Portrait" : "Landscape",
			"Grid": cols <= 12 ? "Coarse" : cols <= 30 ? "Medium" : "Fine",
			"Colors": activePalette.length,
		});

		pgReady = true;
		$fx.preview();
		noLoop();
	}

	image(pg, 0, 0, width, height);
}

function keyPressed() {
	if (key === "s" || key === "S") {
		const hash = $fx.hash || "download";
		save(pg, `${hash}.png`);
	}
}

function windowResized() {
	const { w, h } = canvasSize();
	resizeCanvas(w, h);
	redraw();
}
