# Web Lego — Bug Fix Report

**Date:** 2026-12-12  
**Build Status:** `npm run build` (`tsc --noEmit && node scripts/build.mjs`) — **PASS**  
**Regression Test Suite:** `npm run test:e2e` — **28/28 checks passed** in Chromium with `--load-extension=./dist`

---

## Summary of Fixes

| Issue | Description | Status |
|---|---|---|
| Repo Hygiene | Added `.gitignore` for `node_modules/`, `dist/`, `.env*`, logs, and test artifacts | VERIFIED |
| Issue 1 | Unclipped overlay dragging & escaped placement outside `overflow: hidden` ancestors | VERIFIED |
| Issue 2 | Clean `activeTool: null \| EditingTool` state model with toggle on/off & neutral initial state | VERIFIED |
| Issue 3 | Custom Shadow DOM dark-themed HSV Color Picker replacing browser-default `<input type="color">` | VERIFIED |
| Issue 4 | Nested descendant font-size propagation with per-element baselines, Undo/Redo, and Reset | VERIFIED |
| Issue 5 | Capture-phase event interception blocking links, videos, buttons, checkboxes, and forms while editing | VERIFIED |
| Regression (Hide) | Reliable Hide tool activation, hover+click hiding, `pointerup` UA-shadow fallback, stale hover clearing & `H` shortcut | VERIFIED |

---

## Issue-by-Issue Analysis

### Issue 1 — Selected elements get clipped when moved outside their parent

- **Root Cause:** `startMoveDrag` and `PageEditorEngine.applyEditToElement` previously moved elements in-place using CSS `translate` inside their original DOM parent. Any ancestor with `overflow: hidden`, `overflow: clip`, `overflow: auto`, or `overflow: scroll` clipped the translated element at the ancestor boundary regardless of `z-index`.
- **Files Modified:**
  - [src/content/editor.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/editor.ts)
  - [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx)
  - [src/content/identifier.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/identifier.ts)
- **Technical Approach:**
  1. **Temporary drag rendering:** `beginOverlayDrag()` captures the element's original parent, `nextSibling`, bounding rect, and inheritable typography styles (`font-family`, `color`, `line-height`), inserts a hidden flow-preserving placeholder (`data-web-lego-placeholder="true"`) matching its layout box/margins/flex/grid rules, and moves the **live DOM node** (no cloning, preserving event listeners, form state, and media state) into `#web-lego-portal-layer` attached to `document.documentElement` (`z-index: 2147483640`). During drag, `updateOverlayDragPosition()` positions the element in viewport `fixed` coordinates.
  2. **Drop & saved restoration behavior:** On drop (and during `reconcileAll()` after refresh), `wouldEscapeClippingAncestor()` checks whether the translated box extends past any clipping ancestor. If it does not clip, `demoteFromPortal()` restores the element in-place before its placeholder and uses `translate`. If it would clip, the element remains mounted in `#web-lego-portal-layer` using document-relative `position: absolute` (or `fixed` if originally `fixed`) anchored to its placeholder's flow coordinates, keeping it unclipped, scrollable with the page, and visually above surrounding content while preserving document flow. Reset / Undo cleanly returns the element to its original parent and removes the placeholder.
- **Verification:** Moved `#clipped-box` out of `#clipped-container` (`overflow: hidden`) onto `#surrounding-banner` (`z-index: 10`), verified zero height clipping, preserved `#flow-sibling` Y-coordinate, verified `document.elementFromPoint` hit `#clipped-box` above `#surrounding-banner`, persisted across reload, and confirmed `Reset Page` returned `#clipped-box` inside `#clipped-container`.

---

### Issue 2 — Tool selection and toggle behaviour

- **Root Cause:** `WebLegoApp` initialized `activeTool` to `'select'` instead of `null`, `handleSelectTool` did not toggle off when clicking an already-active tool, and `Style` / `Hide` used separate state instead of the unified `activeTool` model.
- **Files Modified:**
  - [src/shared/types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts)
  - [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx)
  - [src/content/components/Toolbar.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Toolbar.tsx)
  - [src/content/components/Overlays.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Overlays.tsx)
- **Technical Approach:**
  - Replaced `ToolId` with `EditingTool = 'select' | 'move' | 'resize' | 'hide' | 'style'` and `ActiveTool = EditingTool | null`.
  - Initialized `activeTool` to `null` on open and reset it to `null` on close.
  - `handleSelectTool(tool)` toggles `prev === tool ? null : tool`. When toggled to `null`, hover outlines, selection outlines, resize handles, and document event interception are all cleared/disabled. `styleOpen` derives directly from `activeTool === 'style'`, and `Hide` is now a first-class toggleable tool (`activeTool === 'hide'`).
- **Verification:** Verified zero active tools and normal page behavior on open, verified double-click toggle on/off for all 5 tools (`select`, `move`, `resize`, `hide`, `style`), and verified direct switching between tools keeps only one tool active.

---

### Issue 3 — Dark-themed colour picker

- **Root Cause:** `StyleEditor.tsx` used native `<input type="color">`, which renders a browser-default square input and an unthemed OS popup.
- **Files Modified:**
  - [src/content/components/ColorPicker.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/ColorPicker.tsx) *(new)*
  - [src/content/components/StyleEditor.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/StyleEditor.tsx)
  - [src/content/styles.css](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/styles.css)
- **Technical Approach:**
  - Built a custom Shadow DOM `ColorPicker` featuring a dark pill trigger (`#222226`), rounded color chip, inline editable HEX input, and a dark popover (`#18181b`) with a 2D Saturation/Value drag canvas, Hue spectrum bar, 10 preset swatches, and a Reset button.
  - Updated `StyleEditor` smart positioning to also account for `toolbarPos` so the panel never spawns overlapping the floating toolbar.
- **Verification:** Verified `0` native `<input type="color">` elements in Style Editor, verified dark charcoal popover styling (`rgb(24, 24, 27)`), preset swatch selection, and manual HEX entry updating live element styles.

---

### Issue 4 — Font size only works on certain wrapper elements

- **Root Cause:** `applyEditToElement()` only applied `font-size` to the selected container element `el`. Nested headings, paragraphs, spans, and buttons with their own stylesheet or user-agent `font-size` rules did not inherit the parent's `font-size`.
- **Files Modified:**
  - [src/content/editor.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/editor.ts)
- **Technical Approach:**
  - Added `applyFontSizeToDescendants()` and `clearPropagatedFontSize()` in `PageEditorEngine`.
  - When `fontSize` is set on a container, `PageEditorEngine` finds text-bearing descendants (excluding media/UI/placeholder tags and any child with its own explicit Web Lego `fontSize` override), captures each descendant's own `ElementBaseline` before modification, and applies `font-size: Xpx !important` without touching unrelated typography properties.
  - `reconcileAll()` sorts edits shallowest-to-deepest so child-specific overrides always take precedence over parent containers, and `restoreElementToBaseline()` / `clearPropagatedFontSize()` restores every descendant's exact original `font-size` on Undo, Reset Style, Reset Element, or Reset Page.
- **Verification:** Changed `fontSize` on `#feature-card` (`h2` 24px, `p` 14px, `span` 12px, `button` 13px) to `22px` -> all 4 nested elements updated to `22px`; verified Undo/Redo and Reset Style restored `24px / 14px / 12px / 13px`; verified persistence across reload.

---

### Issue 5 — Links navigate and videos play during selection

- **Root Cause:** `WebLegoApp.tsx` previously intercepted only `click` on `a, button[type="submit"]` without `stopImmediatePropagation()`, and did not block `pointerdown`/`mousedown`/`mouseup`/`pointerup`/`submit` or `<video>`/`<audio>`/`<input type="checkbox">` interactions while editing.
- **Files Modified:**
  - [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx)
- **Technical Approach:**
  - Whenever `active && activeTool !== null`, capture-phase listeners on `document` intercept `pointerdown`, `mousedown`, `mouseup`, `pointerup`, `click`, `dblclick`, `auxclick`, and `submit` (with `e.preventDefault()`, `e.stopPropagation()`, and `e.stopImmediatePropagation()`) for all non-Web-Lego targets (`!isExtensionUI(e.target)`).
  - Also added a `play` capture guard (`pausedMediaGuardRef`) for `<video>`/`<audio>` elements and a keyboard `Enter`/`Space` guard when an editing tool is active.
  - Replaced the 200ms post-drag timer (`suppressClickUntilRef`) with a deterministic single-click flag (`suppressNextClickRef`) cleared on the next `pointerdown` so fast subsequent clicks are never dropped.
  - When `activeTool === null` or Web Lego is closed, none of these interception listeners are active.
- **Verification:** Clicked link (`#nav-shop`), video (`#sample-video`), button (`#card-cta`), and checkbox (`#agree-checkbox`) in Select mode with zero navigation/playback/toggle/handler execution; then closed Web Lego and confirmed all 4 plus form submission worked normally.

---

## Regression Fix — Hide Element Reliability

- **Root Cause:**
  1. When switching into the `Hide` tool (`activeTool === 'hide'`), an existing `selectedEl` and selection box remained visible on the page rather than clearing into clean Hide mode, and `hideElement()` did not clear `hoveredEl`/`hoveredRect` after setting `display: none !important`, leaving a stale hover outline over the collapsed space.
  2. When clicking elements whose internal UA Shadow DOM consumes `click` (such as `<video controls>`) or where slight pointer movement occurs between `pointerdown` and `pointerup`, relying solely on `click` could miss the hide target.
- **Files Modified:**
  - [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx)
- **Technical Approach:**
  - Clearing `selectedEl`/`selectedRect` when activating the `hide` tool (`handleSelectTool`) keeps the Hide interaction unambiguous and consistent with tool-toggle behavior.
  - Clearing `hoveredEl` and `hoveredRect` inside `hideElement()` removes any stale highlight immediately upon hiding.
  - Recording `pendingHideTargetRef` on `pointerdown` in `hide` mode and adding a `pointerup` microtask fallback (`<= 6px` movement) ensures clicks on all eligible elements (including media controls) reliably invoke `hideElement()` without duplicating or breaking `click` handling.
  - Preserved `H` keyboard shortcut to immediately hide a selected element in any mode, and verified Settings hidden-elements list, individual restore, Restore All, Undo/Redo, Save + Refresh persistence, and Reset Page.

---

## Tests Executed (`npm run test:e2e`)

28/28 automated Playwright checks passed across [article.html](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/fixtures/article.html), [ecommerce.html](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/fixtures/ecommerce.html), and [dashboard.html](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/fixtures/dashboard.html) with 0 console errors and 0 page errors.

---

## Remaining Limitations

- **Native `<video controls>` UA Shadow DOM clicks:** In Chromium, clicks inside `<video controls>`'s internal UA Shadow DOM control bar may be handled inside the UA shadow tree without bubbling standard `click` events to page scripts; our `play` capture guard prevents accidental playback during editing tool pointer interactions, and normal `<video>` players/handlers work as expected when Web Lego is inactive.
- **Dynamically inserted descendants after font-size edit:** Descendant font-size propagation runs when applying/reconciling edits (including on load/reload hydration), but elements appended dynamically later by a host framework while a parent's Style Editor stays idle are not continuously mutated unless reconciled.
- **Browser security boundaries:** Restricted `chrome://*` URLs, cross-origin `<iframe>` internals, closed Shadow DOMs, and `<canvas>` pixels remain outside extension access.
