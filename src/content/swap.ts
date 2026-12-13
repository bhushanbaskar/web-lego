import { createSwapy, Swapy } from 'swapy';
import { ContainerOrderEdit, ElementFingerprint } from '../shared/types';
import { PageEditorEngine } from './editor';
import {
  createFingerprint,
  findElementByFingerprint,
  getCleanClasses,
  getElementKey,
  isExtensionUI,
} from './identifier';

const SWAP_STYLE_ID = 'web-lego-swap-style';
const SWAP_SLOT_ATTR = 'data-web-lego-swap-slot';
const SWAP_ITEM_ATTR = 'data-web-lego-swap-item';

const DISQUALIFIED_ITEM_TAGS = new Set([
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
  'hr',
  'wbr',
  'svg',
  'path',
  'option',
  'optgroup',
  'thead',
  'tbody',
  'tfoot',
  'colgroup',
  'col',
  'tr',
  'td',
  'th',
  'input',
  'textarea',
  'select',
]);

const DISQUALIFIED_CONTAINER_TAGS = new Set([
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
  'svg',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'select',
  'datalist',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'span',
  'a',
  'button',
  'label',
]);

interface ContainerBaseline {
  key: string;
  fingerprint: ElementFingerprint;
  items: HTMLElement[];
}

interface PreSwapyInlineBackup {
  transform: string;
  transformOrigin: string;
  position: string;
  zIndex: string;
  borderRadius: string;
}

export interface SwappableTarget {
  item: HTMLElement;
  container: HTMLElement;
  siblings: HTMLElement[];
}

export interface SwapGroup {
  container: HTMLElement;
  candidates: HTMLElement[];
  allItems: HTMLElement[];
}

export interface SwapCallbacks {
  onSwapStart?: () => void;
  onSwapCommitted: (
    containerKey: string,
    fingerprint: ElementFingerprint,
    order: number[]
  ) => void;
  onSwapEnd?: (hasChanged: boolean) => void;
  onAnimationSettled?: () => void;
}

export function isEligibleSwapItem(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (isExtensionUI(el)) return false;
  if (
    el.id === 'web-lego-portal-layer' ||
    el.hasAttribute('data-web-lego-portal') ||
    el.hasAttribute('data-web-lego-placeholder') ||
    el.hasAttribute(SWAP_SLOT_ATTR)
  ) {
    return false;
  }

  const tag = el.tagName.toLowerCase();
  if (DISQUALIFIED_ITEM_TAGS.has(tag)) return false;
  if (el.isContentEditable) return false;

  const cs = window.getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return false;
  if (cs.position === 'fixed' || cs.position === 'sticky') return false;

  const rect = el.getBoundingClientRect();
  if (rect.width < 12 || rect.height < 12) return false;

  return true;
}

function getEligibleChildren(container: HTMLElement): HTMLElement[] {
  const children: HTMLElement[] = [];
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (isExtensionUI(child)) continue;
    if (child.hasAttribute(SWAP_SLOT_ATTR)) {
      const inner = child.firstElementChild;
      if (inner instanceof HTMLElement && isEligibleSwapItem(inner)) {
        children.push(inner);
      }
      continue;
    }
    if (isEligibleSwapItem(child)) {
      children.push(child);
    }
  }
  return children;
}

function hasMixedProseText(container: HTMLElement): boolean {
  for (const node of Array.from(container.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim().length > 0) {
      return true;
    }
  }
  return false;
}

function evaluateContainer(
  container: HTMLElement,
  candidateItem: HTMLElement
): { eligible: HTMLElement[]; score: number } | null {
  if (!container.isConnected || isExtensionUI(container)) return null;
  if (container.hasAttribute('data-web-lego-portal') || container.hasAttribute(SWAP_SLOT_ATTR)) {
    return null;
  }
  const tag = container.tagName.toLowerCase();
  if (DISQUALIFIED_CONTAINER_TAGS.has(tag)) return null;
  if (container.isContentEditable) return null;

  const cs = window.getComputedStyle(container);
  if (cs.display === 'none' || cs.visibility === 'hidden') return null;
  if (hasMixedProseText(container)) return null;

  const eligible = getEligibleChildren(container);
  if (eligible.length < 2 || eligible.length > 60) return null;
  if (!eligible.includes(candidateItem)) return null;

  const isFlexOrGrid = cs.display.includes('flex') || cs.display.includes('grid');
  const firstTag = eligible[0].tagName;
  const allSameTag = eligible.every((el) => el.tagName === firstTag);

  const firstClasses = new Set(getCleanClasses(eligible[0]));
  const sharedClasses = Array.from(firstClasses).filter((cls) =>
    eligible.every((el) => el.classList.contains(cls))
  );
  const hasSharedClass = sharedClasses.length > 0;

  const childTags = new Set(eligible.map((el) => el.tagName.toLowerCase()));
  const hasHeading = Array.from(childTags).some((t) => /^h[1-6]$/.test(t));
  const hasProse = childTags.has('p');
  const looksLikeCardInternals = !allSameTag && !hasSharedClass && hasHeading && hasProse;

  if (looksLikeCardInternals) return null;

  // Reject block containers with arbitrary non-card divs (e.g. .label + .value)
  if (!isFlexOrGrid && !hasSharedClass && tag !== 'ul' && tag !== 'ol' && tag !== 'nav') {
    return null;
  }

  let score = 0;
  if (isFlexOrGrid && hasSharedClass) score = 5;
  else if (isFlexOrGrid && allSameTag) score = 4;
  else if (hasSharedClass || tag === 'ul' || tag === 'ol' || tag === 'nav') score = 3;
  else if (isFlexOrGrid) score = 2;

  return score > 0 ? { eligible, score } : null;
}

function moveNodePreservingState(
  parent: HTMLElement,
  node: Node,
  refNode: Node | null = null
): void {
  const maybeMoveBefore = (
    parent as HTMLElement & {
      moveBefore?: (movedNode: Node, referenceNode: Node | null) => void;
    }
  ).moveBefore;
  if (typeof maybeMoveBefore === 'function') {
    try {
      maybeMoveBefore.call(parent, node, refNode);
      return;
    } catch {
      // Fallback to insertBefore if cross-root or unsupported
    }
  }
  parent.insertBefore(node, refNode);
}

export class SwapManager {
  private editor: PageEditorEngine;
  private baselines = new WeakMap<HTMLElement, ContainerBaseline>();
  private trackedContainers = new Map<string, HTMLElement>();
  private containerKeys = new WeakMap<HTMLElement, string>();

  private activeContainer: HTMLElement | null = null;
  private activeSwapy: Swapy | null = null;
  private isDragging = false;
  private settleTimer: number | null = null;
  private lastSwapActivityAt = 0;
  private preSwapyInline = new WeakMap<HTMLElement, PreSwapyInlineBackup>();
  private preSwapyDescInline = new WeakMap<HTMLElement, PreSwapyInlineBackup>();
  private preSwapyImgPointerEvents = new WeakMap<HTMLImageElement, string>();

  constructor(editor: PageEditorEngine) {
    this.editor = editor;
  }

  injectSwapStyles(): void {
    if (document.getElementById(SWAP_STYLE_ID)) return;
    const styleEl = document.createElement('style');
    styleEl.id = SWAP_STYLE_ID;
    styleEl.setAttribute('data-web-lego-ui', 'true');
    styleEl.textContent = `
      [${SWAP_SLOT_ATTR}="true"] {
        transition: outline-color 140ms ease, background-color 140ms ease;
      }
      [${SWAP_ITEM_ATTR}="true"] {
        cursor: grab !important;
        user-select: none !important;
        -webkit-user-select: none !important;
      }
      [${SWAP_ITEM_ATTR}="true"][data-swapy-dragging] {
        cursor: grabbing !important;
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.32), 0 0 0 2px #0099ff !important;
        opacity: 0.94 !important;
      }
      [${SWAP_SLOT_ATTR}="true"][data-swapy-highlighted] {
        outline: 2px dashed #0099ff !important;
        outline-offset: 3px !important;
        background: rgba(0, 153, 255, 0.08) !important;
        border-radius: 10px !important;
      }
    `;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  removeSwapStyles(): void {
    document.getElementById(SWAP_STYLE_ID)?.remove();
  }

  isActiveDragging(): boolean {
    return this.isDragging;
  }

  getActiveContainer(): HTMLElement | null {
    return this.activeContainer;
  }

  private ensureBaseline(container: HTMLElement): ContainerBaseline {
    const existing = this.baselines.get(container);
    if (existing) {
      return existing;
    }
    const fingerprint = createFingerprint(container);
    let key = getElementKey(fingerprint);
    if (this.trackedContainers.has(key) && this.trackedContainers.get(key) !== container) {
      key = `${key}__swap_${Math.random().toString(36).slice(2, 7)}`;
    }
    const items = getEligibleChildren(container);
    const baseline: ContainerBaseline = { key, fingerprint, items };
    this.baselines.set(container, baseline);
    this.trackedContainers.set(key, container);
    this.containerKeys.set(container, key);
    return baseline;
  }

  private getLiveContainer(
    key: string,
    fingerprint?: ElementFingerprint
  ): HTMLElement | null {
    const cached = this.trackedContainers.get(key);
    if (cached && cached.isConnected) {
      return cached;
    }
    if (fingerprint) {
      const found = findElementByFingerprint(fingerprint);
      if (found) {
        this.ensureBaseline(found);
        this.trackedContainers.set(key, found);
        this.containerKeys.set(found, key);
        return found;
      }
    }
    return null;
  }

  findSwapGroupForElement(
    selectedEl: HTMLElement,
    flowAnchor?: HTMLElement
  ): SwapGroup | null {
    if (!selectedEl.isConnected || isExtensionUI(selectedEl)) return null;
    if (!isEligibleSwapItem(selectedEl)) return null;

    const anchor = flowAnchor && flowAnchor.isConnected ? flowAnchor : selectedEl;
    let parent = anchor.parentElement;
    while (parent && parent.hasAttribute(SWAP_SLOT_ATTR)) {
      parent = parent.parentElement;
    }
    if (!parent || !(parent instanceof HTMLElement)) return null;

    const evalResult = evaluateContainer(parent, selectedEl);
    if (!evalResult) return null;

    // When a container mixes matching-class cards with a single odd child, prefer siblings sharing classes
    const myClasses = getCleanClasses(selectedEl);
    let compatible = evalResult.eligible;
    if (myClasses.length > 0) {
      const classMatched = evalResult.eligible.filter(
        (el) => el === selectedEl || getCleanClasses(el).some((cls) => myClasses.includes(cls))
      );
      if (classMatched.length >= 2) {
        compatible = classMatched;
      }
    }

    const candidates = compatible.filter((el) => el !== selectedEl);
    if (candidates.length === 0) return null;

    return {
      container: parent,
      candidates,
      allItems: evalResult.eligible,
    };
  }

  /**
   * Swaps two eligible sibling elements via Swapy's slot/order model while
   * preserving original DOM element identity and animating smoothly.
   */
  swapPair(
    container: HTMLElement,
    sourceEl: HTMLElement,
    targetEl: HTMLElement,
    callbacks: SwapCallbacks
  ): boolean {
    if (sourceEl === targetEl || !sourceEl.isConnected || !targetEl.isConnected) {
      return false;
    }
    if (this.isDragging) return false;

    const activated = this.activateContainer(container, callbacks);
    if (!activated) return false;

    const baseline = this.ensureBaseline(container);
    const slotA = sourceEl.parentElement;
    const slotB = targetEl.parentElement;
    if (
      !(slotA instanceof HTMLElement) ||
      !(slotB instanceof HTMLElement) ||
      !slotA.hasAttribute(SWAP_SLOT_ATTR) ||
      !slotB.hasAttribute(SWAP_SLOT_ATTR) ||
      slotA === slotB
    ) {
      this.teardownActiveContainer();
      return false;
    }

    const rectABefore = sourceEl.getBoundingClientRect();
    const rectBBefore = targetEl.getBoundingClientRect();

    this.lastSwapActivityAt = Date.now();
    callbacks.onSwapStart?.();

    moveNodePreservingState(slotB, sourceEl, null);
    moveNodePreservingState(slotA, targetEl, null);

    // Compute updated slot order relative to baseline items
    const slots = Array.from(container.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.hasAttribute(SWAP_SLOT_ATTR)
    );
    const order: number[] = [];
    for (const slot of slots) {
      const item = slot.querySelector(`[${SWAP_ITEM_ATTR}="true"]`);
      if (item instanceof HTMLElement) {
        const idx = baseline.items.indexOf(item);
        if (idx !== -1) order.push(idx);
      }
    }

    if (order.length === baseline.items.length) {
      callbacks.onSwapCommitted(baseline.key, baseline.fingerprint, order);
    }

    // Smooth FLIP exchange animation via Web Animations API
    const rectAAfter = sourceEl.getBoundingClientRect();
    const rectBAfter = targetEl.getBoundingClientRect();
    const dxA = rectABefore.left - rectAAfter.left;
    const dyA = rectABefore.top - rectAAfter.top;
    const dxB = rectBBefore.left - rectBAfter.left;
    const dyB = rectBBefore.top - rectBAfter.top;

    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    try {
      sourceEl.animate?.(
        [
          { transform: `translate(${dxA}px, ${dyA}px)` },
          { transform: 'translate(0px, 0px)' },
        ],
        { duration: 260, easing }
      );
      targetEl.animate?.(
        [
          { transform: `translate(${dxB}px, ${dyB}px)` },
          { transform: 'translate(0px, 0px)' },
        ],
        { duration: 260, easing }
      );
    } catch {
      // Ignore if WAAPI is unavailable
    }

    if (this.settleTimer !== null) {
      window.clearTimeout(this.settleTimer);
    }
    this.settleTimer = window.setTimeout(() => {
      this.settleTimer = null;
      this.teardownActiveContainer(callbacks.onAnimationSettled);
      callbacks.onSwapEnd?.(true);
    }, 280);

    return true;
  }

  findSwappableTarget(rawTarget: EventTarget | null): SwappableTarget | null {
    if (!(rawTarget instanceof Element)) return null;
    if (isExtensionUI(rawTarget)) return null;

    // Fast path when hovering/clicking inside the currently active Swapy container
    if (this.activeContainer && this.activeContainer.isConnected) {
      // If pointer landed on gap/padding of activeContainer itself, stay within this
      // container rather than accidentally escalating to an outer grandparent container.
      if (rawTarget === this.activeContainer) {
        return null;
      }

      const activeSlot = rawTarget.closest(`[${SWAP_SLOT_ATTR}="true"]`);
      if (
        activeSlot instanceof HTMLElement &&
        activeSlot.parentElement === this.activeContainer
      ) {
        const activeItem =
          rawTarget.closest(`[${SWAP_ITEM_ATTR}="true"]`) ??
          activeSlot.querySelector(`[${SWAP_ITEM_ATTR}="true"]`);
        if (
          activeItem instanceof HTMLElement &&
          activeItem.parentElement === activeSlot
        ) {
          const baseline = this.ensureBaseline(this.activeContainer);
          return {
            item: activeItem,
            container: this.activeContainer,
            siblings: baseline.items,
          };
        }
        return null;
      }
    }

    let curr: Element | null = rawTarget;

    while (curr && curr.tagName.toLowerCase() !== 'body' && curr.tagName.toLowerCase() !== 'html') {
      if (curr instanceof HTMLElement && !curr.hasAttribute(SWAP_SLOT_ATTR)) {
        const parent = curr.parentElement;
        if (parent instanceof HTMLElement) {
          const evalResult = evaluateContainer(parent, curr);
          if (evalResult) {
            return {
              item: curr,
              container: parent,
              siblings: evalResult.eligible,
            };
          }
        }
      }
      curr = curr.parentElement;
    }

    return null;
  }

  activateContainer(container: HTMLElement, callbacks: SwapCallbacks): boolean {
    if (this.activeContainer === container && this.activeSwapy) {
      return true;
    }
    if (this.isDragging) return false;

    this.teardownActiveContainer(callbacks.onAnimationSettled);
    this.injectSwapStyles();

    const baseline = this.ensureBaseline(container);
    const currentItems = getEligibleChildren(container);
    if (currentItems.length < 2) return false;

    const parentCs = window.getComputedStyle(container);
    const isGrid = parentCs.display.includes('grid');

    // Wrap each live sibling item in a temporary Swapy slot shell (no cloning!)
    currentItems.forEach((item, slotIdx) => {
      const origIdx = baseline.items.indexOf(item);
      if (origIdx === -1) return;

      const itemCs = window.getComputedStyle(item);
      const slot = document.createElement('div');
      slot.setAttribute(SWAP_SLOT_ATTR, 'true');
      slot.setAttribute('data-swapy-slot', `wl-slot-${slotIdx}`);

      if (isGrid) {
        slot.style.display = 'grid';
        slot.style.gridTemplateColumns = 'minmax(0, 1fr)';
      } else if (itemCs.display === 'inline' || itemCs.display === 'inline-block') {
        slot.style.display = 'inline-block';
      } else {
        slot.style.display = 'block';
      }

      if (itemCs.flexGrow && itemCs.flexGrow !== '0') slot.style.flexGrow = itemCs.flexGrow;
      if (itemCs.flexShrink && itemCs.flexShrink !== '1') slot.style.flexShrink = itemCs.flexShrink;
      if (itemCs.flexBasis && itemCs.flexBasis !== 'auto') slot.style.flexBasis = itemCs.flexBasis;
      if (itemCs.alignSelf && itemCs.alignSelf !== 'auto') slot.style.alignSelf = itemCs.alignSelf;
      if (itemCs.gridColumn && itemCs.gridColumn !== 'auto') slot.style.gridColumn = itemCs.gridColumn;
      if (itemCs.gridRow && itemCs.gridRow !== 'auto') slot.style.gridRow = itemCs.gridRow;

      if (!this.preSwapyInline.has(item)) {
        this.preSwapyInline.set(item, {
          transform: item.style.transform,
          transformOrigin: item.style.transformOrigin,
          position: item.style.position,
          zIndex: item.style.zIndex,
          borderRadius: item.style.borderRadius,
        });
      }
      for (const desc of Array.from(item.querySelectorAll('*'))) {
        if (desc instanceof HTMLElement && !this.preSwapyDescInline.has(desc)) {
          this.preSwapyDescInline.set(desc, {
            transform: desc.style.transform,
            transformOrigin: desc.style.transformOrigin,
            position: desc.style.position,
            zIndex: desc.style.zIndex,
            borderRadius: desc.style.borderRadius,
          });
        }
        if (desc instanceof HTMLImageElement && !this.preSwapyImgPointerEvents.has(desc)) {
          this.preSwapyImgPointerEvents.set(desc, desc.style.pointerEvents);
        }
      }

      item.setAttribute('data-swapy-item', `wl-item-${origIdx}`);
      item.setAttribute(SWAP_ITEM_ATTR, 'true');

      container.insertBefore(slot, item);
      moveNodePreservingState(slot, item, null);
    });

    const swapy = createSwapy(container, {
      animation: 'dynamic',
      swapMode: 'drop',
      enabled: true,
      dragOnHold: false,
      autoScrollOnDrag: false,
    });

    swapy.onSwapStart(() => {
      if (this.settleTimer !== null) {
        window.clearTimeout(this.settleTimer);
        this.settleTimer = null;
      }
      this.isDragging = true;
      this.lastSwapActivityAt = Date.now();
      callbacks.onSwapStart?.();
    });

    swapy.onSwap((evt) => {
      this.lastSwapActivityAt = Date.now();
      const order: number[] = [];
      for (const entry of evt.newSlotItemMap.asArray) {
        const match = entry.item.match(/^wl-item-(\d+)$/);
        if (match) {
          order.push(Number(match[1]));
        }
      }
      if (order.length === baseline.items.length) {
        callbacks.onSwapCommitted(baseline.key, baseline.fingerprint, order);
      }
    });

    swapy.onSwapEnd((evt) => {
      this.isDragging = false;
      this.lastSwapActivityAt = Date.now();
      this.restoreContainerImages(container);
      callbacks.onSwapEnd?.(evt.hasChanged);
      if (this.settleTimer !== null) {
        window.clearTimeout(this.settleTimer);
      }
      this.settleTimer = window.setTimeout(() => {
        this.settleTimer = null;
        this.restorePreSwapyInlineForContainer(container);
        this.teardownActiveContainer(callbacks.onAnimationSettled);
      }, 360);
    });

    this.activeContainer = container;
    this.activeSwapy = swapy;
    return true;
  }

  private restoreContainerImages(container: HTMLElement): void {
    for (const img of Array.from(container.querySelectorAll('img'))) {
      if (!(img instanceof HTMLImageElement)) continue;
      if (this.preSwapyImgPointerEvents.has(img)) {
        img.style.pointerEvents = this.preSwapyImgPointerEvents.get(img) ?? '';
      } else if (img.style.pointerEvents === 'none') {
        img.style.pointerEvents = '';
      }
    }
  }

  private restoreItemInline(item: HTMLElement): void {
    const saved = this.preSwapyInline.get(item);
    if (!saved) {
      item.style.transform = '';
      item.style.transformOrigin = '';
      item.style.position = '';
      item.style.zIndex = '';
      item.style.borderRadius = '';
    } else {
      item.style.transform = saved.transform;
      item.style.transformOrigin = saved.transformOrigin;
      item.style.position = saved.position;
      item.style.zIndex = saved.zIndex;
      item.style.borderRadius = saved.borderRadius;
    }

    for (const desc of Array.from(item.querySelectorAll('*'))) {
      if (!(desc instanceof HTMLElement)) continue;
      const savedDesc = this.preSwapyDescInline.get(desc);
      if (savedDesc && desc.style.transformOrigin === '0px 0px') {
        desc.style.transform = savedDesc.transform;
        desc.style.transformOrigin = savedDesc.transformOrigin;
        desc.style.position = savedDesc.position;
        desc.style.zIndex = savedDesc.zIndex;
        desc.style.borderRadius = savedDesc.borderRadius;
      }
    }
  }

  private restorePreSwapyInlineForContainer(container: HTMLElement): void {
    const baseline = this.baselines.get(container);
    if (!baseline) return;
    for (const item of baseline.items) {
      if (item.isConnected) {
        this.restoreItemInline(item);
      }
    }
    this.restoreContainerImages(container);
  }

  teardownActiveContainer(onReconcileAfterCleanup?: () => void): void {
    if (this.settleTimer !== null) {
      window.clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
    this.isDragging = false;

    const container = this.activeContainer;
    const swapy = this.activeSwapy;
    this.activeContainer = null;
    this.activeSwapy = null;

    if (swapy) {
      try {
        swapy.enable(false);
        swapy.destroy();
      } catch {
        // Ignore if DOM already detached
      }
    }

    if (container && container.isConnected) {
      const slots = Array.from(container.children).filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && child.hasAttribute(SWAP_SLOT_ATTR)
      );

      const unwrappedItems: HTMLElement[] = [];
      for (const slot of slots) {
        slot.removeAttribute('data-swapy-highlighted');
        for (const item of Array.from(slot.children)) {
          if (item instanceof HTMLElement) {
            item.removeAttribute('data-swapy-item');
            item.removeAttribute('data-swapy-dragging');
            item.removeAttribute(SWAP_ITEM_ATTR);
            this.restoreItemInline(item);
            this.preSwapyInline.delete(item);
            moveNodePreservingState(container, item, slot);
            unwrappedItems.push(item);
          }
        }
        slot.remove();
      }

      this.restoreContainerImages(container);
      container.style.userSelect = '';
      container.style.webkitUserSelect = '';
      onReconcileAfterCleanup?.();

      // Guard against a final Swapy requestAnimationFrame tick firing right after destroy()
      if (Date.now() - this.lastSwapActivityAt < 450 && unwrappedItems.length > 0) {
        window.requestAnimationFrame(() => {
          if (this.activeContainer === container) return;
          for (const item of unwrappedItems) {
            if (item.isConnected && !this.editor.getKeyForElement(item)) {
              if (item.style.transformOrigin === '0px 0px') {
                item.style.transform = '';
                item.style.transformOrigin = '';
                item.style.position = '';
                item.style.zIndex = '';
                item.style.borderRadius = '';
              }
            }
          }
        });
      }
    }
  }

  deactivate(): void {
    this.teardownActiveContainer();
    this.removeSwapStyles();
  }

  private applyOrderToContainer(container: HTMLElement, order: number[]): void {
    const baseline = this.ensureBaseline(container);
    const total = baseline.items.length;
    if (order.length !== total) return;

    const slots = Array.from(container.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.hasAttribute(SWAP_SLOT_ATTR)
    );

    if (this.activeContainer === container && this.activeSwapy && slots.length === total) {
      let movedAny = false;
      order.forEach((origIdx, slotPos) => {
        const item = baseline.items[origIdx];
        const slot = slots[slotPos];
        if (item && slot && item.parentElement !== slot) {
          moveNodePreservingState(slot, item, null);
          movedAny = true;
        }
      });
      if (movedAny) {
        this.activeSwapy.update();
      }
      return;
    }

    // Reorder live DOM children in-place without cloning, preserving unrelated siblings
    const flowNodes = order
      .map((origIdx) => baseline.items[origIdx])
      .filter((el): el is HTMLElement => Boolean(el && el.isConnected))
      .map((el) => this.editor.getFlowNode(el));

    if (flowNodes.length === 0) return;

    const flowSet = new Set<Node>(flowNodes);
    let anchor: Node | null = null;
    const childList = Array.from(container.children);
    for (let i = childList.length - 1; i >= 0; i--) {
      if (flowSet.has(childList[i])) {
        anchor = childList[i].nextSibling;
        break;
      }
    }

    const marker = document.createComment('wl-swap-anchor');
    container.insertBefore(marker, anchor);
    for (const node of flowNodes) {
      moveNodePreservingState(container, node, marker);
    }
    marker.remove();
  }

  reconcileSwaps(swaps: Record<string, ContainerOrderEdit>): { unresolvedKeys: string[] } {
    for (const [key, container] of this.trackedContainers.entries()) {
      if (!swaps[key] && container.isConnected) {
        const baseline = this.baselines.get(container);
        if (baseline) {
          const identity = baseline.items.map((_, idx) => idx);
          this.applyOrderToContainer(container, identity);
        }
      }
    }

    const unresolvedKeys: string[] = [];
    for (const [key, edit] of Object.entries(swaps)) {
      const container = this.getLiveContainer(key, edit.fingerprint);
      if (!container) {
        unresolvedKeys.push(key);
        continue;
      }
      this.applyOrderToContainer(container, edit.order);
    }

    return { unresolvedKeys };
  }

  resetAllSwaps(): void {
    this.teardownActiveContainer();
    for (const container of this.trackedContainers.values()) {
      if (!container.isConnected) continue;
      const baseline = this.baselines.get(container);
      if (baseline) {
        const identity = baseline.items.map((_, idx) => idx);
        this.applyOrderToContainer(container, identity);
      }
    }
    this.trackedContainers.clear();
  }
}

export function isIdentityOrder(order: number[]): boolean {
  return order.every((val, idx) => val === idx);
}
