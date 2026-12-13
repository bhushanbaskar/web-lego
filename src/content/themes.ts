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

function buildThemeCss(preset: ThemePresetId): string {
  if (preset === 'none') return '';

  const themes: Record<
    Exclude<ThemePresetId, 'none'>,
    {
      bg: string;
      surface: string;
      text: string;
      muted: string;
      border: string;
      accent: string;
      accentText: string;
      font?: string;
    }
  > = {
    'minimal-light': {
      bg: '#f8fafc',
      surface: '#ffffff',
      text: '#0f172a',
      muted: '#475569',
      border: '#e2e8f0',
      accent: '#0f172a',
      accentText: '#ffffff',
    },
    'minimal-dark': {
      bg: '#0d0f12',
      surface: '#161920',
      text: '#f1f5f9',
      muted: '#94a3b8',
      border: '#272c38',
      accent: '#3b82f6',
      accentText: '#ffffff',
    },
    'high-contrast': {
      bg: '#000000',
      surface: '#111111',
      text: '#ffffff',
      muted: '#e5e5e5',
      border: '#facc15',
      accent: '#facc15',
      accentText: '#000000',
    },
    'soft-neutral': {
      bg: '#f4efe6',
      surface: '#fbf8f3',
      text: '#2d261e',
      muted: '#6e6255',
      border: '#dfd6c7',
      accent: '#8c6d46',
      accentText: '#ffffff',
    },
    vibrant: {
      bg: '#131129',
      surface: '#1f1c3d',
      text: '#f8fafc',
      muted: '#cbd5e1',
      border: '#3b3570',
      accent: '#f43f5e',
      accentText: '#ffffff',
    },
    retro: {
      bg: '#fdf6e3',
      surface: '#eee8d5',
      text: '#073642',
      muted: '#586e75',
      border: '#d3cbb8',
      accent: '#cb4b16',
      accentText: '#fdf6e3',
      font: 'Georgia, "Times New Roman", serif',
    },
  };

  const t = themes[preset];
  const fontRule = t.font ? `font-family: ${t.font};` : '';

  return `
    html, body {
      background-color: ${t.bg} !important;
      color: ${t.text} !important;
      ${fontRule}
    }
    body :is(main, article, section, aside, header, footer, nav, .card, [class*="card"], [class*="panel"], [class*="box"]):not([data-web-lego-ui]) {
      background-color: ${t.surface};
      border-color: ${t.border};
      color: ${t.text};
    }
    body :is(h1, h2, h3, h4, h5, h6):not([data-web-lego-ui]) {
      color: ${t.text};
    }
    body :is(p, li, span, small, label):not([data-web-lego-ui]) {
      color: inherit;
    }
    body a:not([data-web-lego-ui]) {
      color: ${t.accent};
    }
    body :is(button, input[type="submit"], input[type="button"], .btn, [class*="btn"]):not([data-web-lego-ui]) {
      background-color: ${t.accent};
      color: ${t.accentText};
      border-color: ${t.border};
    }
  `;
}

export function applyThemePreset(preset: ThemePresetId): void {
  const existing = document.getElementById(THEME_STYLE_ID);
  if (preset === 'none') {
    existing?.remove();
    return;
  }

  const css = buildThemeCss(preset);
  if (existing instanceof HTMLStyleElement) {
    existing.textContent = css;
    return;
  }

  const styleEl = document.createElement('style');
  styleEl.id = THEME_STYLE_ID;
  styleEl.setAttribute('data-web-lego-ui', 'true');
  styleEl.textContent = css;
  (document.head || document.documentElement).appendChild(styleEl);
}
