chrome.runtime.onInstalled.addListener(() => {
  // Extension initialized; content scripts auto-inject on matching pages
  // and handle saved customizations on load.
});

async function toggleTab(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'WEB_LEGO_TOGGLE' });
  } catch {
    // Content script might not be loaded yet on a tab that was open prior to install
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });
      await chrome.tabs.sendMessage(tabId, { type: 'WEB_LEGO_TOGGLE' });
    } catch (err) {
      // Restricted pages (chrome://, edge://, Chrome Web Store) cannot be scripted
      console.warn('[Web Lego] Cannot activate on this tab:', err);
    }
  }
}

chrome.action.onClicked.addListener((tab) => {
  if (tab.id !== undefined) {
    void toggleTab(tab.id);
  }
});
