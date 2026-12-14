import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const fixturesDir = path.join(__dirname, 'fixtures');

function startFixtureServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const fileName = urlPath === '/' ? 'article.html' : urlPath.replace(/^\//, '');
      const filePath = path.join(fixturesDir, fileName);
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const contentType = fileName.endsWith('.webm')
        ? 'video/webm'
        : 'text/html; charset=utf-8';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function activateWebLego(sw, pageUrl) {
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      await sw.evaluate(async (targetUrl) => {
        const tabs = await chrome.tabs.query({});
        const tab = tabs.find((t) => t.url && t.url.startsWith(targetUrl)) || tabs[0];
        if (!tab || tab.id === undefined) {
          throw new Error('Could not find target tab for ' + targetUrl);
        }
        await chrome.tabs.sendMessage(tab.id, { type: 'WEB_LEGO_TOGGLE' });
      }, pageUrl);
      return;
    } catch (err) {
      if (attempt === 9) throw err;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
}

const results = [];
function record(name, passed, detail = '') {
  results.push({ name, passed, detail });
  const tag = passed ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function main() {
  if (!fs.existsSync(path.join(distDir, 'manifest.json'))) {
    throw new Error('dist/manifest.json missing. Run npm run build first.');
  }

  const { server, port } = await startFixtureServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-lego-pw-'));
  const consoleErrors = [];
  const pageErrors = [];

  let context;
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chromium',
      headless: true,
      viewport: { width: 1280, height: 900 },
      args: [
        `--disable-extensions-except=${distDir}`,
        `--load-extension=${distDir}`,
      ],
    });

    let sw = context.serviceWorkers()[0];
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 10000 });
    }
    record('Extension loads & service worker starts', Boolean(sw), sw.url());

    const page = context.pages()[0] || (await context.newPage());
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // =========================================================================
    // TEST SUITE 1: Article Page — Bug Fixes & Complete MVP End-to-End Flow
    // =========================================================================
    const articleUrl = `${baseUrl}/article.html`;
    await page.goto(articleUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);

    // ISSUE 2 CHECK 1: Open Web Lego and confirm NO editing tool is active
    await activateWebLego(sw, articleUrl);
    const toolbar = page.locator('[data-testid="wl-toolbar"]');
    await toolbar.waitFor({ state: 'visible', timeout: 5000 });

    const activeCountOnOpen = await page
      .locator('#web-lego-root .wl-tool-btn.active')
      .count();
    assert.equal(activeCountOnOpen, 0, 'Expected 0 active tools when toolbar opens');

    // Confirm hovering webpage does NOT highlight while activeTool === null
    const card = page.locator('#feature-card');
    const cardBoxInitial = await card.boundingBox();
    assert(cardBoxInitial);
    await page.mouse.move(cardBoxInitial.x + 15, cardBoxInitial.y + 15);
    await page.waitForTimeout(100);
    assert.equal(await page.locator('[data-testid="wl-hover-box"]').count(), 0);
    record('Initial state has no active editing tool and leaves page normal', true);

    // ISSUE 2 CHECK 2: Activate and deactivate EVERY tool by clicking twice
    for (const toolId of ['select', 'move', 'resize', 'swap', 'hide', 'style', 'inspector']) {
      const btn = page.locator(`[data-testid="wl-btn-${toolId}"]`);
      await btn.click();
      assert.equal(await btn.getAttribute('aria-pressed'), 'true', `${toolId} should activate`);
      assert.equal(
        await page.locator('#web-lego-root .wl-tool-btn.active').count(),
        1,
        'Only one tool active'
      );
      await btn.click();
      assert.equal(await btn.getAttribute('aria-pressed'), 'false', `${toolId} should deactivate`);
      assert.equal(
        await page.locator('#web-lego-root .wl-tool-btn.active').count(),
        0,
        'Zero tools active after toggle off'
      );
    }
    record('Every tool (select, move, resize, swap, hide, style, inspector) toggles on/off cleanly', true);

    // Switching directly between tools & Keyboard Shortcut Active-State synchronization
    await page.locator('[data-testid="wl-btn-select"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-select"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-testid="wl-btn-move"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-select"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-testid="wl-btn-move"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-testid="wl-btn-resize"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-move"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-testid="wl-btn-resize"]').getAttribute('aria-pressed'), 'true');

    // Keyboard shortcut switching after mouse click must NEVER highlight two buttons
    for (const [key, expectedId] of [
      ['2', 'move'],
      ['3', 'resize'],
      ['w', 'swap'],
      ['h', 'hide'],
      ['s', 'style'],
      ['i', 'inspector'],
      ['1', 'select'],
    ]) {
      await page.keyboard.press(key);
      const activeIds = await page
        .locator('#web-lego-root .wl-tool-btn.active')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));
      assert.deepEqual(activeIds, [`wl-btn-${expectedId}`], `Shortcut "${key}" should highlight only ${expectedId}`);
      const focusedCount = await page
        .locator('#web-lego-root .wl-tool-btn:focus')
        .count();
      assert.equal(focusedCount, 0, 'No previous tool button should retain focus ring after shortcut');
    }
    await page.locator('[data-testid="wl-btn-select"]').click(); // toggle off
    record('Switching directly between tools (mouse & keyboard) highlights only active tool', true);

    // Verify hover-reveal Move Toolbar ear from behind Close (X), distinguished dark bg, size & Inter Variable font
    const earLocator = page.locator('[data-testid="wl-toolbar-grip"]');
    const earHiddenInitially = await earLocator.evaluate((el) => !el.classList.contains('revealed'));
    assert.equal(earHiddenInitially, true, 'Move Toolbar ear should stay tucked behind Close until hovered');

    await page.locator('[data-testid="wl-btn-close"]').hover();
    await page.waitForTimeout(240);
    const earRevealed = await earLocator.evaluate((el) => ({
      revealed: el.classList.contains('revealed'),
      bg: getComputedStyle(el).backgroundColor,
    }));
    assert.equal(earRevealed.revealed, true, 'Hovering Settings/Close should reveal Move Toolbar ear');
    assert.equal(earRevealed.bg, 'rgb(5, 5, 5)', 'Move ear should have distinguished true-black background');

    const closeBox = await page.locator('[data-testid="wl-btn-close"]').boundingBox();
    const utilGripBox = await earLocator.boundingBox();
    const barSize = await toolbar.boundingBox();
    assert(utilGripBox && closeBox && barSize);
    assert(utilGripBox.x + utilGripBox.width > closeBox.x + closeBox.width, 'Move Toolbar ear must emerge from behind the right Close side');
    assert(barSize.height >= 46, `Expected slightly larger toolbar height >= 46px, got ${barSize.height}`);

    // Verify macOS Dock hover uplift transform on hovered tool button
    await page.locator('[data-testid="wl-btn-select"]').hover();
    await page.waitForTimeout(220);
    const visualTransform = await page
      .locator('[data-testid="wl-btn-select"] .wl-tool-visual')
      .evaluate((el) => getComputedStyle(el).transform);
    assert.notEqual(visualTransform, 'none', 'Hovered tool should smoothly uplift via transform');

    const fontInfo = await toolbar.evaluate(async (el) => {
      await document.fonts.ready;
      const loadedFamilies = Array.from(document.fonts)
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family);
      return {
        fontFamily: getComputedStyle(el).fontFamily,
        loadedFamilies,
      };
    });
    assert(fontInfo.fontFamily.includes('Geist'), `Expected Geist Sans, got ${fontInfo.fontFamily}`);
    assert(fontInfo.loadedFamilies.some((f) => f.replace(/['"]/g, '') === 'Geist'), `Geist Sans should be loaded: ${JSON.stringify(fontInfo)}`);
    assert(fontInfo.loadedFamilies.some((f) => f.includes('Geist Mono')), `Geist Mono should be loaded: ${JSON.stringify(fontInfo)}`);
    assert(fontInfo.loadedFamilies.some((f) => f.includes('Geist Pixel')), `Geist Pixel should be loaded: ${JSON.stringify(fontInfo)}`);

    const toolbarMetrics = await toolbar.evaluate((el) => {
      const iconSvg = el.querySelector('[data-testid="wl-btn-select"] svg');
      return {
        radius: getComputedStyle(el).borderRadius,
        iconW: iconSvg ? parseFloat(iconSvg.getAttribute('width') || '0') : 0,
      };
    });
    assert.equal(toolbarMetrics.radius, '14px', 'Toolbar should have reduced sleek 14px border radius');
    assert(toolbarMetrics.iconW >= 20, `Expected larger toolbar icons >= 20px, got ${toolbarMetrics.iconW}`);
    record('Hover-reveal Move ear, macOS uplift animation, dimensions & Geist Font System verified', true);

    // Verify Shadow DOM CSS isolation against aggressive host button CSS
    const selectBtnBg = await page.locator('[data-testid="wl-btn-select"]').evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return { bg: cs.backgroundColor, radius: cs.borderRadius };
    });
    assert.notEqual(selectBtnBg.bg, 'rgb(220, 38, 38)');
    assert.notEqual(selectBtnBg.radius, '0px');
    record('Shadow DOM isolates toolbar from host CSS', true);

    // Toolbar dragging via hover-revealed Move Toolbar ear
    const barBefore = await toolbar.boundingBox();
    await page.locator('[data-testid="wl-btn-close"]').hover();
    await page.waitForTimeout(220);
    const gripBox = await earLocator.boundingBox();
    assert(barBefore && gripBox);
    await page.mouse.move(gripBox.x + gripBox.width - 8, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + 120, gripBox.y - 80, { steps: 6 });
    await page.mouse.up();
    const barAfter = await toolbar.boundingBox();
    assert(barAfter && Math.abs(barAfter.x - barBefore.x) > 60);
    record('Toolbar drag-to-reposition works', true);

    // Activate Select tool for hover, selection, and interception tests
    await page.locator('[data-testid="wl-btn-select"]').click();

    // Hover highlights element when Select tool is active
    await page.mouse.move(cardBoxInitial.x + 15, cardBoxInitial.y + 15);
    await page.locator('[data-testid="wl-hover-box"]').waitFor({ state: 'visible' });
    record('Hover highlights webpage element when tool active', true);

    // ISSUE 5 CHECKS: Links, videos, buttons, and checkboxes do NOT activate during selection
    await page.locator('#nav-shop').click();
    assert.equal(page.url(), articleUrl, 'Link must not navigate during selection');
    record('Clicking a link in selection mode selects without navigating', true);

    await page.locator('#sample-video').click();
    const videoPaused = await page.locator('#sample-video').evaluate((v) => v.paused);
    assert.equal(videoPaused, true, 'Video must remain paused when clicked in selection mode');
    record('Clicking a video in selection mode does not play it', true);

    await page.locator('#card-cta').click();
    const ctaClicks = await page.locator('#card-cta').evaluate((b) => b.dataset.clicks || '');
    assert.equal(ctaClicks, '', 'Button click handler must not fire in selection mode');

    await page.locator('#agree-checkbox').click();
    const checkedInEdit = await page.locator('#agree-checkbox').isChecked();
    assert.equal(checkedInEdit, false, 'Checkbox must not toggle in selection mode');
    record('Buttons and checkboxes do not trigger host handlers during selection', true);

    // Nested parent step-up selection via Element Navigator UP
    await page.locator('#nested-child').click();
    await page.locator('[data-testid="wl-select-box"]').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-nav-up"]').click();
    const selectBarText = await page.locator('.wl-select-bar').innerText();
    assert(selectBarText.includes('nested-parent'));
    record('Nested element & Parent step-up selection works', true);

    // ISSUE 1 CHECK: Move element (#clipped-box) outside overflow:hidden parent without clipping
    const flowSiblingBefore = await page.locator('#flow-sibling').boundingBox();
    const clippedBoxBefore = await page.locator('#clipped-box').boundingBox();
    const containerBox = await page.locator('#clipped-container').boundingBox();
    assert(flowSiblingBefore && clippedBoxBefore && containerBox);

    await page.locator('[data-testid="wl-btn-move"]').click();
    await page.mouse.move(clippedBoxBefore.x + 25, clippedBoxBefore.y + 20);
    await page.mouse.down();
    await page.mouse.move(clippedBoxBefore.x + 190, clippedBoxBefore.y + 160, { steps: 10 });
    await page.mouse.up();

    const clippedBoxAfter = await page.locator('#clipped-box').boundingBox();
    const flowSiblingAfter = await page.locator('#flow-sibling').boundingBox();
    assert(clippedBoxAfter && flowSiblingAfter);
    // Moved well outside container bottom & right
    assert(clippedBoxAfter.y > containerBox.y + containerBox.height, 'Moved box should sit outside overflow:hidden container');
    // Unclipped height preserved
    assert(Math.abs(clippedBoxAfter.height - clippedBoxBefore.height) <= 2, 'Box height must not be clipped');
    // Flow sibling preserved
    assert(Math.abs(flowSiblingAfter.y - flowSiblingBefore.y) <= 2, 'Document flow sibling position preserved');
    // Visually above surrounding content (#surrounding-banner has z-index: 10)
    const topHitId = await page.evaluate(({ cx, cy }) => {
      const hit = document.elementFromPoint(cx, cy);
      return hit ? hit.id : '';
    }, { cx: clippedBoxAfter.x + 40, cy: clippedBoxAfter.y + 20 });
    assert.equal(topHitId, 'clipped-box', `Expected clipped-box above surrounding content, got ${topHitId}`);
    record('Move outside overflow:hidden parent avoids clipping, stays above content & preserves flow', true);

    // SELECT vs RESIZE DISTINCT BEHAVIOR
    await page.locator('[data-testid="wl-btn-select"]').click();
    await page.locator('#feature-card').click({ position: { x: 10, y: 10 } });
    await page.locator('[data-testid="wl-select-box"]').waitFor({ state: 'visible' });

    // Select must NEVER display resize handles
    assert.equal(
      await page.locator('[data-testid^="wl-resize-"]').count(),
      0,
      'Select tool must not display resize handles'
    );

    // Dragging element body in Select mode must NOT move or resize it
    const cardBeforeSelectDrag = await card.boundingBox();
    assert(cardBeforeSelectDrag);
    await page.mouse.move(cardBeforeSelectDrag.x + 120, cardBeforeSelectDrag.y + 40);
    await page.mouse.down();
    await page.mouse.move(cardBeforeSelectDrag.x + 200, cardBeforeSelectDrag.y + 90, { steps: 6 });
    await page.mouse.up();
    const cardAfterSelectDrag = await card.boundingBox();
    assert.deepEqual(cardAfterSelectDrag, cardBeforeSelectDrag, 'Select tool drag must not move/resize');
    record('Select highlights/selects without resize handles or dragging movement', true);

    // Switch to Resize -> all 8 handles appear
    await page.locator('[data-testid="wl-btn-resize"]').click();
    for (const dir of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
      await page.locator(`[data-testid="wl-resize-${dir}"]`).waitFor({ state: 'visible' });
    }
    assert.equal(await page.locator('[data-testid^="wl-resize-"]').count(), 8);

    // Dragging element body in Resize mode must NOT move it
    const cardBeforeResizeBodyDrag = await card.boundingBox();
    assert(cardBeforeResizeBodyDrag);
    await page.mouse.move(cardBeforeResizeBodyDrag.x + 140, cardBeforeResizeBodyDrag.y + 45);
    await page.mouse.down();
    await page.mouse.move(cardBeforeResizeBodyDrag.x + 210, cardBeforeResizeBodyDrag.y + 95, { steps: 5 });
    await page.mouse.up();
    assert.deepEqual(await card.boundingBox(), cardBeforeResizeBodyDrag, 'Body drag in Resize mode must not move element');

    // Horizontal handle (e) changes width ONLY
    const eHandleBox = await page.locator('[data-testid="wl-resize-e"]').boundingBox();
    assert(eHandleBox);
    await page.mouse.move(eHandleBox.x + eHandleBox.width / 2, eHandleBox.y + eHandleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(eHandleBox.x + 40, eHandleBox.y + 20, { steps: 5 });
    await page.mouse.up();
    const afterHorizResize = await card.boundingBox();
    assert(afterHorizResize && afterHorizResize.width > cardBeforeResizeBodyDrag.width + 25);
    assert(Math.abs(afterHorizResize.height - cardBeforeResizeBodyDrag.height) <= 2, 'Horizontal handle should change width only');

    // Vertical handle (s) changes height ONLY
    const sHandleBox = await page.locator('[data-testid="wl-resize-s"]').boundingBox();
    assert(sHandleBox);
    await page.mouse.move(sHandleBox.x + sHandleBox.width / 2, sHandleBox.y + sHandleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(sHandleBox.x + 20, sHandleBox.y + 35, { steps: 5 });
    await page.mouse.up();
    const afterVertResize = await card.boundingBox();
    assert(afterVertResize && afterVertResize.height > afterHorizResize.height + 20);
    assert(Math.abs(afterVertResize.width - afterHorizResize.width) <= 2, 'Vertical handle should change height only');

    // Corner handle (se) changes BOTH width and height
    const seHandleBox = await page.locator('[data-testid="wl-resize-se"]').boundingBox();
    assert(seHandleBox);
    await page.mouse.move(seHandleBox.x + seHandleBox.width / 2, seHandleBox.y + seHandleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(seHandleBox.x + 30, seHandleBox.y + 25, { steps: 5 });
    await page.mouse.up();
    const afterCornerResize = await card.boundingBox();
    assert(afterCornerResize && afterCornerResize.width > afterVertResize.width + 15 && afterCornerResize.height > afterVertResize.height + 12);

    // Switching back to Select hides resize handles immediately
    await page.locator('[data-testid="wl-btn-select"]').click();
    assert.equal(await page.locator('[data-testid^="wl-resize-"]').count(), 0);
    await page.locator('[data-testid="wl-btn-resize"]').click();
    assert.equal(await page.locator('[data-testid^="wl-resize-"]').count(), 8);
    record('Resize displays 8 handles, supports H/V/corner directions, ignores body drag, and toggles cleanly', true);

    // STYLE EDITOR: Custom dark color picker, 5 editable numeric inputs, and smooth DarkSelect dropdowns
    await page.locator('[data-testid="wl-btn-style"]').click();
    await page.locator('[data-testid="wl-style-panel"]').waitFor({ state: 'visible' });

    const nativeColorInputs = await page
      .locator('[data-testid="wl-style-panel"] input[type="color"]')
      .count();
    assert.equal(nativeColorInputs, 0, 'Should not use browser-default input[type=color]');

    // Confirm only Opacity keeps a slider; the 5 numeric controls are direct numeric inputs
    assert.equal(await page.locator('[data-testid="wl-style-panel"] [role="slider"]').count(), 1);
    await page.locator('[data-testid="wl-slider-opacity"]').waitFor({ state: 'visible' });

    await page.locator('[data-testid="wl-style-bg-swatch"]').click();
    const popover = page.locator('[data-testid="wl-style-bg-popover"]');
    await popover.waitFor({ state: 'visible' });
    const popoverBg = await popover.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(popoverBg, 'rgb(18, 18, 18)', `Expected true obsidian dark popover, got ${popoverBg}`);

    const styleTypography = await page.locator('[data-testid="wl-style-panel"]').evaluate((el) => ({
      panelBg: getComputedStyle(el).backgroundColor,
      titleFont: getComputedStyle(el.querySelector('.wl-panel-title')).fontFamily,
      hexFont: getComputedStyle(el.querySelector('.wl-cp-hex-input')).fontFamily,
    }));
    assert.equal(styleTypography.panelBg, 'rgb(8, 8, 8)');
    assert(styleTypography.titleFont.includes('Geist Pixel'), `Expected Geist Pixel title, got ${styleTypography.titleFont}`);
    assert(styleTypography.hexFont.includes('Geist Mono'), `Expected Geist Mono hex input, got ${styleTypography.hexFont}`);

    await page.locator('[data-testid="wl-style-bg-preset-3b82f6"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(59, 130, 246)');
    // Click outside popover (on panel header) to verify outside-click dismissal
    await page.locator('[data-testid="wl-style-panel"] .wl-panel-header').click({ position: { x: 20, y: 12 } });
    await popover.waitFor({ state: 'hidden' });

    await page.locator('[data-testid="wl-style-bg"]').fill('#1e293b');
    await page.locator('[data-testid="wl-style-color"]').fill('#f8fafc');

    // Direct numeric inputs for Radius, Border Width, Padding, Margin
    await page.locator('[data-testid="wl-style-radius"]').fill('24');
    await page.locator('[data-testid="wl-style-border-width"]').fill('3');
    await page.locator('[data-testid="wl-style-padding"]').fill('22');
    await page.locator('[data-testid="wl-style-margin"]').fill('14');
    const numericStyles = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        radius: cs.borderRadius,
        borderWidth: cs.borderTopWidth,
        padding: cs.paddingTop,
        margin: cs.marginTop,
      };
    });
    assert.deepEqual(numericStyles, {
      radius: '24px',
      borderWidth: '3px',
      padding: '22px',
      margin: '14px',
    });

    // Smooth DarkSelect dropdowns (click + keyboard navigation + outside dismissal)
    const weightTrigger = page.locator('[data-testid="wl-style-font-weight"]');
    await weightTrigger.click();
    await page.locator('[data-testid="wl-style-font-weight-menu"]').waitFor({ state: 'visible' });
    const menuBg = await page
      .locator('[data-testid="wl-style-font-weight-menu"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(menuBg, 'rgb(18, 18, 18)');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.locator('[data-testid="wl-style-font-weight-menu"]').waitFor({ state: 'hidden' });

    await page.locator('[data-testid="wl-style-border-style"]').click();
    await page.locator('[data-testid="wl-style-border-style-option-dashed"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).borderStyle), 'dashed');

    await page.locator('[data-testid="wl-style-shadow"]').click();
    await page
      .locator('[data-testid="wl-style-shadow-menu"] button', { hasText: 'Elevated' })
      .click();
    assert.notEqual(await card.evaluate((el) => getComputedStyle(el).boxShadow), 'none');
    record('Numeric unit inputs, custom DarkSelect dropdowns & color picker work cleanly', true);

    // ISSUE 4 CHECK: Font size on parent card updates nested h2, p, span, button + Undo/Redo + Reset
    const readNestedSizes = () =>
      page.evaluate(() => ({
        h2: getComputedStyle(document.getElementById('card-heading')).fontSize,
        p: getComputedStyle(document.getElementById('card-copy')).fontSize,
        span: getComputedStyle(document.getElementById('card-badge')).fontSize,
        btn: getComputedStyle(document.getElementById('card-cta')).fontSize,
      }));

    const origSizes = await readNestedSizes();
    assert.deepEqual(origSizes, { h2: '24px', p: '14px', span: '12px', btn: '13px' });

    await page.locator('[data-testid="wl-style-font-size"]').fill('22');
    const updatedSizes = await readNestedSizes();
    assert.deepEqual(updatedSizes, { h2: '22px', p: '22px', span: '22px', btn: '22px' });
    record('Font size on parent updates nested headings, paragraphs, spans & buttons', true);

    // Undo & Redo for typography changes
    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.deepEqual(await readNestedSizes(), origSizes);
    await page.locator('[data-testid="wl-btn-redo"]').click();
    assert.deepEqual(await readNestedSizes(), updatedSizes);
    record('Undo and Redo restore and reapply nested typography', true);

    // Reset Style restores original nested typography, then re-apply 22px for persistence check
    await page.locator('[data-testid="wl-reset-style"]').click();
    assert.deepEqual(await readNestedSizes(), origSizes);
    record('Reset Style restores original nested font sizes', true);

    await page.locator('[data-testid="wl-style-bg"]').fill('#1e293b');
    await page.locator('[data-testid="wl-style-color"]').fill('#f8fafc');
    await page.locator('[data-testid="wl-style-font-size"]').fill('20');
    await page.locator('[data-testid="wl-style-radius"]').fill('24');

    // =========================================================================
    // HIDE / RESTORE REGRESSION SUITE (All 10 requirements)
    // =========================================================================
    // 1. Activate Hide tool & verify highlight on hover
    await page.locator('[data-testid="wl-btn-hide"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-hide"]').getAttribute('aria-pressed'), 'true');
    const introBoxBefore = await page.locator('#article-intro').boundingBox();
    const cardTopBeforeHide = (await card.boundingBox()).y;
    assert(introBoxBefore);
    await page.mouse.move(introBoxBefore.x + 12, introBoxBefore.y + 8);
    await page.locator('[data-testid="wl-hover-box"]').waitFor({ state: 'visible' });

    // 2-3. Click #article-intro to hide it -> disappears & layout space collapses
    await page.locator('#article-intro').click({ position: { x: 12, y: 8 } });
    assert.equal(
      await page.locator('#article-intro').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    const cardTopAfterHide = (await card.boundingBox()).y;
    assert(
      cardTopAfterHide < cardTopBeforeHide - 10,
      `Expected layout space removed (card y ${cardTopBeforeHide} -> ${cardTopAfterHide})`
    );

    // Hide a second element (#distraction-sidebar) directly in Hide mode
    await page.locator('#distraction-sidebar').click({ position: { x: 8, y: 8 } });
    assert.equal(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );

    // Also test Select + 'h' shortcut hide flow (#nested-parent)
    await page.locator('[data-testid="wl-btn-select"]').click();
    await page.locator('#nested-parent').click({ position: { x: 8, y: 8 } });
    await page.keyboard.press('h');
    assert.equal(
      await page.locator('#nested-parent').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    // Re-activate Hide tool for toolbar toggle test later
    await page.locator('[data-testid="wl-btn-hide"]').click();
    record('Hide tool activates, removes layout space, and supports hover+click & H shortcut', true);

    // 4-5. Open Settings -> verify 3 hidden items listed & individual restore works
    assert.equal(await page.locator('[data-testid="wl-hidden-count"]').innerText(), '3');
    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-settings-panel"]').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.wl-hidden-item').count(), 3);

    await page.locator('[data-testid="wl-restore-#article-intro"]').click();
    assert.notEqual(
      await page.locator('#article-intro').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    assert.equal(await page.locator('.wl-hidden-item').count(), 2);
    record('Hidden-elements list updates and individual restore works', true);

    // 6. Restore All brings back every hidden element
    await page.locator('[data-testid="wl-restore-all-hidden"]').click();
    assert.equal(await page.locator('.wl-hidden-item').count(), 0);
    assert.notEqual(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    assert.notEqual(
      await page.locator('#nested-parent').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    record('Restore All brings back every hidden element', true);

    // 7. Undo restores the hidden state before Restore All; Redo brings them back
    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.equal(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    await page.locator('[data-testid="wl-btn-redo"]').click();
    assert.notEqual(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    // Undo back to keep #distraction-sidebar hidden for Save & Refresh persistence test
    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.equal(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    record('Undo and Redo work with hide and restore', true);

    // Verify deactivating Hide tool restores normal page interactions
    await page.locator('[data-testid="wl-settings-close"]').click();
    // Toggle Hide off (currently activeTool === 'hide')
    await page.locator('[data-testid="wl-btn-hide"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-hide"]').getAttribute('aria-pressed'), 'false');
    await page.locator('#agree-checkbox').click();
    assert.equal(await page.locator('#agree-checkbox').isChecked(), true);
    await page.locator('#agree-checkbox').click();
    assert.equal(await page.locator('#agree-checkbox').isChecked(), false);
    record('Normal page interactions work when Hide tool is deactivated', true);

    // Save & reload persistence (including unclipped moved box + nested font size + hidden sidebar)
    await page.locator('[data-testid="wl-btn-save"]').click();
    await page.locator('[data-testid="wl-saved-dot"]').waitFor({ state: 'visible' });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(450);

    const reloadedSizes = await readNestedSizes();
    assert.deepEqual(reloadedSizes, { h2: '20px', p: '20px', span: '20px', btn: '20px' });
    const reloadedCardBg = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(reloadedCardBg, 'rgb(30, 41, 59)');
    const reloadedSidebar = await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display);
    assert.equal(reloadedSidebar, 'none');
    const reloadedClippedBox = await page.locator('#clipped-box').boundingBox();
    const reloadedContainer = await page.locator('#clipped-container').boundingBox();
    assert(reloadedClippedBox && reloadedContainer && reloadedClippedBox.y > reloadedContainer.y + reloadedContainer.height);
    record('Saved layout, unclipped move, nested typography & hidden state survive refresh', true);

    // Reset Page restores everything including returning promoted element to its parent
    await activateWebLego(sw, articleUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-reset-page"]').click();
    await page.waitForTimeout(200);

    assert.deepEqual(await readNestedSizes(), origSizes);
    assert.notEqual(
      await page.locator('#distraction-sidebar').evaluate((el) => getComputedStyle(el).display),
      'none'
    );
    const parentIdAfterReset = await page
      .locator('#clipped-box')
      .evaluate((el) => el.parentElement?.id || '');
    assert.equal(parentIdAfterReset, 'clipped-container');
    record('Reset Page restores original styles, visibility, and DOM parent', true);

    // Close Web Lego -> verify Mac Genie exit animation completes & removes toolbar cleanly
    await page.locator('[data-testid="wl-btn-close"]').click();
    // Immediately on close click, genie exit wrapper begins animating (still briefly in DOM) then detaches
    await toolbar.waitFor({ state: 'hidden', timeout: 3000 });
    record('Mac Genie toolbar exit animation completes cleanly', true);

    await page.locator('#agree-checkbox').click();
    assert.equal(await page.locator('#agree-checkbox').isChecked(), true);

    await page.locator('#sample-video').click();
    await page.waitForTimeout(150);
    const videoPlayingAfterClose = await page.locator('#sample-video').evaluate((v) => !v.paused);
    assert.equal(videoPlayingAfterClose, true, 'Video should play normally when Web Lego is inactive');

    await page.locator('#email-input').fill('test@example.com');
    await page.locator('#subscribe-btn').click();
    assert.equal(await page.locator('#form-status').innerText(), 'Subscribed!');

    await page.locator('#nav-shop').click();
    await page.waitForURL('**/ecommerce.html');
    record('Links, video playback, checkboxes, buttons & forms work normally when inactive', true);

    // =========================================================================
    // TEST SUITE 2: E-Commerce — All Global Theme Presets, Undo/Redo & Persistence
    // =========================================================================
    await activateWebLego(sw, `${baseUrl}/ecommerce.html`);
    await toolbar.waitFor({ state: 'visible' });

    // Customize #product-2 individually to verify user customizations survive theme application
    await page.locator('[data-testid="wl-btn-select"]').click();
    await page.locator('#product-2').click({ position: { x: 8, y: 8 } });
    await page.locator('[data-testid="wl-btn-style"]').click();
    await page.locator('[data-testid="wl-style-bg"]').fill('#fce7f3');

    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-settings-panel"]').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);

    const expectedThemes = [
      { id: 'minimal-light', bodyBg: 'rgb(248, 250, 252)', cardBg: 'rgb(255, 255, 255)', border: 'rgb(203, 213, 225)' },
      { id: 'minimal-dark', bodyBg: 'rgb(13, 15, 18)', cardBg: 'rgb(22, 25, 32)', border: 'rgb(45, 53, 68)' },
      { id: 'high-contrast', bodyBg: 'rgb(0, 0, 0)', cardBg: 'rgb(13, 13, 13)', border: 'rgb(250, 204, 21)' },
      { id: 'soft-neutral', bodyBg: 'rgb(244, 239, 230)', cardBg: 'rgb(251, 248, 243)', border: 'rgb(214, 203, 184)' },
      { id: 'vibrant', bodyBg: 'rgb(19, 17, 41)', cardBg: 'rgb(31, 28, 61)', border: 'rgb(76, 68, 144)' },
      { id: 'retro', bodyBg: 'rgb(253, 246, 227)', cardBg: 'rgb(245, 237, 214)', border: 'rgb(207, 197, 174)' },
    ];

    for (const preset of expectedThemes) {
      await page.locator(`[data-testid="wl-theme-${preset.id}"]`).click();
      // Clicking same preset twice must not duplicate style tag
      await page.locator(`[data-testid="wl-theme-${preset.id}"]`).click();
      const themeState = await page.evaluate(() => ({
        styleCount: document.querySelectorAll('#web-lego-theme-style').length,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        cardBg: getComputedStyle(document.getElementById('product-1')).backgroundColor,
        cardBorder: getComputedStyle(document.getElementById('product-1')).borderTopColor,
        customCardBg: getComputedStyle(document.getElementById('product-2')).backgroundColor,
      }));
      assert.equal(themeState.styleCount, 1, 'Should maintain exactly 1 theme style element');
      assert.equal(themeState.bodyBg, preset.bodyBg, `Theme ${preset.id} body bg`);
      assert.equal(themeState.cardBg, preset.cardBg, `Theme ${preset.id} card surface`);
      assert.equal(themeState.cardBorder, preset.border, `Theme ${preset.id} border`);
      assert.equal(themeState.customCardBg, 'rgb(252, 231, 243)', 'User Style Editor override must persist over theme');

      // Web Lego UI itself must remain untouched by host theme
      assert.equal(
        await toolbar.evaluate((el) => getComputedStyle(el).backgroundColor),
        'rgb(10, 10, 10)'
      );
    }

    // Undo / Redo theme switch & restore Original
    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(19, 17, 41)');
    await page.locator('[data-testid="wl-btn-redo"]').click();
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(253, 246, 227)');

    await page.locator('[data-testid="wl-theme-none"]').click();
    assert.equal(await page.locator('#web-lego-theme-style').count(), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(248, 250, 252)');

    // Re-apply minimal-dark, save, refresh & verify persistence
    await page.locator('[data-testid="wl-theme-minimal-dark"]').click();
    await page.locator('[data-testid="wl-btn-save"]').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(13, 15, 18)');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('product-1')).backgroundColor), 'rgb(22, 25, 32)');

    // Confirm unrelated article.html is unaffected
    await page.goto(articleUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
      'rgb(250, 250, 250)'
    );
    record('All 6 Global Theme Presets, Original restore, Undo/Redo, Save/Reload & isolation verified', true);

    const dashUrl = `${baseUrl}/dashboard.html`;
    await page.goto(dashUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await activateWebLego(sw, dashUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-btn-select"]').click();
    await page.locator('#metric-users').click({ position: { x: 8, y: 8 } });
    await page.locator('[data-testid="wl-btn-style"]').click();
    await page.locator('[data-testid="wl-style-bg"]').fill('#dcfce7');
    await page.locator('[data-testid="wl-btn-save"]').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    assert.equal(
      await page.locator('#metric-users').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(220, 252, 231)'
    );
    record('Dashboard page edit, save & reload restoration works', true);

    // =========================================================================
    // TEST SUITE 4: CSS Inspector & Live CSS Playground (All 15 Criteria)
    // =========================================================================
    await page.goto(articleUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await activateWebLego(sw, articleUrl);
    await toolbar.waitFor({ state: 'visible' });

    // 1. Activate CSS Inspector tool & inspect a simple HTML element
    await page.locator('[data-testid="wl-btn-inspector"]').click();
    await page.locator('[data-testid="wl-inspector-panel"]').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-inspector-empty"]').waitFor({ state: 'visible' });

    await page.locator('#feature-card').click({ position: { x: 10, y: 10 } });
    assert.equal(await page.locator('[data-testid="wl-inspector-tag"]').innerText(), '<div>');
    assert.equal(await page.locator('[data-testid="wl-inspector-id"]').innerText(), '#feature-card');
    assert.equal(await page.locator('[data-testid="wl-inspector-classes"]').innerText(), '.hero-card');
    const domPathText = await page.locator('[data-testid="wl-inspector-dom-path"]').innerText();
    assert(domPathText.includes('#feature-card'), `Expected readable DOM path, got ${domPathText}`);

    for (const catSlug of [
      'layout',
      'flexbox-grid',
      'spacing',
      'typography',
      'colors',
      'borders',
      'effects',
      'other',
    ]) {
      await page.locator(`[data-testid="wl-inspector-cat-${catSlug}"]`).waitFor({ state: 'visible' });
    }
    // Category expand/collapse toggle check
    const bordersHeader = page.locator('[data-testid="wl-inspector-cat-borders"]');
    assert.equal(await bordersHeader.getAttribute('aria-expanded'), 'true');
    await bordersHeader.click();
    assert.equal(await bordersHeader.getAttribute('aria-expanded'), 'false');
    await bordersHeader.click();
    assert.equal(await bordersHeader.getAttribute('aria-expanded'), 'true');
    record('CSS Inspector inspects simple element metadata & expandable categories', true);

    // 2. Inspect nested element with inherited styles + pseudo-element ::before
    await page.locator('#nested-child').click({ position: { x: 8, y: 6 } });
    await page.locator('[data-testid="wl-comp-inherited-color"]').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-comp-inherited-font-family"]').waitFor({ state: 'visible' });

    await page.locator('#card-badge').click({ position: { x: 6, y: 6 } });
    await page.locator('[data-testid="wl-inspector-pseudo-before"]').click();
    const beforeContent = await page.locator('[data-testid="wl-comp-val-content"]').innerText();
    assert(beforeContent.includes('★'), `Expected ::before content, got ${beforeContent}`);
    await page.locator('[data-testid="wl-inspector-pseudo-element"]').click();
    record('CSS Inspector handles inherited styles and ::before pseudo-element', true);

    // 3. Inspect flexbox and grid layouts
    await page.locator('#main-article').click({ position: { x: 10, y: 10 } });
    await page.locator('[data-testid="wl-inspector-parent"]').click();
    assert.equal(await page.locator('[data-testid="wl-comp-val-display"]').innerText(), 'grid');
    const gridCols = await page.locator('[data-testid="wl-comp-val-grid-template-columns"]').innerText();
    assert(gridCols.includes('px'), `Expected resolved grid-template-columns, got ${gridCols}`);

    await page.locator('#sample-video').click({ position: { x: 10, y: 10 } });
    await page.locator('[data-testid="wl-inspector-parent"]').click();
    assert.equal(await page.locator('[data-testid="wl-comp-val-display"]').innerText(), 'flex');
    assert.equal(await page.locator('[data-testid="wl-comp-val-gap"]').innerText(), '16px');
    record('CSS Inspector inspects flexbox and grid layouts accurately', true);

    // 4. Search for CSS properties (including properties inside Other) & real keyboard typing inside Shadow DOM input
    await page.locator('#feature-card').click({ position: { x: 10, y: 10 } });
    const searchInput = page.locator('[data-testid="wl-inspector-search"]');
    await searchInput.click();
    await searchInput.pressSequentially('box-shadow');
    assert.equal(await page.locator('[data-testid="wl-btn-inspector"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-testid="wl-comp-row-box-shadow"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-comp-row-font-size"]').count(), 0);
    await searchInput.fill('user-select');
    await page.locator('[data-testid="wl-comp-row-user-select"]').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-inspector-search-clear"]').click();
    await page.locator('[data-testid="wl-comp-row-font-size"]').waitFor({ state: 'visible' });
    record('CSS Inspector property search filters across categories and clears cleanly', true);

    // Quick-edit pencil from Computed tab switches to Experiments and opens inline editor
    await page.locator('[data-testid="wl-comp-edit-letter-spacing"]').click();
    await page.locator('[data-testid="wl-exp-input-letter-spacing"]').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-exp-input-letter-spacing"]').press('Escape');

    // 5 & 6. Edit font-size, padding, margin, color, border, box-shadow & custom property adder in Experiments mode
    await page.locator('[data-testid="wl-inspector-tab-experiments"]').click();
    const editExpProp = async (prop, nextVal) => {
      await page.locator(`[data-testid="wl-exp-val-${prop}"]`).click();
      const input = page.locator(`[data-testid="wl-exp-input-${prop}"]`);
      await input.fill(nextVal);
      await input.press('Enter');
    };

    await editExpProp('font-size', '26px');
    await editExpProp('padding', '28px 32px');
    await editExpProp('margin', '24px 0px');
    await editExpProp('color', '#b91c1c');
    await editExpProp('border', '3px dashed #3b82f6');
    await editExpProp('box-shadow', '0 12px 30px rgba(0, 0, 0, 0.25)');

    // Also test custom CSS property adder
    await page.locator('[data-testid="wl-inspector-add-name"]').fill('outline-offset');
    await page.locator('[data-testid="wl-inspector-add-value"]').fill('4px');
    await page.locator('[data-testid="wl-inspector-add-btn"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).outlineOffset), '4px');

    const liveEditedStyles = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        fontSize: cs.fontSize,
        paddingTop: cs.paddingTop,
        paddingLeft: cs.paddingLeft,
        marginTop: cs.marginTop,
        color: cs.color,
        borderTopWidth: cs.borderTopWidth,
        borderTopStyle: cs.borderTopStyle,
        borderTopColor: cs.borderTopColor,
        boxShadow: cs.boxShadow,
      };
    });
    assert.deepEqual(
      {
        fontSize: liveEditedStyles.fontSize,
        paddingTop: liveEditedStyles.paddingTop,
        paddingLeft: liveEditedStyles.paddingLeft,
        marginTop: liveEditedStyles.marginTop,
        color: liveEditedStyles.color,
        borderTopWidth: liveEditedStyles.borderTopWidth,
        borderTopStyle: liveEditedStyles.borderTopStyle,
        borderTopColor: liveEditedStyles.borderTopColor,
      },
      {
        fontSize: '26px',
        paddingTop: '28px',
        paddingLeft: '32px',
        marginTop: '24px',
        color: 'rgb(185, 28, 28)',
        borderTopWidth: '3px',
        borderTopStyle: 'dashed',
        borderTopColor: 'rgb(59, 130, 246)',
      }
    );
    assert.notEqual(liveEditedStyles.boxShadow, 'none');
    assert.equal(
      await page.locator('[data-testid="wl-exp-row-font-size"]').getAttribute('data-modified'),
      'true'
    );
    await page.locator('[data-testid="wl-exp-orig-font-size"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').innerText(), '7');
    record('Experiments edit font-size, padding, margin, color, border & box-shadow live', true);

    // 7. Invalid CSS values must not silently replace valid styles
    await page.locator('[data-testid="wl-exp-val-font-size"]').click();
    const fontInput = page.locator('[data-testid="wl-exp-input-font-size"]');
    await fontInput.fill('not-a-size');
    await fontInput.press('Enter');
    await page.locator('[data-testid="wl-inspector-error"]').waitFor({ state: 'visible' });
    assert.equal(await card.evaluate((el) => getComputedStyle(el).fontSize), '26px');
    await fontInput.press('Escape');
    record('Invalid CSS values show error and do not overwrite valid styles', true);

    // 8. Reset individual property
    await page.locator('[data-testid="wl-exp-reset-color"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).color), 'rgb(31, 41, 55)');
    assert.equal(
      await page.locator('[data-testid="wl-exp-row-color"]').getAttribute('data-modified'),
      'false'
    );
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').innerText(), '6');
    record('Resetting an individual CSS property restores only that property', true);

    // 9. Discard All experiments restores original state
    await page.locator('[data-testid="wl-inspector-discard"]').click();
    const afterDiscard = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        fontSize: cs.fontSize,
        paddingTop: cs.paddingTop,
        borderTopStyle: cs.borderTopStyle,
        boxShadow: cs.boxShadow,
      };
    });
    assert.deepEqual(afterDiscard, {
      fontSize: '16px',
      paddingTop: '18px',
      borderTopStyle: 'solid',
      boxShadow: 'none',
    });
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').count(), 0);
    record('Discard All reverts all uncommitted CSS experiments', true);

    // 10 & 11. Undo/Redo + Save & Refresh persistence
    await editExpProp('font-size', '24px');
    await editExpProp('padding', '30px');
    await editExpProp('color', '#0f766e');
    await editExpProp('border', '2px solid #0f766e');
    await editExpProp('box-shadow', '0 8px 20px rgba(0, 0, 0, 0.2)');

    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).boxShadow), 'none');
    await page.locator('[data-testid="wl-btn-redo"]').click();
    assert.notEqual(await card.evaluate((el) => getComputedStyle(el).boxShadow), 'none');

    await page.locator('[data-testid="wl-inspector-save"]').click();
    await page.locator('[data-testid="wl-saved-dot"]').waitFor({ state: 'visible' });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(450);

    const afterReloadCard = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        fontSize: cs.fontSize,
        paddingTop: cs.paddingTop,
        color: cs.color,
        borderTopWidth: cs.borderTopWidth,
        boxShadow: cs.boxShadow,
      };
    });
    assert.equal(afterReloadCard.fontSize, '24px');
    assert.equal(afterReloadCard.paddingTop, '30px');
    assert.equal(afterReloadCard.color, 'rgb(15, 118, 110)');
    assert.equal(afterReloadCard.borderTopWidth, '2px');
    assert.notEqual(afterReloadCard.boxShadow, 'none');
    record('Saved CSS Inspector experiments persist across reload with Undo/Redo', true);

    // 12. Reset restores original styling & preserves unrelated inline styles
    await activateWebLego(sw, articleUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.keyboard.press('i');
    await page.locator('[data-testid="wl-inspector-panel"]').waitFor({ state: 'visible' });

    // Preserve unrelated inline styles on #sample-video
    await page.locator('#sample-video').click({ position: { x: 10, y: 10 } });
    await page.locator('[data-testid="wl-inspector-tab-experiments"]').click();
    await editExpProp('opacity', '0.5');
    assert.equal(await page.locator('#sample-video').evaluate((el) => getComputedStyle(el).opacity), '0.5');
    await page.locator('[data-testid="wl-inspector-reset"]').click();
    const videoInlineAfterReset = await page.locator('#sample-video').evaluate((el) => ({
      opacity: getComputedStyle(el).opacity,
      borderRadius: el.style.borderRadius,
      cursor: el.style.cursor,
    }));
    assert.deepEqual(videoInlineAfterReset, {
      opacity: '1',
      borderRadius: '8px',
      cursor: 'pointer',
    });

    // Reset saved #feature-card styles back to original
    await page.locator('#feature-card').click({ position: { x: 10, y: 10 } });
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').innerText(), '5');
    assert.equal(await page.locator('[data-testid="wl-exp-orig-padding"]').innerText(), '18px');
    await page.locator('[data-testid="wl-inspector-reset"]').click();
    assert.equal(await card.evaluate((el) => getComputedStyle(el).paddingTop), '18px');
    assert.equal(await card.evaluate((el) => getComputedStyle(el).boxShadow), 'none');
    await page.locator('[data-testid="wl-inspector-save"]').click();
    record('Reset restores original styling and preserves unrelated inline styles', true);

    // 13. Switch between elements without leaking previous edits
    await page.locator('#article-intro').click({ position: { x: 10, y: 10 } });
    await editExpProp('color', '#dc2626');
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').innerText(), '1');
    await page.locator('#article-body').click({ position: { x: 10, y: 10 } });
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').count(), 0);
    assert.equal(
      await page.locator('#article-body').evaluate((el) => getComputedStyle(el).color),
      'rgb(31, 41, 55)'
    );
    await page.locator('#article-intro').click({ position: { x: 10, y: 10 } });
    assert.equal(await page.locator('[data-testid="wl-inspector-mod-count"]').innerText(), '1');
    await page.locator('[data-testid="wl-inspector-discard"]').click();
    record('Switching between selected elements never leaks previous edits', true);

    // 14. Inspector does not inspect its own Shadow DOM UI
    const panelBox = await page.locator('[data-testid="wl-inspector-panel"]').boundingBox();
    assert(panelBox);
    await page.mouse.move(panelBox.x + 24, panelBox.y + 18);
    await page.waitForTimeout(80);
    assert.equal(await page.locator('[data-testid="wl-hover-box"]').count(), 0);
    await page.locator('[data-testid="wl-inspector-panel"] .wl-panel-header').click({
      position: { x: 24, y: 14 },
    });
    assert.equal(await page.locator('[data-testid="wl-inspector-id"]').innerText(), '#article-intro');
    record('CSS Inspector never inspects its own Shadow DOM UI', true);

    // 15. Responsive viewport bounds check
    await page.setViewportSize({ width: 820, height: 640 });
    await page.waitForTimeout(150);
    const resizedBox = await page.locator('[data-testid="wl-inspector-panel"]').boundingBox();
    assert(resizedBox);
    assert(
      resizedBox.x >= 0 &&
        resizedBox.y >= 0 &&
        resizedBox.x + resizedBox.width <= 820 &&
        resizedBox.y + resizedBox.height <= 640,
      `Inspector panel overflowed responsive viewport: ${JSON.stringify(resizedBox)}`
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    record('CSS Inspector panel remains responsive within viewport bounds', true);

    // Verify wider panel, hidden default scrollbars, and smooth modal open/close transitions
    const inspMetrics = await page.locator('[data-testid="wl-inspector-panel"]').evaluate((el) => {
      const body = el.querySelector('.wl-insp-body');
      return {
        width: el.getBoundingClientRect().width,
        scrollbarWidth: body ? getComputedStyle(body).scrollbarWidth : '',
      };
    });
    assert(inspMetrics.width >= 420, `Expected wider CSS Inspector panel >= 420px, got ${inspMetrics.width}`);
    assert.equal(inspMetrics.scrollbarWidth, 'none', 'Scrollable panel bodies must hide browser default scrollbars');

    // Smooth modal open/close check on Settings panel as well
    await page.locator('[data-testid="wl-inspector-close"]').click();
    await page.locator('[data-testid="wl-inspector-panel"]').waitFor({ state: 'hidden', timeout: 3000 });
    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-settings-panel"]').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    const settingsMetrics = await page.locator('[data-testid="wl-settings-panel"]').evaluate((el) => {
      const body = el.querySelector('.wl-panel-body');
      return {
        width: el.getBoundingClientRect().width,
        scrollbarWidth: body ? getComputedStyle(body).scrollbarWidth : '',
      };
    });
    assert(settingsMetrics.width >= 360, `Expected wider Settings panel >= 360px, got ${settingsMetrics.width}`);
    assert.equal(settingsMetrics.scrollbarWidth, 'none', 'Settings panel body must hide default scrollbar');
    await page.locator('[data-testid="wl-settings-close"]').click();
    await page.locator('[data-testid="wl-settings-panel"]').waitFor({ state: 'hidden', timeout: 3000 });
    record('Smooth modal open and close transitions complete cleanly', true);

    // =========================================================================
    // TEST SUITE 5: Swap Tool (Powered by Swapy) — All 11 Acceptance Criteria
    // =========================================================================
    // 1. Product cards on ecommerce.html: hover, drag state, drop indicator, swap, identity & listeners
    const ecomUrl = `${baseUrl}/ecommerce.html`;
    await page.goto(ecomUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await activateWebLego(sw, ecomUrl);
    await toolbar.waitFor({ state: 'visible' });

    // Record DOM identity of #product-1 and attach a custom listener before swapping
    await page.evaluate(() => {
      const p1 = document.getElementById('product-1');
      window.__swapTestP1Ref = p1;
      window.__swapCustomListenerHits = 0;
      p1.addEventListener('click', () => {
        window.__swapCustomListenerHits += 1;
      });
    });

    await page.locator('[data-testid="wl-btn-swap"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-swap"]').getAttribute('aria-pressed'), 'true');

    // Non-swappable promo banner must NOT activate Swapy indiscriminately
    const promoBox = await page.locator('#promo-banner').boundingBox();
    assert(promoBox);
    await page.mouse.move(promoBox.x + 20, promoBox.y + 15);
    await page.waitForTimeout(80);
    assert.equal(await page.locator('[data-testid="wl-swap-container-box"]').count(), 0);

    // Hover #product-1 -> behaves like Selection Tool initially (no premature container/slots on hover)
    const p1Before = await page.locator('#product-1').boundingBox();
    const p3Before = await page.locator('#product-3').boundingBox();
    assert(p1Before && p3Before);
    await page.mouse.move(p1Before.x + p1Before.width - 8, p1Before.y + 8);
    await page.locator('[data-testid="wl-hover-box"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-swap-container-box"]').count(), 0);

    // Click button inside swappable card while Swap active must NOT fire host onclick
    await page.locator('#buy-1').click();
    assert.equal(await page.locator('#cart-count').innerText(), 'Cart: 0');

    // Phase 1: Click #product-1 -> normal selection outline + Done button (0 swap targets highlighted before Done)
    await page.mouse.click(p1Before.x + p1Before.width - 8, p1Before.y + 8);
    await page.locator('[data-testid="wl-select-box"]').waitFor({ state: 'visible' });
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#product-1'));
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 0);
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();

    // Phase 2: Source locked & 2 sibling swap targets highlighted
    await page.locator('[data-testid="wl-select-box"].swap-locked').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 2);

    // Drag selected #product-1 toward #product-3 -> check drag state & drop-target indicator mid-drag
    await page.mouse.move(p1Before.x + p1Before.width / 2, p1Before.y + 40);
    await page.mouse.down();
    await page.mouse.move(p3Before.x + p3Before.width / 2, p3Before.y + 40, { steps: 10 });
    await page.waitForTimeout(80);

    const midDragState = await page.evaluate(() => ({
      dragging: document.getElementById('product-1')?.hasAttribute('data-swapy-dragging') ?? false,
      highlightedCount: document.querySelectorAll('[data-swapy-highlighted]').length,
      highlightedContainsP3: Boolean(
        document.getElementById('product-3')?.parentElement?.hasAttribute('data-swapy-highlighted')
      ),
    }));
    assert.equal(midDragState.dragging, true, 'Dragged card must have data-swapy-dragging');
    assert.equal(midDragState.highlightedCount, 1, 'Drop target slot must be highlighted');
    assert.equal(midDragState.highlightedContainsP3, true, 'Target slot for #product-3 must be highlighted');

    // Drop -> Swapy animates exchange and cleans temporary slot wrappers on completion
    await page.mouse.up();
    await page.waitForTimeout(450);

    const afterSwapEcom = await page.evaluate(() => {
      const grid = document.getElementById('product-grid');
      const ids = Array.from(grid.querySelectorAll('.product-card')).map((el) => el.id);
      const p1 = document.getElementById('product-1');
      const p3 = document.getElementById('product-3');
      return {
        ids,
        sameIdentity: p1 === window.__swapTestP1Ref,
        p1Transform: p1.style.transform,
        p1X: p1.getBoundingClientRect().x,
        p3X: p3.getBoundingClientRect().x,
      };
    });
    assert.deepEqual(afterSwapEcom.ids, ['product-3', 'product-2', 'product-1']);
    assert.equal(afterSwapEcom.sameIdentity, true, 'Original DOM identity must be preserved (no cloning)');
    assert.equal(afterSwapEcom.p1Transform, '', 'Swapy FLIP transform should finish cleanly');
    assert(afterSwapEcom.p3X < afterSwapEcom.p1X, 'Visual X positions must reflect swapped layout');
    record('Swap exchanges sibling product cards with drag/drop indicators, animation & preserved identity', true);

    // Undo & Redo + Save & Refresh persistence + Reset + Cleanup on deactivate
    await page.locator('[data-testid="wl-btn-undo"]').click();
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('#product-grid .product-card')).map((el) => el.id)
      ),
      ['product-1', 'product-2', 'product-3']
    );
    await page.locator('[data-testid="wl-btn-redo"]').click();
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('#product-grid .product-card')).map((el) => el.id)
      ),
      ['product-3', 'product-2', 'product-1']
    );

    // Deactivate Swap -> verify temporary slots/attributes/styles cleaned up & host listener works
    await page.locator('[data-testid="wl-btn-swap"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-swap"]').getAttribute('aria-pressed'), 'false');
    const cleanupCheck = await page.evaluate(() => ({
      slots: document.querySelectorAll('[data-swapy-slot], [data-web-lego-swap-slot]').length,
      items: document.querySelectorAll('[data-swapy-item], [data-web-lego-swap-item]').length,
      swapStyle: document.getElementById('web-lego-swap-style') !== null,
    }));
    assert.deepEqual(cleanupCheck, { slots: 0, items: 0, swapStyle: false });

    await page.locator('#buy-1').click();
    assert.equal(await page.locator('#cart-count').innerText(), 'Cart: 1');
    assert.equal(await page.evaluate(() => window.__swapCustomListenerHits), 1);
    record('Swap Undo/Redo, cleanup on deactivate, and event listener preservation verified', true);

    // Save & Reload persistence on ecommerce.html
    await page.locator('[data-testid="wl-btn-save"]').click();
    await page.locator('[data-testid="wl-saved-dot"]').waitFor({ state: 'visible' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('#product-grid .product-card')).map((el) => el.id)
      ),
      ['product-3', 'product-2', 'product-1']
    );

    // Reset Page restores original card order
    await activateWebLego(sw, ecomUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-reset-page"]').click();
    await page.waitForTimeout(200);
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('#product-grid .product-card')).map((el) => el.id)
      ),
      ['product-1', 'product-2', 'product-3']
    );
    await page.locator('[data-testid="wl-settings-close"]').click();
    record('Saved Swap arrangement survives refresh and Reset restores original order', true);

    // 2. Flexbox children swap + form state preservation on article.html
    await page.goto(articleUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    // Check #agree-checkbox BEFORE activating Swap so form state must survive swap
    await page.locator('#agree-checkbox').click();
    assert.equal(await page.locator('#agree-checkbox').isChecked(), true);

    await activateWebLego(sw, articleUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.keyboard.press('w');
    assert.equal(await page.locator('[data-testid="wl-btn-swap"]').getAttribute('aria-pressed'), 'true');

    const videoBox = await page.locator('#sample-video').boundingBox();
    const labelBox = await page.locator('#checkbox-label').boundingBox();
    assert(videoBox && labelBox);
    // Phase 1 click -> confirm with Done -> Phase 2 drag #sample-video -> #checkbox-label
    await page.mouse.click(videoBox.x + 40, videoBox.y + 40);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#sample-video'));
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    await page.mouse.move(videoBox.x + 40, videoBox.y + 40);
    await page.mouse.down();
    await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + labelBox.height / 2, {
      steps: 8,
    });
    await page.mouse.up();
    await page.waitForTimeout(450);

    const flexAfterSwap = await page.evaluate(() => {
      const row = document.querySelector('.media-row');
      const ids = Array.from(row.querySelectorAll('[id]')).map((el) => el.id);
      return {
        firstTwo: ids.slice(0, 2),
        checked: document.getElementById('agree-checkbox').checked,
        videoBorderRadius: document.getElementById('sample-video').style.borderRadius,
      };
    });
    assert.deepEqual(flexAfterSwap.firstTwo, ['checkbox-label', 'agree-checkbox']);
    assert.equal(flexAfterSwap.checked, true, 'Checkbox state must stay intact after swap');
    assert.equal(flexAfterSwap.videoBorderRadius, '8px', 'Pre-existing inline styles must stay intact');

    await page.keyboard.press('w'); // deactivate Swap
    await page.locator('#agree-checkbox').click();
    assert.equal(await page.locator('#agree-checkbox').isChecked(), false);
    record('Swap exchanges flexbox children while preserving form values & inline styles', true);

    // 3. Grid items swap + existing tools remain functional on dashboard.html
    await page.goto(dashUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await activateWebLego(sw, dashUrl);
    await toolbar.waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-btn-swap"]').click();

    const m1Box = await page.locator('#metric-users').boundingBox();
    const m3Box = await page.locator('#metric-uptime').boundingBox();
    assert(m1Box && m3Box);
    await page.mouse.click(m1Box.x + m1Box.width - 6, m1Box.y + 6);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#metric-users'));
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    await page.mouse.move(m1Box.x + m1Box.width / 2, m1Box.y + 30);
    await page.mouse.down();
    await page.mouse.move(m3Box.x + m3Box.width / 2, m3Box.y + 30, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(450);

    const gridOrder = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.metrics-row .metric-card')).map((el) => el.id)
    );
    assert.deepEqual(gridOrder, ['metric-uptime', 'metric-latency', 'metric-users']);
    record('Swap exchanges CSS Grid dashboard cards accurately', true);

    // 4. Dynamic Web Component (YouTube-style Custom Element) child mutation during swap must not throw
    await page.evaluate(() => {
      if (!customElements.get('test-yt-card')) {
        class TestYtCard extends HTMLElement {
          connectedCallback() {
            const ghost = document.createElement('span');
            ghost.className = 'yt-ghost';
            ghost.textContent = 'badge';
            this.appendChild(ghost);
          }
          disconnectedCallback() {
            this.querySelector('.yt-ghost')?.remove();
          }
        }
        customElements.define('test-yt-card', TestYtCard);
      }
      const grid = document.createElement('div');
      grid.id = 'yt-sim-grid';
      grid.style.cssText = 'display: grid; grid-template-columns: repeat(2, 220px); gap: 16px; margin-top: 20px;';
      for (const label of ['Video One', 'Video Two']) {
        const card = document.createElement('test-yt-card');
        card.className = 'yt-card';
        card.style.cssText = 'display: block; padding: 16px; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px;';
        const title = document.createElement('div');
        title.textContent = label;
        card.appendChild(title);
        grid.appendChild(card);
      }
      document.querySelector('main.dash-main')?.appendChild(grid);
    });

    // Return from Phase 2 locked #metric-users to Phase 1 before selecting a new container's card
    await page.locator('[data-testid="wl-swap-cancel-source-btn"]').click();
    const yt1Box = await page.locator('#yt-sim-grid test-yt-card').nth(0).boundingBox();
    const yt2Box = await page.locator('#yt-sim-grid test-yt-card').nth(1).boundingBox();
    assert(yt1Box && yt2Box);
    await page.mouse.click(yt1Box.x + yt1Box.width - 6, yt1Box.y + 6);
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    await page.mouse.move(yt1Box.x + yt1Box.width / 2, yt1Box.y + 20);
    await page.mouse.down();
    await page.mouse.move(yt2Box.x + yt2Box.width / 2, yt2Box.y + 20, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(450);

    const ytOrder = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#yt-sim-grid test-yt-card')).map((el) =>
        el.querySelector('div')?.textContent
      )
    );
    assert.deepEqual(ytOrder, ['Video Two', 'Video One']);
    record('Swap handles dynamic Custom Elements without offsetWidth errors', true);

    // =========================================================================
    // TEST SUITE 6: Element Navigator & Swap Reselection Regression
    // =========================================================================
    await page.goto(ecomUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await activateWebLego(sw, ecomUrl);
    await toolbar.waitFor({ state: 'visible' });

    // 1. Small card inside a large wrapper (plus overlay mask & non-selectable script/style/hidden siblings)
    await page.evaluate(() => {
      const outer = document.createElement('section');
      outer.id = 'nav-lab-wrapper';
      outer.style.cssText = 'max-width: 1080px; margin: 20px auto; padding: 24px; background: #e2e8f0; border-radius: 14px;';
      outer.innerHTML = `
        <div id="nav-card-row" style="display: flex; gap: 16px; padding: 14px; background: #ffffff; border-radius: 12px;">
          <script type="text/plain" id="nav-ignored-script">ignored</script>
          <style id="nav-ignored-style">.noop{}</style>
          <div id="nav-ignored-hidden" style="display: none;">Hidden Card</div>
          <div id="small-card-1" class="nav-card" style="position: relative; width: 170px; padding: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;">
            <a id="invisible-card-overlay" href="#nope" style="position: absolute; inset: 0; background: transparent;"></a>
            <img id="small-card-1-img" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Crect width='24' height='24' fill='%233b82f6'/%3E%3C/svg%3E" width="24" height="24" alt="icon" style="display: block; margin-bottom: 6px;" />
            <h4 id="small-card-1-title" style="margin: 0;">Alpha Card</h4>
          </div>
          <div id="small-card-2" class="nav-card" style="width: 170px; padding: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;">
            <img id="small-card-2-img" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Crect width='24' height='24' fill='%2322c55e'/%3E%3C/svg%3E" width="24" height="24" alt="icon" style="display: block; margin-bottom: 6px;" />
            <h4 id="small-card-2-title" style="margin: 0;">Beta Card</h4>
          </div>
          <div id="small-card-3" class="nav-card" style="width: 170px; padding: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;">
            <h4 id="small-card-3-title" style="margin: 0;">Gamma Card</h4>
          </div>
        </div>
      `;
      document.body.appendChild(outer);
    });

    await page.locator('[data-testid="wl-btn-select"]').click();

    // Select small card image directly (must NOT promote to wrapper or invisible overlay)
    const c1TitleBox = await page.locator('#small-card-1-title').boundingBox();
    assert(c1TitleBox);
    await page.mouse.move(c1TitleBox.x + 12, c1TitleBox.y + 8);
    await page.locator('[data-testid="wl-hover-box"]').waitFor({ state: 'visible' });
    assert(
      (await page.locator('[data-testid="wl-hover-box"] .wl-hover-tag').innerText()).includes('#small-card-1-title'),
      'Hover should target actual title beneath invisible overlay'
    );
    await page.mouse.click(c1TitleBox.x + 12, c1TitleBox.y + 8);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1-title'));

    // Also verify selecting small card padding directly hits #small-card-1 (not wrapper)
    const c1Box = await page.locator('#small-card-1').boundingBox();
    assert(c1Box);
    await page.mouse.click(c1Box.x + c1Box.width - 5, c1Box.y + 5);
    assert(
      (await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'),
      'Small card inside large wrapper must be directly selectable'
    );

    // Ensure Element Navigator bar does not cover selected element
    const navEl = page.locator('[data-testid="wl-element-navigator"]');
    await navEl.waitFor({ state: 'visible' });
    const navBarBox = await page.locator('[data-testid="wl-select-bar"]').boundingBox();
    const selBoxRect = await page.locator('[data-testid="wl-select-box"]').boundingBox();
    assert(navBarBox && selBoxRect);
    assert(
      navBarBox.y + navBarBox.height <= selBoxRect.y + 2 || navBarBox.y >= selBoxRect.y + selBoxRect.height - 2,
      'Navigator bar must sit outside and not cover selected element'
    );

    // 2. Navigate UP from card -> #nav-card-row -> #nav-lab-wrapper, and 3. DOWN back to card
    await page.locator('[data-testid="wl-nav-up"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#nav-card-row'));
    await page.locator('[data-testid="wl-nav-up"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#nav-lab-wrapper'));
    await page.locator('[data-testid="wl-nav-down"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#nav-card-row'));
    await page.locator('[data-testid="wl-nav-down"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));
    record('Small card selection & UP/DOWN Element Navigator hierarchy traversal work', true);

    // 4. LEFT / RIGHT sibling navigation (same parent, skips script/style/hidden, wraps around)
    await page.locator('[data-testid="wl-nav-right"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-2'));
    await page.locator('[data-testid="wl-nav-right"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-3'));
    await page.locator('[data-testid="wl-nav-right"]').click();
    assert(
      (await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'),
      'RIGHT sibling navigation must wrap around from last card to first'
    );
    await page.locator('[data-testid="wl-nav-left"]').click();
    assert(
      (await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-3'),
      'LEFT sibling navigation must wrap around from first card to last and skip non-selectable nodes'
    );
    record('LEFT/RIGHT Element Navigator skips non-selectable nodes and wraps around', true);

    // 5. Phase 1 Swap Tool: click large wrapper -> navigate down -> navigate between cards -> click Done!
    await page.locator('[data-testid="wl-btn-swap"]').click();

    const outerBox = await page.locator('#nav-lab-wrapper').boundingBox();
    assert(outerBox);
    await page.mouse.click(outerBox.x + outerBox.width - 8, outerBox.y + 8);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#nav-lab-wrapper'));
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 0);

    // Navigate DOWN into #nav-card-row -> #small-card-1 -> RIGHT to #small-card-2 -> LEFT back to #small-card-1
    await page.locator('[data-testid="wl-nav-down"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#nav-card-row'));
    await page.locator('[data-testid="wl-nav-down"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));
    await page.locator('[data-testid="wl-nav-right"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-2'));
    await page.locator('[data-testid="wl-nav-left"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));

    // Before clicking Done, sibling swapping MUST NOT be enabled
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 0);
    await page.locator('[data-testid="wl-swap-confirm-btn"]').waitFor({ state: 'visible' });

    // Click Done — Confirm Element -> Phase 2 locks #small-card-1, hides arrows, highlights Card 2 & Card 3
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    await page.locator('[data-testid="wl-select-box"].swap-locked').waitFor({ state: 'visible' });
    await page.locator('[data-testid="wl-swap-locked-pill"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-element-navigator"]').count(), 0, 'Arrows must hide in Phase 2');
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 2);

    // Phase 2 swap #1: Click Card 2 directly -> [small-card-2, small-card-1, small-card-3]; Card 1 stays locked!
    const sc2Box1 = await page.locator('#small-card-2').boundingBox();
    assert(sc2Box1);
    await page.mouse.click(sc2Box1.x + sc2Box1.width - 6, sc2Box1.y + 6);
    await page.waitForTimeout(360);

    let swappedIds = await page.locator('#nav-card-row > .nav-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(swappedIds, ['small-card-2', 'small-card-1', 'small-card-3']);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));
    await page.locator('[data-testid="wl-select-box"].swap-locked').waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 2);

    // Phase 2 swap #2 (same locked source Card 1 -> click Card 3 directly without clicking Done again!)
    const sc3Box = await page.locator('#small-card-3').boundingBox();
    assert(sc3Box);
    await page.mouse.click(sc3Box.x + sc3Box.width - 6, sc3Box.y + 6);
    await page.waitForTimeout(360);

    swappedIds = await page.locator('#nav-card-row > .nav-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(swappedIds, ['small-card-2', 'small-card-3', 'small-card-1']);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));

    // Phase 2 swap #3: Drag locked Card 1 onto Card 2 (or Card 3 -> back to [small-card-1, small-card-3, small-card-2])!
    const sc1Pos3 = await page.locator('#small-card-1').boundingBox();
    const sc2Pos3 = await page.locator('#small-card-2').boundingBox();
    assert(sc1Pos3 && sc2Pos3);
    await page.mouse.move(sc1Pos3.x + sc1Pos3.width / 2, sc1Pos3.y + sc1Pos3.height / 2);
    await page.mouse.down();
    await page.mouse.move(sc2Pos3.x + sc2Pos3.width / 2, sc2Pos3.y + sc2Pos3.height / 2, { steps: 14 });
    await page.mouse.up();
    await page.waitForTimeout(450);

    swappedIds = await page.locator('#nav-card-row > .nav-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(swappedIds, ['small-card-1', 'small-card-3', 'small-card-2']);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));
    record('Two-phase Swap Tool (Phase 1 confirm -> Phase 2 repeated click/drag swaps with locked source) works', true);

    // Cancel returns cleanly to Phase 1, allowing independent element/image selection & sibling navigation!
    await page.locator('[data-testid="wl-swap-cancel-source-btn"]').click();
    assert.equal(await page.locator('[data-testid="wl-select-box"]').count(), 0);
    assert.equal(await page.locator('[data-testid="wl-swap-candidate-box"]').count(), 0);

    const sc1ImgAfter = await page.locator('#small-card-1-img').boundingBox();
    const sc2ImgAfter = await page.locator('#small-card-2-img').boundingBox();
    assert(sc1ImgAfter && sc2ImgAfter);

    await page.mouse.click(sc2ImgAfter.x + 12, sc2ImgAfter.y + 12);
    assert(
      (await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-2-img'),
      'In Phase 1 after swaps, #small-card-2-img must be directly selectable'
    );
    await page.locator('[data-testid="wl-nav-up"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-2'));
    await page.locator('[data-testid="wl-nav-left"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-3'));
    await page.locator('[data-testid="wl-nav-left"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#small-card-1'));
    record('Cancel unlocks source cleanly; all swapped cards & nested images remain independently selectable & navigable', true);

    // Undo / Redo test on #nav-card-row swaps
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    const sc3UndoBox = await page.locator('#small-card-3').boundingBox();
    assert(sc3UndoBox);
    await page.mouse.click(sc3UndoBox.x + sc3UndoBox.width - 6, sc3UndoBox.y + 6);
    await page.waitForTimeout(360);
    // Order: [small-card-3, small-card-1, small-card-2]
    await page.locator('[data-testid="wl-btn-undo"]').click();
    await page.waitForTimeout(150);
    swappedIds = await page.locator('#nav-card-row > .nav-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(swappedIds, ['small-card-1', 'small-card-3', 'small-card-2']);

    await page.locator('[data-testid="wl-btn-redo"]').click();
    await page.waitForTimeout(150);
    swappedIds = await page.locator('#nav-card-row > .nav-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(swappedIds, ['small-card-3', 'small-card-1', 'small-card-2']);
    record('Undo/Redo restores and reapplies Phase 2 sibling swaps cleanly', true);

    // 9. Swap persistent fixture cards (#product-1 & #product-2) via Phase 1 Done -> Phase 2 Click -> Save -> Reload
    await page.locator('[data-testid="wl-swap-cancel-source-btn"]').click();
    const pr1Box = await page.locator('#product-1').boundingBox();
    const pr2Box = await page.locator('#product-2').boundingBox();
    assert(pr1Box && pr2Box);
    await page.mouse.click(pr1Box.x + pr1Box.width - 6, pr1Box.y + 6);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#product-1'));
    await page.locator('[data-testid="wl-swap-confirm-btn"]').click();
    await page.mouse.click(pr2Box.x + pr2Box.width - 6, pr2Box.y + 6);
    await page.waitForTimeout(360);

    await page.locator('[data-testid="wl-btn-save"]').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);

    const prodIdsAfterReload = await page.locator('#product-grid > .product-card').evaluateAll((els) => els.map((e) => e.id));
    assert.deepEqual(prodIdsAfterReload, ['product-2', 'product-1', 'product-3']);

    await activateWebLego(sw, ecomUrl);
    await toolbar.waitFor({ state: 'visible' });

    // Select & navigate across swapped cards after refresh, and verify Style/Inspector/Resize work
    await page.locator('[data-testid="wl-btn-style"]').click();
    const pr2ReloadBox = await page.locator('#product-2').boundingBox();
    assert(pr2ReloadBox);
    await page.mouse.click(pr2ReloadBox.x + pr2ReloadBox.width - 6, pr2ReloadBox.y + 6);
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#product-2'));
    await page.locator('[data-testid="wl-nav-right"]').click();
    assert((await page.locator('[data-testid="wl-select-label"]').innerText()).includes('#product-1'));
    await page.locator('[data-testid="wl-nav-down"]').click();
    const childTag = await page.locator('[data-testid="wl-select-label"]').innerText();
    assert(childTag.includes('product-title'), `DOWN from #product-1 should select title child, got ${childTag}`);

    // Verify normal webpage interactions work when editing is inactive & Reset cleans up
    await page.locator('[data-testid="wl-btn-settings"]').click();
    await page.locator('[data-testid="wl-reset-page"]').click();
    await page.locator('[data-testid="wl-btn-style"]').click(); // ensure activeTool === null or toggle off
    await page.locator('[data-testid="wl-btn-close"]').click();
    await page.waitForTimeout(350);
    await page.locator('#buy-1').click();
    assert.equal(await page.locator('#cart-count').innerText(), 'Cart: 1');
    record('Post-swap persistence, post-reload Element Navigator & inactive page behavior verified', true);

    // =========================================================================
    // TEST SUITE 7: Web Lego Help Panel & User Guide
    // =========================================================================
    await page.goto(articleUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await activateWebLego(sw, articleUrl);
    await toolbar.waitFor({ state: 'visible' });

    // Select a tool first -> opening Help must NOT unexpectedly alter activeTool
    await page.locator('[data-testid="wl-btn-select"]').click();
    assert.equal(await page.locator('[data-testid="wl-btn-select"]').getAttribute('aria-pressed'), 'true');

    // Open Help Panel from toolbar
    await page.locator('[data-testid="wl-btn-help"]').click();
    const helpPanel = page.locator('[data-testid="wl-help-panel"]');
    await helpPanel.waitFor({ state: 'visible' });
    await page.waitForTimeout(300);

    assert.equal(
      await page.locator('[data-testid="wl-btn-select"]').getAttribute('aria-pressed'),
      'true',
      'Opening Help Panel must keep active editing tool intact'
    );

    // Verify true obsidian-black surface (zero bluish cast), wider width, readable font, hidden scrollbar, and viewport bounds
    const helpVisuals = await helpPanel.evaluate((el) => {
      const body = el.querySelector('[data-testid="wl-help-body"]');
      const desc = el.querySelector('.wl-help-tool-desc');
      const rect = el.getBoundingClientRect();
      return {
        bg: getComputedStyle(el).backgroundColor,
        width: rect.width,
        right: rect.right,
        bottom: rect.bottom,
        scrollbarWidth: body ? getComputedStyle(body).scrollbarWidth : '',
        scrollHeight: body ? body.scrollHeight : 0,
        clientHeight: body ? body.clientHeight : 0,
        descFontSize: desc ? parseFloat(getComputedStyle(desc).fontSize) : 0,
        descColor: desc ? getComputedStyle(desc).color : '',
      };
    });
    assert.equal(helpVisuals.bg, 'rgb(8, 8, 8)', 'Help Panel must use true neutral black surface');
    assert(helpVisuals.width >= 480, `Expected wider Help Panel width >= 480px, got ${helpVisuals.width}`);
    assert(helpVisuals.descFontSize >= 12, `Expected readable Help font size >= 12px, got ${helpVisuals.descFontSize}`);
    assert.equal(helpVisuals.scrollbarWidth, 'none', 'Help Panel must hide default browser scrollbar');
    assert(helpVisuals.right <= 1280 && helpVisuals.bottom <= 900, 'Help Panel must stay inside viewport');

    // Verify Help Panel tool logos match the Toolbar's exact SVG icons
    const iconMatchesToolbar = await page.evaluate(() => {
      const toolbarBtn = document.querySelector('#web-lego-root')?.shadowRoot?.querySelector('[data-testid="wl-btn-select"] svg path');
      const helpIcon = document.querySelector('#web-lego-root')?.shadowRoot?.querySelector('.wl-help-tool-icon svg path');
      return Boolean(toolbarBtn && helpIcon && toolbarBtn.getAttribute('d') === helpIcon.getAttribute('d'));
    });
    assert.equal(iconMatchesToolbar, true, 'Help Panel tool icons must match the Toolbar logos');

    // Capture screenshot of the finished Help Panel in real Chromium for visual verification
    await page.screenshot({
      path: 'C:/Users/Bhushan Baskar/.gemini/antigravity/brain/cade518d-60ae-4ad4-a838-bf3cd8b1e6f4/help_panel_screenshot.png',
    });

    // Verify all Getting Started tools, Two-Phase Swap Tutorial & Minimal Creator Footer
    const helpText = await helpPanel.innerText();
    for (const toolName of [
      'Select',
      'Move',
      'Resize',
      'Hide',
      'Style',
      'Swap',
      'CSS Inspector',
      'Undo / Redo',
      'Save',
      'Settings',
    ]) {
      assert(helpText.includes(toolName), `Help Panel missing tool guide for ${toolName}`);
    }
    assert(helpText.includes('Done — Confirm Element'), 'Swap tutorial must reference Done — Confirm Element');
    assert(
      helpText.includes('Swapping is not enabled until you confirm the selected element.'),
      'Swap tutorial must clearly state confirmation requirement'
    );
    assert(helpText.includes('Select parent') && helpText.includes('Select child'));
    assert(helpText.includes('Previous sibling') && helpText.includes('Next sibling'));
    assert(helpText.includes('without repeating Phase 1'));
    assert(helpText.includes('Created with love by Bhushan Baskar'));

    const creatorLink = page.locator('[data-testid="wl-help-creator-link"]');
    assert.equal(await creatorLink.getAttribute('href'), 'https://bhushan.engineer/');
    assert.equal(await creatorLink.getAttribute('target'), '_blank');
    assert((await creatorLink.innerText()).includes('bhushan.engineer'));

    // Scroll Help Panel & toggle accordions cleanly without triggering webpage selection
    await page.locator('[data-testid="wl-help-body"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page.locator('[data-testid="wl-help-acc-tools"]').click();
    await page.waitForTimeout(220);
    assert.equal(await page.locator('[data-testid="wl-help-acc-tools"]').getAttribute('aria-expanded'), 'false');
    await page.locator('[data-testid="wl-help-acc-tools"]').click();
    await page.waitForTimeout(220);
    assert.equal(await page.locator('[data-testid="wl-help-acc-tools"]').getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('[data-testid="wl-select-box"]').count(), 0, 'Help interactions must not select page elements');

    // Responsive small viewport bounds check
    await page.setViewportSize({ width: 820, height: 640 });
    await page.waitForTimeout(120);
    const helpSmallBox = await helpPanel.boundingBox();
    assert(
      helpSmallBox &&
        helpSmallBox.x >= 0 &&
        helpSmallBox.y >= 0 &&
        helpSmallBox.x + helpSmallBox.width <= 820 &&
        helpSmallBox.y + helpSmallBox.height <= 640,
      `Help Panel overflowed 820x640 viewport: ${JSON.stringify(helpSmallBox)}`
    );
    await page.setViewportSize({ width: 1280, height: 900 });

    // Close & reopen Help Panel reliably (close button -> reopen button -> Escape)
    await page.locator('[data-testid="wl-help-close"]').click();
    await helpPanel.waitFor({ state: 'hidden', timeout: 3000 });
    await page.locator('[data-testid="wl-btn-help"]').click();
    await helpPanel.waitFor({ state: 'visible', timeout: 3000 });
    await page.keyboard.press('Escape');
    await helpPanel.waitFor({ state: 'hidden', timeout: 3000 });
    assert.equal(
      await page.locator('[data-testid="wl-btn-select"]').getAttribute('aria-pressed'),
      'true',
      'Active Select tool must remain active after closing Help Panel'
    );
    record('Help Panel opens/closes smoothly, documents all tools & Swap phases, displays Creator link & isolates page edits', true);

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    record('Zero console/page errors across all 3 pages', true);
  } finally {
    if (context) await context.close();
    server.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }

  console.log(`\nSummary: ${results.filter((r) => r.passed).length}/${results.length} checks passed.`);
}

main().catch((err) => {
  console.error('\nE2E TEST FAILURE:', err);
  process.exit(1);
});
