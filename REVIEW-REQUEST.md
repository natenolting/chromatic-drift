# Review Request — Step 11
Date: 2026-04-03
Ready for Review: YES

## Step
Step 11 — WaveElement: sinusoidal wave band

## Files Changed

- `sketch.js` — lines ~314–385 (WaveElement class, inserted below GridLineElement separator, above measureCoverage)
- `sketch.js` — while loop switch (~line 488): roll range updated from 2 to 3, case 3 added for WaveElement

## Changes

1. **WaveElement class added** — draws a filled sinusoidal wave band across the full canvas width; 5 fxrand() calls in constructor (color, yCenter, amplitude, frequency, thickness); zero fxrand() calls in draw()
2. **Roll range updated to 3** — `fxrand() * 3` gives {1,2,3}; case 3 instantiates WaveElement
3. **case 3 added to switch** — before existing `default` fallback

## fxrand() per WaveElement constructor
1. Color index
2. yCenter (0–pgH)
3. amplitude (2%–8% of pgH)
4. frequency (1.0–4.0 cycles)
5. thickness (2%–10% of pgH)

## Open Questions

None.
