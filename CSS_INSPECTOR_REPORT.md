# Web Lego — CSS Inspector & Live CSS Playground Report

**Date:** 2026-12-13  
**Build Command:** `npm run build` (`tsc --noEmit && node scripts/build.mjs`)  
**E2E Command:** `npm run test:e2e` (`node tests/run-e2e.mjs`)  
**Result:** Build clean (`dist/content.js` 709.11 kB / `gzip: 324.27 kB`, `dist/background.js` 0.44 kB); **45/45 Playwright Chromium checks passed** with zero console or page errors.

---

## 1. Architecture & Integration Decisions

### A. Tool State, Selection & Host Event Safety
- Extended `EditingTool` in [types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts) with `'inspector'`, wired to a dedicated toolbar icon ([ToolbarIcons.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/ToolbarIcons.tsx)) and keyboard shortcut `I` in [Toolbar.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Toolbar.tsx) and [WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx).
- Reuses Web Lego's existing `activeTool !== null` capture-phase host interaction guard (`handlePointerMove`, `handlePointerDown`, `handleClick`, `blockHostEvent`, `handleMediaPlayGuard`) and `normalizeTargetElement` / `isExtensionUI` from [identifier.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/identifier.ts). Hovering or clicking inside `#web-lego-root` or `[data-web-lego-ui="true"]` is always ignored so the inspector never selects its own Shadow DOM UI.
- **Shadow DOM `keydown` Retargeting Fix:** Capture-phase `keydown` listeners on `window` see `e.target` retargeted to `#web-lego-root` when an input inside the Shadow DOM has focus. [WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx) now resolves `e.composedPath()[0]` so typing shortcut characters (`1`, `2`, `3`, `h`, `s`, `i`) or pressing `Escape` inside inspector search/inline inputs stays scoped locally instead of switching tools or closing the panel.

### B. Unified Style Engine, Lossless Restoration & Persistence
- Rather than duplicating style application or creating a second storage layer, [types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts) adds an optional `customStyles?: Record<string, string>` field to `ElementEdit` (fully backward-compatible with `version: 1` `PageCustomization` records in `chrome.storage.local`).
- [editor.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/editor.ts) exports `STYLE_OVERRIDE_MAP`, `CSS_PROP_TO_STYLE_KEY`, `getActiveStyleOverridesMap`, and `applyCssPropertyToEdit` so the 13 core `StyleOverrides` properties (`color`, `background-color`, `border-color`, `font-size`, `font-weight`, `text-align`, `border-radius`, `border-width`, `border-style`, `opacity`, `box-shadow`, `padding`, `margin`) stay unified between `StyleEditor` and `CssInspector`, while any other CSS property (such as `border`, `gap`, `grid-template-columns`, `outline-offset`, `letter-spacing`) is stored in `customStyles`.
- **Full Inline Baseline Preservation:** `PageEditorEngine.ensureBaseline` now snapshots every existing inline property on `el.style` (`originalInlineProps`) and tracks every property modified by Web Lego (`touchedProps`). `restorePropsOnly` removes only `touchedProps` and restores `originalInlineProps`, preventing duplicate/accumulating overrides and preserving unrelated host inline styles (including shorthands vs. longhands).
- **Pre-Override Computed Baseline:** Before applying overrides in `applyEditToElement`, `captureOriginalComputedProps` records the element's pre-Web-Lego computed value for each overridden property (after `restorePropsOnly`), so the `Experiments` tab displays the true original value alongside the modified value even after saving and refreshing the page.
- **Undo/Redo & Discard All vs. Reset:** Every valid CSS edit and individual reset flows through `applySnapshot` and `HistoryManager`, enabling full Undo/Redo (`Ctrl+Z` / `Ctrl+Y`). `WebLegoApp` maintains a per-element `inspectorSessionBaselineRef` so `Discard All` reverts uncommitted experiments made during the current inspector session (without leaking across element switches), while `Reset` (`handleResetStyle`) clears all CSS overrides (`styles` and `customStyles`) back to the element's original webpage styling.

### C. Computed Inspection & Live Validation
- [cssInspector.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/cssInspector.ts) reads `window.getComputedStyle(el, pseudo)` and organizes properties into 8 expandable categories: `Layout`, `Flexbox & Grid`, `Spacing`, `Typography`, `Colors`, `Borders`, `Effects`, and `Other`.
- Synthesizes readable shorthand values (`padding`, `margin`, `border`, `border-radius`, `border-width`, `border-style`, `border-color`, `overflow`, `gap`) when `getPropertyValue` returns an empty string for mixed sides, and collects remaining `getComputedStyle` properties (including custom `--*` variables) into `Other`.
- Supports `::before` and `::after` pseudo-element inspection (indicating generated content via `content !== 'none'`), marks inheritable properties matching parent computed styles as `inherited`, and validates all live edits via `validateCssPropertyValue` (`CSS.supports` + syntax guards) so invalid values surface an inline alert without ever overwriting valid styles.

### D. Shadow DOM Panel UI & UX
- [CssInspector.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/CssInspector.tsx) and [styles.css](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/styles.css) implement the Notion-dark panel inside the existing Shadow DOM: draggable header, tag/ID/classes/DOM-path metadata, `↑ Parent` step-up, pseudo-element switcher, `Computed` and `Experiments` tabs (`ArrowLeft`/`ArrowRight` keyboard support), property search, expandable categories, wrapping monospace values with color swatches, inline click-to-edit inputs, original vs. modified comparison, individual reset, `+ Add` custom property form, and `Discard All` / `Reset` / `Save` footer actions.
- Positions automatically to the right or left of `selectedRect` when space is available, avoids overlapping the floating toolbar, and clamps to viewport bounds on resize.

---

## 2. Files Created & Modified

| File | Role |
|---|---|
| [src/shared/types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts) | Added `'inspector'` to `EditingTool` and `customStyles?: Record<string, string>` to `ElementEdit`. |
| [src/content/identifier.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/identifier.ts) | Exported `getCleanClasses` and added `getReadableDomPath`. |
| [src/content/editor.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/editor.ts) | Upgraded `PageEditorEngine` with full `originalInlineProps`/`touchedProps` baseline tracking, `originalComputedProps` capture, `customStyles` application, and shared style-mapping helpers. |
| [src/content/cssInspector.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/cssInspector.ts) | **New file.** Computed CSS categorization, shorthand synthesis, pseudo-element detection, inherited detection, and CSS property/value validation. |
| [src/content/components/CssInspector.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/CssInspector.tsx) | **New file.** Shadow DOM CSS Inspector & Live CSS Playground panel. |
| [src/content/components/ToolbarIcons.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/ToolbarIcons.tsx) | Added `InspectorIcon`. |
| [src/content/components/Toolbar.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Toolbar.tsx) | Added CSS Inspector button (`data-testid="wl-btn-inspector"`, shortcut `I`). |
| [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx) | Integrated `CssInspector`, session experiment baseline for `Discard All`, `customStyles`-aware `handleResetStyle`, `I` shortcut, and Shadow DOM `composedPath()[0]` keydown handling. |
| [src/content/styles.css](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/styles.css) | Added Notion-dark styles for `.wl-inspector-panel` and all inspector subcomponents. |
| [tests/fixtures/article.html](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/fixtures/article.html) | Added `.hero-card .card-badge::before` rule to verify pseudo-element inspection. |
| [tests/run-e2e.mjs](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/run-e2e.mjs) | Added E2E checks covering all 15 CSS Inspector acceptance criteria alongside all existing Web Lego tests. |
| [IMPLEMENTATION_STATUS.md](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/IMPLEMENTATION_STATUS.md) | Updated with `F.1` (`VERIFIED`), build sizes, and 44/44 test results. |

---

## 3. Verification Results

Executed after the final code edit:

- **TypeScript & Production Build (`npm run build`):**
  - `tsc --noEmit` — 0 errors
  - `dist/content.js` — `709.11 kB` (`gzip: 324.27 kB`)
  - `dist/background.js` — `0.44 kB` (`gzip: 0.29 kB`)
- **Automated Real-Browser E2E Suite (`npm run test:e2e`):**
  - **Summary: `45/45 checks passed.`**
  - Verified in Chromium with unpacked extension loaded across `article.html`, `ecommerce.html`, and `dashboard.html`:
    1. Simple HTML element inspection (tag, ID, classes, DOM path, 8 expandable categories).
    2. Nested elements with inherited styles (`color`, `font-family`) and `::before` pseudo-element inspection.
    3. Flexbox (`display: flex`, `gap`) and Grid (`display: grid`, `grid-template-columns`) inspection.
    4. Live property search (including `Other` properties and real typing inside Shadow DOM inputs) and clearing.
    5. Live editing of `font-size`, `padding`, `margin`, `color`, `border`, `box-shadow`, and custom property addition (`outline-offset`).
    6. Immediate live reflection on the webpage DOM.
    7. Invalid CSS rejection with visible error alert and zero silent overwrite of valid styles.
    8. Individual property reset (`wl-exp-reset-color`) preserving other active overrides.
    9. `Discard All` reverting uncommitted experiments cleanly.
    10. `Save` + full page refresh restoring all overrides and preserving original computed values for comparison.
    11. `Undo` and `Redo` compatibility with CSS Inspector edits.
    12. `Reset` restoring original styling while preserving unrelated inline styles (`#sample-video`).
    13. Element switching without leaking edits or draft state across elements.
    14. Self-isolation preventing inspection of Web Lego's own Shadow DOM UI.
    15. Responsive panel clamping at `820×640`, all existing Web Lego tools (`select`, `move`, `resize`, `hide`, `style`, themes), and zero console/page errors.

---

## 4. Known Limitations

- **Pseudo-element overrides:** `::before` and `::after` pseudo-elements can be inspected via `window.getComputedStyle(el, '::before' | '::after')`, but browsers do not expose an inline `CSSStyleDeclaration` on pseudo-elements; therefore `Experiments` mode applies live overrides to the host `Element` itself.
- **Dynamic class/selector changes across reloads:** Persistence relies on `PageEditorEngine`'s existing element fingerprinting (`id`, `data-testid`/`aria-label`, structural selector, and fuzzy tag/class/text fallback); highly dynamic SPAs that regenerate DOM structure completely on reload may mark unresolvable entries in Settings.
- **Cross-origin iframes & closed Shadow DOM:** Content scripts cannot inspect or style elements inside cross-origin `<iframe>` documents or closed Shadow roots due to browser security boundaries.
