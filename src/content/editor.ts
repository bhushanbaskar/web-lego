import {
  ElementEdit,
  ElementFingerprint,
  LayoutOverrides,
  StyleOverrides,
} from '../shared/types';
import {
  createFingerprint,
  findElementByFingerprint,
  getElementKey,
} from './identifier';

const PORTAL_LAYER_ID = 'web-lego-portal-layer';

const MANAGED_CSS_PROPERTIES = [
  'display',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'z-index',
  'pointer-events',
  'translate',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'box-sizing',
  'color',
  'background-color',
  'border-color',
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'text-align',
  'border-radius',
  'border-width',
  'border-style',
  'opacity',
  'box-shadow',
  'padding',
  'margin',
] as const;

const SKIP_DESCENDANT_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'img',
  'video',
  'audio',
  'canvas',
  'iframe',
  'br',
  'hr',
  'input',
]);

const TEXT_ELEMENT_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'span',
  'a',
  'button',
  'label',
  'li',
  'td',
  'th',
  'strong',
  'em',
  'small',
  'blockquote',
  'code',
  'pre',
  'figcaption',
  'dt',
  'dd',
]);

interface InlinePropBackup {
  value: string;
  priority: string;
}

interface ElementBaseline {
  hadStyleAttr: boolean;
  props: Record<string, InlinePropBackup>;
  computedDisplay: string;
  computedPosition: string;
  inheritedFontFamily: string;
  inheritedColor: string;
  inheritedLineHeight: string;
}

interface PortalRecord {
  originalParent: HTMLElement;
  originalNextSibling: ChildNode | null;
  placeholder: HTMLElement;
  baseWidth: number;
  baseHeight: number;
  isFixed: boolean;
}

export class PageEditorEngine {
  private baselines = new WeakMap<HTMLElement, ElementBaseline>();
  private trackedElements = new Map<string, HTMLElement>();
  private elementKeys = new WeakMap<HTMLElement, string>();
  private cachedFingerprints = new WeakMap<HTMLElement, ElementFingerprint>();
  private portals = new WeakMap<HTMLElement, PortalRecord>();
  private activePromoted = new Map<HTMLElement, ElementEdit>();
  private propagatedFontTargets = new Map<HTMLElement, Set<HTMLElement>>();

  private ensurePortalLayer(): HTMLDivElement {
    const existing = document.getElementById(PORTAL_LAYER_ID);
    if (existing instanceof HTMLDivElement && existing.isConnected) {
      return existing;
    }
    const layer = document.createElement('div');
    layer.id = PORTAL_LAYER_ID;
    layer.setAttribute('data-web-lego-portal', 'true');
    layer.style.cssText =
      'position: absolute; top: 0; left: 0; width: 0; height: 0; overflow: visible; z-index: 2147483640; pointer-events: none;';
    (document.documentElement || document.body).appendChild(layer);
    return layer;
  }

  private removePortalLayerIfEmpty(): void {
    const layer = document.getElementById(PORTAL_LAYER_ID);
    if (layer && layer.childElementCount === 0) {
      layer.remove();
    }
  }

  ensureBaseline(el: HTMLElement): void {
    if (this.baselines.has(el)) return;
    const props: Record<string, InlinePropBackup> = {};
    for (const prop of MANAGED_CSS_PROPERTIES) {
      props[prop] = {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop),
      };
    }
    const cs = window.getComputedStyle(el);
    this.baselines.set(el, {
      hadStyleAttr: el.hasAttribute('style'),
      props,
      computedDisplay: cs.display,
      computedPosition: cs.position,
      inheritedFontFamily: cs.fontFamily,
      inheritedColor: cs.color,
      inheritedLineHeight: cs.lineHeight,
    });
  }

  getOrRegisterElement(el: HTMLElement): { key: string; fingerprint: ElementFingerprint } {
    this.ensureBaseline(el);
    const existingKey = this.elementKeys.get(el);
    if (existingKey) {
      const cachedFp = this.cachedFingerprints.get(el);
      const fingerprint =
        cachedFp && this.portals.has(el) ? cachedFp : createFingerprint(el);
      this.cachedFingerprints.set(el, fingerprint);
      this.trackedElements.set(existingKey, el);
      return { key: existingKey, fingerprint };
    }
    const fingerprint = createFingerprint(el);
    let key = getElementKey(fingerprint);
    if (this.trackedElements.has(key) && this.trackedElements.get(key) !== el) {
      key = `${key}__${Math.random().toString(36).slice(2, 7)}`;
    }
    this.trackedElements.set(key, el);
    this.elementKeys.set(el, key);
    this.cachedFingerprints.set(el, fingerprint);
    return { key, fingerprint };
  }

  getKeyForElement(el: HTMLElement): string | undefined {
    return this.elementKeys.get(el);
  }

  getLiveElement(key: string, fingerprint?: ElementFingerprint): HTMLElement | null {
    const cached = this.trackedElements.get(key);
    if (cached && cached.isConnected) {
      return cached;
    }
    if (fingerprint) {
      const found = findElementByFingerprint(fingerprint);
      if (found) {
        this.ensureBaseline(found);
        this.trackedElements.set(key, found);
        this.elementKeys.set(found, key);
        this.cachedFingerprints.set(found, fingerprint);
        return found;
      }
    }
    return null;
  }

  private createPlaceholder(el: HTMLElement, rect: DOMRect): HTMLElement {
    const cs = window.getComputedStyle(el);
    const placeholder = document.createElement(
      cs.display === 'inline' || cs.display === 'inline-block' ? 'span' : 'div'
    );
    placeholder.setAttribute('data-web-lego-placeholder', 'true');
    placeholder.setAttribute('aria-hidden', 'true');
    placeholder.style.cssText = [
      `display: ${cs.display === 'none' ? 'block' : cs.display}`,
      `width: ${rect.width}px`,
      `height: ${rect.height}px`,
      `margin-top: ${cs.marginTop}`,
      `margin-right: ${cs.marginRight}`,
      `margin-bottom: ${cs.marginBottom}`,
      `margin-left: ${cs.marginLeft}`,
      `flex-shrink: ${cs.flexShrink}`,
      `flex-grow: ${cs.flexGrow}`,
      `align-self: ${cs.alignSelf}`,
      `grid-column: ${cs.gridColumn}`,
      `grid-row: ${cs.gridRow}`,
      'visibility: hidden',
      'pointer-events: none',
      'box-sizing: border-box',
    ].join('; ');
    return placeholder;
  }

  private hasClippingAncestor(node: HTMLElement): HTMLElement[] {
    const clippers: HTMLElement[] = [];
    let curr = node.parentElement;
    while (curr && curr !== document.documentElement) {
      const cs = window.getComputedStyle(curr);
      const ov = `${cs.overflow} ${cs.overflowX} ${cs.overflowY}`;
      if (/\b(hidden|clip|auto|scroll)\b/.test(ov)) {
        clippers.push(curr);
      }
      curr = curr.parentElement;
    }
    return clippers;
  }

  private wouldEscapeClippingAncestor(
    refNode: HTMLElement,
    tx: number,
    ty: number,
    widthOverride?: number,
    heightOverride?: number
  ): boolean {
    if (tx === 0 && ty === 0) return false;
    const clippers = this.hasClippingAncestor(refNode);
    if (clippers.length === 0) return false;

    const baseRect = this.getUnshiftedRect(refNode);
    const w = widthOverride ?? baseRect.width;
    const h = heightOverride ?? baseRect.height;
    const targetLeft = baseRect.left + tx;
    const targetTop = baseRect.top + ty;
    const targetRight = targetLeft + w;
    const targetBottom = targetTop + h;

    for (const clipper of clippers) {
      const cr = clipper.getBoundingClientRect();
      if (
        targetLeft < cr.left - 1 ||
        targetTop < cr.top - 1 ||
        targetRight > cr.right + 1 ||
        targetBottom > cr.bottom + 1
      ) {
        return true;
      }
    }
    return false;
  }

  private getUnshiftedRect(elOrPlaceholder: HTMLElement): {
    left: number;
    top: number;
    width: number;
    height: number;
  } {
    const rect = elOrPlaceholder.getBoundingClientRect();
    const cs = window.getComputedStyle(elOrPlaceholder);
    let offsetX = 0;
    let offsetY = 0;
    if (cs.translate && cs.translate !== 'none') {
      const parts = cs.translate.split(/\s+/);
      offsetX = parseFloat(parts[0]) || 0;
      offsetY = parseFloat(parts[1] ?? '0') || 0;
    }
    return {
      left: rect.left - offsetX,
      top: rect.top - offsetY,
      width: rect.width,
      height: rect.height,
    };
  }

  promoteToPortal(el: HTMLElement): PortalRecord {
    const existing = this.portals.get(el);
    if (existing && existing.placeholder.isConnected) {
      return existing;
    }

    this.ensureBaseline(el);
    const baseline = this.baselines.get(el)!;
    const parent = el.parentElement;
    if (!parent) {
      throw new Error('Cannot promote detached element');
    }

    // Measure un-translated rect before extracting from parent
    const savedTranslate = el.style.getPropertyValue('translate');
    const savedTranslatePriority = el.style.getPropertyPriority('translate');
    el.style.removeProperty('translate');
    const flowRect = el.getBoundingClientRect();
    if (savedTranslate) {
      el.style.setProperty('translate', savedTranslate, savedTranslatePriority);
    }

    const nextSibling = el.nextSibling;
    const placeholder = this.createPlaceholder(el, flowRect);
    parent.insertBefore(placeholder, el);

    const layer = this.ensurePortalLayer();
    layer.appendChild(el);

    const record: PortalRecord = {
      originalParent: parent,
      originalNextSibling: nextSibling,
      placeholder,
      baseWidth: flowRect.width,
      baseHeight: flowRect.height,
      isFixed: baseline.computedPosition === 'fixed',
    };
    this.portals.set(el, record);
    return record;
  }

  demoteFromPortal(el: HTMLElement): void {
    const record = this.portals.get(el);
    if (!record) return;

    const { originalParent, originalNextSibling, placeholder } = record;
    if (placeholder.isConnected && placeholder.parentElement) {
      placeholder.parentElement.insertBefore(el, placeholder);
      placeholder.remove();
    } else if (originalParent.isConnected) {
      if (originalNextSibling && originalNextSibling.parentElement === originalParent) {
        originalParent.insertBefore(el, originalNextSibling);
      } else {
        originalParent.appendChild(el);
      }
    }

    this.portals.delete(el);
    this.activePromoted.delete(el);
    this.removePortalLayerIfEmpty();
  }

  beginOverlayDrag(el: HTMLElement): {
    startRect: DOMRect;
    baseWidth: number;
    baseHeight: number;
  } {
    this.ensureBaseline(el);
    const startRect = el.getBoundingClientRect();
    const record = this.promoteToPortal(el);
    const baseline = this.baselines.get(el)!;

    // Preserve inherited typography while floating outside parent
    if (!el.style.getPropertyValue('font-family')) {
      el.style.setProperty('font-family', baseline.inheritedFontFamily, 'important');
    }
    if (!el.style.getPropertyValue('color')) {
      el.style.setProperty('color', baseline.inheritedColor, 'important');
    }
    if (!el.style.getPropertyValue('line-height')) {
      el.style.setProperty('line-height', baseline.inheritedLineHeight, 'important');
    }

    el.style.setProperty('position', 'fixed', 'important');
    el.style.setProperty('left', `${Math.round(startRect.left)}px`, 'important');
    el.style.setProperty('top', `${Math.round(startRect.top)}px`, 'important');
    el.style.setProperty('width', `${Math.round(startRect.width)}px`, 'important');
    el.style.setProperty('height', `${Math.round(startRect.height)}px`, 'important');
    el.style.setProperty('margin', '0px', 'important');
    el.style.setProperty('translate', 'none', 'important');
    el.style.setProperty('box-sizing', 'border-box', 'important');
    el.style.setProperty('z-index', '2147483640', 'important');
    el.style.setProperty('pointer-events', 'auto', 'important');

    return {
      startRect,
      baseWidth: record.baseWidth,
      baseHeight: record.baseHeight,
    };
  }

  updateOverlayDragPosition(
    el: HTMLElement,
    viewportLeft: number,
    viewportTop: number
  ): void {
    el.style.setProperty('left', `${Math.round(viewportLeft)}px`, 'important');
    el.style.setProperty('top', `${Math.round(viewportTop)}px`, 'important');
  }

  finishOverlayDrag(
    el: HTMLElement,
    edit: ElementEdit,
    explicitlyStyledElements: Set<HTMLElement> = new Set()
  ): void {
    this.applyEditToElement(el, edit, explicitlyStyledElements);
  }

  private clearPropagatedFontSize(owner: HTMLElement): void {
    const targets = this.propagatedFontTargets.get(owner);
    if (!targets) return;
    for (const desc of targets) {
      if (!desc.isConnected) continue;
      const descBaseline = this.baselines.get(desc);
      if (!descBaseline) continue;
      const saved = descBaseline.props['font-size'];
      if (saved && saved.value) {
        desc.style.setProperty('font-size', saved.value, saved.priority);
      } else {
        desc.style.removeProperty('font-size');
      }
      if (!descBaseline.hadStyleAttr && desc.getAttribute('style')?.trim() === '') {
        desc.removeAttribute('style');
      }
    }
    this.propagatedFontTargets.delete(owner);
  }

  private applyFontSizeToDescendants(
    owner: HTMLElement,
    fontSize: string,
    explicitlyStyledElements: Set<HTMLElement>
  ): void {
    this.clearPropagatedFontSize(owner);
    const touched = new Set<HTMLElement>();
    const candidates = owner.querySelectorAll('*');

    for (const node of candidates) {
      if (!(node instanceof HTMLElement)) continue;
      if (
        node.hasAttribute('data-web-lego-ui') ||
        node.hasAttribute('data-web-lego-placeholder')
      ) {
        continue;
      }
      const tag = node.tagName.toLowerCase();
      if (SKIP_DESCENDANT_TAGS.has(tag)) continue;
      if (explicitlyStyledElements.has(node)) continue;

      const hasDirectText = Array.from(node.childNodes).some(
        (child) =>
          child.nodeType === Node.TEXT_NODE &&
          (child.textContent ?? '').trim().length > 0
      );
      const isTextEl =
        TEXT_ELEMENT_TAGS.has(tag) && (node.textContent ?? '').trim().length > 0;

      if (!hasDirectText && !isTextEl) continue;

      this.ensureBaseline(node);
      node.style.setProperty('font-size', fontSize, 'important');
      touched.add(node);
    }

    if (touched.size > 0) {
      this.propagatedFontTargets.set(owner, touched);
    }
  }

  restoreElementToBaseline(el: HTMLElement): void {
    this.clearPropagatedFontSize(el);
    this.demoteFromPortal(el);

    const baseline = this.baselines.get(el);
    if (!baseline) return;

    for (const prop of MANAGED_CSS_PROPERTIES) {
      const saved = baseline.props[prop];
      if (saved && saved.value) {
        el.style.setProperty(prop, saved.value, saved.priority);
      } else {
        el.style.removeProperty(prop);
      }
    }

    if (!baseline.hadStyleAttr && el.getAttribute('style')?.trim() === '') {
      el.removeAttribute('style');
    }
  }

  applyEditToElement(
    el: HTMLElement,
    edit: ElementEdit,
    explicitlyStyledElements: Set<HTMLElement> = new Set()
  ): void {
    this.ensureBaseline(el);
    const baseline = this.baselines.get(el)!;

    const { translateX = 0, translateY = 0, width, height } = edit.layout;
    const hasTranslation = translateX !== 0 || translateY !== 0;

    // Determine whether this element needs portal promotion to avoid ancestor clipping
    const refNode = this.portals.get(el)?.placeholder ?? el;
    const shouldPromote =
      !edit.hidden &&
      hasTranslation &&
      this.wouldEscapeClippingAncestor(refNode, translateX, translateY, width, height);

    if (shouldPromote) {
      const record = this.promoteToPortal(el);
      this.restorePropsOnly(el, baseline);
      this.activePromoted.set(el, edit);

      const flowRect = record.placeholder.getBoundingClientRect();
      const targetW = width ?? record.baseWidth;
      const targetH = height ?? record.baseHeight;

      // Preserve inherited parent typography when promoted outside parent
      if (!edit.styles.color && !el.style.getPropertyValue('color')) {
        el.style.setProperty('color', baseline.inheritedColor, 'important');
      }
      if (!el.style.getPropertyValue('font-family')) {
        el.style.setProperty('font-family', baseline.inheritedFontFamily, 'important');
      }
      if (!el.style.getPropertyValue('line-height')) {
        el.style.setProperty('line-height', baseline.inheritedLineHeight, 'important');
      }

      if (record.isFixed) {
        el.style.setProperty('position', 'fixed', 'important');
        el.style.setProperty('left', `${Math.round(flowRect.left + translateX)}px`, 'important');
        el.style.setProperty('top', `${Math.round(flowRect.top + translateY)}px`, 'important');
      } else {
        el.style.setProperty('position', 'absolute', 'important');
        el.style.setProperty(
          'left',
          `${Math.round(flowRect.left + window.scrollX + translateX)}px`,
          'important'
        );
        el.style.setProperty(
          'top',
          `${Math.round(flowRect.top + window.scrollY + translateY)}px`,
          'important'
        );
      }

      el.style.setProperty('margin', '0px', 'important');
      el.style.setProperty('translate', 'none', 'important');
      el.style.setProperty('box-sizing', 'border-box', 'important');
      el.style.setProperty('width', `${Math.round(targetW)}px`, 'important');
      el.style.setProperty('height', `${Math.round(targetH)}px`, 'important');
      el.style.setProperty('max-width', 'none', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('z-index', '2147483640', 'important');
      el.style.setProperty('pointer-events', 'auto', 'important');
    } else {
      this.demoteFromPortal(el);
      this.restorePropsOnly(el, baseline);

      if (edit.hidden) {
        el.style.setProperty('display', 'none', 'important');
      }

      const hasDimensions = width !== undefined || height !== undefined;

      if (
        !edit.hidden &&
        (hasTranslation || hasDimensions) &&
        baseline.computedDisplay === 'inline'
      ) {
        el.style.setProperty('display', 'inline-block', 'important');
      }

      if (hasTranslation) {
        el.style.setProperty(
          'translate',
          `${Math.round(translateX)}px ${Math.round(translateY)}px`,
          'important'
        );
      }

      if (hasDimensions) {
        el.style.setProperty('box-sizing', 'border-box', 'important');
        if (width !== undefined && Number.isFinite(width) && width >= 20) {
          el.style.setProperty('width', `${Math.round(width)}px`, 'important');
          el.style.setProperty('max-width', 'none', 'important');
        }
        if (height !== undefined && Number.isFinite(height) && height >= 20) {
          el.style.setProperty('height', `${Math.round(height)}px`, 'important');
          el.style.setProperty('max-height', 'none', 'important');
        }
      }
    }

    const s = edit.styles;
    const styleMap: Array<[keyof StyleOverrides, string]> = [
      ['color', 'color'],
      ['backgroundColor', 'background-color'],
      ['borderColor', 'border-color'],
      ['fontSize', 'font-size'],
      ['fontWeight', 'font-weight'],
      ['textAlign', 'text-align'],
      ['borderRadius', 'border-radius'],
      ['borderWidth', 'border-width'],
      ['borderStyle', 'border-style'],
      ['opacity', 'opacity'],
      ['boxShadow', 'box-shadow'],
      ['padding', 'padding'],
      ['margin', 'margin'],
    ];

    for (const [tsKey, cssProp] of styleMap) {
      const val = s[tsKey];
      if (val !== undefined && val !== '') {
        // Keep portal margin pinned at 0 if promoted so left/top remain exact
        if (shouldPromote && cssProp === 'margin') continue;
        el.style.setProperty(cssProp, val, 'important');
      }
    }

    if (s.fontSize && !edit.hidden) {
      this.applyFontSizeToDescendants(el, s.fontSize, explicitlyStyledElements);
    } else {
      this.clearPropagatedFontSize(el);
    }

    // Ensure border renders visibly if user sets borderWidth or borderColor without borderStyle
    if (
      (s.borderWidth || s.borderColor) &&
      !s.borderStyle &&
      window.getComputedStyle(el).borderStyle === 'none'
    ) {
      el.style.setProperty('border-style', 'solid', 'important');
    }
  }

  private restorePropsOnly(el: HTMLElement, baseline: ElementBaseline): void {
    this.clearPropagatedFontSize(el);
    for (const prop of MANAGED_CSS_PROPERTIES) {
      const saved = baseline.props[prop];
      if (saved && saved.value) {
        el.style.setProperty(prop, saved.value, saved.priority);
      } else {
        el.style.removeProperty(prop);
      }
    }
    if (!baseline.hadStyleAttr && el.getAttribute('style')?.trim() === '') {
      el.removeAttribute('style');
    }
  }

  syncPromotedPositions(): void {
    for (const [el, edit] of this.activePromoted.entries()) {
      if (!el.isConnected) continue;
      const record = this.portals.get(el);
      if (!record || !record.placeholder.isConnected) continue;
      const flowRect = record.placeholder.getBoundingClientRect();
      const tx = edit.layout.translateX ?? 0;
      const ty = edit.layout.translateY ?? 0;
      if (record.isFixed) {
        el.style.setProperty('left', `${Math.round(flowRect.left + tx)}px`, 'important');
        el.style.setProperty('top', `${Math.round(flowRect.top + ty)}px`, 'important');
      } else {
        el.style.setProperty(
          'left',
          `${Math.round(flowRect.left + window.scrollX + tx)}px`,
          'important'
        );
        el.style.setProperty(
          'top',
          `${Math.round(flowRect.top + window.scrollY + ty)}px`,
          'important'
        );
      }
    }
  }

  reconcileAll(elements: Record<string, ElementEdit>): { unresolvedKeys: string[] } {
    // 1. Restore tracked elements that are no longer present in elements map
    for (const [key, el] of this.trackedElements.entries()) {
      if (!elements[key] && el.isConnected) {
        this.restoreElementToBaseline(el);
      }
    }

    // 2. Collect elements that explicitly define their own fontSize so parent propagation respects them
    const explicitlyFontStyled = new Set<HTMLElement>();
    const resolvedEntries: Array<{ el: HTMLElement; edit: ElementEdit }> = [];
    const unresolvedKeys: string[] = [];

    for (const [key, edit] of Object.entries(elements)) {
      const el = this.getLiveElement(key, edit.fingerprint);
      if (!el) {
        unresolvedKeys.push(key);
        continue;
      }
      resolvedEntries.push({ el, edit });
      if (edit.styles.fontSize) {
        explicitlyFontStyled.add(el);
      }
    }

    // Apply shallowest-to-deepest so child-specific edits always layer cleanly over parents
    resolvedEntries.sort((a, b) => getDomDepth(a.el) - getDomDepth(b.el));

    for (const { el, edit } of resolvedEntries) {
      this.applyEditToElement(el, edit, explicitlyFontStyled);
    }

    return { unresolvedKeys };
  }

  resetAllTracked(): void {
    for (const el of this.trackedElements.values()) {
      if (el.isConnected) {
        this.restoreElementToBaseline(el);
      }
    }
    this.trackedElements.clear();
    this.activePromoted.clear();
    this.removePortalLayerIfEmpty();
  }
}

function getDomDepth(el: HTMLElement): number {
  let depth = 0;
  let curr: HTMLElement | null = el;
  while (curr) {
    depth++;
    curr = curr.parentElement;
  }
  return depth;
}

export function isEditEmpty(edit: ElementEdit): boolean {
  if (edit.hidden) return false;
  const l: LayoutOverrides = edit.layout;
  if (
    (l.translateX && l.translateX !== 0) ||
    (l.translateY && l.translateY !== 0) ||
    l.width !== undefined ||
    l.height !== undefined
  ) {
    return false;
  }
  return Object.values(edit.styles).every((v) => v === undefined || v === '');
}

export function readComputedStyleDefaults(el: HTMLElement): {
  color: string;
  backgroundColor: string;
  borderColor: string;
  fontSize: number;
  fontWeight: string;
  textAlign: string;
  borderRadius: number;
  borderWidth: number;
  borderStyle: string;
  opacity: number;
  padding: number;
  margin: number;
} {
  const cs = window.getComputedStyle(el);
  return {
    color: rgbToHex(cs.color) || '#000000',
    backgroundColor: rgbToHex(cs.backgroundColor) || '#ffffff',
    borderColor: rgbToHex(cs.borderColor) || '#000000',
    fontSize: Math.round(parseFloat(cs.fontSize) || 16),
    fontWeight: cs.fontWeight || '400',
    textAlign: cs.textAlign || 'left',
    borderRadius: Math.round(parseFloat(cs.borderRadius) || 0),
    borderWidth: Math.round(parseFloat(cs.borderWidth) || 0),
    borderStyle: cs.borderStyle === 'none' ? 'none' : cs.borderStyle || 'none',
    opacity: Number.isFinite(parseFloat(cs.opacity)) ? parseFloat(cs.opacity) : 1,
    padding: Math.round(parseFloat(cs.paddingTop) || 0),
    margin: Math.round(parseFloat(cs.marginTop) || 0),
  };
}

export function rgbToHex(color: string): string | null {
  if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') {
    return null;
  }
  if (color.startsWith('#')) return color;
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return null;
  const r = Number(match[1]).toString(16).padStart(2, '0');
  const g = Number(match[2]).toString(16).padStart(2, '0');
  const b = Number(match[3]).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}
