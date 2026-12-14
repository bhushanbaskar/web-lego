# Web Lego v1.0.0 — Release & Distribution Checklist

## 1. Release Summary

- **Tag:** `v1.0.0`
- **Title:** `Web Lego v1.0.0 — Initial Release`
- **Package Artifact:** `web-lego-v1.0.0.zip` (`manifest.json` at archive root)
- **Built Contents Included in ZIP:**
  - `manifest.json` (Manifest V3)
  - `background.js`
  - `content.js`
  - `icons/icon16.png` (`16×16`)
  - `icons/icon48.png` (`48×48`)
  - `icons/icon128.png` (`128×128`)

---

## 2. Production Build & Automated Quality Checks

- [x] TypeScript check clean (`npm run typecheck` -> `tsc --noEmit` exits `0`)
- [x] Production bundle generated (`npm run build` -> `dist/content.js` `782.77 kB`, `dist/background.js` `0.55 kB`)
- [x] Full automated E2E suite passed (`npm run test:e2e` -> **58/58 checks passed**, `0` console/page errors)
- [x] `web-lego-v1.0.0.zip` excludes `node_modules/`, `src/`, `.env*`, and `*.log`
- [x] Extracted ZIP cleanly to clean folder and verified service worker, Select, Move, Resize, Style Editor, CSS Inspector, Help Panel, Two-Phase Swap, and Save/Reload persistence with `0` console/page errors
- [x] Zero hardcoded external API calls, zero remote executable code, fonts bundled inline (`Geist`, `Geist Mono`, `Geist Pixel`)
- [x] Cross-browser WebExtension accessor (`src/shared/browserApi.ts`) in place across `background.ts`, `storage.ts`, and `index.tsx`

---

## 3. Manual Verification & Publishing Steps Required

Because local sandbox security blocks automated launching of the installed `msedge.exe` binary (`TransactNamedPipe` AppContainer restriction), and GitHub / Microsoft Edge Add-ons Partner Center accounts require your interactive authentication:

### A. Manual Microsoft Edge Unpacked Smoke Test
1. Extract `web-lego-v1.0.0.zip` into a clean folder.
2. Open Microsoft Edge -> `edge://extensions` -> enable **Developer mode**.
3. Click **Load unpacked** -> select the extracted folder -> confirm **Web Lego v1.0.0** appears with no manifest/error warnings.
4. Pin **Web Lego** to the browser toolbar, click its icon on a live webpage, and confirm Select, Move, Resize, Style, Swap Phase 1 -> `Done — Confirm Element` -> Phase 2 swap, Save + refresh, and Help Panel work as expected.

### B. GitHub Repository & Release (`v1.0.0`)
1. Commit finalized documentation, `docs/assets/*`, and verified code changes (`web-lego-v1.0.0.zip` stays untracked via `.gitignore`, ready to attach as a Release asset).
2. Push to `origin main`.
3. Set repository description and topics on GitHub (`browser-extension`, `web-development`, `react`, `typescript`, `vite`, `manifest-v3`, `dom-manipulation`, `visual-editor`, `web-customization`).
4. Create GitHub Release:
   - Tag: `v1.0.0`
   - Title: `Web Lego v1.0.0 — Initial Release`
   - Upload `web-lego-v1.0.0.zip` as binary asset.

### C. Microsoft Edge Add-ons Submission (Optional Store Listing)
1. Register/sign in at Microsoft Partner Center (Edge Add-ons).
2. Prepare store assets if publishing publicly (Microsoft Edge Add-ons store listing requires a `300×300` store logo PNG in addition to the manifest icons, plus store screenshots from `docs/assets/` and a public Privacy Policy statement noting `storage.local` stays strictly on-device).
3. Upload `web-lego-v1.0.0.zip` directly (package passes Manifest V3 asset checks with `16×16`, `48×48`, and `128×128` icons and minimal `storage`, `activeTab`, `scripting` permissions).

---

## 4. Suggested GitHub Release Notes (`v1.0.0`)

```markdown
## Web Lego v1.0.0 — Initial Release

**The internet is your canvas. Build the web your way.**

Web Lego is a Manifest V3 browser extension that turns any existing webpage into an editable visual canvas — letting you select, move, resize, hide, restyle, inspect CSS, and reorder sibling layout blocks directly in the browser without modifying website source code.

### Highlights

- **Floating Obsidian Dock Toolbar (`Alt+Shift+L`):** Isolated inside a Shadow DOM container so host CSS never interferes with editing controls.
- **Select & 4-Way Element Navigator (`1`):** Precise DOM hit-testing paired with `↑` Parent, `↓` Child, `←` Previous Sibling, and `→` Next Sibling navigation.
- **Unclipped Move & 8-Point Resize (`2`, `3`):** Reposition blocks cleanly across `overflow: hidden` containers and resize interactively with live pixel badges.
- **Hide & Restore (`H`):** Non-destructive layout hiding with per-item and bulk restoration in Settings.
- **Visual Style Editor & CSS Inspector (`S`, `I`):** Edit colors, typography, spacing, borders, shadows, global theme presets, and live CSS experiments (`CSS.supports()` validated) with pseudo-element support (`::before`, `::after`).
- **Two-Phase Swap Tool (`W`):** Select and refine your target element, click **`Done — Confirm Element`**, then swap across eligible sibling cards repeatedly with smooth Swapy animations while preserving original DOM identities and event listeners.
- **Undo/Redo & Local Persistence:** Snapshot edit history (`Ctrl+Z` / `Ctrl+Y`) and per-URL `storage.local` persistence across page reloads — with zero external servers or telemetry.

### Installation (Unpacked Package)

1. Download **`web-lego-v1.0.0.zip`** below and extract it.
2. Open **`edge://extensions`** in Microsoft Edge and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin **Web Lego** to your browser toolbar and click it on any webpage to start editing.
```
