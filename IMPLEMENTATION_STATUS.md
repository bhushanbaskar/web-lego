# Web Lego — Implementation Status

**Tagline:** The internet is your canvas. Build the web your way.  
**Last Updated:** 2026-12-14  
**Build Status:** `tsc --noEmit && node scripts/build.mjs` passing (`dist/content.js` 782.77 kB, `dist/background.js` 0.55 kB, `dist/manifest.json`)  
**E2E Verification:** `npm run test:e2e` — **58/58 checks passed** in Chromium with unpacked extension loaded; extracted `web-lego-v1.0.0.zip` (`349,238` bytes) verified across all core workflows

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
| P0.6 | Resize elements | VERIFIED | 8-point resize handles strictly scoped to `Resize` mode; directional H/V/corner resizing & anchor preservation |
| P0.7 | Hide elements | VERIFIED | Toggleable `Hide` tool + `H` shortcut, non-destructive `display: none !important` |
| P0.8 | Restore hidden elements (single & all) | VERIFIED | Settings drawer lists hidden elements with individual and Restore All actions |
| P0.9 | Visual Style Editor (custom dark color picker, unit inputs, DarkSelect, nested font size) | VERIFIED | Custom HSV dark color picker, compact `px` numeric fields, animated `DarkSelect` dropdowns, `Opacity` slider, descendant font-size propagation |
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
| BF.7 | Select & Resize tool interaction separation | VERIFIED | Select never shows resize handles or moves/resizes on drag; Resize shows all 8 handles only while active, enforces directional corner/H/V resizing, and ignores body drags |
| BF.8 | Editable numeric unit inputs replace numeric sliders | VERIFIED | `Font Size`, `Border Width`, `Border Radius`, `Padding`, and `Margin` use bounded `px` numeric inputs with live update, Undo/Redo, and Reset; `Opacity` stays a slider |
| BF.9 | Smooth Shadow DOM dropdowns (`DarkSelect`) | VERIFIED | Custom dark animated dropdowns with keyboard navigation, outside-click dismissal, upward/downward flip, and sibling coordination |
| BF.10 | Global Theme Presets specificity & persistence | VERIFIED | All 6 themes + `Original` apply reliably across cards/headings/text/links/borders/inputs/buttons without leaking into Web Lego UI; clean replacement, Undo/Redo, Save/Reload & Reset verified |

## UI Polish, Toolbar Refinement & Animation Upgrade (All Verified)

| ID | Upgrade | Status | Notes |
|---|---|---|---|
| UP.1 | Notion Dark Aesthetic (Settings & Style Editor) | VERIFIED | Deep charcoal surfaces (`#191919`/`#1e1e1e`/`#242424`), muted secondary text, soft borders |
| UP.2 | Keyboard Shortcut Active-State Fix | VERIFIED | Prevented sticky mouse `:focus` rings & cleared Shadow DOM activeElement on shortcut switch |
| UP.3 | Toolbar Icon & Smooth Capsule Upgrade | VERIFIED | Smooth filled solid SVG icons (`ToolbarIcons.tsx`), deep black pill (`#171719`), `36×36px` buttons |
| UP.4 | Hover-Reveal Move Ear & macOS Uplift | VERIFIED | Darker black (`#0a0a0b`) `Move Toolbar` ear slides from behind `×` on hover; `motion/react` dock uplift wave |
| UP.5 | Geist Font System (`Geist` + `Geist Mono` + `Geist Pixel`) | VERIFIED | Self-hosted `geist` package (`Geist-Variable.woff2`, `GeistMono-Variable.woff2`, `GeistPixel-Square.woff2`) registered for Shadow DOM DX aesthetic |
| UP.6 | Mac Genie & Smooth Modal Animations | VERIFIED | `motion/react` `AnimatePresence` + `motionPresets.ts` smooth open/close transitions across toolbar, panels, toast & popovers (`prefers-reduced-motion` aware) |
| UP.7 | Pure Obsidian Black System & Electric-Blue Slider | VERIFIED | Unified pure neutral black hierarchy across Toolbar (`#0a0a0a`), Move ear (`#050505`), Panels (`#080808`), Headers/Footers (`#0c0c0c`), Popovers/Menus (`#121212`), Controls (`#1a1a1a` / `#222222` hover / `#323232` active), zero bluish zinc tones, high-contrast neutral typography, and `#0099ff` Radix slider track |
| UP.8 | Framer / Vercel / Figma / Notion Toolbar & Modal Polish | VERIFIED | Larger `20px` toolbar icons (`38×38px` `10px`-radius visual pills), reduced `14px` toolbar border-radius, hidden native scrollbars across all scrollable containers, wider `368px` (`Settings`/`Style`) & `440px` (`CSS Inspector`) panels, subtle top inset hairlines, and spring modal/popover/accordion transitions (`motionPresets.ts`) |

## Feature Additions (All Verified)

| ID | Feature | Status | Notes |
|---|---|---|---|
| F.1 | CSS Inspector & Live CSS Playground (`inspector` tool, `I` shortcut) | VERIFIED | Shadow DOM Notion-dark inspector with element metadata, `::before`/`::after` pseudo-element support, inherited detection, 8 expandable CSS categories, live property search, `Experiments` inline editing with `CSS.supports()` validation, original vs. modified diffing, individual reset, `Discard All`, `Reset`, `Save` persistence, Undo/Redo, and responsive viewport-safe placement |
| F.2 | Swap Tool (`swap` tool, `W` shortcut, two-phase Swapy engine) | VERIFIED | **Phase 1:** Pure Selection Tool hover/click (`resolveElementAtPoint`) + Element Navigator (`UP`/`DOWN`/`LEFT`/`RIGHT`) + **`Done — Confirm Element`** button (swapping disabled until confirmed); **Phase 2:** Locks confirmed source element, hides arrows, highlights eligible siblings (`findSwapGroupForElement`) under the same parent, supports immediate click-to-swap (`swapPair`) or drag-to-swap (Swapy lazy activation) keeping source locked across repeated swaps, `✕ Cancel` unlock to Phase 1, Undo/Redo, `Save`/reload persistence, and `Reset` |
| F.3 | Element Navigator & Swap Reselection Fix (`targeting.ts`, `Overlays.tsx`, `swap.ts`) | VERIFIED | Deterministic DOM hit-testing (`resolveElementAtPoint`) without bounding-box parent promotion; compact Notion-dark 4-arrow **Element Navigator** (`UP` parent, `DOWN` child, `LEFT`/`RIGHT` siblings with wrap-around & non-selectable filtering); fixed Swap reselection regression by separating Phase 1 selection from Phase 2 swapping, tearing down temporary Swapy slots automatically after each swap with restored `img` `pointer-events` and descendant Flip styles |
| F.4 | Help Panel & User Guide (`HelpPanel.tsx`, `constants.ts`, `?` shortcut) | VERIFIED | Pure obsidian-black (`#080808`) wide (`496px`) high-contrast Help Panel integrated via `CircleHelp` toolbar button (`wl-btn-help`, `?` shortcut) without modifying active editing tools; collapsible **Getting Started** accordion reusing exact `ToolbarIcons` logos, detailed two-phase **Swap Tool Guide**, and minimal `'Created with love by Bhushan Baskar'` + `bhushan.engineer` footer |

---

## Element Navigator & Two-Phase Swap Architecture

1. **Predictable Hit-Testing Separated from Navigation (`src/content/targeting.ts`):**
   - `resolveElementAtPoint` evaluates `document.elementsFromPoint(clientX, clientY)` top-down, filters out Web Lego UI (`isExtensionUI`), `IGNORED_TAGS`, hidden/zero-size nodes, `pointer-events: none`, transparent full-parent overlays (`isTransparentOverlay`), and internal Swapy slot shells (`[data-web-lego-swap-slot]`), and maps SVG internal primitives/inline formatting spans inside semantic leaves (`button`/`a`/`h1`–`h6`/`p`/`li`) cleanly without ever auto-promoting a small element to a larger wrapper or container.
2. **4-Way Element Navigator (`Overlays.tsx`, `WebLegoApp.tsx`):**
   - Rendered in `.wl-select-bar` cleanly outside the selected element's bounding box (`Geist Mono` tag + short identifier badge + `UP`/`DOWN`/`LEFT`/`RIGHT` arrow buttons and `Alt+Arrow` shortcuts). In Swap Tool, arrows operate strictly during Phase 1 element selection and hide once the source element is confirmed.
   - `getNavigatorParent`, `getNavigatorChild` (restoring the visited child when stepping back down), and `getNavigatorSibling` transparently traverse across Swapy slot shells/portals while skipping `script`, `style`, hidden nodes, and Web Lego UI, and wrapping sibling traversal cleanly.
3. **Two-Phase Swap & Reselection Fixes (`src/content/swap.ts`, `src/content/WebLegoApp.tsx`, `src/content/identifier.ts`):**
   - **Phase 1 (`swapConfirmed = false`):** Swap Tool behaves identically to Selection Tool (`resolveElementAtPoint`) with zero Swapy DOM wrappers and no sibling highlighting; the user confirms the exact target via **`Done — Confirm Element`**.
   - **Phase 2 (`swapConfirmed = true`):** Locks the confirmed element as the source, inspects its real DOM parent via `findSwapGroupForElement`, and highlights all eligible sibling swap targets (`.wl-swap-candidate-box`). Clicking any eligible sibling (`swapPair`) or dragging source/sibling (`>= 5px` Swapy activation) exchanges positions while keeping the source locked in Phase 2 for repeated swaps with other siblings; **`✕ Cancel`** (or `Escape`) unlocks and returns cleanly to Phase 1.
   - Swapy temporary slots tear down automatically after each swap settles (`teardownActiveContainer`), restoring `<img>` `pointer-events`, descendant inline Flip transforms, and trailing `rAF` frames while recalculating live siblings cleanly.

---

## Test Evidence (`npm run test:e2e` — 2026-12-13)

Executed in real Chromium (`chromium-1259`) with `--load-extension=./dist` across 3 local fixture architectures (`tests/fixtures/article.html`, `ecommerce.html`, `dashboard.html`):

| # | Test Scenario | Status |
|---|---|---|
| 1 | Extension loads & service worker starts | PASS |
| 2 | Initial state has no active editing tool and leaves page normal | PASS |
| 3 | Every tool (`select`, `move`, `resize`, `swap`, `hide`, `style`, `inspector`) toggles on/off cleanly | PASS |
| 4 | Switching directly between tools (mouse & keyboard) highlights only active tool | PASS |
| 5 | Hover-reveal Move ear, macOS uplift animation, dimensions & Geist Font System verified | PASS |
| 6 | Shadow DOM isolates toolbar from host CSS | PASS |
| 7 | Toolbar drag-to-reposition works | PASS |
| 8 | Hover highlights webpage element when tool active | PASS |
| 9 | Clicking a link in selection mode selects without navigating | PASS |
| 10 | Clicking a video in selection mode does not play it | PASS |
| 11 | Buttons and checkboxes do not trigger host handlers during selection | PASS |
| 12 | Nested element & Parent step-up selection works | PASS |
| 13 | Move outside `overflow: hidden` parent avoids clipping, stays above content & preserves flow | PASS |
| 14 | Select highlights/selects without resize handles or dragging movement | PASS |
| 15 | Resize displays 8 handles, supports H/V/corner directions, ignores body drag, and toggles cleanly | PASS |
| 16 | Numeric unit inputs, custom `DarkSelect` dropdowns & color picker work cleanly | PASS |
| 17 | Font size on parent updates nested headings, paragraphs, spans & buttons | PASS |
| 18 | Undo and Redo restore and reapply nested typography | PASS |
| 19 | Reset Style restores original nested font sizes | PASS |
| 20 | Hide tool activates, removes layout space, and supports hover+click & H shortcut | PASS |
| 21 | Hidden-elements list updates and individual restore works | PASS |
| 22 | Restore All brings back every hidden element | PASS |
| 23 | Undo and Redo work with hide and restore | PASS |
| 24 | Normal page interactions work when Hide tool is deactivated | PASS |
| 25 | Saved layout, unclipped move, nested typography & hidden state survive refresh | PASS |
| 26 | Reset Page restores original styles, visibility, and DOM parent | PASS |
| 27 | Mac Genie toolbar exit animation completes cleanly | PASS |
| 28 | Links, video playback, checkboxes, buttons & forms work normally when inactive | PASS |
| 29 | All 6 Global Theme Presets, Original restore, Undo/Redo, Save/Reload & isolation verified | PASS |
| 30 | Dashboard page edit, save & reload restoration works | PASS |
| 31 | CSS Inspector inspects simple element metadata & expandable categories | PASS |
| 32 | CSS Inspector handles inherited styles and `::before` pseudo-element | PASS |
| 33 | CSS Inspector inspects flexbox and grid layouts accurately | PASS |
| 34 | CSS Inspector property search filters across categories and clears cleanly | PASS |
| 35 | Experiments edit `font-size`, `padding`, `margin`, `color`, `border` & `box-shadow` live | PASS |
| 36 | Invalid CSS values show error and do not overwrite valid styles | PASS |
| 37 | Resetting an individual CSS property restores only that property | PASS |
| 38 | `Discard All` reverts all uncommitted CSS experiments | PASS |
| 39 | Saved CSS Inspector experiments persist across reload with Undo/Redo | PASS |
| 40 | `Reset` restores original styling and preserves unrelated inline styles | PASS |
| 41 | Switching between selected elements never leaks previous edits | PASS |
| 42 | CSS Inspector never inspects its own Shadow DOM UI | PASS |
| 43 | CSS Inspector panel remains responsive within viewport bounds | PASS |
| 44 | Smooth modal open and close transitions complete cleanly | PASS |
| 45 | Swap exchanges sibling product cards with drag/drop indicators, animation & preserved identity | PASS |
| 46 | Swap Undo/Redo, cleanup on deactivate, and event listener preservation verified | PASS |
| 47 | Saved Swap arrangement survives refresh and Reset restores original order | PASS |
| 48 | Swap exchanges flexbox children while preserving form values & inline styles | PASS |
| 49 | Swap exchanges CSS Grid dashboard cards accurately | PASS |
| 50 | Swap handles dynamic Custom Elements without `offsetWidth` errors | PASS |
| 51 | Small card selection & UP/DOWN Element Navigator hierarchy traversal work | PASS |
| 52 | LEFT/RIGHT Element Navigator skips non-selectable nodes and wraps around | PASS |
| 53 | Two-phase Swap Tool (Phase 1 confirm -> Phase 2 repeated click/drag swaps with locked source) works | PASS |
| 54 | Cancel unlocks source cleanly; all swapped cards & nested images remain independently selectable & navigable | PASS |
| 55 | Undo/Redo restores and reapplies Phase 2 sibling swaps cleanly | PASS |
| 56 | Post-swap persistence, post-reload Element Navigator & inactive page behavior verified | PASS |
| 57 | Help Panel opens/closes smoothly, documents all tools & Swap phases, displays Creator link & isolates page edits | PASS |
| 58 | Zero console/page errors across all 3 pages | PASS |

---

## Outstanding Bugs
*None.*
