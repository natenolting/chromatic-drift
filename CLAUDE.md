# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a fxhash generative art project using p5.js. It produces deterministic, hash-seeded visual outputs for on-chain NFT generation on the fxhash platform.

## Development

No build step — open `index.html` directly or use a local server. VSCode Live Server is configured to run on port **5501**.

## Key Architecture

Three-file structure:

- **index.html** — Entry point. Loads `fxhash.min.js` first (required before p5.js), then p5.js from CDN, then `sketch.js`. Also patches the Canvas API to suppress `getImageData` warnings.
- **sketch.js** — All generative logic. Uses p5.js global mode with `setup()`, `draw()`, and `windowResized()`.
- **style.css** — Minimal full-window canvas styling.

## fxhash Integration Rules

- Always use `$fx.rand()` instead of `Math.random()` — this is the deterministic PRNG seeded by the token hash.
- Call `$fx.preview()` after the first frame renders (or after a fixed number of frames) to trigger marketplace preview capture.
- Declare features via `$fx.features({...})` before calling `$fx.preview()` if metadata is needed.
- `fxhash.min.js` must be the **first** script loaded — it must initialize before p5.js or sketch code runs.

## Determinism Requirement

The sketch must be fully deterministic: the same `fxhash` token hash must always produce identical output. Do not use `Date`, `Math.random()`, external APIs, or any non-deterministic source. Only `$fx.rand()` for randomness.

## Sketch Patterns

- `const fxrand = $fx.rand` — alias used throughout for all PRNG calls
- Renders to an off-screen `pg` graphics buffer at 4K (3840×2160), then scales to the display canvas via `image(pg, ...)`
- `isPortrait` flag (set before `pg` is created in `setup()`) swaps W/H for 9:16 aspect ratio
- Single-frame render: `noLoop()` in `setup()`, render happens once in `draw()` guarded by `pgReady`, then `$fx.preview()` is called
- `keyPressed()` saves the full-res `pg` buffer as `<hash>.png` when `s`/`S` is pressed

p5.js version: **1.9.4** (CDN, loaded in `index.html`).
