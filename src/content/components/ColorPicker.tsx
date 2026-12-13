import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { getPopoverMotionProps } from '../motionPresets';

interface ColorPickerProps {
  label: string;
  testId: string;
  value: string;
  fallbackHex: string;
  onChange: (nextColor: string) => void;
}

const PRESET_SWATCHES = [
  '#ffffff',
  '#f8fafc',
  '#94a3b8',
  '#334155',
  '#0f172a',
  '#3b82f6',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#a855f7',
];

function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const norm = normalizeHex(hex) ?? '#000000';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }

  return { h: Math.round(h * 360), s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  label,
  testId,
  value,
  fallbackHex,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [draftHex, setDraftHex] = useState(value || fallbackHex);
  const containerRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const popoverMotion = getPopoverMotionProps(prefersReducedMotion);

  const effectiveHex = normalizeHex(value || fallbackHex) ?? '#000000';
  const hsv = useMemo(() => hexToHsv(effectiveHex), [effectiveHex]);
  const [hue, setHue] = useState(hsv.h);

  useEffect(() => {
    setDraftHex(value || fallbackHex);
    const parsed = normalizeHex(value || fallbackHex);
    if (parsed) {
      const nextHsv = hexToHsv(parsed);
      if (nextHsv.s > 0.02) {
        setHue(nextHsv.h);
      }
    }
  }, [value, fallbackHex]);

  useEffect(() => {
    const handleSiblingOpen = (e: Event) => {
      const ce = e as CustomEvent<string>;
      if (ce.detail !== testId) {
        setOpen(false);
      }
    };
    window.addEventListener('wl-cp-open', handleSiblingOpen);
    return () => window.removeEventListener('wl-cp-open', handleSiblingOpen);
  }, [testId]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: Event) => {
      if (!containerRef.current) return;
      if (!e.composedPath().includes(containerRef.current)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside, true);
    window.addEventListener('focusin', handleOutside, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutside, true);
      window.removeEventListener('focusin', handleOutside, true);
    };
  }, [open]);

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    const nextHex = hsvToHex(hue, s, v);
    setDraftHex(nextHex);
    onChange(nextHex);
  };

  const updateHueFromPointer = (clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const nextHue = Math.round(ratio * 359);
    setHue(nextHue);
    const nextHex = hsvToHex(nextHue, Math.max(hsv.s, 0.2), Math.max(hsv.v, 0.2));
    setDraftHex(nextHex);
    onChange(nextHex);
  };

  const handleSvPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateSvFromPointer(e.clientX, e.clientY);

    const onMove = (me: PointerEvent) => updateSvFromPointer(me.clientX, me.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
  };

  const handleHuePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    updateHueFromPointer(e.clientX);

    const onMove = (me: PointerEvent) => updateHueFromPointer(me.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
  };

  const handleHexChange = (raw: string) => {
    setDraftHex(raw);
    const norm = normalizeHex(raw);
    if (norm) {
      const nextHsv = hexToHsv(norm);
      if (nextHsv.s > 0.02) setHue(nextHsv.h);
      onChange(norm);
    } else if (raw.trim() === '' || raw.trim() === 'transparent') {
      onChange(raw.trim());
    }
  };

  return (
    <div ref={containerRef} className="wl-cp-wrap" data-testid={`${testId}-wrap`}>
      <div className={`wl-cp-pill${open ? ' open' : ''}`}>
        <button
          type="button"
          className="wl-cp-swatch-btn"
          data-testid={`${testId}-swatch`}
          aria-label={`Open ${label.toLowerCase()} color picker`}
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => {
              const next = !prev;
              if (next) {
                window.dispatchEvent(new CustomEvent('wl-cp-open', { detail: testId }));
              }
              return next;
            });
          }}
        >
          <span
            className="wl-cp-swatch-chip"
            style={{ backgroundColor: value === 'transparent' ? 'transparent' : effectiveHex }}
          />
        </button>

        <input
          type="text"
          aria-label={label}
          data-testid={testId}
          className="wl-cp-hex-input"
          value={draftHex}
          placeholder="#000000"
          onChange={(e) => handleHexChange(e.target.value)}
        />
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="wl-cp-popover"
            data-testid={`${testId}-popover`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            {...popoverMotion}
          >
          <div
            ref={svRef}
            className="wl-cp-sv"
            data-testid={`${testId}-sv`}
            style={{ backgroundColor: `hsl(${hue}, 100%, 50%)` }}
            onPointerDown={handleSvPointerDown}
          >
            <div className="wl-cp-sv-white" />
            <div className="wl-cp-sv-black" />
            <div
              className="wl-cp-sv-thumb"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: effectiveHex,
              }}
            />
          </div>

          <div
            ref={hueRef}
            className="wl-cp-hue"
            data-testid={`${testId}-hue`}
            onPointerDown={handleHuePointerDown}
          >
            <div
              className="wl-cp-hue-thumb"
              style={{ left: `${(hue / 360) * 100}%` }}
            />
          </div>

          <div className="wl-cp-swatches">
            {PRESET_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Select color ${swatch}`}
                data-testid={`${testId}-preset-${swatch.slice(1)}`}
                className={`wl-cp-preset${effectiveHex === swatch ? ' active' : ''}`}
                style={{ backgroundColor: swatch }}
                onClick={() => {
                  setDraftHex(swatch);
                  const nextHsv = hexToHsv(swatch);
                  if (nextHsv.s > 0.02) setHue(nextHsv.h);
                  onChange(swatch);
                }}
              />
            ))}
          </div>

          <div className="wl-cp-footer">
            <span className="wl-cp-preview-text">{effectiveHex.toUpperCase()}</span>
            <button
              type="button"
              className="wl-cp-clear-btn"
              onClick={() => {
                setDraftHex('');
                onChange('');
                setOpen(false);
              }}
            >
              Reset
            </button>
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
