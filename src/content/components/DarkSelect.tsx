import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface DarkSelectOption {
  label: string;
  value: string;
}

interface DarkSelectProps {
  ariaLabel: string;
  testId: string;
  value: string;
  options: DarkSelectOption[];
  onChange: (value: string) => void;
}

export const DarkSelect: React.FC<DarkSelectProps> = ({
  ariaLabel,
  testId,
  value,
  options,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const selectedOption =
    options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    const handleSiblingOpen = (e: Event) => {
      const ce = e as CustomEvent<string>;
      if (ce.detail !== testId) {
        setOpen(false);
      }
    };
    window.addEventListener('wl-select-open', handleSiblingOpen);
    return () => window.removeEventListener('wl-select-open', handleSiblingOpen);
  }, [testId]);

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, options.findIndex((o) => o.value === value));
    setHighlightedIndex(idx);

    const handleOutside = (e: Event) => {
      if (!wrapRef.current) return;
      if (!e.composedPath().includes(wrapRef.current)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside, true);
    window.addEventListener('focusin', handleOutside, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutside, true);
      window.removeEventListener('focusin', handleOutside, true);
    };
  }, [open, options, value]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        window.dispatchEvent(new CustomEvent('wl-select-open', { detail: testId }));
        if (triggerRef.current) {
          const rect = triggerRef.current.getBoundingClientRect();
          const estimatedMenuH = Math.min(200, options.length * 30 + 12);
          const panelBody = triggerRef.current.closest('.wl-panel-body');
          const bottomLimit = panelBody
            ? panelBody.getBoundingClientRect().bottom
            : window.innerHeight - 16;
          setOpenUpward(rect.bottom + estimatedMenuH > bottomLimit && rect.top - estimatedMenuH > 40);
        }
      }
      return next;
    });
  };

  const commitOption = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      if (!open) {
        toggleOpen();
      } else {
        setHighlightedIndex((i) => Math.min(options.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      if (!open) {
        toggleOpen();
      } else {
        setHighlightedIndex((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!open) {
        toggleOpen();
      } else if (options[highlightedIndex]) {
        commitOption(options[highlightedIndex].value);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const duration = prefersReducedMotion ? 0.05 : 0.14;

  return (
    <div ref={wrapRef} className="wl-dd-wrap" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        data-testid={testId}
        className={`wl-dd-trigger${open ? ' open' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          toggleOpen();
        }}
      >
        <span className="wl-dd-value">{selectedOption?.label ?? value}</span>
        <ChevronDown
          size={13}
          className={`wl-dd-chevron${open ? ' rotated' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label={ariaLabel}
            data-testid={`${testId}-menu`}
            className={`wl-dd-menu${openUpward ? ' upward' : ''}`}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: openUpward ? 4 : -4, scale: 0.98 }
            }
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.05 } }
                : {
                    opacity: 0,
                    y: openUpward ? 3 : -3,
                    scale: 0.98,
                    transition: { duration: 0.1, ease: [0.4, 0, 1, 1] },
                  }
            }
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`${testId}-option-${opt.value || 'default'}`}
                  className={`wl-dd-option${isSelected ? ' selected' : ''}${isHighlighted ? ' highlighted' : ''}`}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={(e) => {
                    e.stopPropagation();
                    commitOption(opt.value);
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && <Check size={12} className="wl-dd-check" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
