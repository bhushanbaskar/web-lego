import { getExtensionApi } from '../shared/browserApi';

const ext = getExtensionApi();

ext?.runtime?.onInstalled.addListener(() => {
  // Extension initialized; content scripts auto-inject on matching pages
  // and handle saved customizations on load.
});

async function toggleTab(tabId: number): Promise<void> {
  if (!ext) return;
  try {
    await ext.tabs.sendMessage(tabId, { type: 'WEB_LEGO_TOGGLE' });
  } catch {
    // Content script might not be loaded yet on a tab that was open prior to install
    try {
      await ext.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });
      await ext.tabs.sendMessage(tabId, { type: 'WEB_LEGO_TOGGLE' });
    } catch (err) {
      // Restricted browser internal pages and extension stores cannot be scripted
      console.warn('[Web Lego] Cannot activate on this tab:', err);
    }
  }
}

ext?.action?.onClicked.addListener((tab) => {
  if (tab.id !== undefined) {
    void toggleTab(tab.id);
  }
});
