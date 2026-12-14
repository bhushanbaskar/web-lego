# Silicon Valley Buildathon — Hackathon Submission Draft

## Project Name
**Web Lego**

## Tagline
The internet is your canvas. Build the web your way.

## Short Description (1–2 Sentences)
Web Lego is a browser extension that turns any live webpage into an editable canvas. Visually select, move, resize, hide, restyle, inspect CSS, and reorder sibling layout blocks — then persist changes per URL locally without touching a site's source code.

## Problem Statement
Everyday users have no simple, visual way to personalize or clean up websites they visit daily — hiding distracting panels, tweaking unreadable typography, rearranging card grids, or testing design tweaks requires opening developer tools, manually editing brittle CSS, or building custom scripts that disappear as soon as the page refreshes. Even designers and frontend engineers lack a lightweight visual canvas for quick non-destructive layout experimentation directly on live websites.

## Proposed Solution
Web Lego brings visual design-tool ergonomics (inspired by Notion, Framer, Vercel, and Figma) directly into a **browser extension** rendered inside an isolated **Shadow DOM** overlay (`#web-lego-root`). With one click on the browser toolbar (`Alt+Shift+L`), users unlock an obsidian-black floating dock where every edit is reversible, non-destructive to host event listeners, inspectable, and automatically persisted per page URL in local browser storage.

## Full Project Description & Key Features

Web Lego equips users with a complete visual page-editing toolkit:

- **Select & 4-Way Element Navigator (`1`)**: Accurately picks real elements under the cursor without auto-promoting small cards to large wrappers, paired with compact `↑ Parent`, `↓ Child`, `← Previous Sibling`, and `→ Next Sibling` arrows.
- **Unclipped Move (`2`)**: Drags elements seamlessly anywhere on screen via a portal + layout-placeholder system so moved blocks escape `overflow: hidden` ancestors while preserving original page flow.
- **8-Point Resize (`3`)**: Directional corner and edge resize handles with minimum dimension clamping (`20px × 20px`) and live width × height badges.
- **Hide & Restore (`H`)**: Non-destructively hides unwanted sections (`display: none`) and lists hidden items in Settings for single or bulk **Restore All**.
- **Visual Style Editor (`S`)**: Custom dark HSV color picker (`#hex` + presets), editable `px` unit controls for typography, borders, radius, padding, and margin, animated dark dropdowns, opacity slider, and nested text propagation.
- **CSS Inspector & Live Playground (`I`)**: Categorized computed CSS viewer (`Layout`, `Flexbox & Grid`, `Spacing`, `Typography`, `Colors`, `Borders`, `Effects`, `Other`) with `::before`/`::after` pseudo-element inspection, property search, inline CSS editing with `CSS.supports()` validation, diff highlights, individual reset, and `Discard All`.
- **Two-Phase Swap Tool (`W`)**: Powered by Swapy for reordering sibling cards, grid items, and flexbox children on arbitrary live websites:
  - *Phase 1 — Select & Confirm:* Pick an element, refine DOM depth with the 4-way arrows, and click **`Done — Confirm Element`** (swapping stays locked until explicit confirmation).
  - *Phase 2 — Repeated Sibling Swapping:* Eligible same-parent siblings highlight as swap targets; click or drag to exchange positions repeatedly while keeping the source locked, or click `✕ Cancel` to pick another element.
- **Global Theme Presets**: Instant page-wide themes (`Minimal Light`, `Minimal Dark`, `High Contrast`, `Soft Neutral`, `Vibrant`, `Retro`, `Original`).
- **Undo / Redo, Save & Local Persistence**: Full snapshot history (`Ctrl+Z` / `Ctrl+Y`) and automatic per-URL restoration across page reloads via `storage.local`.
- **Built-in Help Panel (`?`)**: Collapsible in-app guide covering every tool, exact two-phase Swap instructions, and creator credit.

## What Makes Web Lego Different

1. **Deliberate Two-Phase Swap UX**: Instead of naively triggering drag-and-drop on every wrapper on a page, Web Lego guarantees precision by pairing 4-way DOM navigation with an explicit `Done — Confirm Element` gate before enabling sibling swaps, while preserving original DOM nodes, form state, and click handlers.
2. **Works on Arbitrary Live Websites Without Clones**: Unclipped portal movement escapes `overflow: hidden`, and custom bundle-time Swapy guards protect layout animations on complex live pages containing Web Components or dynamic mutations.
3. **Strict Isolation & Privacy**: The entire editor lives inside an isolated Shadow DOM using self-hosted fonts (`Geist`, `Geist Mono`, `Geist Pixel`), runs 100% locally with zero remote code or tracking servers, and restores original styles cleanly on Reset.

## Technologies Used
- **React 18** & **TypeScript 5.7**
- **Vite 6** (dual IIFE bundler for content and background service worker)
- **Manifest V3 Browser Extension API** (`storage`, `activeTab`, `scripting`, cross-browser `browser ?? chrome` wrapper)
- **Shadow DOM** style isolation
- **Motion (`motion/react`)**, **Radix UI Slider**, **Lucide React**, & **Geist Font System**
- **Swapy** (DOM-level sibling swap animation engine)
- **Playwright** (58 automated E2E browser checks across multiple page layouts)

## Submission Links (Fill Before Submitting)
- **Demo Video:** Generated at `docs/assets/web-lego-demo.mp4` (`1920 × 1080`, `30 FPS`, `01:25` with AI narration & visual annotations) — `[Upload web-lego-demo.mp4 to YouTube / Loom / Drive / GitHub Release and paste public URL here]`
- **GitHub Repository:** `https://github.com/bhushanbaskar/web-lego`
- **Installation / Download Link (v1.0.0 Release ZIP):** `[PLACEHOLDER — Attach web-lego-v1.0.0.zip to GitHub Release v1.0.0 and paste https://github.com/bhushanbaskar/web-lego/releases/tag/v1.0.0 here]`

## Screenshots
All product screenshots are ready in `docs/assets/`:
- `docs/assets/hero.png` — Customized webpage & floating obsidian toolbar
- `docs/assets/toolbar.png` — Floating dock toolbar on article page
- `docs/assets/select-move.png` — Select & unclipped Move with Element Navigator
- `docs/assets/resize.png` — 8-point Resize handles
- `docs/assets/style-editor.png` — Visual Style Editor
- `docs/assets/css-inspector.png` — CSS Inspector & Live Experiments
- `docs/assets/swap-tool.png` — Two-Phase Swap Tool (locked source + green sibling targets)
- `docs/assets/help-panel.png` — Built-in Help & User Guide Panel

## Credits & Acknowledgements
- `react` / `react-dom` (MIT), `motion` (MIT), `@radix-ui/react-slider` (MIT), `lucide-react` (ISC), `swapy` (GPL-3.0), `geist` (OFL-1.1), `vite` / `typescript` / `playwright`.

## Creator / Team Contribution
- **Bhushan Baskar** ([https://bhushan.engineer/](https://bhushan.engineer/)) — Solo creator: product architecture, DOM targeting & Element Navigator, reversible style/portal editing engine, two-phase Swapy sibling reordering, CSS Inspector, Shadow DOM UI design system, persistence layer, Playwright E2E test suite, and documentation.
