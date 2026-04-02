# REVIEW-REQUEST.md

**Step**: 5 — Palette expansion via suggestColor
**Ready for Review**: YES

---

## Files Changed

### `sketch.js`

| Lines (approx) | Change |
|---|---|
| 74–147 | Added color math helpers block: `hexLuminance`, `hexToLch`, `lchToHex`, `suggestColor` — pure functions, no external dependencies, no fxrand() calls inside any of them. |
| 118–145 | `suggestColor(pal)` — pure port of the colors.html algorithm; finds the largest hue gap across the palette, suggests a color at its midpoint; handles dark/light balance checks before picking L/C. |
| 254–275 | `draw()` — hex parse for `ColorField` now uses `palette[0]` directly; grid instantiation unchanged; new `expandCount` fxrand() call (call #5) builds `activePalette` as a shallow copy of `palette` with 1–3 `suggestColor` expansions pushed onto it. |

---

## Open Questions

1. `ColorField` receives `palette[0]` parsed to RGB rather than `activePalette[0]` — they are always equal since expansions are pushed not prepended. Should `ColorField` be updated to accept `activePalette` directly in Step 6 for explicitness?

2. `activePalette` is scoped as a local in `draw()`. Future element color selection will need it — should it be promoted to module level in a later step, or stay local and be passed as an argument to element constructors?
