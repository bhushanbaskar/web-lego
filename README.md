<div align="center">

# Web Lego

**The internet is your canvas. Build the web your way.**

A browser extension that turns existing webpages into editable canvases. Visually select, move, resize, hide, restyle, inspect CSS, and swap webpage elements — without editing a single line of website source code.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-000000?style=flat-square)](#k-architecture-overview)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-111111?style=flat-square&logo=typescript&logoColor=white)](#j-technology-stack)
[![React 18](https://img.shields.io/badge/React-18-111111?style=flat-square&logo=react&logoColor=white)](#j-technology-stack)
[![E2E Verified](https://img.shields.io/badge/Playwright_E2E-58%2F58_Passing-111111?style=flat-square)](#l-testing)
[![Release](https://img.shields.io/badge/Release-v1.0.0-0099ff?style=flat-square)](#h-installation-guide)

<br />

<img src="docs/assets/hero.png" alt="Web Lego floating toolbar and customized webpage preview" width="900" />

</div>

---

## Table of Contents

- [What Is Web Lego?](#what-is-web-lego)
- [The Problem](#the-problem)
- [Features](#features)
- [How the Two-Phase Swap Tool Works](#how-the-two-phase-swap-tool-works)
- [Demo](#demo)
- [Screenshots & Visual Gallery](#screenshots--visual-gallery)
- [Installation Guide](#installation-guide)
- [Development Setup](#development-setup)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Testing & Verification](#testing--verification)
- [Permissions & Privacy](#permissions--privacy)
- [Credits & Acknowledgements](#credits--acknowledgements)
- [About the Creator](#about-the-creator)

---

## What Is Web Lego?

**Web Lego** gives anyone direct visual control over the webpages they already use every day. Activate the floating obsidian-black toolbar on any page to pick up cards, resize containers, hide distractions, experiment with live CSS properties, apply one-click themes, or exchange sibling layout blocks — and save your changes locally per page URL so they stay applied every time you come back.

Because Web Lego renders its entire interface inside an isolated **Shadow DOM** and stores reversible edits safely in **browser storage**, host website styles never leak into the editor and your original webpage can always be restored with a single click.

---

## The Problem

Customizing an existing website today usually means opening browser developer tools, digging through deeply nested DOM trees, writing brittle user stylesheets, or authoring custom extensions — none of which are practical for everyday users, and almost all of which vanish the moment you hit refresh.

Even for developers and designers, testing quick layout rearrangements or non-destructive visual tweaks on live production sites requires manual DOM surgery. **Web Lego bridges that gap** by turning any live webpage into an intuitive visual canvas with reversible history, DOM hierarchy navigation, live CSS experimentation, and automatic per-page persistence.

---

## Features

- **Select Tool (`1`) & 4-Way Element Navigator**: Deterministic hit-testing picks the real element under your pointer without auto-promoting small cards to huge wrappers. A compact floating navigator lets you traverse `↑ Parent`, `↓ Child`, `← Previous Sibling`, and `→ Next Sibling` cleanly.
- **Move Tool (`2`)**: Drag elements smoothly around the page using an unclipped overlay portal + layout placeholder mechanism that escapes `overflow: hidden` ancestors without losing page flow.
- **Resize Tool (`3`)**: Dedicated 8-point resize handles (`N`, `S`, `E`, `W`, `NE`, `NW`, `SE`, `SW`) with live dimension readouts (`width × height px`) and `20px × 20px` minimum clamping.
- **Hide & Restore (`H`)**: Non-destructive hiding that collapses layout space (`display: none`) while listing every hidden element in Settings for individual or bulk **Restore All**.
- **Visual Style Editor (`S`)**: Edit text, background, and border colors with a custom dark HSV color picker (`#hex` + presets), font size/weight/alignment, border width/style/radius, padding, margin, opacity, and box-shadow presets — including nested descendant typography propagation.
- **CSS Inspector & Live Playground (`I`)**: Inspect `window.getComputedStyle` across 8 categorized groups (`Layout`, `Flexbox & Grid`, `Spacing`, `Typography`, `Colors`, `Borders`, `Effects`, `Other`) with `::before`/`::after` pseudo-element support, inherited indicators, search, inline CSS editing validated with `CSS.supports()`, original vs. modified diffs, individual reset, and `Discard All`.
- **Two-Phase Swap Tool (`W`)**: Safely reorder sibling cards, grid items, or flexbox children via a deliberate select-and-confirm workflow powered by **Swapy**, preserving original DOM node identities, input values, and event listeners.
- **Undo / Redo (`Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z`)**: Snapshot-based edit history with continuous-edit coalescing covering style changes, moves, resizes, hides, themes, CSS experiments, and sibling swaps.
- **Save & Refresh Persistence**: Stores per-URL edits locally in browser storage using multi-strategy element fingerprints (`#id`, `data-testid`/`aria-label`, structural paths, and text/class fallback) and automatically re-applies customizations on page reload.
- **Global Theme Presets**: Restyle the entire page instantly with `Minimal Light`, `Minimal Dark`, `High Contrast`, `Soft Neutral`, `Vibrant`, `Retro`, or restore `Original`.
- **Settings Panel**: View page customization status, restore individual or all hidden elements, switch themes, and reset the current page back to its original state.
- **Help Panel (`?`)**: Built-in dark user guide with matching toolbar logos, beginner tool explanations, a visual two-phase Swap tutorial, and creator credit.

---

## How the Two-Phase Swap Tool Works

Swapping DOM elements arbitrarily on complex sites can accidentally move outer wrappers instead of inner cards. Web Lego solves this with a strict **two-phase workflow**:

### Phase 1 — Select and Confirm the Element

1. Activate **Swap (`W`)** from the floating browser toolbar.
2. Click any webpage element (the hover/click behavior mirrors the Select Tool).
3. If the initial click lands on a wrapper or nested child, use the **Element Navigator** arrows to target the exact node:
   - **`↑` Up**: Select parent container
   - **`↓` Down**: Select eligible child element
   - **`←` Left**: Select previous sibling
   - **`→` Right**: Select next sibling
4. Click **`Done — Confirm Element`**.

> **Important:** Sibling swapping is not enabled before clicking **`Done — Confirm Element`**.

### Phase 2 — Swap with Siblings

1. Once confirmed, the chosen element is **locked as the source** and its navigation arrows hide cleanly.
2. Only eligible siblings sharing the same DOM parent highlight as available swap targets.
3. **Click or drag** any highlighted sibling to exchange positions with the confirmed source (`[A*] [B] [C]` -> `[B] [A*] [C]`).
4. The source element **remains locked** after each swap, allowing you to swap repeatedly (`[B] [C] [A*]`) without repeating Phase 1.
5. Click **`✕ Cancel`** (or press `Esc`) at any time to unlock the source and return to Phase 1.

---

## Demo

An 85-second **`1920 × 1080` (`30 FPS`)** annotated product walkthrough with Neural AI narration has been produced directly from the packaged extension build:

- **Demo Video File:** [`docs/assets/web-lego-demo.mp4`](docs/assets/web-lego-demo.mp4) (`~5.3 MB` H.264 `.mp4`, AAC stereo audio)
- **Covered Scenes:** Hook (`0:00`), Select & Unclipped Move (`0:11`), Resize & Hide (`0:21`), Style Editor & CSS Inspector (`0:30`), Two-Phase Swap Phase 1 (`0:39`), Repeated Sibling Swapping Phase 2 (`0:52`), Undo/Redo/Save & Refresh Persistence (`1:04`), Help Panel (`1:14`), and Closing (`1:21`).
- **Storyboard & Recording Script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)

---

## Screenshots & Visual Gallery

All screenshots below are captured directly from the packaged Web Lego `v1.0.0` browser extension build.

| Feature | Preview |
|---|---|
| **Floating Browser Toolbar** | ![Floating Toolbar](docs/assets/toolbar.png) |
| **Select, Element Navigator & Move** | ![Select and Move](docs/assets/select-move.png) |
| **8-Point Resize Handles** | ![Resize Handles](docs/assets/resize.png) |
| **Visual Style Editor** | ![Visual Style Editor](docs/assets/style-editor.png) |
| **CSS Inspector & Experiments** | ![CSS Inspector](docs/assets/css-inspector.png) |
| **Two-Phase Swap Tool** | ![Swap Tool Phase 2](docs/assets/swap-tool.png) |
| **Help & User Guide Panel** | ![Help Panel](docs/assets/help-panel.png) |
| **Customized Webpage After Save & Reload** | ![Hero Customized Page](docs/assets/hero.png) |

---

## Installation Guide

> Web Lego is currently distributed as an unpacked browser extension package (`v1.0.0`) prior to store listing approval.

### Install in Microsoft Edge (Developer Mode)

1. Download **`web-lego-v1.0.0.zip`** from the repository's **Releases** page (or build locally with `npm run build`).
2. Extract the ZIP archive into a permanent folder (confirm `manifest.json` sits directly inside the extracted root folder).
3. Open Microsoft Edge and navigate to **`edge://extensions`**.
4. Toggle **Developer mode** ON in the left sidebar.
5. Click **Load unpacked**.
6. Select the extracted folder containing `manifest.json`.
7. Open the Extensions puzzle menu in the **browser toolbar** and pin **Web Lego**.
8. Open any regular website and click the Web Lego icon (or press **`Alt+Shift+L`**) to launch the floating toolbar.

#### Reloading After an Update

When updating to a newer package:
1. Extract the updated files over your installation folder (or run `npm run build` if building from source).
2. Open `edge://extensions`.
3. Click **Reload** on the **Web Lego** card, then refresh any open tabs where you want the updated script running.

---

## Development Setup

### Prerequisites

- **Node.js 18+** and **npm**

### Commands

```bash
# 1. Clone the repository
git clone https://github.com/bhushanbaskar/web-lego.git
cd web-lego

# 2. Install dependencies
npm install

# 3. Start watch-mode content script development build
npm run dev

# 4. Run TypeScript typechecking
npm run typecheck

# 5. Build production extension output into dist/
npm run build

# 6. Run Playwright E2E test suite against dist/
npm run test:e2e
```

---

## Technology Stack

- **UI Framework:** React 18 (`react`, `react-dom`)
- **Language:** TypeScript 5.7 (strict typechecking via `tsc --noEmit`)
- **Bundler:** Vite 6 (custom two-stage IIFE build in `scripts/build.mjs` for `content.js` and `background.js`)
- **Extension Platform:** Manifest V3 + cross-browser WebExtension API accessor (`browser ?? chrome`)
- **UI Isolation:** Native Web Component Shadow DOM (`#web-lego-root`)
- **Animations & Primitives:** `motion` (`motion/react`), `@radix-ui/react-slider`
- **Icons & Typography:** Custom SVG toolbar logos, `lucide-react`, self-hosted `geist` (`Geist`, `Geist Mono`, `Geist Pixel`)
- **Layout Swapping:** `swapy` (guarded at bundle time via `safeSwapyPlugin` for arbitrary live DOMs and Web Components)
- **Automated Testing:** Playwright (`tests/run-e2e.mjs` across local HTML fixture apps)

---

## Architecture Overview

```text
web-lego/
├── public/
│   ├── manifest.json                 # Manifest V3 config, permissions, icons & Alt+Shift+L command
│   └── icons/                        # Extension icons (16x16, 48x48, 128x128 PNG)
├── scripts/
│   └── build.mjs                     # Vite IIFE bundler + Swapy safety transform + dist/ output
├── src/
│   ├── background/
│   │   └── background.ts             # MV3 background service worker: toggles & lazy-injects content.js
│   ├── shared/
│   │   ├── browserApi.ts             # Cross-browser WebExtension API wrapper (browser ?? chrome)
│   │   ├── constants.ts              # Creator profile & metadata constants
│   │   └── types.ts                  # Edit snapshots, fingerprints, CSS overrides & message contracts
│   └── content/
│       ├── index.tsx                 # Content entry: restores saved edits on load & mounts Shadow DOM
│       ├── WebLegoApp.tsx            # Main controller: active tool state, event guards, panels & shortcuts
│       ├── targeting.ts              # Deterministic hit-testing & 4-way Element Navigator traversal
│       ├── identifier.ts             # Element eligibility checks & multi-strategy DOM fingerprints
│       ├── editor.ts                 # Reversible CSS override engine, unclipped portal Move & Reset
│       ├── swap.ts                   # Two-phase Swapy sibling swap orchestrator & order persistence
│       ├── cssInspector.ts           # Computed CSS extraction, categories, pseudo-elements & validation
│       ├── history.ts                # Undo/Redo snapshot stack with continuous-edit coalescing
│       ├── storage.ts                # Per-URL browser storage persistence (storage.local)
│       ├── themes.ts                 # Scoped page theme preset stylesheet injection
│       ├── styles.css                # Pure obsidian-black isolated Shadow DOM stylesheet
│       └── components/
│           ├── Toolbar.tsx           # Draggable floating dock toolbar with hover-reveal Move ear
│           ├── ToolbarIcons.tsx      # Custom SVG tool icons shared by Toolbar and Help Panel
│           ├── Overlays.tsx          # Selection outline, hover badge, navigator arrows & resize handles
│           ├── StyleEditor.tsx       # Visual color, typography, spacing & border editor
│           ├── CssInspector.tsx      # Live CSS computed/experiments playground panel
│           ├── SettingsPanel.tsx     # Page status, hidden element restore, themes & full reset
│           ├── HelpPanel.tsx         # Collapsible tool guides, Swap Phase 1/2 guide & creator footer
│           ├── ColorPicker.tsx       # Custom dark HSV color picker popover
│           ├── DarkSelect.tsx        # Animated dark dropdown inside Shadow DOM
│           ├── RangeSlider.tsx       # Radix UI dark slider for Opacity
│           └── MacGenieDock.tsx      # Dock entrance/exit motion wrapper
├── docs/
│   ├── assets/                       # Real product screenshots
│   ├── DEMO_SCRIPT.md                # 90-second demo recording script & storyboard
│   ├── RELEASE_CHECKLIST.md          # Packaging, Microsoft Edge testing & GitHub release guide
│   └── HACKATHON_SUBMISSION.md       # Silicon Valley Buildathon submission draft
└── tests/
    ├── fixtures/                     # Local article, e-commerce, and dashboard test pages
    └── run-e2e.mjs                   # 58-check automated Playwright end-to-end verification suite
```

---

## Testing & Verification

1. **Production Build (`npm run build`)**
   - Typechecks (`tsc --noEmit`) with zero errors and outputs `dist/content.js`, `dist/background.js`, `dist/manifest.json`, and `dist/icons/`.
2. **Automated End-to-End Suite (`npm run test:e2e`)**
   - Executed in Playwright Chromium with the built extension loaded across three multi-layout fixtures (`article.html`, `ecommerce.html`, `dashboard.html`).
   - Result: **58/58 checks passed**, `0` console errors, `0` page errors (covering Select/Move/Resize separation, unclipped portal Move, Hide/Restore, Style Editor, all 6 Global Theme Presets, CSS Inspector computed/experiments/validation, Two-Phase Swap + Element Navigator + reselection, Undo/Redo, Save/Reload persistence, Reset, and Help Panel).
3. **Extracted Production Package Verification (`web-lego-v1.0.0.zip`)**
   - Extracted `web-lego-v1.0.0.zip` into a clean directory (`manifest.json` at package root) and verified service worker startup, Select/Move, Resize, Style Editor, CSS Inspector, Help Panel, Two-Phase Swap, and Save/Reload persistence with zero errors.
4. **Known Compatibility Note**
   - Automated Playwright tests ran using Playwright's Chromium runner; Microsoft Edge distribution uses the identical Manifest V3 architecture and the `src/shared/browserApi.ts` cross-browser accessor. Browser security boundaries block content scripts on browser-internal pages (`edge://`, `chrome://`, extension stores), cross-origin `<iframe>` internals, and `<canvas>` surfaces.

---

## Permissions & Privacy

Web Lego follows strict minimal-permission and local-first privacy principles:

| Permission | Purpose |
|---|---|
| `storage` | Saves your webpage customizations locally in **browser storage** (`storage.local`), keyed per normalized page URL (`weblego_page:<origin><path><search>`). |
| `activeTab` | Lets the **browser toolbar** icon or `Alt+Shift+L` shortcut activate Web Lego on your currently active tab. |
| `scripting` | Dynamically injects `content.js` when clicking the extension icon on a tab that was already open prior to installation or reload. |
| Content Script (`<all_urls>`) | Automatically restores saved visual customizations and swaps on webpages you have previously edited. |

- **Zero External Network Calls:** Web Lego does **not** load remote scripts, contact external APIs, collect analytics, or send any browsing/editing data off your device. All fonts, styles, and scripts are bundled locally inside `dist/`.

---

## Credits & Acknowledgements

Web Lego builds upon open-source tools and libraries:

- **[React](https://react.dev/)** (`react`, `react-dom`) — MIT License
- **[Swapy](https://swapy.tahazsh.com/)** (`swapy`) — GPL-3.0 License
- **[Motion](https://motion.dev/)** (`motion`) — MIT License
- **[Radix Primitives](https://www.radix-ui.com/)** (`@radix-ui/react-slider`) — MIT License
- **[Lucide](https://lucide.dev/)** (`lucide-react`) — ISC License
- **[Geist Font](https://vercel.com/font)** (`geist` — Geist Sans, Geist Mono, Geist Pixel) — OFL-1.1 License
- **[Vite](https://vite.dev/)**, **[TypeScript](https://www.typescriptlang.org/)**, and **[Playwright](https://playwright.dev/)** — Build tooling and end-to-end verification

---

## About the Creator

Created with love by **Bhushan Baskar**  
Website: [https://bhushan.engineer/](https://bhushan.engineer/)

*"Web Lego is built to give everyone the freedom to reshape the web, one element at a time."*
