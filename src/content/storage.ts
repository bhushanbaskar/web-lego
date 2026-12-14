import { getExtensionApi } from '../shared/browserApi';
import { PageCustomization } from '../shared/types';

const STORAGE_PREFIX = 'weblego_page:';

export function getPageKey(rawUrl: string = window.location.href): string {
  try {
    const parsed = new URL(rawUrl);
    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }
    return `${parsed.origin}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.split('#')[0];
  }
}

function storageKey(pageKey: string): string {
  return `${STORAGE_PREFIX}${pageKey}`;
}

export async function loadPageCustomization(
  pageKey: string = getPageKey()
): Promise<PageCustomization | null> {
  const ext = getExtensionApi();
  if (!ext?.storage?.local) return null;
  const key = storageKey(pageKey);
  try {
    const result = await ext.storage.local.get(key);
    const data = result[key] as PageCustomization | undefined;
    if (!data || data.version !== 1 || data.pageKey !== pageKey) {
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[Web Lego] Failed to load customization:', err);
    return null;
  }
}

export async function savePageCustomization(
  customization: PageCustomization
): Promise<boolean> {
  const ext = getExtensionApi();
  if (!ext?.storage?.local) return false;
  const key = storageKey(customization.pageKey);
  try {
    const payload: PageCustomization = {
      ...customization,
      version: 1,
      savedAt: Date.now(),
    };
    await ext.storage.local.set({ [key]: payload });
    return true;
  } catch (err) {
    console.warn('[Web Lego] Failed to save customization:', err);
    return false;
  }
}

export async function clearPageCustomization(
  pageKey: string = getPageKey()
): Promise<boolean> {
  const ext = getExtensionApi();
  if (!ext?.storage?.local) return false;
  const key = storageKey(pageKey);
  try {
    await ext.storage.local.remove(key);
    return true;
  } catch (err) {
    console.warn('[Web Lego] Failed to clear customization:', err);
    return false;
  }
}

export function createEmptyCustomization(
  pageKey: string = getPageKey()
): PageCustomization {
  return {
    version: 1,
    pageKey,
    url: window.location.href,
    title: document.title || pageKey,
    savedAt: 0,
    themePreset: 'none',
    elements: {},
    swaps: {},
  };
}
