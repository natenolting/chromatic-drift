# Review Request — Step 19
Date: 2026-04-03
Ready for Review: YES

## Step
Step 19 — RingScatterElement: per-segment stroke weight variation

## Files Changed

- `sketch.js` — RingScatterElement constructor (~line 549): replaced `weight` with `minWeight`, `maxWeight`, `strokeNoiseOffset` (3 fxrand() calls replacing 1; per-circle count 6→8)
- `sketch.js` — RingScatterElement draw() (~line 564): replaced beginShape/vertex/endShape with precomputed pts array + 32 g.line() segments each with per-segment noise-driven strokeWeight

## Changes

1. **Constructor** — `weight` removed; `minWeight` (0.5–2.5px), `maxWeight` (3–13px), `strokeNoiseOffset` added per circle; gives each ring a wide thick-to-thin range
2. **draw()** — vertices precomputed into `pts[]` array; 32 individual `g.line()` calls with `g.strokeWeight()` set per segment via `noise(s * 0.15 + c.strokeNoiseOffset)`; produces ~4–5 thick/thin cycles per ring

## fxrand() count

- Constructor: 6 + count * 8 (was 6 + count * 6)
- draw(): 0 (unchanged)

## Open Questions

None.
