# Review Feedback — Step 22
Date: 2026-04-03
Ready for Builder: YES

## Must Fix

None.

## Should Fix

- `sketch.js:736` — `lineCount = Math.floor(this.areaH / this.lineSpacing)` — at 4K with lineSpacing=2 and a full-height area, lineCount reaches 1080; each line has up to ~96 vertices. Not broken, but could be slow on extreme combinations. Consider capping lineCount (e.g., `Math.min(500, ...)`) or raising the lineSpacing floor. Deferring to Architect if this needs a product decision on density limits.

## Escalate to Architect

None.

## Cleared

HatchBandElement class (lines 686–752) reviewed and passed: all 10 constructor fxrand calls match spec, draw() wobble is correctly centered, final vertex reaches right edge, lineStep and lineCount formulas are correct; roll range updated to 7 and case 7 dispatches correctly.
