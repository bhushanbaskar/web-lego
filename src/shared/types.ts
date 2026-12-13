export type EditingTool = 'select' | 'move' | 'resize' | 'swap' | 'hide' | 'style' | 'inspector';
export type ActiveTool = EditingTool | null;
export type ToolId = ActiveTool;

export type ThemePresetId =
  | 'none'
  | 'minimal-light'
  | 'minimal-dark'
  | 'high-contrast'
  | 'soft-neutral'
  | 'vibrant'
  | 'retro';

export interface ElementFingerprint {
  idSelector?: string;
  testIdSelector?: string;
  primarySelector: string;
  fallbackSelectors: string[];
  tagName: string;
  classList: string[];
  textSnippet: string;
  label: string;
}

export interface StyleOverrides {
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  fontSize?: string;
  fontWeight?: string;
  textAlign?: string;
  borderRadius?: string;
  borderWidth?: string;
  borderStyle?: string;
  opacity?: string;
  boxShadow?: string;
  padding?: string;
  margin?: string;
}

export interface LayoutOverrides {
  translateX?: number;
  translateY?: number;
  width?: number;
  height?: number;
}

export interface ElementEdit {
  key: string;
  fingerprint: ElementFingerprint;
  hidden: boolean;
  layout: LayoutOverrides;
  styles: StyleOverrides;
  customStyles?: Record<string, string>;
}

export interface ContainerOrderEdit {
  key: string;
  fingerprint: ElementFingerprint;
  order: number[];
}

export interface PageCustomization {
  version: 1;
  pageKey: string;
  url: string;
  title: string;
  savedAt: number;
  themePreset: ThemePresetId;
  elements: Record<string, ElementEdit>;
  swaps?: Record<string, ContainerOrderEdit>;
}

export type ExtensionMessage =
  | { type: 'WEB_LEGO_TOGGLE' }
  | { type: 'WEB_LEGO_PING' };

export interface OriginalSnapshot {
  inlineCssText: string | null;
  hadStyleAttr: boolean;
  computedTransform: string;
  computedBoxSizing: string;
}

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
