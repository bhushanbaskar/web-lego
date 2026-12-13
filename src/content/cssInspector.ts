export type CssCategoryId =
  | 'Layout'
  | 'Flexbox & Grid'
  | 'Spacing'
  | 'Typography'
  | 'Colors'
  | 'Borders'
  | 'Effects'
  | 'Other';

export type PseudoTarget = 'element' | '::before' | '::after';

export interface CssCategorySpec {
  id: CssCategoryId;
  properties: string[];
}

export const CSS_CATEGORIES: CssCategorySpec[] = [
  {
    id: 'Layout',
    properties: [
      'display',
      'position',
      'top',
      'right',
      'bottom',
      'left',
      'z-index',
      'width',
      'height',
      'min-width',
      'max-width',
      'min-height',
      'max-height',
      'box-sizing',
      'overflow',
      'overflow-x',
      'overflow-y',
      'float',
      'clear',
      'visibility',
      'aspect-ratio',
    ],
  },
  {
    id: 'Flexbox & Grid',
    properties: [
      'flex-direction',
      'flex-wrap',
      'justify-content',
      'align-items',
      'align-content',
      'align-self',
      'justify-self',
      'flex-grow',
      'flex-shrink',
      'flex-basis',
      'flex',
      'order',
      'gap',
      'row-gap',
      'column-gap',
      'grid-template-columns',
      'grid-template-rows',
      'grid-template-areas',
      'grid-auto-flow',
      'grid-column',
      'grid-row',
      'place-items',
      'place-content',
    ],
  },
  {
    id: 'Spacing',
    properties: [
      'padding',
      'padding-top',
      'padding-right',
      'padding-bottom',
      'padding-left',
      'margin',
      'margin-top',
      'margin-right',
      'margin-bottom',
      'margin-left',
    ],
  },
  {
    id: 'Typography',
    properties: [
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'line-height',
      'letter-spacing',
      'word-spacing',
      'text-align',
      'text-decoration',
      'text-transform',
      'text-indent',
      'white-space',
      'word-break',
      'overflow-wrap',
    ],
  },
  {
    id: 'Colors',
    properties: [
      'color',
      'background-color',
      'background-image',
      'background',
      'accent-color',
      'caret-color',
    ],
  },
  {
    id: 'Borders',
    properties: [
      'border',
      'border-width',
      'border-style',
      'border-color',
      'border-radius',
      'border-top',
      'border-right',
      'border-bottom',
      'border-left',
      'border-top-left-radius',
      'border-top-right-radius',
      'border-bottom-right-radius',
      'border-bottom-left-radius',
      'outline',
      'outline-width',
      'outline-style',
      'outline-color',
      'outline-offset',
    ],
  },
  {
    id: 'Effects',
    properties: [
      'opacity',
      'box-shadow',
      'text-shadow',
      'transform',
      'transform-origin',
      'filter',
      'backdrop-filter',
      'mix-blend-mode',
      'transition',
      'cursor',
      'pointer-events',
    ],
  },
  {
    id: 'Other',
    properties: [
      'content',
      'object-fit',
      'object-position',
      'user-select',
      'resize',
      'scroll-behavior',
      'list-style-type',
    ],
  },
];

const PRIMARY_CATEGORIZED_PROPS = new Set<string>(
  CSS_CATEGORIES.filter((c) => c.id !== 'Other').flatMap((c) => c.properties)
);

const PROP_TO_CATEGORY = new Map<string, CssCategoryId>();
for (const cat of CSS_CATEGORIES) {
  for (const prop of cat.properties) {
    PROP_TO_CATEGORY.set(prop, cat.id);
  }
}

export const INHERITABLE_CSS_PROPERTIES = new Set<string>([
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-align',
  'text-indent',
  'text-transform',
  'white-space',
  'word-break',
  'overflow-wrap',
  'visibility',
  'cursor',
  'direction',
  'list-style',
  'list-style-type',
  'list-style-position',
  'quotes',
]);

export const COLOR_CSS_PROPERTIES = new Set<string>([
  'color',
  'background-color',
  'border-color',
  'outline-color',
  'accent-color',
  'caret-color',
  'text-decoration-color',
]);

export interface InspectedCssProperty {
  name: string;
  value: string;
  category: CssCategoryId;
  inherited: boolean;
  isColor: boolean;
}

export interface PseudoAvailability {
  before: boolean;
  after: boolean;
}

function formatFourSides(vals: string[]): string {
  const [t, r, b, l] = vals;
  if (t === r && r === b && b === l) return t;
  if (t === b && r === l) return `${t} ${r}`;
  if (r === l) return `${t} ${r} ${b}`;
  return `${t} ${r} ${b} ${l}`;
}

export function readComputedStyleProperty(
  cs: CSSStyleDeclaration,
  prop: string
): string {
  const direct = cs.getPropertyValue(prop).trim();
  if (direct) return direct;

  if (prop === 'padding') {
    const sides = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft];
    if (sides.every(Boolean)) return formatFourSides(sides);
  }
  if (prop === 'margin') {
    const sides = [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft];
    if (sides.every(Boolean)) return formatFourSides(sides);
  }
  if (prop === 'border-radius') {
    const corners = [
      cs.borderTopLeftRadius,
      cs.borderTopRightRadius,
      cs.borderBottomRightRadius,
      cs.borderBottomLeftRadius,
    ];
    if (corners.every(Boolean)) return formatFourSides(corners);
  }
  if (prop === 'border') {
    const top = cs.getPropertyValue('border-top').trim();
    const right = cs.getPropertyValue('border-right').trim();
    const bottom = cs.getPropertyValue('border-bottom').trim();
    const left = cs.getPropertyValue('border-left').trim();
    if (top && top === right && top === bottom && top === left) return top;
    return top || right || bottom || left || '0px none rgb(0, 0, 0)';
  }
  if (prop === 'border-width') {
    const sides = [
      cs.borderTopWidth,
      cs.borderRightWidth,
      cs.borderBottomWidth,
      cs.borderLeftWidth,
    ];
    if (sides.every(Boolean)) return formatFourSides(sides);
  }
  if (prop === 'border-style') {
    const sides = [
      cs.borderTopStyle,
      cs.borderRightStyle,
      cs.borderBottomStyle,
      cs.borderLeftStyle,
    ];
    if (sides.every(Boolean)) return formatFourSides(sides);
  }
  if (prop === 'border-color') {
    const sides = [
      cs.borderTopColor,
      cs.borderRightColor,
      cs.borderBottomColor,
      cs.borderLeftColor,
    ];
    if (sides.every(Boolean)) return formatFourSides(sides);
  }
  if (prop === 'overflow') {
    if (cs.overflowX === cs.overflowY) return cs.overflowX;
    return `${cs.overflowX} ${cs.overflowY}`.trim();
  }
  if (prop === 'gap') {
    if (cs.rowGap === cs.columnGap) return cs.rowGap || 'normal';
    return `${cs.rowGap} ${cs.columnGap}`.trim();
  }
  return '';
}

export function getPseudoAvailability(el: HTMLElement): PseudoAvailability {
  const beforeContent = window.getComputedStyle(el, '::before').content;
  const afterContent = window.getComputedStyle(el, '::after').content;
  return {
    before: Boolean(beforeContent && beforeContent !== 'none' && beforeContent !== ''),
    after: Boolean(afterContent && afterContent !== 'none' && afterContent !== ''),
  };
}

export function isFlexOrGridContext(el: HTMLElement): boolean {
  const display = window.getComputedStyle(el).display;
  if (display.includes('flex') || display.includes('grid')) return true;
  if (el.parentElement) {
    const parentDisplay = window.getComputedStyle(el.parentElement).display;
    if (parentDisplay.includes('flex') || parentDisplay.includes('grid')) return true;
  }
  return false;
}

export function isCssColorValue(prop: string, value: string): boolean {
  if (COLOR_CSS_PROPERTIES.has(prop)) {
    return Boolean(value) && value !== 'none' && !value.includes(' ');
  }
  return false;
}

export function collectComputedProperties(
  el: HTMLElement,
  pseudo: PseudoTarget = 'element',
  extraCustomProps: string[] = []
): Record<CssCategoryId, InspectedCssProperty[]> {
  const pseudoArg = pseudo === 'element' ? null : pseudo;
  const cs = window.getComputedStyle(el, pseudoArg);
  const parentCs =
    pseudo === 'element' && el.parentElement
      ? window.getComputedStyle(el.parentElement)
      : null;

  const grouped: Record<CssCategoryId, InspectedCssProperty[]> = {
    Layout: [],
    'Flexbox & Grid': [],
    Spacing: [],
    Typography: [],
    Colors: [],
    Borders: [],
    Effects: [],
    Other: [],
  };

  const seen = new Set<string>();

  const buildItem = (prop: string, category: CssCategoryId): InspectedCssProperty => {
    const value = readComputedStyleProperty(cs, prop) || cs.getPropertyValue(prop).trim() || '';
    const inherited =
      Boolean(
        parentCs &&
          INHERITABLE_CSS_PROPERTIES.has(prop) &&
          !el.style.getPropertyValue(prop) &&
          value !== '' &&
          readComputedStyleProperty(parentCs, prop) === value
      );
    return {
      name: prop,
      value,
      category,
      inherited,
      isColor: isCssColorValue(prop, value),
    };
  };

  for (const cat of CSS_CATEGORIES) {
    for (const prop of cat.properties) {
      if (seen.has(prop)) continue;
      seen.add(prop);
      const item = buildItem(prop, cat.id);
      if (item.value !== '') {
        grouped[cat.id].push(item);
      }
    }
  }

  // Ensure any modified custom properties outside primary categories appear cleanly
  for (const rawProp of extraCustomProps) {
    const prop = rawProp.trim().toLowerCase();
    if (!prop || seen.has(prop)) continue;
    seen.add(prop);
    const cat = PROP_TO_CATEGORY.get(prop) ?? 'Other';
    grouped[cat].push(buildItem(prop, cat));
  }

  // Collect remaining computed properties from getComputedStyle into Other
  const standardExtras: string[] = [];
  const vendorExtras: string[] = [];
  for (let i = 0; i < cs.length; i++) {
    const prop = cs[i];
    if (!prop || seen.has(prop) || PRIMARY_CATEGORIZED_PROPS.has(prop)) continue;
    seen.add(prop);
    if (prop.startsWith('-')) {
      vendorExtras.push(prop);
    } else {
      standardExtras.push(prop);
    }
  }

  for (const prop of [...standardExtras.sort(), ...vendorExtras.sort()]) {
    const item = buildItem(prop, 'Other');
    if (item.value !== '') {
      grouped.Other.push(item);
    }
  }

  return grouped;
}

export interface CssValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateCssPropertyName(rawName: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const name = rawName.trim().toLowerCase();
  if (!name) {
    return { valid: false, normalized: '', error: 'Property name is required' };
  }
  if (!/^(--[a-z0-9_-]+|[a-z][a-z0-9-]*)$/.test(name)) {
    return { valid: false, normalized: '', error: `Invalid CSS property "${name}"` };
  }
  if (
    !name.startsWith('--') &&
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    !CSS.supports(name, 'inherit')
  ) {
    return { valid: false, normalized: '', error: `Unknown CSS property "${name}"` };
  }
  return { valid: true, normalized: name };
}

export function validateCssPropertyValue(
  rawProperty: string,
  rawValue: string
): CssValidationResult {
  const prop = rawProperty.trim().toLowerCase();
  const stripped = rawValue.replace(/\s*!important\s*$/i, '').trim();

  if (!stripped) {
    return { valid: false, normalized: '', error: 'Value cannot be empty' };
  }

  if (/[;{}]/.test(stripped)) {
    return {
      valid: false,
      normalized: '',
      error: 'Semicolons and braces are not allowed in property values',
    };
  }

  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    if (!CSS.supports(prop, stripped)) {
      return {
        valid: false,
        normalized: '',
        error: `Invalid CSS value "${stripped}" for ${prop}`,
      };
    }
  } else {
    const testEl = document.createElement('div');
    testEl.style.setProperty(prop, stripped);
    if (!testEl.style.getPropertyValue(prop)) {
      return {
        valid: false,
        normalized: '',
        error: `Invalid CSS value "${stripped}" for ${prop}`,
      };
    }
  }

  return { valid: true, normalized: stripped };
}
