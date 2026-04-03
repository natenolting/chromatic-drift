# Review Request — Step 21
Date: 2026-04-03
Ready for Review: YES

## Step
Step 21 — ZigzagMountainElement: layered triangular peak silhouettes

## Files Changed

- `sketch.js` lines ~588–660 (new class): Added `ZigzagMountainElement` class after `RingScatterElement`; constructor selects grid area (4 fxrand), layer count (1 fxrand), and per-layer params (4 fxrand each); layers sorted back-to-front by baseHeight; draw() builds filled polygon per layer using noise-wobbled peak heights and alternating valley vertices
- `sketch.js` roll range line: Changed `fxrand() * 5` to `fxrand() * 6` to include new element type
- `sketch.js` switch statement: Added `case 6:` dispatching `new ZigzagMountainElement(activePalette, pgW, pgH, grid)`

## Changes

1. **ZigzagMountainElement class** — new element; filled silhouette mountain layers using activePalette color, grid area containment, Perlin noise peak wobble, alpha transparency per layer (120→220 back-to-front)
2. **Roll range** — extended from 5 to 6 so new element type can be selected by the while loop
3. **Switch case 6** — dispatches ZigzagMountainElement with same signature as TopoContourElement/RingScatterElement

## fxrand() count

- Constructor: 6 + layerCount * 4 (layerCount = 2–4, so 14–22 total)
- draw(): 0

## Open Questions

None.
