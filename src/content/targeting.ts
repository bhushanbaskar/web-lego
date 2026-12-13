import { isEligibleElement, isExtensionUI, SVG_CHILD_TAGS } from './identifier';

const INTERACTIVE_TAGS = new Set([
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'summary',
  'label',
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

const SWAP_SLOT_ATTR = 'data-web-lego-swap-slot';
const SWAP_ITEM_ATTR = 'data-web-lego-swap-item';

export interface NavigatorCapabilities {
  canGoUp: boolean;
  canGoDown: boolean;
  canGoLeft: boolean;
  canGoRight: boolean;
  siblingIndex: number;
  siblingCount: number;
  childCount: number;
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

function isInteractiveElement(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  if (INTERACTIVE_TAGS.has(tag)) return true;
  const role = el.getAttribute('role');
  if (role === 'button' || role === 'link' || role === 'tab' || role === 'menuitem') {
    return true;
  }
  return el.hasAttribute('onclick');
}

function isSwapyInfrastructure(el: Element): boolean {
  return (
    el.hasAttribute(SWAP_SLOT_ATTR) ||
    (el.hasAttribute('data-swapy-slot') && !el.hasAttribute(SWAP_ITEM_ATTR))
  );
}

/**
 * Checks whether an absolutely/fixed positioned element acts solely as a
 * full-parent invisible click/overlay mask with no visual styling or content.
 */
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

function isInlineInsideSemanticLeaf(el: HTMLElement): HTMLElement | null {
  const tag = el.tagName.toLowerCase();
  if (!INLINE_FORMATTING_TAGS.has(tag)) return null;

  const parent = el.parentElement;
  if (!parent || !(parent instanceof HTMLElement)) return null;
  const parentTag = parent.tagName.toLowerCase();
  const parentIsSemanticLeaf =
    isInteractiveElement(parent) ||
    /^h[1-6]$/.test(parentTag) ||
    parentTag === 'p' ||
    parentTag === 'li';
  if (!parentIsSemanticLeaf) return null;

  const cs = window.getComputedStyle(el);
  if (cs.display !== 'inline') return null;
  if (hasVisualBox(cs) || isInteractiveElement(el)) return null;
  return isEligibleElement(parent) ? parent : null;
}

function isTinyDecorativeInsideControl(el: HTMLElement): HTMLElement | null {
  const rect = el.getBoundingClientRect();
  if (rect.width >= 10 && rect.height >= 10) return null;
  if (hasDirectNonWhitespaceText(el) || isInteractiveElement(el) || el.children.length > 0) {
    return null;
  }
  const control = el.closest('button, a, [role="button"]');
  if (control instanceof HTMLElement && isEligibleElement(control)) {
    return control;
  }
  return null;
}

function normalizeHitCandidate(raw: Element): HTMLElement | null {
  if (isExtensionUI(raw)) return null;

  let current: Element | null = raw;
  const tag = current.tagName.toLowerCase();

  if (SVG_CHILD_TAGS.has(tag)) {
    const svg = current.closest('svg');
    if (svg) current = svg;
  }

  if (current.tagName.toLowerCase() === 'svg') {
    const interactiveParent = current.closest('button, a, [role="button"]');
    if (interactiveParent instanceof HTMLElement && isEligibleElement(interactiveParent)) {
      const ir = interactiveParent.getBoundingClientRect();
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
  let el: HTMLElement = current;

  if (isSwapyInfrastructure(el)) {
    const innerItem = el.querySelector(`[${SWAP_ITEM_ATTR}="true"]`);
    if (innerItem instanceof HTMLElement && isEligibleElement(innerItem)) {
      el = innerItem;
    } else {
      return null;
    }
  }

  if (!isEligibleElement(el)) return null;

  const inlineOwner = isInlineInsideSemanticLeaf(el);
  if (inlineOwner) return inlineOwner;

  const tinyOwner = isTinyDecorativeInsideControl(el);
  if (tinyOwner) return tinyOwner;

  return el;
}

/**
 * Predictable DOM hit-testing: identifies the actual eligible element under the
 * pointer while filtering Web Lego UI, non-selectable nodes, transparent overlays,
 * and internal Swapy slot wrappers. Never promotes to a parent wrapper/container
 * simply based on bounding box size or layout rules.
 */
export function resolveElementAtPoint(
  rawTarget: EventTarget | null,
  clientX?: number,
  clientY?: number
): HTMLElement | null {
  if (!(rawTarget instanceof Element) || isExtensionUI(rawTarget)) {
    return null;
  }

  const hitStack: Element[] = [];
  if (
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    Number.isFinite(clientX) &&
    Number.isFinite(clientY)
  ) {
    try {
      const stacked = document.elementsFromPoint(clientX, clientY);
      for (const el of stacked) {
        if (!isExtensionUI(el)) {
          hitStack.push(el);
        }
      }
    } catch {
      // Ignore if coordinates fall outside viewport
    }
  }

  if (!hitStack.includes(rawTarget)) {
    hitStack.unshift(rawTarget);
  }

  let fallbackOverlay: HTMLElement | null = null;

  for (const node of hitStack) {
    const candidate = normalizeHitCandidate(node);
    if (!candidate) continue;

    const cs = window.getComputedStyle(candidate);
    if (cs.pointerEvents === 'none') continue;

    if (isTransparentOverlay(candidate, cs)) {
      if (!fallbackOverlay) fallbackOverlay = candidate;
      continue;
    }

    return candidate;
  }

  return fallbackOverlay;
}

/**
 * Walks up the DOM while transparently skipping Web Lego / Swapy internal slot
 * wrappers so hierarchy navigation operates purely on the webpage's real nodes.
 */
function getRealParentElement(node: HTMLElement): HTMLElement | null {
  let curr = node.parentElement;
  while (curr) {
    if (isSwapyInfrastructure(curr)) {
      curr = curr.parentElement;
      continue;
    }
    if (
      curr.id === 'web-lego-portal-layer' ||
      curr.hasAttribute('data-web-lego-portal') ||
      isExtensionUI(curr)
    ) {
      return null;
    }
    return curr;
  }
  return null;
}

function unwrapSwapySlots(container: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (isExtensionUI(child) || child.hasAttribute('data-web-lego-placeholder')) continue;
    if (isSwapyInfrastructure(child)) {
      const nested = Array.from(child.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement
      );
      for (const inner of nested) {
        if (isEligibleElement(inner)) {
          result.push(inner);
        }
      }
      continue;
    }
    if (isEligibleElement(child)) {
      result.push(child);
    }
  }
  return result;
}

export function getEligibleChildren(el: HTMLElement): HTMLElement[] {
  if (!el.isConnected || isExtensionUI(el)) return [];
  return unwrapSwapySlots(el);
}

/**
 * UP: Selects the nearest eligible parent element (excluding body/html, scripts,
 * Web Lego UI, portal layer, and temporary Swapy slot wrappers).
 */
export function getNavigatorParent(
  el: HTMLElement,
  flowAnchor?: HTMLElement
): HTMLElement | null {
  const start = flowAnchor && flowAnchor.isConnected ? flowAnchor : el;
  let parent = getRealParentElement(start);
  while (parent) {
    const tag = parent.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html') return null;
    if (!isSwapyInfrastructure(parent) && isEligibleElement(parent)) {
      return parent;
    }
    parent = getRealParentElement(parent);
  }
  return null;
}

/**
 * DOWN: Selects an eligible child of the element. If a specific child was
 * previously navigated UP from (`preferredChild`), returns to it; otherwise picks
 * the first eligible child.
 */
export function getNavigatorChild(
  el: HTMLElement,
  preferredChild?: HTMLElement | null
): HTMLElement | null {
  const children = getEligibleChildren(el);
  if (children.length === 0) return null;
  if (preferredChild && preferredChild.isConnected && children.includes(preferredChild)) {
    return preferredChild;
  }
  return children[0];
}

/**
 * LEFT / RIGHT: Navigates to the previous or next eligible sibling sharing the
 * same real parent container (wrapping around at both ends).
 */
export function getNavigatorSibling(
  el: HTMLElement,
  direction: 'prev' | 'next',
  flowAnchor?: HTMLElement
): HTMLElement | null {
  const anchor = flowAnchor && flowAnchor.isConnected ? flowAnchor : el;
  const parent = getRealParentElement(anchor);
  if (!parent || parent.tagName.toLowerCase() === 'html') return null;

  const siblings = getEligibleChildren(parent);
  if (siblings.length <= 1) return null;

  const idx = siblings.indexOf(el);
  if (idx === -1) return null;

  const delta = direction === 'next' ? 1 : -1;
  const nextIdx = (idx + delta + siblings.length) % siblings.length;
  return siblings[nextIdx];
}

export function getNavigatorCapabilities(
  el: HTMLElement | null,
  flowAnchor?: HTMLElement
): NavigatorCapabilities {
  if (!el || !el.isConnected) {
    return {
      canGoUp: false,
      canGoDown: false,
      canGoLeft: false,
      canGoRight: false,
      siblingIndex: -1,
      siblingCount: 0,
      childCount: 0,
    };
  }

  const anchor = flowAnchor && flowAnchor.isConnected ? flowAnchor : el;
  const parent = getNavigatorParent(el, anchor);
  const children = getEligibleChildren(el);

  const siblingContainer = getRealParentElement(anchor);
  const siblings =
    siblingContainer && siblingContainer.tagName.toLowerCase() !== 'html'
      ? getEligibleChildren(siblingContainer)
      : [];
  const siblingIndex = siblings.indexOf(el);
  const hasMultipleSiblings = siblings.length > 1 && siblingIndex !== -1;

  return {
    canGoUp: Boolean(parent),
    canGoDown: children.length > 0,
    canGoLeft: hasMultipleSiblings,
    canGoRight: hasMultipleSiblings,
    siblingIndex,
    siblingCount: siblings.length,
    childCount: children.length,
  };
}
