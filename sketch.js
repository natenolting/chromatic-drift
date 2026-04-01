// p5.js + fxhash Sketch
// $fx.hash  — unique hash per iteration
// $fx.rand  — deterministic PRNG seeded from hash (use instead of random())

// Helper: deterministic random using fxhash
const fxrand = $fx.rand;

// full size output, 4K
const fullWidth = 3840;
const fullHeight = 2160;

let pg;
// Tracks canvas orientation for the current token — set in setup() before pg is created.
// canvasSize() reads this to produce the correct aspect ratio for the display canvas.
let isPortrait = false;
let pgReady = false;

function canvasSize() {
	// Swap base dimensions for portrait orientation.
	const baseW = isPortrait ? fullHeight : fullWidth;
	const baseH = isPortrait ? fullWidth : fullHeight;
	const scale = Math.min(windowWidth / baseW, windowHeight / baseH);
	return { w: Math.floor(baseW * scale), h: Math.floor(baseH * scale) };
}

function setup() {
	// Create display canvas scaled to fit the window.
	const { w, h } = canvasSize();
	createCanvas(w, h).parent("canvas-container");
	noLoop();

	// Set isPortrait here based on token randomness before creating pg.

	// Off-screen full-resolution buffer (swap W/H for portrait).
	const pgW = isPortrait ? fullHeight : fullWidth;
	const pgH = isPortrait ? fullWidth : fullHeight;
	pg = createGraphics(pgW, pgH);
	pg.background("#fff");

	// Re-fit display canvas now that orientation is known.
	const { w: dw, h: dh } = canvasSize();
	resizeCanvas(dw, dh);
}

function draw() {
	// Render to pg once.
	if (!pgReady) {
		background("#fff");

		// Your generative code goes here — draw onto pg, not the main canvas.
		// Use fxrand() instead of random() for deterministic output.

		pgReady = true;
		$fx.preview();
		noLoop();
	}

	image(pg, 0, 0, width, height);
}

// Set features for the fxhash marketplace
// $fx.features({
//   "Feature Name": "value",
// });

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
