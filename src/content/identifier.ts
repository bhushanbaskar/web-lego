import { ElementFingerprint } from '../shared/types';

const IGNORED_TAGS = new Set([
  'html',
  'body',
  'head',
  'script',
  'style',
  'link',
  'meta',
  'noscript',
  'template',
  'title',
  'base',
  'br',
  'wbr',
  'source',
  'track',
]);

export const SVG_CHILD_TAGS = new Set([
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'ellipse',
  'g',
  'defs',
  'use',
  'clippath',
  'lineargradient',
  'stop',
]);

export function isExtensionUI(node: EventTarget | Node | null): boolean {
  if (!node || !(node instanceof Node)) return false;
  if (node instanceof Element) {
    if (
      node.id === 'web-lego-root' ||
      node.hasAttribute('data-web-lego-ui') ||
      node.hasAttribute('data-web-lego-placeholder')
    ) {
      return true;
    }
    if (node.closest('#web-lego-root, [data-web-lego-ui="true"]')) {
      return true;
    }
  }
  const root = node.getRootNode();
  if (root instanceof ShadowRoot && root.host?.id === 'web-lego-root') {
    return true;
  }
  return false;
}

export function normalizeTargetElement(raw: EventTarget | null): HTMLElement | null {
  if (!(raw instanceof Element)) return null;
  if (isExtensionUI(raw)) return null;

  let current: Element | null = raw;
  const tag = current.tagName.toLowerCase();

  // Step out of internal SVG primitives so users select the icon/button/container cleanly
  if (SVG_CHILD_TAGS.has(tag)) {
    const svg = current.closest('svg');
    if (svg) current = svg;
  }

  if (current.tagName.toLowerCase() === 'svg') {
    const interactiveParent = current.closest('button, a, [role="button"]');
    if (interactiveParent) {
      current = interactiveParent;
    } else if (current.parentElement) {
      current = current.parentElement;
    }
  }

  if (!(current instanceof HTMLElement)) return null;
  if (!isEligibleElement(current)) return null;
  return current;
}

export function isEligibleElement(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (isExtensionUI(el)) return false;
  if (
    el.id === 'web-lego-portal-layer' ||
    el.hasAttribute('data-web-lego-portal') ||
    el.hasAttribute('data-web-lego-swap-slot') ||
    (el.hasAttribute('data-swapy-slot') && !el.hasAttribute('data-web-lego-swap-item'))
  ) {
    return false;
  }

  const tag = el.tagName.toLowerCase();
  if (IGNORED_TAGS.has(tag)) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;

  const rect = el.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;

  return true;
}

export function getNextEligibleParent(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement;
  while (parent) {
    const tag = parent.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html') return null;
    if (isEligibleElement(parent)) return parent;
    parent = parent.parentElement;
  }
  return null;
}

export function getElementLabel(el: HTMLElement): string {
  const tag = el.tagName.toLowerCase();
  const id = el.id && !looksGenerated(el.id) ? `#${el.id}` : '';
  const classes = getCleanClasses(el).slice(0, 2).map((c) => `.${c}`).join('');
  const text = getTextSnippet(el, 24);
  if (id || classes) {
    return `${tag}${id}${classes}`;
  }
  if (text) {
    return `${tag} "${text}"`;
  }
  return tag;
}

function looksGenerated(value: string): boolean {
  // Detect React :r1:, CSS-in-JS hashes, or purely numeric IDs
  if (/^:r[0-9a-z]+:$/i.test(value)) return true;
  if (/^[a-f0-9]{8,}$/i.test(value)) return true;
  if (/^(css|sc|emotion|jsx)-[a-z0-9]{5,}$/i.test(value)) return true;
  return false;
}

export function getCleanClasses(el: HTMLElement): string[] {
  return Array.from(el.classList).filter(
    (cls) => cls.length > 0 && cls.length < 40 && !looksGenerated(cls)
  );
}

export function getReadableDomPath(el: HTMLElement, maxDepth = 4): string {
  const segments: string[] = [];
  let curr: HTMLElement | null = el;
  while (curr && curr.tagName.toLowerCase() !== 'html' && segments.length < maxDepth) {
    const tag = curr.tagName.toLowerCase();
    const id = curr.id && !looksGenerated(curr.id) ? `#${curr.id}` : '';
    const classes = getCleanClasses(curr)
      .slice(0, 2)
      .map((c) => `.${c}`)
      .join('');
    segments.unshift(`${tag}${id}${classes}`);
    if (tag === 'body') break;
    curr = curr.parentElement;
  }
  return segments.join(' > ');
}

function getTextSnippet(el: HTMLElement, maxLen = 60): string {
  const raw = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  return raw.length > maxLen ? raw.slice(0, maxLen) : raw;
}

function isUniqueSelector(selector: string): boolean {
  try {
    return document.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function buildSegment(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el instanceof HTMLElement && el.id && !looksGenerated(el.id)) {
    const idSel = `#${CSS.escape(el.id)}`;
    if (isUniqueSelector(idSel)) return idSel;
  }

  const parent = el.parentElement;
  if (!parent) return tag;

  const sameTagSiblings = Array.from(parent.children).filter(
    (child) => child.tagName === el.tagName
  );
  if (sameTagSiblings.length === 1) {
    return tag;
  }
  const index = sameTagSiblings.indexOf(el) + 1;
  return `${tag}:nth-of-type(${index})`;
}

function buildStructuralPath(el: HTMLElement, stopAtUniqueId: boolean): string {
  const segments: string[] = [];
  let curr: Element | null = el;

  while (curr && curr.tagName.toLowerCase() !== 'html') {
    const seg = buildSegment(curr);
    segments.unshift(seg);
    if (stopAtUniqueId && seg.startsWith('#')) {
      break;
    }
    if (curr.tagName.toLowerCase() === 'body') {
      break;
    }
    curr = curr.parentElement;
  }

  return segments.join(' > ');
}

export function createFingerprint(el: HTMLElement): ElementFingerprint {
  const tagName = el.tagName.toLowerCase();
  const classList = getCleanClasses(el);
  const textSnippet = getTextSnippet(el, 60);

  let idSelector: string | undefined;
  if (el.id && !looksGenerated(el.id)) {
    const candidate = `#${CSS.escape(el.id)}`;
    if (isUniqueSelector(candidate)) {
      idSelector = candidate;
    }
  }

  let testIdSelector: string | undefined;
  for (const attr of ['data-testid', 'data-test', 'data-cy', 'aria-label']) {
    const val = el.getAttribute(attr);
    if (val && val.length < 80) {
      const candidate = `${tagName}[${attr}="${CSS.escape(val)}"]`;
      if (isUniqueSelector(candidate)) {
        testIdSelector = candidate;
        break;
      }
    }
  }

  const shortPath = buildStructuralPath(el, true);
  const fullPath = buildStructuralPath(el, false);
  const primarySelector = idSelector || testIdSelector || shortPath;

  const fallbackSelectors: string[] = [];
  if (shortPath !== primarySelector) fallbackSelectors.push(shortPath);
  if (fullPath !== primarySelector && fullPath !== shortPath) {
    fallbackSelectors.push(fullPath);
  }
  if (classList.length > 0) {
    const classSel = `${tagName}.${classList.slice(0, 3).map((c) => CSS.escape(c)).join('.')}`;
    if (isUniqueSelector(classSel) && classSel !== primarySelector) {
      fallbackSelectors.push(classSel);
    }
  }

  return {
    idSelector,
    testIdSelector,
    primarySelector,
    fallbackSelectors,
    tagName,
    classList,
    textSnippet,
    label: getElementLabel(el),
  };
}

export function findElementByFingerprint(fp: ElementFingerprint): HTMLElement | null {
  const candidatesToTry = [
    fp.idSelector,
    fp.testIdSelector,
    fp.primarySelector,
    ...fp.fallbackSelectors,
  ].filter((s): s is string => Boolean(s));

  for (const selector of candidatesToTry) {
    try {
      const match = document.querySelector(selector);
      if (
        match instanceof HTMLElement &&
        !isExtensionUI(match) &&
        match.tagName.toLowerCase() === fp.tagName
      ) {
        return match;
      }
    } catch {
      // Ignore malformed selectors
    }
  }

  // Fuzzy fallback: match tag + classes + text snippet
  const allByTag = Array.from(document.getElementsByTagName(fp.tagName));
  let bestEl: HTMLElement | null = null;
  let bestScore = 0;

  for (const node of allByTag) {
    if (!(node instanceof HTMLElement) || isExtensionUI(node)) continue;
    let score = 0;
    if (fp.classList.length > 0) {
      const nodeClasses = new Set(getCleanClasses(node));
      const matches = fp.classList.filter((c) => nodeClasses.has(c)).length;
      if (matches > 0) {
        score += (matches / fp.classList.length) * 2;
      }
    }
    if (fp.textSnippet) {
      const nodeText = getTextSnippet(node, 60);
      if (nodeText === fp.textSnippet) {
        score += 3;
      } else if (
        nodeText &&
        (nodeText.startsWith(fp.textSnippet.slice(0, 20)) ||
          fp.textSnippet.startsWith(nodeText.slice(0, 20)))
      ) {
        score += 1.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEl = node;
    }
  }

  return bestScore >= 2 ? bestEl : null;
}

export function getElementKey(fp: ElementFingerprint): string {
  return fp.idSelector || fp.testIdSelector || fp.primarySelector;
}
