# Review Request — Step 20
Date: 2026-04-03
Ready for Review: YES

## Step
Step 20 — Cell-relative stroke weight for TopoContourElement and RingScatterElement

## Files Changed

- `sketch.js` — TopoContourElement constructor (~line 465): added `const cellW = grid.cells[0].w`; `maxStrokeWeight` fxrand() #14 now produces `1 + Math.floor(fxrand() * Math.floor(cellW / 2))` instead of a fixed small range
- `sketch.js` — RingScatterElement constructor (~line 542): added `const cellW = grid.cells[0].w`; per-circle `maxWeight` fxrand() now produces `1 + fxrand() * Math.floor(cellW / 2)` instead of a fixed small range

## Changes

1. **TopoContourElement** — `maxStrokeWeight` scaled to `Math.floor(cellW / 2)` ceiling; innermost rings can now be as thick as half a cell's width, matching GridLineElement's convention
2. **RingScatterElement** — per-circle `maxWeight` scaled to `Math.floor(cellW / 2)` ceiling; same convention; per-segment noise lerp already drives the full min–max range

## fxrand() count

- TopoContourElement constructor: 14 (unchanged — fxrand call count same, range changed)
- RingScatterElement constructor: 6 + count * 7 (unchanged — fxrand call count same, range changed)
- Both draw(): 0 (unchanged)

## Open Questions

None.
