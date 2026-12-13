import { ThemePresetId } from '../shared/types';

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  swatch: string;
  accent: string;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  { id: 'none', name: 'Original', swatch: '#27272a', accent: '#71717a' },
  { id: 'minimal-light', name: 'Minimal Light', swatch: '#f8fafc', accent: '#0f172a' },
  { id: 'minimal-dark', name: 'Minimal Dark', swatch: '#0f1115', accent: '#60a5fa' },
  { id: 'high-contrast', name: 'High Contrast', swatch: '#000000', accent: '#facc15' },
  { id: 'soft-neutral', name: 'Soft Neutral', swatch: '#f5f0e8', accent: '#9a7b56' },
  { id: 'vibrant', name: 'Vibrant', swatch: '#1e1b4b', accent: '#f43f5e' },
  { id: 'retro', name: 'Retro', swatch: '#fdf6e3', accent: '#cb4b16' },
];

const THEME_STYLE_ID = 'web-lego-theme-style';

interface ThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  link: string;
  border: string;
  accent: string;
  accentText: string;
  font?: string;
}

const THEME_PALETTES: Record<Exclude<ThemePresetId, 'none'>, ThemePalette> = {
  'minimal-light': {
    bg: '#f8fafc',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f9',
    text: '#0f172a',
    muted: '#475569',
    link: '#2563eb',
    border: '#cbd5e1',
    accent: '#0f172a',
    accentText: '#ffffff',
  },
  'minimal-dark': {
    bg: '#0d0f12',
    surface: '#161920',
    surfaceAlt: '#1e232d',
    text: '#f1f5f9',
    muted: '#94a3b8',
    link: '#60a5fa',
    border: '#2d3544',
    accent: '#3b82f6',
    accentText: '#ffffff',
  },
  'high-contrast': {
    bg: '#000000',
    surface: '#0d0d0d',
    surfaceAlt: '#1a1a1a',
    text: '#ffffff',
    muted: '#f5f5f5',
    link: '#facc15',
    border: '#facc15',
    accent: '#facc15',
    accentText: '#000000',
  },
  'soft-neutral': {
    bg: '#f4efe6',
    surface: '#fbf8f3',
    surfaceAlt: '#efe8dc',
    text: '#2d261e',
    muted: '#6e6255',
    link: '#8c5e35',
    border: '#d6cbb8',
    accent: '#8c6d46',
    accentText: '#ffffff',
  },
  vibrant: {
    bg: '#131129',
    surface: '#1f1c3d',
    surfaceAlt: '#2a2652',
    text: '#f8fafc',
    muted: '#cbd5e1',
    link: '#fb7185',
    border: '#4c4490',
    accent: '#f43f5e',
    accentText: '#ffffff',
  },
  retro: {
    bg: '#fdf6e3',
    surface: '#f5edd6',
    surfaceAlt: '#eee8d5',
    text: '#073642',
    muted: '#586e75',
    link: '#cb4b16',
    border: '#cfc5ae',
    accent: '#cb4b16',
    accentText: '#fdf6e3',
    font: 'Georgia, "Times New Roman", serif',
  },
};

function buildThemeCss(preset: ThemePresetId): string {
  if (preset === 'none') return '';

  const t = THEME_PALETTES[preset];
  const fontRule = t.font ? `font-family: ${t.font} !important;` : '';

  return `
    html,
    body {
      background-color: ${t.bg} !important;
      color: ${t.text} !important;
      ${fontRule}
    }

    body :is(
      main,
      article,
      section,
      aside,
      header,
      footer,
      nav,
      form,
      table,
      blockquote,
      pre,
      [class*="card"],
      [class*="panel"],
      [class*="box"],
      [class*="container"],
      [class*="widget"],
      [class*="banner"],
      [class*="wrap"]
    ):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *):not([data-web-lego-placeholder]) {
      background-color: ${t.surface} !important;
      border-color: ${t.border} !important;
      color: ${t.text} !important;
    }

    body :is(h1, h2, h3, h4, h5, h6):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      color: ${t.text} !important;
      border-color: ${t.border} !important;
      ${fontRule}
    }

    body :is(p, li, span, small, label, td, th, dt, dd, strong, em):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      color: inherit !important;
    }

    body :is(small, figcaption, .muted, [class*="subtitle"], [class*="caption"]):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      color: ${t.muted} !important;
    }

    body a:not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      color: ${t.link} !important;
    }

    body :is(hr):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      border-color: ${t.border} !important;
      background-color: ${t.border} !important;
    }

    body :is(th, td, tr):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      border-color: ${t.border} !important;
    }

    body :is(input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, select):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      background-color: ${t.surfaceAlt} !important;
      color: ${t.text} !important;
      border-color: ${t.border} !important;
    }

    body :is(button, input[type="submit"], input[type="button"], .btn, [class*="btn"]):not(#web-lego-root):not([data-web-lego-ui]):not([data-web-lego-ui] *) {
      background-color: ${t.accent} !important;
      color: ${t.accentText} !important;
      border-color: ${t.border} !important;
    }
  `;
}

export function applyThemePreset(preset: ThemePresetId): void {
  const allExisting = Array.from(document.querySelectorAll(`#${THEME_STYLE_ID}`));
  if (preset === 'none') {
    for (const node of allExisting) node.remove();
    return;
  }

  // Deduplicate if any stray style node existed
  for (let i = 1; i < allExisting.length; i++) {
    allExisting[i].remove();
  }

  const existing = allExisting[0];
  if (
    existing instanceof HTMLStyleElement &&
    existing.getAttribute('data-theme-preset') === preset
  ) {
    return;
  }

  const css = buildThemeCss(preset);
  if (existing instanceof HTMLStyleElement) {
    existing.setAttribute('data-theme-preset', preset);
    existing.textContent = css;
    return;
  }

  const styleEl = document.createElement('style');
  styleEl.id = THEME_STYLE_ID;
  styleEl.setAttribute('data-web-lego-ui', 'true');
  styleEl.setAttribute('data-theme-preset', preset);
  styleEl.textContent = css;
  (document.head || document.documentElement).appendChild(styleEl);
}
