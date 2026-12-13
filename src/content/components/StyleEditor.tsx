import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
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
import { getPanelMotionProps } from '../motionPresets';
import { ColorPicker } from './ColorPicker';
import { DarkSelect, DarkSelectOption } from './DarkSelect';
import { RectBox } from './Overlays';
import { RangeSlider } from './RangeSlider';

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

const WEIGHT_OPTIONS: DarkSelectOption[] = [
  { value: '300', label: '300 · Light' },
  { value: '400', label: '400 · Regular' },
  { value: '500', label: '500 · Medium' },
  { value: '600', label: '600 · Semibold' },
  { value: '700', label: '700 · Bold' },
  { value: '800', label: '800 · Extra Bold' },
];

const BORDER_STYLE_OPTIONS: DarkSelectOption[] = [
  { value: 'none', label: 'None' },
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'dotted', label: 'Dotted' },
  { value: 'double', label: 'Double' },
];

const SHADOW_PRESETS: DarkSelectOption[] = [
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

interface NumericFieldProps {
  ariaLabel: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChangeValue: (next: number) => void;
}

const NumericField: React.FC<NumericFieldProps> = ({
  ariaLabel,
  testId,
  value,
  min,
  max,
  unit = 'px',
  onChangeValue,
}) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) {
      onChangeValue(clamped);
    }
  };

  return (
    <div className="wl-unit-field">
      <input
        type="number"
        min={min}
        max={max}
        aria-label={ariaLabel}
        data-testid={testId}
        className="wl-unit-input"
        value={draft}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          if (raw === '') return;
          const n = Number(raw);
          if (Number.isFinite(n) && n >= min && n <= max) {
            onChangeValue(Math.round(n));
          }
        }}
        onBlur={(e) => commit(e.target.value)}
      />
      <span className="wl-unit-suffix">{unit}</span>
    </div>
  );
};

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
  const prefersReducedMotion = Boolean(useReducedMotion());
  const motionProps = getPanelMotionProps(prefersReducedMotion);

  const defaults = useMemo(() => {
    if (!selectedEl) return null;
    return readComputedStyleDefaults(selectedEl);
  }, [selectedEl]);

  useEffect(() => {
    if (!selectedEl || !selectedRect) return;
    const panelWidth = Math.min(368, Math.max(280, window.innerWidth - 24));
    const panelHeight = panelRef.current?.offsetHeight || 500;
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

    const barX = toolbarPos?.x ?? (window.innerWidth - 520) / 2;
    const barY = toolbarPos?.y ?? window.innerHeight - 76;
    const barW = 540;
    const overlapsBarX = x < barX + barW && x + panelWidth > barX;

    const maxBottomLimit = overlapsBarX
      ? Math.min(window.innerHeight - 16, barY - 16)
      : window.innerHeight - 16;

    let y = Math.max(12, Math.min(selectedRect.top, maxBottomLimit - panelHeight));
    if (overlapsBarX && y + panelHeight > barY - 10 && barY + 60 + panelHeight <= window.innerHeight - 12) {
      y = barY + 60;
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
      <motion.div
        ref={panelRef}
        className="wl-panel"
        data-testid="wl-style-panel"
        data-web-lego-ui="true"
        style={{ right: '18px', top: '18px' }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        {...motionProps}
      >
        <div className="wl-panel-header" style={{ cursor: 'default' }}>
          <div>
            <div className="wl-panel-title">Style Editor</div>
            <div className="wl-panel-subtitle">Visual Style Controls</div>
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
          <div className="wl-empty-note">
            Select any element on the page to customize its colors, typography, shape, and spacing.
          </div>
        </div>
      </motion.div>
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
    <motion.div
      ref={panelRef}
      className="wl-panel"
      data-testid="wl-style-panel"
      data-web-lego-ui="true"
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      {...motionProps}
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
              <NumericField
                ariaLabel="Font size px"
                testId="wl-style-font-size"
                value={fontSize}
                min={8}
                max={144}
                unit="px"
                onChangeValue={(n) => onUpdateStyle({ fontSize: `${n}px` }, 'fontSize')}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Weight</span>
            <DarkSelect
              ariaLabel="Font weight"
              testId="wl-style-font-weight"
              value={fontWeight}
              options={WEIGHT_OPTIONS}
              onChange={(val) => onUpdateStyle({ fontWeight: val }, 'fontWeight')}
            />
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
            <span className="wl-field-label">Border Radius</span>
            <div className="wl-control-group">
              <NumericField
                ariaLabel="Border radius px"
                testId="wl-style-radius"
                value={borderRadius}
                min={0}
                max={200}
                unit="px"
                onChangeValue={(n) =>
                  onUpdateStyle({ borderRadius: `${n}px` }, 'borderRadius')
                }
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Border Width</span>
            <div className="wl-control-group">
              <NumericField
                ariaLabel="Border width px"
                testId="wl-style-border-width"
                value={borderWidth}
                min={0}
                max={32}
                unit="px"
                onChangeValue={(n) =>
                  onUpdateStyle({ borderWidth: `${n}px` }, 'borderWidth')
                }
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Border Style</span>
            <DarkSelect
              ariaLabel="Border style"
              testId="wl-style-border-style"
              value={borderStyle}
              options={BORDER_STYLE_OPTIONS}
              onChange={(val) => onUpdateStyle({ borderStyle: val }, 'borderStyle')}
            />
          </div>
        </div>

        {/* Appearance & Spacing */}
        <div className="wl-section">
          <div className="wl-section-label">Appearance</div>

          <div className="wl-row">
            <span className="wl-field-label">Opacity</span>
            <div className="wl-control-group">
              <RangeSlider
                min={10}
                max={100}
                value={opacityPct}
                ariaLabel="Opacity slider"
                testId="wl-slider-opacity"
                onChange={(v) => onUpdateStyle({ opacity: String(v / 100) }, 'opacity')}
              />
              <NumericField
                ariaLabel="Opacity percent"
                testId="wl-style-opacity"
                value={opacityPct}
                min={0}
                max={100}
                unit="%"
                onChangeValue={(n) => onUpdateStyle({ opacity: String(n / 100) }, 'opacity')}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Shadow</span>
            <DarkSelect
              ariaLabel="Box shadow"
              testId="wl-style-shadow"
              value={styles.boxShadow ?? ''}
              options={SHADOW_PRESETS}
              onChange={(val) => onUpdateStyle({ boxShadow: val }, 'boxShadow')}
            />
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Padding</span>
            <div className="wl-control-group">
              <NumericField
                ariaLabel="Padding px"
                testId="wl-style-padding"
                value={padding}
                min={0}
                max={160}
                unit="px"
                onChangeValue={(n) => onUpdateStyle({ padding: `${n}px` }, 'padding')}
              />
            </div>
          </div>

          <div className="wl-row">
            <span className="wl-field-label">Margin</span>
            <div className="wl-control-group">
              <NumericField
                ariaLabel="Margin px"
                testId="wl-style-margin"
                value={margin}
                min={0}
                max={160}
                unit="px"
                onChangeValue={(n) => onUpdateStyle({ margin: `${n}px` }, 'margin')}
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
    </motion.div>
  );
};
