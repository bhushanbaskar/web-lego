# Web Lego — 90-Second Demo Recording Script & Storyboard

> **Recording Status:** `RECORDED & VERIFIED` — [`docs/assets/web-lego-demo.mp4`](assets/web-lego-demo.mp4) (`1920 × 1080`, `30 FPS`, `00:01:25.07`, H.264 `.mp4` with frame-synced Neural AI narration and live obsidian step annotations).

---

## Recording Environment & Specs

- **Resolution:** `1920 × 1080`
- **Frame Rate:** `30 FPS`
- **Output Format:** `.mp4` (H.264, AAC audio)
- **Browser Setup:** Clean Microsoft Edge profile (`edge://extensions` with **Web Lego** installed from extracted `web-lego-v1.0.0.zip` and pinned to the browser toolbar)
- **Zoom:** `100%` (or `90%` if needed so full side-by-side panels stay crisp)
- **Recorder:** OBS Studio (single browser window capture, Do Not Disturb / system notifications turned OFF, clean bookmark bar)
- **Suggested Demo Pages:**
  - `tests/fixtures/article.html` (rich typography, nested cards, overflow clip test box, sidebar widget)
  - `tests/fixtures/ecommerce.html` (sibling product cards grid — ideal for Two-Phase Swap showcase)

---

## Scene-by-Scene Timeline (~90 Seconds)

### Scene 1 (`0:00 – 0:08`) — Hook
- **On Screen:** Open `article.html` in its clean, unedited state. Wait 2 seconds, then click the **Web Lego** browser extension icon in the browser toolbar to launch the obsidian-black floating dock at the bottom center.
- **Narration:**  
  *"What if you could customize any webpage visually, without touching its source code?"*

### Scene 2 (`0:08 – 0:20`) — Select & Move
- **On Screen:**
  1. Click **Select (`1`)** and hover/click an inner element inside `#feature-card` to show live hover highlighting and the 4-way Element Navigator (`↑ ↓ ← →`). Press `↑` once to step cleanly up to `#feature-card`.
  2. Switch to **Move (`2`)** and smoothly drag the blue `#movable-clip-box` / card across the page (including escaping its dashed container cleanly).
- **Narration:**  
  *"Web Lego turns every webpage into a live canvas. Pick exact elements with the 4-way DOM navigator and move blocks freely — even out of clipped containers."*

### Scene 3 (`0:20 – 0:30`) — Resize & Hide / Restore
- **On Screen:**
  1. Activate **Resize (`3`)**, click a card, drag its right/corner handle smoothly while the live pixel dimension badge updates.
  2. Switch to **Hide (`H`)** and click the right-hand `"Sponsored Picks"` sidebar widget so it vanishes cleanly from layout.
  3. Open **Settings**, click **Restore** once (or note it sits safely inside Hidden Elements).
- **Narration:**  
  *"Resize containers with precision handles, or hide distracting widgets without breaking the page — and restore them anytime from Settings."*

### Scene 4 (`0:30 – 0:42`) — Visual Style Editor & CSS Inspector
- **On Screen:**
  1. Activate **Style (`S`)**, select `#feature-card`, change Background to dark `#111827`, Text to `#f8fafc`, and increase Border Radius to `16px`.
  2. Optionally toggle **CSS Inspector (`I`)** for 2 seconds to flash live computed styles / Experiments tab.
- **Narration:**  
  *"Restyle typography, colors, spacing, borders, and live CSS experiments in real time inside an isolated Shadow DOM interface."*

### Scene 5 (`0:42 – 1:07`) — Highlight: Two-Phase Swap Tool
- **On Screen:** Switch to `ecommerce.html` (three sibling product cards: Minimal Desk Lamp, Mechanical Keypad, Studio Monitor Stand).
  1. Open Web Lego and activate **Swap (`W`)**.
  2. Click inside the first card (select an inner title on purpose), pause, then press **`↑` Up** in the Element Navigator to select the whole `#product-1` card cleanly.
  3. Point cursor briefly over **`Done — Confirm Element`** and click it — show all arrows disappearing and sibling cards `#product-2` & `#product-3` highlighting in emerald green as ready swap targets.
  4. Click `#product-2` to swap cards smoothly (`#product-1` stays locked!).
  5. Immediately click `#product-3` with the same locked source (`[2] [3] [1*]`) — no Phase 1 restart needed.
- **Narration:**  
  *"Our Two-Phase Swap Tool gives you total control over layout reordering. First, refine the exact element using DOM arrow navigation and click 'Done — Confirm Element'. Only then do eligible siblings light up as targets — letting you swap your locked source across sibling cards again and again without losing context."*

### Scene 6 (`1:07 – 1:18`) — Undo, Redo, Save & Refresh Persistence
- **On Screen:** Click **Undo** once (cards animate back), **Redo** once (swap re-applies), then click **Save** (amber unsaved dot turns green / toast confirms `"Saved page"`). Hit **Refresh (`F5`)** and show the customized card order stays persisted immediately!
- **Narration:**  
  *"Every action supports Undo and Redo, and saving stores your layout locally in browser storage so changes survive every refresh."*

### Scene 7 (`1:18 – 1:25`) — Help Panel
- **On Screen:** Click the **Help (`?`)** icon on the toolbar to smoothly open the Help & User Guide panel, scroll briefly through Getting Started + the Two-Phase Swap diagram, then close it.
- **Narration:**  
  *"First-time users get an interactive in-app guide covering every tool and the two-phase swap workflow."*

### Scene 8 (`1:25 – 1:30`) — Closing
- **On Screen:** Return cleanly to the styled, customized article/shop page with only the floating toolbar visible.
- **Narration:**  
  *"Web Lego. The internet is your canvas. Build the web your way."*

---

## Pre-Recording & Scene Capture Checklist

- [ ] Close extra tabs, bookmarks bar, and system notifications
- [ ] Verify Web Lego `v1.0.0` is freshly loaded from `web-lego-v1.0.0.zip` in a clean browser profile
- [ ] Clear any previous saved test state via **Settings -> Reset Page** before recording
- [ ] Confirm microphone levels & quiet room audio check (5-second test clip)
- [ ] Record Scenes 1–8 smoothly at `1920 × 1080`, `30 FPS`
- [ ] Verify crisp click pacing on `Done — Confirm Element` and post-refresh persistence
- [ ] Export `.mp4`, watch end-to-end with audio, upload, and update link in `README.md` & hackathon submission
