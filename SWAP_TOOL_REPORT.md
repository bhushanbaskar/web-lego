# Web Lego — Swap Tool (Powered by Swapy) Report

**Date:** 2026-12-13  
**Dependency Added:** `swapy` (`npm install swapy`)  
**Build Command:** `npm run build` (`tsc --noEmit && node scripts/build.mjs`)  
**E2E Command:** `npm run test:e2e` (`node tests/run-e2e.mjs`)  
**Result:** Build clean (`dist/content.js` 746.70 kB / `gzip: 336.13 kB`, `dist/background.js` 0.44 kB); **51/51 Playwright Chromium checks passed** with zero console or page errors.

---

## 1. Architecture & Swapy DOM Integration

### A. Non-Destructive Temporary Slot Wrapping (`src/content/swap.ts`)
- Swapy's core DOM API (`createSwapy(container, config)`) requires `[data-swapy-slot]` containers holding `[data-swapy-item]` children inside the parent container.
- Because arbitrary live websites do not ship with `[data-swapy-slot]` wrappers, `SwapManager` creates temporary, layout-preserving `[data-web-lego-swap-slot="true"]` shells ONLY around eligible siblings in the hovered/active container while `activeTool === 'swap'`.
- **Zero Cloning & Full State Preservation:** Each live DOM child element is moved directly into its temporary slot via `slot.appendChild(item)` (never cloned or replaced), preserving original DOM node identity, attached JS event listeners, form input/checkbox state, media state, classes, and attributes.
- **Pre-Swapy Inline Style Backup:** Because Swapy's FLIP animation resets `style.transform`, `style.transformOrigin`, `style.position`, `style.zIndex`, and `style.borderRadius` when an animation completes, `SwapManager` backs up each item's pre-Swapy inline style properties and restores them (plus calls `editor.reconcileAll`) once the drop animation settles or on deactivation.
- **Clean Deactivation & Navigation Cleanup:** `deactivate()` / `teardownActiveContainer()` destroys the `Swapy` instance, unwraps every live item back directly into its parent container in the exact current order, strips all temporary `data-swapy-*` / `data-web-lego-swap-*` attributes, removes `#web-lego-swap-style`, and runs automatically on tool switch, close (`Esc`/`×`), reset, or `pagehide`.

### B. Sibling Compatibility Rules (`findSwappableTarget` & `evaluateContainer`)
- **Avoids unsafe/irrelevant nodes:** Rejects `html`, `body`, `head`, `script`, `style`, `table`/`tr`/`td`, `svg`, `contentEditable`, fixed/sticky elements, hidden/tiny elements (`< 12px`), containers with mixed prose text nodes, and Web Lego's own Shadow DOM / portal / placeholder UI.
- **Smart Ancestor Resolution:** Walks up from the hovered node and scores compatible containers (`2 <= eligibleChildren <= 60`), prioritizing repeated sibling collections in Flex/Grid (`score 5`/`4`, e.g., `#product-grid > .product-card`, `.metrics-row > .metric-card`), repeated collections (`score 3`, e.g., `ul > li`, `nav > a`), and heterogeneous Flex/Grid layout rows (`score 2`, e.g., `.media-row`), while skipping internal card headings+prose (`h1-h6` + `p`) and arbitrary block div pairs (e.g., `.label` + `.value`).

### C. Host Event Safety & Drag/Drop Experience
- Uses `createSwapy(container, { animation: 'dynamic', swapMode: 'drop', enabled: true })` so dragging shows `[data-swapy-dragging]` on the lifted element and `[data-swapy-highlighted]` on the drop target slot before exchanging positions smoothly on drop.
- In [WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx), when `activeTool === 'swap'`, `pointerdown` calls `e.preventDefault()` without stopping propagation (allowing Swapy's item `pointerdown` and `document.body` `pointermove`/`pointerup` listeners to operate), while `click`, `mousedown`, `mouseup`, `dblclick`, `submit`, and `<video>`/`<audio>` `play` remain intercepted in capture phase so links, buttons, forms, and media never trigger accidentally during swapping.
- Also refined `inEditableHost` in [WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx) so focused non-text inputs (like checkboxes or radios) do not block single-key toolbar shortcuts (`W`, `1`, `2`, `3`, `H`, `S`, `I`).

### D. Persistence, Undo/Redo & Reset
- Added `ContainerOrderEdit` (`key`, `fingerprint`, `order: number[]` permutation of original child indices) to `PageCustomization.swaps` in [types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts), [history.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/history.ts), and [storage.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/storage.ts).
- Swaps push onto `HistoryManager` (`snapshotCurrent` unifies `elements`, `swaps`, and `themePreset`), survive `Save` + page refresh via `chrome.storage.local` ([index.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/index.tsx)), and revert cleanly on `Undo`, `Redo`, or `Reset Page`.
- Kept `Swap` completely separate from `Move` (portal/translate coordinates) and `Resize` (dimensions).

---

## 2. Files Created & Modified

| File | Change |
|---|---|
| [package.json](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/package.json) | Installed `swapy`. |
| [src/shared/types.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/shared/types.ts) | Added `'swap'` to `EditingTool`, `ContainerOrderEdit`, and `PageCustomization.swaps`. |
| [src/content/history.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/history.ts) | Included `swaps` in `EditSnapshot` and `cloneSnapshot`. |
| [src/content/storage.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/storage.ts) | Initialized `swaps: {}` in `createEmptyCustomization`. |
| [src/content/editor.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/editor.ts) | Added `getFlowNode` helper for Move-portal interoperability. |
| [src/content/swap.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/swap.ts) | **New file.** `SwapManager` implementing Swapy DOM mounting/teardown, compatibility rules, pre-Swapy inline style preservation, and `reconcileSwaps`/`resetAllSwaps`. |
| [src/content/components/ToolbarIcons.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/ToolbarIcons.tsx) | Added `SwapIcon`. |
| [src/content/components/Toolbar.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Toolbar.tsx) | Added `Swap Elements` toolbar button (`data-testid="wl-btn-swap"`, shortcut `W`). |
| [src/content/components/Overlays.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Overlays.tsx) | Added swap container outline (`wl-swap-container-box`) and `⇄ Swap` hover tag. |
| [src/content/styles.css](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/styles.css) | Added `.wl-hover-box.swap` and `.wl-swap-container-box`. |
| [src/content/index.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/index.tsx) | Instantiated `SwapManager`, restored saved swaps on load/MutationObserver, and added `pagehide` cleanup. |
| [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx) | Wired `swap` tool, `W` shortcut, pointer interception rules, `snapshotCurrent` unified Undo/Redo/Save/Reset, and non-text input shortcut fix. |
| [tests/run-e2e.mjs](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/run-e2e.mjs) | Added E2E checks for product card swapping, flexbox children swapping, CSS Grid dashboard swapping, dynamic Web Component (`test-yt-card`) swapping, DOM identity/event listeners/form state preservation, FLIP animation settlement, Undo/Redo, Save/Refresh, Reset, cleanup on deactivate, and all existing tools. |
| [scripts/build.mjs](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/scripts/build.mjs) | Added `safeSwapyPlugin()` build transform to guard Swapy's `layoutRect` (`offsetWidth`), `FlipView.readFinalAndReverse`, `Ct`, and slot `moveBefore` against dynamic Custom Element / YouTube DOM mutations. |
| [IMPLEMENTATION_STATUS.md](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/IMPLEMENTATION_STATUS.md) | Updated with `F.2` (`VERIFIED`), build sizes, and `51/51` E2E test entries. |

---

## 3. Verification Results

Executed after the final code edit:

- **TypeScript & Production Build (`npm run build`):**
  - `tsc --noEmit` — 0 errors
  - `dist/content.js` — `746.70 kB` (`gzip: 336.13 kB`)
  - `dist/background.js` — `0.44 kB` (`gzip: 0.29 kB`)
- **Automated Real-Browser Suite (`npm run test:e2e`):**
  - **Summary: `51/51 checks passed.`**
  - Directly verified sibling product card swapping (`#product-1` ↔ `#product-3` on `ecommerce.html`), flexbox children swapping (`.media-row` on `article.html`), CSS Grid dashboard card swapping (`.metrics-row` on `dashboard.html`), dynamic Custom Element (`test-yt-card`) swapping without `offsetWidth` errors, drag/drop target indicators (`data-swapy-dragging`, `data-swapy-highlighted`), animation settlement, preserved DOM identity (`p1 === window.__swapTestP1Ref`), preserved custom & inline event listeners (`#buy-1` cart counter), preserved checkbox/form state (`#agree-checkbox`) and inline styles (`border-radius: 8px`), full cleanup on deactivation (`0` temporary slots/items/styles), Undo/Redo, Save/Refresh persistence, Reset restoration, all existing tools (`select`, `move`, `resize`, `hide`, `style`, `inspector`), and zero console/page errors.

---

## 4. Known Limitations

- **Sibling-only scope (MVP):** Swapping is scoped strictly to compatible sibling elements sharing the same parent container; cross-container dragging is intentionally excluded in this phase.
- **Dynamic SPA re-renders:** If a host framework destroys and recreates a container's DOM children with completely different counts or without stable container selectors across reloads, saved permutation indices (`order`) cannot be matched back to the regenerated nodes.
- **Table & protected contexts:** `<table>`/`<tr>`/`<td>` rows/cells, `body`/`html` roots, `fixed`/`sticky` elements, `contentEditable` editors, cross-origin iframes, and closed Shadow DOM trees are excluded to avoid breaking native table layout or browser boundaries.
