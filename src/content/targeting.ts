import {
  getCleanClasses,
  isEligibleElement,
  isExtensionUI,
  SVG_CHILD_TAGS,
} from './identifier';

const INTERACTIVE_TAGS = new Set([
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'summary',
  'label',
]);

const MEDIA_TAGS = new Set(['img', 'video', 'audio', 'canvas', 'picture', 'svg']);

const SEMANTIC_CONTENT_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'li',
  'dt',
  'dd',
  'td',
  'th',
  'blockquote',
  'pre',
  'code',
  'figcaption',
  'strong',
  'em',
]);

const INLINE_FORMATTING_TAGS = new Set([
  'span',
  'b',
  'i',
  'u',
  's',
  'small',
  'strong',
  'em',
  'mark',
  'sub',
  'sup',
  'font',
]);

export interface SmartTargetResult {
  target: HTMLElement | null;
  candidates: HTMLElement[];
}

function hasDirectNonWhitespaceText(el: HTMLElement): boolean {
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim().length > 0) {
      return true;
    }
  }
  return false;
}

function hasVisualBox(cs: CSSStyleDeclaration): boolean {
  const bg = cs.backgroundColor;
  const hasBg = Boolean(bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)');
  const hasBgImage = Boolean(cs.backgroundImage && cs.backgroundImage !== 'none');
  const borderW =
    parseFloat(cs.borderTopWidth) +
    parseFloat(cs.borderRightWidth) +
    parseFloat(cs.borderBottomWidth) +
    parseFloat(cs.borderLeftWidth);
  const hasBorder = borderW > 0 && cs.borderStyle !== 'none';
  const hasShadow = Boolean(cs.boxShadow && cs.boxShadow !== 'none');
  return hasBg || hasBgImage || hasBorder || hasShadow;
}

function hasSemanticAttributes(el: HTMLElement): boolean {
  if (el.id && !/^:r[0-9a-z]+:$/i.test(el.id)) return true;
  if (
    el.hasAttribute('data-testid') ||
    el.hasAttribute('data-test') ||
    el.hasAttribute('data-cy') ||
    el.hasAttribute('aria-label') ||
    el.hasAttribute('role')
  ) {
    return true;
  }
  return getCleanClasses(el).length > 0;
}

function isInteractiveElement(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  if (INTERACTIVE_TAGS.has(tag)) return true;
  const role = el.getAttribute('role');
  if (role === 'button' || role === 'link' || role === 'tab' || role === 'menuitem') {
    return true;
  }
  if (el.hasAttribute('onclick')) return true;
  return false;
}

function isTransparentOverlay(el: HTMLElement, cs: CSSStyleDeclaration): boolean {
  if (cs.position !== 'absolute' && cs.position !== 'fixed') return false;
  if (hasDirectNonWhitespaceText(el) || hasVisualBox(cs)) return false;
  if (el.querySelector('img, video, svg, input, button, h1, h2, h3, h4, h5, h6, p')) {
    return false;
  }
  const parent = el.parentElement;
  if (!parent) return false;
  const er = el.getBoundingClientRect();
  const pr = parent.getBoundingClientRect();
  if (pr.width <= 0 || pr.height <= 0) return false;
  return er.width >= pr.width * 0.75 && er.height >= pr.height * 0.75;
}

export function isRedundantSingleChildWrapper(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag !== 'div' && tag !== 'span') return false;
  if (el.children.length !== 1) return false;
  if (isInteractiveElement(el)) return false;
  if (hasDirectNonWhitespaceText(el)) return false;
  if (el.hasAttribute('role') || el.hasAttribute('aria-label')) return false;

  const cs = window.getComputedStyle(el);
  if (hasVisualBox(cs)) return false;

  const pad =
    parseFloat(cs.paddingTop) +
    parseFloat(cs.paddingRight) +
    parseFloat(cs.paddingBottom) +
    parseFloat(cs.paddingLeft);
  if (pad > 2) return false;

  const child = el.firstElementChild;
  if (!(child instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  const cr = child.getBoundingClientRect();
  return (
    Math.abs(r.width - cr.width) <= 4 &&
    Math.abs(r.height - cr.height) <= 4
  );
}

function isInlineInsideSemanticLeaf(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  if (!INLINE_FORMATTING_TAGS.has(tag)) return false;

  const parent = el.parentElement;
  if (!parent || !(parent instanceof HTMLElement)) return false;
  const parentTag = parent.tagName.toLowerCase();
  const parentIsSemanticLeaf =
    isInteractiveElement(parent) ||
    /^h[1-6]$/.test(parentTag) ||
    parentTag === 'p' ||
    parentTag === 'li';
  if (!parentIsSemanticLeaf) return false;

  const cs = window.getComputedStyle(el);
  if (cs.display !== 'inline') return false;
  if (hasVisualBox(cs) || isInteractiveElement(el)) return false;
  return true;
}

function isTinyDecorative(el: HTMLElement, rect?: DOMRect): boolean {
  const r = rect ?? el.getBoundingClientRect();
  return (
    (r.width < 10 || r.height < 10) &&
    !hasDirectNonWhitespaceText(el) &&
    !isInteractiveElement(el) &&
    el.children.length === 0
  );
}

const GENERIC_CONTAINER_TAGS = new Set([
  'div',
  'span',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'nav',
  'ul',
  'ol',
]);

function getSiblingStats(el: HTMLElement): {
  parentIsFlexOrGrid: boolean;
  siblingCount: number;
  hasSimilarSiblings: boolean;
  parentArea: number;
} {
  const parent = el.parentElement;
  if (!parent || !(parent instanceof HTMLElement)) {
    return {
      parentIsFlexOrGrid: false,
      siblingCount: 1,
      hasSimilarSiblings: false,
      parentArea: window.innerWidth * window.innerHeight,
    };
  }

  const parentCs = window.getComputedStyle(parent);
  const parentIsFlexOrGrid =
    parentCs.display.includes('flex') || parentCs.display.includes('grid');
  const pr = parent.getBoundingClientRect();
  const parentArea = Math.max(1, pr.width * pr.height);

  const visibleSiblings = Array.from(parent.children).filter(
    (c): c is HTMLElement =>
      c instanceof HTMLElement && !isExtensionUI(c) && isEligibleElement(c)
  );
  const siblingCount = visibleSiblings.length;

  const myTag = el.tagName;
  const myTagLower = myTag.toLowerCase();
  const myClasses = new Set(getCleanClasses(el));
  const isGenericTag = GENERIC_CONTAINER_TAGS.has(myTagLower);

  let similar = 0;
  for (const sib of visibleSiblings) {
    if (sib === el) continue;
    const sibClasses = getCleanClasses(sib);
    if (myClasses.size > 0 && sibClasses.some((c) => myClasses.has(c))) {
      similar++;
      continue;
    }
    if (!isGenericTag && sib.tagName === myTag) {
      similar++;
      continue;
    }
    if (parentIsFlexOrGrid && myClasses.size === 0 && sibClasses.length === 0 && sib.tagName === myTag) {
      similar++;
    }
  }

  return {
    parentIsFlexOrGrid,
    siblingCount,
    hasSimilarSiblings: similar >= 1,
    parentArea,
  };
}

function getDomDepth(el: HTMLElement): number {
  let depth = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr.tagName.toLowerCase() !== 'html') {
    depth++;
    curr = curr.parentElement;
  }
  return depth;
}

function normalizeHitNode(raw: Element): HTMLElement | null {
  if (isExtensionUI(raw)) return null;

  let current: Element | null = raw;
  const tag = current.tagName.toLowerCase();

  if (SVG_CHILD_TAGS.has(tag)) {
    const svg = current.closest('svg');
    if (svg) current = svg;
  }

  if (current.tagName.toLowerCase() === 'svg') {
    const interactiveParent = current.closest('button, a, [role="button"]');
    if (interactiveParent instanceof HTMLElement) {
      const ir = interactiveParent.getBoundingClientRect();
      // Only promote SVG to interactive parent if it's a button/compact link, not a huge card wrapper
      if (ir.width * ir.height < 90000) {
        current = interactiveParent;
      } else if (current.parentElement) {
        current = current.parentElement;
      }
    } else if (current.parentElement) {
      current = current.parentElement;
    }
  }

  if (!(current instanceof HTMLElement)) return null;
  return isEligibleElement(current) ? current : null;
}

function scoreCandidate(
  el: HTMLElement,
  hasSmallerEligibleUnderPoint: boolean
): number {
  const tag = el.tagName.toLowerCase();
  const rect = el.getBoundingClientRect();
  const area = rect.width * rect.height;
  const viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
  const cs = window.getComputedStyle(el);

  let score = 0;

  // 1. Base semantic value
  const interactive = isInteractiveElement(el);
  const isLargeAnchorCard =
    tag === 'a' && area > 14000 && Boolean(el.querySelector('h1, h2, h3, h4, img, p, div'));

  if (interactive && !isLargeAnchorCard) {
    score += 48;
  } else if (MEDIA_TAGS.has(tag)) {
    score += 44;
  } else if (SEMANTIC_CONTENT_TAGS.has(tag)) {
    score += 40;
  } else if (
    el.children.length === 0 &&
    (hasDirectNonWhitespaceText(el) || hasVisualBox(cs) || hasSemanticAttributes(el))
  ) {
    score += 36;
  } else if (hasDirectNonWhitespaceText(el)) {
    score += 30;
  } else if (hasVisualBox(cs) || hasSemanticAttributes(el)) {
    score += 20;
  } else {
    score += 10;
  }

  // 2. Sibling & layout context priority
  const sib = getSiblingStats(el);
  if (!hasSmallerEligibleUnderPoint) {
    if (sib.parentIsFlexOrGrid && sib.siblingCount >= 2) {
      score += 18;
    }
    if (sib.hasSimilarSiblings && sib.siblingCount >= 2) {
      score += 14;
    }
    if (sib.siblingCount >= 2 && area < sib.parentArea * 0.7) {
      score += 8;
    }
  }

  // 3. Size appropriateness (favor compact meaningful elements over huge containers)
  if (area <= 100000) {
    score += 14;
  } else if (area <= 260000) {
    score += 4;
  }
  if (area > viewportArea * 0.4) {
    score -= 30;
  }
  if (area > viewportArea * 0.7) {
    score -= 45;
  }

  // Penalize tiny non-text/non-interactive decorative fragments if a better parent exists
  if (isTinyDecorative(el, rect)) {
    score -= 42;
  }

  // 4. Penalties for decorative / pass-through / overlay wrappers and enclosing containers
  if (isTransparentOverlay(el, cs)) {
    score -= 85;
  }
  if (isRedundantSingleChildWrapper(el)) {
    score -= 48;
  }
  if (isInlineInsideSemanticLeaf(el)) {
    score -= 62;
  }
  if (hasSmallerEligibleUnderPoint && (GENERIC_CONTAINER_TAGS.has(tag) || isLargeAnchorCard)) {
    score -= 38;
  }

  // 5. Mild depth preference among meaningful candidates
  score += Math.min(24, getDomDepth(el) * 1.4);

  return score;
}

export function resolveSmartTarget(
  rawTarget: EventTarget | null,
  clientX?: number,
  clientY?: number
): SmartTargetResult {
  if (!(rawTarget instanceof Element) || isExtensionUI(rawTarget)) {
    return { target: null, candidates: [] };
  }

  // Collect raw hit elements at pointer coordinates + rawTarget
  const hitRoots: Element[] = [];
  if (
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    Number.isFinite(clientX) &&
    Number.isFinite(clientY)
  ) {
    try {
      const stacked = document.elementsFromPoint(clientX, clientY);
      for (const el of stacked) {
        if (!isExtensionUI(el)) hitRoots.push(el);
      }
    } catch {
      // Ignore if coordinates are outside viewport
    }
  }
  if (!hitRoots.includes(rawTarget)) {
    hitRoots.unshift(rawTarget);
  }

  // Build ordered unique candidate set from hit elements and their ancestors
  const seen = new Set<HTMLElement>();
  const allCandidates: HTMLElement[] = [];

  for (const root of hitRoots) {
    const startEl = normalizeHitNode(root);
    let curr: HTMLElement | null = startEl;
    while (curr) {
      const tag = curr.tagName.toLowerCase();
      if (tag === 'body' || tag === 'html') break;
      if (!seen.has(curr) && isEligibleElement(curr)) {
        seen.add(curr);
        allCandidates.push(curr);
      }
      curr = curr.parentElement;
    }
  }

  if (allCandidates.length === 0) {
    return { target: null, candidates: [] };
  }

  let bestTarget = allCandidates[0];
  let bestScore = -Infinity;

  for (const cand of allCandidates) {
    const hasSmaller = allCandidates.some(
      (other) =>
        other !== cand &&
        cand.contains(other) &&
        !isTransparentOverlay(other, window.getComputedStyle(other)) &&
        !isRedundantSingleChildWrapper(other) &&
        !isInlineInsideSemanticLeaf(other) &&
        !isTinyDecorative(other)
    );
    const s = scoreCandidate(cand, hasSmaller);
    if (s > bestScore) {
      bestScore = s;
      bestTarget = cand;
    }
  }

  // Build clean ancestor candidate chain starting from bestTarget upward, skipping pure redundant wrappers
  const chain: HTMLElement[] = [bestTarget];
  let walker = bestTarget.parentElement;
  while (walker) {
    const tag = walker.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html') break;
    if (
      isEligibleElement(walker) &&
      !isRedundantSingleChildWrapper(walker) &&
      !isTransparentOverlay(walker, window.getComputedStyle(walker))
    ) {
      chain.push(walker);
    }
    walker = walker.parentElement;
  }

  return { target: bestTarget, candidates: chain };
}

export function getNextMeaningfulParent(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement;
  let fallback: HTMLElement | null = null;
  while (parent) {
    const tag = parent.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html') return fallback;
    if (isEligibleElement(parent)) {
      if (!fallback) fallback = parent;
      if (
        !isRedundantSingleChildWrapper(parent) &&
        !isTransparentOverlay(parent, window.getComputedStyle(parent))
      ) {
        return parent;
      }
    }
    parent = parent.parentElement;
  }
  return fallback;
}
