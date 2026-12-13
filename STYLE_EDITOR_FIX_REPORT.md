# Web Lego — Select/Resize, Style Editor & Global Theme Presets Fix Report

**Date:** 2026-12-13  
**Build Command:** `npm run build` (`tsc --noEmit && node scripts/build.mjs`)  
**E2E Command:** `npm run test:e2e` (`node tests/run-e2e.mjs`)  
**Result:** Build clean (`dist/content.js` 506.98 kB, `dist/background.js` 0.44 kB); **31/31 Playwright Chromium checks passed** with zero console/page errors.

---

## 1. Root Causes Identified

### A. Select and Resize Tools Behaved Identically
1. `Overlays.tsx` rendered resize handles whenever `activeTool === 'resize' || activeTool === 'select'`, causing `Select` mode to display all 8 resize handles.
2. `WebLegoApp.tsx` did not strictly guard `handleStartResize` to `activeTool === 'resize'`, and unconditionally applied both `width` and `height` during resize drags instead of isolating horizontal (`e`/`w`) and vertical (`n`/`s`) handle axes.

### B. Numeric Sliders Used for Box & Typography Dimensions
- `StyleEditor.tsx` used range sliders for `Font Size`, `Border Radius`, `Border Width`, `Padding`, and `Margin`, making exact pixel values harder to enter compared to direct numeric inputs.

### C. Native `<select>` Dropdowns Inside Shadow DOM
- Native `<select>` menus for `Font Weight`, `Border Style`, and `Box Shadow` rendered OS-styled popups with abrupt appearance/disappearance and inconsistent dark theming inside the Shadow DOM panels.
- `ColorPicker.tsx` only dismissed on `pointerdown` outside the popover, not when focus moved to another control via keyboard (`focusin`).

### D. Global Theme Presets Failing on Styled Components & Undo Edge Case
1. `src/content/themes.ts` only applied `!important` to `html, body` rules, so host page selectors (cards, headings, nav links, buttons, borders) with higher specificity or later source order overrode the preset theme colors.
2. Re-clicking an already active preset in Settings pushed a duplicate state onto `historyRef` in `WebLegoApp.tsx`, causing a single `Undo` to stay on the same theme.

---

## 2. Files Modified & Created

| File | Change |
|---|---|
| [src/content/components/Overlays.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/Overlays.tsx) | Restricted `showHandles` strictly to `Boolean(showSelection && activeTool === 'resize')` so resize handles never render in `Select` or other modes. |
| [src/content/WebLegoApp.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/WebLegoApp.tsx) | Guarded `handleStartResize` with `if (stateRef.current.activeTool !== 'resize') return;`, separated `touchesWidth`/`touchesHeight` by handle direction, and early-returned in `handleSelectTheme` when `stateRef.current.themePreset === preset`. |
| [src/content/components/DarkSelect.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/DarkSelect.tsx) | **New file.** Custom Notion-dark Shadow DOM select component with `motion/react` `AnimatePresence`, `useReducedMotion()`, upward/downward flip detection, keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`/`Home`/`End`), sibling open coordination (`wl-select-open`), and `pointerdown` + `focusin` outside dismissal. |
| [src/content/components/StyleEditor.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/StyleEditor.tsx) | Replaced the 5 numeric sliders (`Font Size`, `Border Radius`, `Border Width`, `Padding`, `Margin`) with bounded `NumericField` (`px` unit inputs with draft typing), kept `RangeSlider` for `Opacity` (`%`), and migrated `Font Weight`, `Border Style`, and `Box Shadow` to `<DarkSelect />`. |
| [src/content/components/ColorPicker.tsx](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/components/ColorPicker.tsx) | Added `focusin` outside dismissal alongside `pointerdown`. |
| [src/content/styles.css](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/styles.css) | Added Notion-dark styles for `.wl-unit-field`, `.wl-unit-input`, `.wl-unit-suffix`, and `.wl-dd-*` animated dropdown classes inside Shadow DOM. |
| [src/content/themes.ts](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/src/content/themes.ts) | Scoped `!important` rules across `html, body`, containers/cards, headings, text/muted text, links, `hr`, tables, inputs, and buttons using `:not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *):not([data-web-lego-placeholder])`, plus duplicate `#web-lego-theme-style` cleanup and `data-theme-preset` tracking. |
| [tests/run-e2e.mjs](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/tests/run-e2e.mjs) | Added end-to-end Playwright verification for Select vs Resize behavior, 8-handle directional resizing, numeric unit inputs, `DarkSelect` keyboard & outside-click interactions, color popover dismissal, all 6 Global Theme Presets, `Original` restore, theme Undo/Redo, Save/Reload persistence, and URL isolation. |
| [IMPLEMENTATION_STATUS.md](file:///c:/Users/Bhushan%20Baskar/Desktop/Silicon%20Valley%20hackathon/IMPLEMENTATION_STATUS.md) | Updated with `BF.7`–`BF.10` status (`VERIFIED`), build sizes, and all `31/31` E2E test entries. |

---

## 3. Technical Implementation Details

### Select vs. Resize Tool Separation
- `Overlays` only mounts `.wl-resize-handle` elements when `activeTool === 'resize'`.
- `Select` mode permits hovering, clicking, parent step-up, and outside-click deselection without displaying resize handles or moving/resizing on drag.
- `Resize` mode supports selecting when nothing is selected, renders all 8 handles (`nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`), ignores drags on the element body, and updates only `width` for horizontal handles, only `height` for vertical handles, or both for corner handles while keeping the opposite edge/corner anchored.

### Editable Numeric Inputs & Animated `DarkSelect`
- `NumericField` renders compact Notion-dark numeric boxes with a `px` suffix, min/max clamping, and live preview updates wired into the existing `applyStylePatch` Undo/Redo/Reset pipeline.
- `Opacity` remains a continuous `@radix-ui/react-slider` control (`0–100%`).
- `DarkSelect` renders inside the Shadow DOM so host styles cannot leak in, animates open/close via `motion/react`, flips upward if viewport space below is constrained, dismisses cleanly on outside `pointerdown`/`focusin` or `Escape`, and closes sibling `DarkSelect` instances when opened.

### Global Theme Presets Specificity & Layering
- All 6 presets (`minimal-light`, `minimal-dark`, `high-contrast`, `soft-neutral`, `vibrant`, `retro`) inject a single managed `<style id="web-lego-theme-style">` element with `data-theme-preset`.
- Switching presets replaces the single style tag cleanly and removes any stale duplicates; choosing `Original` removes the style tag completely.
- Because injected stylesheet `!important` rules have lower cascade priority than inline `!important` styles applied by Web Lego's Style Editor, per-element user style customizations remain preserved over global theme presets.
- Every rule excludes `#web-lego-root`, `[data-web-lego-ui]`, `[data-web-lego-ui] *`, and `[data-web-lego-placeholder]`, preventing any bleed into Web Lego's floating toolbar, panels, or move placeholders.

---

## 4. Verification Results

Executed cleanly after the final code edit:

- **TypeScript & Production Build (`npm run build`):**
  - `tsc --noEmit` — 0 errors
  - `dist/content.js` — `506.98 kB` (`gzip: 192.53 kB`)
  - `dist/background.js` — `0.44 kB` (`gzip: 0.29 kB`)
- **Automated Real-Browser Suite (`npm run test:e2e`):**
  - **Summary: `31/31 checks passed.`**
  - Directly verified Select vs Resize separation, 8-handle directional resizing, body-drag non-movement, numeric inputs for all 5 properties, `DarkSelect` dropdown animation/keyboard/outside-dismissal, custom dark color picker, nested typography Undo/Redo/Reset, Hide/Restore/Persistence, all 6 Global Theme Presets (`minimal-light`, `minimal-dark`, `high-contrast`, `soft-neutral`, `vibrant`, `retro`) + `Original` + Undo/Redo + Save/Reload + URL scoping, zero Web Lego UI style leakage, and zero console/page errors across article, ecommerce, and dashboard fixtures.

---

## 5. Known Limitations

- Sites rendered inside cross-origin `<iframe>` elements, `<canvas>` applications, or closed Shadow DOM components cannot be directly themed or edited by content-script rules due to browser security boundaries.
- Global theme presets target standard HTML structural elements and common card/container patterns; pages relying primarily on inline utility classes with `!important` on leaf elements may still partially override global preset colors unless overridden per element via the Style Editor.
