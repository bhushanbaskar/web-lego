import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  RotateCcw,
  X,
} from 'lucide-react';
import { StyleOverrides } from '../../shared/types';
import { readComputedStyleDefaults } from '../editor';
import { getElementLabel } from '../identifier';
import { ColorPicker } from './ColorPicker';
import { RectBox } from './Overlays';

interface StyleEditorProps {
  selectedEl: HTMLElement | null;
  selectedRect: RectBox | null;
  styles: StyleOverrides;
  toolbarPos: { x: number; y: number } | null;
  onUpdateStyle: (patch: Partial<StyleOverrides>, coalesceKey?: string) => void;
  onResetStyle: () => void;
  onResetElement: () => void;
  onClose: () => void;
}

const SHADOW_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Default', value: '' },
  { label: 'None', value: 'none' },
  { label: 'Subtle', value: '0 2px 8px rgba(0, 0, 0, 0.12)' },
  { label: 'Medium', value: '0 8px 24px rgba(0, 0, 0, 0.18)' },
  { label: 'Elevated', value: '0 18px 40px rgba(0, 0, 0, 0.28)' },
  { label: 'Soft Glow', value: '0 0 24px rgba(59, 130, 246, 0.45)' },
];

function parsePx(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

export const StyleEditor: React.FC<StyleEditorProps> = ({
  selectedEl,
  selectedRect,
  styles,
  toolbarPos,
  onUpdateStyle,
  onResetStyle,
  onResetElement,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const defaults = useMemo(() => {
    if (!selectedEl) return null;
    return readComputedStyleDefaults(selectedEl);
  }, [selectedEl]);

  // Compute smart non-obscuring position when element changes or panel opens
  useEffect(() => {
    if (!selectedEl || !selectedRect) return;
    const panelWidth = 288;
    const panelHeight = 472;
    const gap = 14;

    let x = window.innerWidth - panelWidth - 18;
    const spaceRight = window.innerWidth - (selectedRect.left + selectedRect.width);
    const spaceLeft = selectedRect.left;

    if (spaceRight >= panelWidth + gap + 12) {
      x = selectedRect.left + selectedRect.width + gap;
    } else if (spaceLeft >= panelWidth + gap + 12) {
      x = selectedRect.left - panelWidth - gap;
    } else {
      x = Math.max(12, window.innerWidth - panelWidth - 16);
    }

    const barX = toolbarPos?.x ?? (window.innerWidth - 420) / 2;
    const barY = toolbarPos?.y ?? window.innerHeight - 66;
    const barW = 430;
    const overlapsBarX = x < barX + barW && x + panelWidth > barX;

    const maxBottomLimit = overlapsBarX
      ? Math.min(window.innerHeight - 16, barY - 12)
      : window.innerHeight - 16;

    let y = Math.max(12, Math.min(selectedRect.top, maxBottomLimit - panelHeight));
    if (overlapsBarX && y + panelHeight > barY - 8 && barY + 56 + panelHeight <= window.innerHeight - 12) {
      y = barY + 56;
    }

    setPos({ x: Math.round(x), y: Math.round(y) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEl]);

  const startDrag = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    const el = panelRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = el.getBoundingClientRect();
    dragOffset.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };

    const onMove = (me: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - r.width - 8);
      const maxY = Math.max(8, window.innerHeight - r.height - 8);
      setPos({
        x: Math.round(Math.min(Math.max(8, me.clientX - dragOffset.current.dx), maxX)),
        y: Math.round(Math.min(Math.max(8, me.clientY - dragOffset.current.dy), maxY)),
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
    };

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
  };

  if (!selectedEl || !defaults) {
    return (
      <div
        ref={panelRef}
        className="wl-panel"
        data-testid="wl-style-panel"
        data-web-lego-ui="true"
        style={{ right: '18px', top: '18px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wl-panel-header">
          <div className="wl-panel-title">Style Editor</div>
          <button
            type="button"
            className="wl-icon-close"
            aria-label="Close style editor"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
        <div className="wl-panel-body">
          <div className="wl-empty-note">
            Select any element on the page to customize its colors, typography, shape, and spacing.
          </div>
        </div>
      </div>
    );
  }

  const textColor = styles.color || defaults.color;
  const bgColor = styles.backgroundColor || defaults.backgroundColor;
  const borderColor = styles.borderColor || defaults.borderColor;
  const fontSize = parsePx(styles.fontSize, defaults.fontSize);
  const fontWeight = styles.fontWeight || defaults.fontWeight;
  const textAlign = styles.textAlign || defaults.textAlign;
  const borderRadius = parsePx(styles.borderRadius, defaults.borderRadius);
  const borderWidth = parsePx(styles.borderWidth, defaults.borderWidth);
  const borderStyle = styles.borderStyle || defaults.borderStyle;
  const opacityPct = Math.round(
    (styles.opacity !== undefined ? parseFloat(styles.opacity) : defaults.opacity) * 100
  );
  const padding = parsePx(styles.padding, defaults.padding);
  const margin = parsePx(styles.margin, defaults.margin);

  const panelStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { right: '18px', top: '18px' };

  return (
    <div
      ref={panelRef}
      className="wl-panel"
      data-testid="wl-style-panel"
      data-web-lego-ui="true"
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="wl-panel-header" onPointerDown={startDrag}>
        <div>
          <div className="wl-panel-title">{getElementLabel(selectedEl)}</div>
          <div className="wl-panel-subtitle">Visual Style Editor</div>
        </div>
        <button
          type="button"
          className="wl-icon-close"
          data-testid="wl-style-close"
          aria-label="Close style editor"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      <div className="wl-panel-body">
        {/* Colors */}
        <div className="wl-section">
          <div className="wl-section-label">Colors</div>

          <div className="wl-row">
            <span className="wl-field-label">Text</span>
            <div className="wl-control-group">
              <ColorPicker
                label="Text color"
                testId="wl-style-color"
                value={styles.color ?? textColor}
                fallbackHex={textColor}
                onChange={(val) => onUpdateStyle({ color: val }, 'color')}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Background</span>
            <div className="wl-control-group">
              <ColorPicker
                label="Background color"
                testId="wl-style-bg"
                value={styles.backgroundColor ?? bgColor}
                fallbackHex={bgColor}
                onChange={(val) =>
                  onUpdateStyle({ backgroundColor: val }, 'backgroundColor')
                }
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Border</span>
            <div className="wl-control-group">
              <ColorPicker
                label="Border color"
                testId="wl-style-border-color"
                value={styles.borderColor ?? borderColor}
                fallbackHex={borderColor}
                onChange={(val) => onUpdateStyle({ borderColor: val }, 'borderColor')}
              />
            </div>
          </div>
        </div>

        {/* Typography */}
        <div className="wl-section">
          <div className="wl-section-label">Typography</div>

          <div className="wl-row">
            <span className="wl-field-label">Font Size</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={10}
                max={72}
                aria-label="Font size slider"
                className="wl-range"
                value={Math.min(72, Math.max(10, fontSize))}
                onChange={(e) =>
                  onUpdateStyle({ fontSize: `${e.target.value}px` }, 'fontSize')
                }
              />
              <input
                type="number"
                min={8}
                max={120}
                aria-label="Font size px"
                data-testid="wl-style-font-size"
                className="wl-num-input"
                value={fontSize}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 8) {
                    onUpdateStyle({ fontSize: `${n}px` }, 'fontSize');
                  }
                }}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Weight</span>
            <select
              aria-label="Font weight"
              data-testid="wl-style-font-weight"
              className="wl-select"
              value={fontWeight}
              onChange={(e) =>
                onUpdateStyle({ fontWeight: e.target.value }, 'fontWeight')
              }
            >
              <option value="300">300 · Light</option>
              <option value="400">400 · Regular</option>
              <option value="500">500 · Medium</option>
              <option value="600">600 · Semibold</option>
              <option value="700">700 · Bold</option>
              <option value="800">800 · Extra Bold</option>
            </select>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Align</span>
            <div className="wl-seg-group">
              {[
                { id: 'left', icon: <AlignLeft size={12} />, label: 'Align left' },
                { id: 'center', icon: <AlignCenter size={12} />, label: 'Align center' },
                { id: 'right', icon: <AlignRight size={12} />, label: 'Align right' },
                { id: 'justify', icon: <AlignJustify size={12} />, label: 'Justify' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-label={opt.label}
                  data-testid={`wl-align-${opt.id}`}
                  className={`wl-seg-btn${textAlign === opt.id ? ' active' : ''}`}
                  onClick={() => onUpdateStyle({ textAlign: opt.id }, 'textAlign')}
                >
                  {opt.icon}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Shape */}
        <div className="wl-section">
          <div className="wl-section-label">Shape</div>

          <div className="wl-row">
            <span className="wl-field-label">Radius</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={0}
                max={48}
                aria-label="Border radius slider"
                className="wl-range"
                value={Math.min(48, Math.max(0, borderRadius))}
                onChange={(e) =>
                  onUpdateStyle({ borderRadius: `${e.target.value}px` }, 'borderRadius')
                }
              />
              <input
                type="number"
                min={0}
                max={200}
                aria-label="Border radius px"
                data-testid="wl-style-radius"
                className="wl-num-input"
                value={borderRadius}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0) {
                    onUpdateStyle({ borderRadius: `${n}px` }, 'borderRadius');
                  }
                }}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Border Width</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={0}
                max={16}
                aria-label="Border width slider"
                className="wl-range"
                value={Math.min(16, Math.max(0, borderWidth))}
                onChange={(e) =>
                  onUpdateStyle({ borderWidth: `${e.target.value}px` }, 'borderWidth')
                }
              />
              <input
                type="number"
                min={0}
                max={32}
                aria-label="Border width px"
                data-testid="wl-style-border-width"
                className="wl-num-input"
                value={borderWidth}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0) {
                    onUpdateStyle({ borderWidth: `${n}px` }, 'borderWidth');
                  }
                }}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Border Style</span>
            <select
              aria-label="Border style"
              data-testid="wl-style-border-style"
              className="wl-select"
              value={borderStyle}
              onChange={(e) =>
                onUpdateStyle({ borderStyle: e.target.value }, 'borderStyle')
              }
            >
              <option value="none">None</option>
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
              <option value="double">Double</option>
            </select>
          </div>
        </div>

        {/* Appearance & Spacing */}
        <div className="wl-section">
          <div className="wl-section-label">Appearance</div>

          <div className="wl-row">
            <span className="wl-field-label">Opacity</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={10}
                max={100}
                aria-label="Opacity slider"
                className="wl-range"
                value={Math.min(100, Math.max(10, opacityPct))}
                onChange={(e) =>
                  onUpdateStyle(
                    { opacity: String(Number(e.target.value) / 100) },
                    'opacity'
                  )
                }
              />
              <input
                type="number"
                min={0}
                max={100}
                aria-label="Opacity percent"
                data-testid="wl-style-opacity"
                className="wl-num-input"
                value={opacityPct}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0 && n <= 100) {
                    onUpdateStyle({ opacity: String(n / 100) }, 'opacity');
                  }
                }}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Shadow</span>
            <select
              aria-label="Box shadow"
              data-testid="wl-style-shadow"
              className="wl-select"
              value={styles.boxShadow ?? ''}
              onChange={(e) =>
                onUpdateStyle({ boxShadow: e.target.value }, 'boxShadow')
              }
            >
              {SHADOW_PRESETS.map((preset) => (
                <option key={preset.label} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Padding</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={0}
                max={64}
                aria-label="Padding slider"
                className="wl-range"
                value={Math.min(64, Math.max(0, padding))}
                onChange={(e) =>
                  onUpdateStyle({ padding: `${e.target.value}px` }, 'padding')
                }
              />
              <input
                type="number"
                min={0}
                max={160}
                aria-label="Padding px"
                data-testid="wl-style-padding"
                className="wl-num-input"
                value={padding}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0) {
                    onUpdateStyle({ padding: `${n}px` }, 'padding');
                  }
                }}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Margin</span>
            <div className="wl-control-group">
              <input
                type="range"
                min={0}
                max={64}
                aria-label="Margin slider"
                className="wl-range"
                value={Math.min(64, Math.max(0, margin))}
                onChange={(e) =>
                  onUpdateStyle({ margin: `${e.target.value}px` }, 'margin')
                }
              />
              <input
                type="number"
                min={0}
                max={160}
                aria-label="Margin px"
                data-testid="wl-style-margin"
                className="wl-num-input"
                value={margin}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0) {
                    onUpdateStyle({ margin: `${n}px` }, 'margin');
                  }
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="wl-panel-footer">
        <button
          type="button"
          className="wl-btn-sm"
          data-testid="wl-reset-style"
          onClick={onResetStyle}
        >
          <RotateCcw size={12} />
          Reset Style
        </button>
        <button
          type="button"
          className="wl-btn-sm danger"
          data-testid="wl-reset-element"
          onClick={onResetElement}
        >
          Reset Element
        </button>
      </div>
    </div>
  );
};
