import React from 'react';
import ReactDOM from 'react-dom/client';
import interVariableWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline';
import { ExtensionMessage, PageCustomization } from '../shared/types';
import { PageEditorEngine } from './editor';
import { loadPageCustomization, getPageKey } from './storage';
import stylesCss from './styles.css?inline';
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
  private rootHost: HTMLDivElement | null = null;
  private reactRoot: ReactDOM.Root | null = null;
  private initialData: PageCustomization | null = null;
  private initialUnresolvedCount = 0;

  async init(): Promise<void> {
    if (window.__WEB_LEGO_MOUNTED__) return;
    window.__WEB_LEGO_MOUNTED__ = true;

    await this.restoreSavedCustomization();

    chrome.runtime.onMessage.addListener(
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

  private ensureInterFont(): void {
    if (window.__WEB_LEGO_FONT_LOADED__) return;
    window.__WEB_LEGO_FONT_LOADED__ = true;
    try {
      const face = new FontFace(
        'Inter Variable',
        `url(${interVariableWoff2}) format("woff2-variations")`,
        {
          weight: '100 900',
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

  private async restoreSavedCustomization(): Promise<void> {
    const saved = await loadPageCustomization(getPageKey());
    if (!saved) return;

    this.initialData = saved;
    applyThemePreset(saved.themePreset);
    const { unresolvedKeys } = this.editor.reconcileAll(saved.elements);
    this.initialUnresolvedCount = unresolvedKeys.length;

    // If dynamic content renders slightly after document_idle, retry unresolved keys briefly
    if (unresolvedKeys.length > 0) {
      let pending = unresolvedKeys;
      const observer = new MutationObserver(() => {
        const subset: typeof saved.elements = {};
        for (const k of pending) {
          if (saved.elements[k]) subset[k] = saved.elements[k];
        }
        const res = this.editor.reconcileAll(subset);
        pending = res.unresolvedKeys;
        this.initialUnresolvedCount = pending.length;
        if (pending.length === 0) {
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
    this.ensureInterFont();
    if (this.rootHost && this.rootHost.isConnected && this.reactRoot) return;

    const host = document.createElement('div');
    host.id = 'web-lego-root';
    host.setAttribute('data-web-lego-ui', 'true');
    host.style.cssText =
      'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';

    const shadow = host.attachShadow({ mode: 'open' });
    const fontCss = `@font-face { font-family: 'Inter Variable'; src: url(${interVariableWoff2}) format('woff2-variations'); font-weight: 100 900; font-style: normal; font-display: swap; }\n`;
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
          initialData={this.initialData}
          initialUnresolvedCount={this.initialUnresolvedCount}
        />
      </React.StrictMode>
    );
  }
}

const host = new WebLegoHost();
void host.init();
