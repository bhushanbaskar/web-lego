import React from 'react';
import ReactDOM from 'react-dom/client';
import geistSansWoff2 from 'geist/fonts/geist-sans/Geist-Variable.woff2?inline';
import geistMonoWoff2 from 'geist/fonts/geist-mono/GeistMono-Variable.woff2?inline';
import geistPixelWoff2 from 'geist/fonts/geist-pixel/GeistPixel-Square.woff2?inline';
import { getExtensionApi } from '../shared/browserApi';
import { ExtensionMessage, PageCustomization } from '../shared/types';
import { PageEditorEngine } from './editor';
import { loadPageCustomization, getPageKey } from './storage';
import stylesCss from './styles.css?inline';
import { SwapManager } from './swap';
import { applyThemePreset } from './themes';
import { WebLegoApp } from './WebLegoApp';

declare global {
  interface Window {
    __WEB_LEGO_MOUNTED__?: boolean;
    __WEB_LEGO_FONT_LOADED__?: boolean;
  }
}

class WebLegoHost {
  private active = false;
  private editor = new PageEditorEngine();
  private swapManager = new SwapManager(this.editor);
  private rootHost: HTMLDivElement | null = null;
  private reactRoot: ReactDOM.Root | null = null;
  private initialData: PageCustomization | null = null;
  private initialUnresolvedCount = 0;

  async init(): Promise<void> {
    if (window.__WEB_LEGO_MOUNTED__) return;
    window.__WEB_LEGO_MOUNTED__ = true;

    window.addEventListener('pagehide', () => {
      this.swapManager.deactivate();
    });

    await this.restoreSavedCustomization();

    const ext = getExtensionApi();
    ext?.runtime?.onMessage.addListener(
      (message: ExtensionMessage, _sender, sendResponse) => {
        if (message?.type === 'WEB_LEGO_TOGGLE') {
          this.toggle();
          sendResponse({ active: this.active });
          return true;
        }
        if (message?.type === 'WEB_LEGO_PING') {
          sendResponse({ active: this.active });
          return true;
        }
        return false;
      }
    );
  }

  private ensureGeistFonts(): void {
    if (window.__WEB_LEGO_FONT_LOADED__) return;
    window.__WEB_LEGO_FONT_LOADED__ = true;
    const faces: Array<{ family: string; src: string; weight: string }> = [
      { family: 'Geist', src: geistSansWoff2, weight: '100 900' },
      { family: 'Geist Mono', src: geistMonoWoff2, weight: '100 900' },
      { family: 'Geist Pixel', src: geistPixelWoff2, weight: '500' },
    ];
    for (const def of faces) {
      try {
        const face = new FontFace(
          def.family,
          `url(${def.src}) format("woff2")`,
          {
            weight: def.weight,
            style: 'normal',
            display: 'swap',
          }
        );
        document.fonts.add(face);
        void face.load().catch(() => {});
      } catch {
        // Fallback gracefully if FontFace registration is restricted
      }
    }
  }

  private async restoreSavedCustomization(): Promise<void> {
    const saved = await loadPageCustomization(getPageKey());
    if (!saved) return;

    this.initialData = saved;
    applyThemePreset(saved.themePreset);
    const { unresolvedKeys } = this.editor.reconcileAll(saved.elements);
    const swapRes = this.swapManager.reconcileSwaps(saved.swaps ?? {});
    this.initialUnresolvedCount = unresolvedKeys.length + swapRes.unresolvedKeys.length;

    // If dynamic content renders slightly after document_idle, retry unresolved keys briefly
    if (unresolvedKeys.length > 0 || swapRes.unresolvedKeys.length > 0) {
      let pendingElements = unresolvedKeys;
      let pendingSwaps = swapRes.unresolvedKeys;
      const observer = new MutationObserver(() => {
        if (pendingElements.length > 0) {
          const subset: typeof saved.elements = {};
          for (const k of pendingElements) {
            if (saved.elements[k]) subset[k] = saved.elements[k];
          }
          pendingElements = this.editor.reconcileAll(subset).unresolvedKeys;
        }
        if (pendingSwaps.length > 0 && saved.swaps) {
          const swapSubset: NonNullable<typeof saved.swaps> = {};
          for (const k of pendingSwaps) {
            if (saved.swaps[k]) swapSubset[k] = saved.swaps[k];
          }
          pendingSwaps = this.swapManager.reconcileSwaps(swapSubset).unresolvedKeys;
        }
        this.initialUnresolvedCount = pendingElements.length + pendingSwaps.length;
        if (this.initialUnresolvedCount === 0) {
          observer.disconnect();
        }
      });
      observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
      });
      window.setTimeout(() => observer.disconnect(), 3000);
    }

    if (this.active) {
      this.render();
    }
  }

  private ensureShadowMount(): void {
    this.ensureGeistFonts();
    if (this.rootHost && this.rootHost.isConnected && this.reactRoot) return;

    const host = document.createElement('div');
    host.id = 'web-lego-root';
    host.setAttribute('data-web-lego-ui', 'true');
    host.style.cssText =
      'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';

    const shadow = host.attachShadow({ mode: 'open' });
    const fontCss = [
      `@font-face { font-family: 'Geist'; src: url(${geistSansWoff2}) format('woff2'); font-weight: 100 900; font-style: normal; font-display: swap; }`,
      `@font-face { font-family: 'Geist Mono'; src: url(${geistMonoWoff2}) format('woff2'); font-weight: 100 900; font-style: normal; font-display: swap; }`,
      `@font-face { font-family: 'Geist Pixel'; src: url(${geistPixelWoff2}) format('woff2'); font-weight: 500; font-style: normal; font-display: swap; }`,
    ].join('\n') + '\n';
    const styleEl = document.createElement('style');
    styleEl.textContent = fontCss + stylesCss;
    shadow.appendChild(styleEl);

    const appContainer = document.createElement('div');
    shadow.appendChild(appContainer);

    (document.documentElement || document.body).appendChild(host);
    this.rootHost = host;
    this.reactRoot = ReactDOM.createRoot(appContainer);
  }

  toggle(): void {
    this.active = !this.active;
    if (this.active) {
      this.ensureShadowMount();
    }
    this.render();
  }

  close = (): void => {
    this.active = false;
    this.render();
  };

  private render(): void {
    if (!this.reactRoot) return;
    this.reactRoot.render(
      <React.StrictMode>
        <WebLegoApp
          active={this.active}
          onClose={this.close}
          editor={this.editor}
          swapManager={this.swapManager}
          initialData={this.initialData}
          initialUnresolvedCount={this.initialUnresolvedCount}
        />
      </React.StrictMode>
    );
  }
}

const host = new WebLegoHost();
void host.init();
