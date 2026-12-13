# Web Lego — Implementation Status

**Tagline:** The internet is your canvas. Build the web your way.  
**Last Updated:** 2026-12-12  
**Build Status:** `tsc --noEmit && node scripts/build.mjs` passing (`dist/content.js`, `dist/background.js`, `dist/manifest.json`)  
**E2E Verification:** `npm run test:e2e` — **28/28 checks passed** in Chromium with unpacked extension loaded

---

## Task Status Legend
- `NOT STARTED`
- `IN PROGRESS`
- `IMPLEMENTED`
- `VERIFIED`
- `BLOCKED`

---

## P0 — Core MVP Requirements

| ID | Task | Status | Notes |
|---|---|---|---|
| P0.1 | Extension setup (MV3, Vite, React, TS, icons, `.gitignore`) | VERIFIED | Self-contained IIFE bundles in `dist/` with MV3 `manifest.json` & `.gitignore` |
| P0.2 | Floating toolbar (dark pill, active state, groups) | VERIFIED | Dark charcoal pill with unified `ActiveTool` toggle model (`null` initial state) |
| P0.3 | Shadow DOM isolation | VERIFIED | Verified against aggressive host CSS (`button { background: red !important }`) |
| P0.4 | Element hover and selection | VERIFIED | Hover highlight, click selection, outside-click deselect, capture-phase host guard |
| P0.5 | Move elements (overlay-based unclipped drag) | VERIFIED | `document.body`/`html` portal + flow placeholder escapes `overflow: hidden` ancestors |
| P0.6 | Resize elements | VERIFIED | 8-point resize handles with 20px min clamping and anchor preservation |
| P0.7 | Hide elements | VERIFIED | Toggleable `Hide` tool + `H` shortcut, non-destructive `display: none !important` |
| P0.8 | Restore hidden elements (single & all) | VERIFIED | Settings drawer lists hidden elements with individual and Restore All actions |
| P0.9 | Visual Style Editor (custom dark color picker + nested font size) | VERIFIED | Custom HSV dark color picker, descendant font-size propagation, typography/shape/spacing |
| P0.10 | Save customizations | VERIFIED | Stored in `chrome.storage.local` keyed by normalized page URL |
| P0.11 | Persistence after refresh | VERIFIED | Restores styles, nested font sizes, hidden elements, and unclipped portal moves |
| P0.12 | Reset (element & full page) | VERIFIED | Lossless per-property & descendant baseline restoration + DOM parent restore |

## P1 — Important Enhancements

| ID | Task | Status | Notes |
|---|---|---|---|
| P1.1 | Undo | VERIFIED | Snapshot history stack with coalescing & `Ctrl+Z` / `Cmd+Z` |
| P1.2 | Redo | VERIFIED | Redo stack & `Ctrl+Y` / `Ctrl+Shift+Z` |
| P1.3 | Tooltips | VERIFIED | Shadow DOM tooltips with keyboard shortcut hints |
| P1.4 | Toolbar dragging | VERIFIED | Viewport-clamped drag via grip/bar + default bottom-center restore on reopen |
| P1.5 | Better selection handling | VERIFIED | `↑ Parent` step-up button on selection bar + SVG primitive normalization |
| P1.6 | Global theme presets | VERIFIED | Original, Minimal Light, Minimal Dark, High Contrast, Soft Neutral, Vibrant, Retro |
| P1.7 | Saved/dirty state indicator | VERIFIED | Amber unsaved dot / green saved dot on Save icon + toast notifications |

## Post-MVP Bug Fixes (All Verified)

| ID | Fix | Status | Notes |
|---|---|---|---|
| BF.1 | Unclipped Move outside `overflow: hidden` parent | VERIFIED | Portal layer + placeholder preserves flow, avoids clipping, stays above surrounding content |
| BF.2 | Tool initial `null` state & toggle on/off | VERIFIED | All 5 tools (`select`, `move`, `resize`, `hide`, `style`) toggle cleanly; neutral on open |
| BF.3 | Custom dark-themed Color Picker | VERIFIED | HSV canvas, hue bar, presets, HEX input inside Shadow DOM (`0` native color inputs) |
| BF.4 | Nested descendant font-size propagation | VERIFIED | Propagates to nested `h1-h6, p, span, button` with baseline Undo/Redo & Reset |
| BF.5 | Capture-phase link/video/button/checkbox guard | VERIFIED | Blocks host actions while editing tool active; normal behavior restored when inactive |
| BF.6 | Hide Element regression fix | VERIFIED | Clean Hide mode entry, stale hover clear, UA-shadow fallback, single & bulk restore, Undo/Redo, refresh & reset |

---

## Test Evidence (`npm run test:e2e` — 2026-12-12)

Executed in real Chromium (`chromium-1259`) with `--load-extension=./dist` across 3 local fixture architectures (`tests/fixtures/article.html`, `ecommerce.html`, `dashboard.html`):

| # | Test Scenario | Status |
|---|---|---|
| 1 | Extension loads & service worker starts | PASS |
| 2 | Initial state has no active editing tool and leaves page normal | PASS |
| 3 | Every tool (`select`, `move`, `resize`, `hide`, `style`) toggles on/off cleanly | PASS |
| 4 | Switching directly between tools maintains single active tool | PASS |
| 5 | Shadow DOM isolates toolbar from host CSS | PASS |
| 6 | Toolbar drag-to-reposition works | PASS |
| 7 | Hover highlights webpage element when tool active | PASS |
| 8 | Clicking a link in selection mode selects without navigating | PASS |
| 9 | Clicking a video in selection mode does not play it | PASS |
| 10 | Buttons and checkboxes do not trigger host handlers during selection | PASS |
| 11 | Nested element & Parent step-up selection works | PASS |
| 12 | Move outside `overflow: hidden` parent avoids clipping, stays above content & preserves flow | PASS |
| 13 | Resize element via handle works | PASS |
| 14 | Custom dark color picker (popover, swatches, HEX) & style controls work | PASS |
| 15 | Font size on parent updates nested headings, paragraphs, spans & buttons | PASS |
| 16 | Undo and Redo restore and reapply nested typography | PASS |
| 17 | Reset Style restores original nested font sizes | PASS |
| 18 | Hide tool activates, removes layout space, and supports hover+click & H shortcut | PASS |
| 19 | Hidden-elements list updates and individual restore works | PASS |
| 20 | Restore All brings back every hidden element | PASS |
| 21 | Undo and Redo work with hide and restore | PASS |
| 22 | Normal page interactions work when Hide tool is deactivated | PASS |
| 23 | Saved layout, unclipped move, nested typography & hidden state survive refresh | PASS |
| 24 | Reset Page restores original styles, visibility, and DOM parent | PASS |
| 25 | Links, video playback, checkboxes, buttons & forms work normally when inactive | PASS |
| 26 | Global Theme Preset & URL scoping work across pages | PASS |
| 27 | Dashboard page edit, save & reload restoration works | PASS |
| 28 | Zero console/page errors across all 3 pages | PASS |

---

## Outstanding Bugs
*None.*
