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
				this.cells.push(new Cell(
					this.x + col * cellW,
					this.y + row * cellH,
					cellW,
					cellH,
					col,
					row
				));
			}
		}
	}

	// Returns the cell at a given column and row index.
	cellAt(col, row) {
		return this.cells[row * this.cols + col];
	}
}

// ──────────────────────────────────────────────────────────────────────────────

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
	palettes = loadJSON('1000.json');
	paletteNames = loadJSON('palette-names.json');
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

		// Parse the first palette color from hex to [r, g, b].
		const hex = palette[0].replace('#', '');
		const r = parseInt(hex.substring(0, 2), 16);
		const g_val = parseInt(hex.substring(2, 4), 16);
		const b = parseInt(hex.substring(4, 6), 16);

		const pgW = isPortrait ? fullHeight : fullWidth;
		const pgH = isPortrait ? fullWidth : fullHeight;

		const colorField = new ColorField([r, g_val, b]);
		colorField.draw(pg);

		const cols = 4 + Math.floor(fxrand() * 13); // 4–16 inclusive
		const rows = Math.round(cols * (pgH / pgW));
		grid = new Grid(cols, rows, 0, 0, pgW, pgH);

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
		pg.image(elementsCanvas, 0, 0, pgW, pgH);

		$fx.features({ "Palette": paletteNames[paletteIndex] });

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
