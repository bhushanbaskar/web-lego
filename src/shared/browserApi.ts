/**
 * Cross-browser WebExtension API accessor.
 * Resolves standard `browser` namespace first when present, falling back to Chromium's `chrome` namespace.
 */
export function getExtensionApi(): typeof chrome | undefined {
  const g = globalThis as unknown as {
    browser?: typeof chrome;
    chrome?: typeof chrome;
  };
  return g.browser ?? g.chrome;
}
