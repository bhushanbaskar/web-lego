# Web Lego

**The internet is your canvas. Build the web your way.**

Web Lego is a Chrome Manifest V3 extension that lets you visually select, move, resize, hide, restore, and restyle elements on live webpages, persist your customizations per page across refreshes, and reset back to the original page at any time.

---

## Features

- **Floating Shadow DOM Toolbar**: Compact, draggable dark-charcoal pill toolbar isolated from host webpage styles, with monochrome Lucide icons, active tool indicators, tooltips, and keyboard shortcuts.
- **Smart Element Selection**: Hover highlight with tag/dimension badge, click-to-select outline, `↑ Parent` step-up button for nested containers, outside-click deselection, and filtering for non-visual/extension elements.
- **Layout Editing**:
  - **Move**: Drag selected elements smoothly using reversible CSS `translate` positioning without mutating document structure.
  - **Resize**: 8-point resize handles with minimum dimension clamping (`20px × 20px`) and live size readouts.
  - **Hide & Restore**: Non-destructive hiding (`display: none`) that preserves DOM nodes, with individual and bulk restore in Settings.
- **Visual Style Editor**: Contextual, draggable editor for Colors (text, background, border), Typography (font size, weight, alignment), Shape (border radius, border width, border style), and Appearance (opacity, box shadow presets, padding, margin), plus individual Style/Element reset.
- **Persistence & Reset**: Saves structured per-URL edit records and theme presets to `chrome.storage.local` using multi-strategy element fingerprints (`#id`, `data-testid`/`aria-label`, structural paths, and fuzzy text/class fallback). Automatically restores customizations on page load/refresh and supports full page reset.
- **Undo / Redo**: Snapshot-based edit history (`Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z`) with coalescing for continuous slider/color edits.
- **Global Theme Presets**: One-click page themes (`Minimal Light`, `Minimal Dark`, `High Contrast`, `Soft Neutral`, `Vibrant`, `Retro`, or `Original`).

---

## Architecture Overview

```
src/
├── background/
│   └── background.ts          # MV3 service worker handling toolbar toggle & dynamic injection
├── shared/
│   └── types.ts               # Shared TypeScript interfaces for edits, fingerprints & messages
└── content/
    ├── index.tsx              # Content script entry, auto-restore on load & Shadow DOM mount
    ├── WebLegoApp.tsx         # Core state machine, pointer/drag/resize/keyboard orchestration
    ├── identifier.ts          # Element eligibility, parent navigation, fingerprints & fallback matching
    ├── editor.ts              # Reversible baseline capture & CSS override application engine
    ├── storage.ts             # chrome.storage.local persistence scoped by normalized URL
    ├── history.ts             # Snapshot-based Undo/Redo stack with edit coalescing
    ├── themes.ts              # Scoped global theme preset stylesheet manager
    ├── styles.css             # Shadow DOM isolated UI stylesheet
    └── components/
        ├── Toolbar.tsx        # Draggable floating pill toolbar with tooltips
        ├── Overlays.tsx       # Hover box, selection outline, parent button & 8 resize handles
        ├── StyleEditor.tsx    # Contextual visual style editor panel
        └── SettingsPanel.tsx  # Hidden elements manager, theme presets & page reset controls
```

---

## Build & Installation (Chrome Developer Mode)

### Prerequisites
- Node.js 18+ and npm

### 1. Install Dependencies & Build
```bash
npm install
npm run build
```
This compiles TypeScript (`tsc --noEmit`) and bundles the self-contained extension into `dist/` (containing `manifest.json`, `background.js`, `content.js`, and `icons/`).

### 2. Load in Google Chrome
1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select the generated `dist/` folder inside this project (`<workspace>/dist`).
5. Pin **Web Lego** from the Chrome Extensions menu and click its icon (or press `Alt+Shift+L`) on any webpage to open the floating toolbar.

---

## Keyboard Shortcuts (while toolbar is active)

- `1` — Select tool
- `2` — Move tool
- `3` — Resize tool
- `H` — Hide selected element
- `S` — Toggle Visual Style Editor
- `Ctrl+Z` / `Cmd+Z` — Undo
- `Ctrl+Y` / `Ctrl+Shift+Z` / `Cmd+Shift+Z` — Redo
- `Esc` — Close open panel -> Deselect element -> Close Web Lego

---

## Automated Browser Verification

Run the Playwright end-to-end extension suite against the built `dist/` package across 3 fixture page architectures (`article.html`, `ecommerce.html`, `dashboard.html`):

```bash
npm run test:e2e
```

---

## Known Limitations

- **Visual Positioning Strategy**: Moving elements applies reversible CSS `translate` overrides rather than physically reordering nodes in the host DOM tree. This preserves host event handlers and prevents breaking complex CSS/JS layouts, though siblings do not reflow around moved items.
- **Browser Security Boundaries**: Restricted Chrome pages (`chrome://*`, Chrome Web Store), cross-origin `<iframe>` internals, and closed Shadow DOM trees cannot be inspected or edited by content scripts.
- **Canvas / WebGL**: Elements rendered purely onto `<canvas>` surfaces cannot be selected as individual DOM blocks.
- **Highly Dynamic SPAs**: If a site completely replaces DOM structure with different tags, classes, and text after refresh, unmatched saved entries are skipped gracefully and reported in Settings rather than breaking restoration of other elements.
