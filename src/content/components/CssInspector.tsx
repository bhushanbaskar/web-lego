import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ElementEdit } from '../../shared/types';
import {
  CSS_CATEGORIES,
  CssCategoryId,
  InspectedCssProperty,
  PseudoTarget,
  collectComputedProperties,
  getPseudoAvailability,
  validateCssPropertyName,
  validateCssPropertyValue,
} from '../cssInspector';
import { getActiveStyleOverridesMap, PageEditorEngine } from '../editor';
import {
  getCleanClasses,
  getElementLabel,
  getReadableDomPath,
  isExtensionUI,
} from '../identifier';
import { getPanelMotionProps } from '../motionPresets';
import { RectBox } from './Overlays';

export type InspectorTab = 'computed' | 'experiments';

interface CssInspectorProps {
  selectedEl: HTMLElement | null;
  selectedRect: RectBox | null;
  edit: ElementEdit | undefined;
  editor: PageEditorEngine;
  toolbarPos: { x: number; y: number } | null;
  canSelectParent: boolean;
  onSelectParent: () => void;
  hasSessionExperiments: boolean;
  isDirty: boolean;
  hasSavedData: boolean;
  onUpdateCssProperty: (
    property: string,
    value: string | undefined,
    coalesceKey?: string
  ) => void;
  onResetCssProperty: (property: string) => void;
  onDiscardAllExperiments: () => void;
  onResetElementCss: () => void;
  onSave: () => void;
  onClose: () => void;
}

function toCatSlug(id: CssCategoryId): string {
  return id
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getDefaultExpandedCategories(): Record<CssCategoryId, boolean> {
  return {
    Layout: true,
    'Flexbox & Grid': true,
    Spacing: true,
    Typography: true,
    Colors: true,
    Borders: true,
    Effects: true,
    Other: false,
  };
}

export const CssInspector: React.FC<CssInspectorProps> = ({
  selectedEl,
  selectedRect,
  edit,
  editor,
  toolbarPos,
  canSelectParent,
  onSelectParent,
  hasSessionExperiments,
  isDirty,
  hasSavedData,
  onUpdateCssProperty,
  onResetCssProperty,
  onDiscardAllExperiments,
  onResetElementCss,
  onSave,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const preEditValueRef = useRef<string | undefined>(undefined);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [activeTab, setActiveTab] = useState<InspectorTab>('computed');
  const [pseudo, setPseudo] = useState<PseudoTarget>('element');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCats, setExpandedCats] = useState<Record<CssCategoryId, boolean>>(() =>
    getDefaultExpandedCategories()
  );

  // Inline editing state in Experiments tab
  const [editingProp, setEditingProp] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Custom property adder state
  const [customPropName, setCustomPropName] = useState('');
  const [customPropValue, setCustomPropValue] = useState('');

  // Reset transient editing state whenever selected element changes (no edit leakage!)
  useEffect(() => {
    setPseudo('element');
    setEditingProp(null);
    setDraftValue('');
    setValidationError(null);
    setCustomPropName('');
    setCustomPropValue('');
    setExpandedCats(getDefaultExpandedCategories());
  }, [selectedEl]);

  // Smart positioning avoiding selected element & toolbar
  useEffect(() => {
    if (!selectedEl || !selectedRect) return;
    const panelWidth = Math.min(440, Math.max(300, window.innerWidth - 24));
    const panelHeight = panelRef.current?.offsetHeight || Math.min(548, Math.max(300, window.innerHeight - 96));
    const gap = 16;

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
      ? Math.min(window.innerHeight - 16, barY - 14)
      : window.innerHeight - 16;

    let y = Math.max(12, Math.min(selectedRect.top, maxBottomLimit - panelHeight));
    if (
      overlapsBarX &&
      y + panelHeight > barY - 8 &&
      barY + 58 + panelHeight <= window.innerHeight - 12
    ) {
      y = barY + 58;
    }

    setPos({
      x: Math.round(Math.min(Math.max(12, x), Math.max(12, window.innerWidth - panelWidth - 12))),
      y: Math.round(Math.min(Math.max(12, y), Math.max(12, window.innerHeight - panelHeight - 12))),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEl]);

  // Clamp panel inside viewport on window resize
  useEffect(() => {
    const onResize = () => {
      if (!pos || !panelRef.current) return;
      const r = panelRef.current.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - r.width - 8);
      const maxY = Math.max(8, window.innerHeight - r.height - 8);
      const nx = Math.min(Math.max(8, pos.x), maxX);
      const ny = Math.min(Math.max(8, pos.y), maxY);
      if (nx !== pos.x || ny !== pos.y) {
        setPos({ x: Math.round(nx), y: Math.round(ny) });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [pos]);

  // Auto-focus inline editor input when opened
  useEffect(() => {
    if (editingProp && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [editingProp]);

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

  // Never inspect Web Lego's own UI
  const validSelectedEl =
    selectedEl && selectedEl.isConnected && !isExtensionUI(selectedEl) ? selectedEl : null;

  const activeOverrides = useMemo(() => getActiveStyleOverridesMap(edit), [edit]);
  const modifiedCount = Object.keys(activeOverrides).length;

  const pseudoAvailability = useMemo(() => {
    if (!validSelectedEl) return { before: false, after: false };
    return getPseudoAvailability(validSelectedEl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validSelectedEl, edit]);

  const groupedProperties = useMemo(() => {
    if (!validSelectedEl) return null;
    return collectComputedProperties(
      validSelectedEl,
      activeTab === 'experiments' ? 'element' : pseudo,
      Object.keys(activeOverrides)
    );
  }, [validSelectedEl, activeTab, pseudo, activeOverrides]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    if (!groupedProperties) return [];
    return CSS_CATEGORIES.map((cat) => {
      const items = groupedProperties[cat.id] ?? [];
      const matching = normalizedQuery
        ? items.filter(
            (item) =>
              item.name.toLowerCase().includes(normalizedQuery) ||
              item.value.toLowerCase().includes(normalizedQuery) ||
              (activeOverrides[item.name]?.toLowerCase().includes(normalizedQuery) ?? false)
          )
        : items;
      return {
        id: cat.id,
        items: matching,
        modifiedInCat: matching.filter((item) => item.name in activeOverrides).length,
      };
    }).filter((cat) => (normalizedQuery ? cat.items.length > 0 : cat.items.length > 0));
  }, [groupedProperties, normalizedQuery, activeOverrides]);

  const beginEditProperty = (propName: string, currentValue: string) => {
    setActiveTab('experiments');
    setPseudo('element');
    setEditingProp(propName);
    const currentOverride = activeOverrides[propName];
    preEditValueRef.current = currentOverride;
    setDraftValue(currentOverride ?? currentValue);
    setValidationError(null);
  };

  const handleDraftChange = (propName: string, nextVal: string) => {
    setDraftValue(nextVal);
    const check = validateCssPropertyValue(propName, nextVal);
    if (check.valid) {
      setValidationError(null);
      onUpdateCssProperty(propName, check.normalized, `inspector:${propName}`);
    } else {
      setValidationError(check.error ?? `Invalid CSS value for ${propName}`);
    }
  };

  const commitOrValidateOnEnter = (propName: string) => {
    const check = validateCssPropertyValue(propName, draftValue);
    if (check.valid) {
      setValidationError(null);
      onUpdateCssProperty(propName, check.normalized, `inspector:${propName}`);
      setEditingProp(null);
    } else {
      setValidationError(check.error ?? `Invalid CSS value for ${propName}`);
    }
  };

  const cancelEditProperty = (propName: string) => {
    const prev = preEditValueRef.current;
    if (prev !== activeOverrides[propName]) {
      onUpdateCssProperty(propName, prev);
    }
    setEditingProp(null);
    setValidationError(null);
  };

  const handleBlurEdit = (propName: string) => {
    const check = validateCssPropertyValue(propName, draftValue);
    if (check.valid) {
      setValidationError(null);
      setEditingProp(null);
    } else {
      // Do NOT silently overwrite valid styles with invalid input
      setValidationError(check.error ?? `Invalid CSS value for ${propName} — reverted`);
      setEditingProp(null);
    }
  };

  const handleAddCustomProperty = (e: React.FormEvent) => {
    e.preventDefault();
    const nameCheck = validateCssPropertyName(customPropName);
    if (!nameCheck.valid) {
      setValidationError(nameCheck.error ?? 'Invalid CSS property name');
      return;
    }
    const valCheck = validateCssPropertyValue(nameCheck.normalized, customPropValue);
    if (!valCheck.valid) {
      setValidationError(valCheck.error ?? `Invalid value for ${nameCheck.normalized}`);
      return;
    }
    setValidationError(null);
    onUpdateCssProperty(nameCheck.normalized, valCheck.normalized);
    setCustomPropName('');
    setCustomPropValue('');
    setExpandedCats((prev) => ({ ...prev, Other: true }));
  };

  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab((prev) => (prev === 'computed' ? 'experiments' : 'computed'));
    }
  };

  const panelStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { right: '18px', top: '18px' };

  const motionProps = getPanelMotionProps(prefersReducedMotion);

  if (!validSelectedEl || !groupedProperties) {
    return (
      <motion.div
        ref={panelRef}
        className="wl-panel wl-inspector-panel"
        data-testid="wl-inspector-panel"
        data-web-lego-ui="true"
        style={{ right: '18px', top: '18px' }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        {...motionProps}
      >
        <div className="wl-panel-header" style={{ cursor: 'default' }}>
          <div>
            <div className="wl-panel-title">CSS Inspector</div>
            <div className="wl-panel-subtitle">Computed CSS &amp; Live Playground</div>
          </div>
          <button
            type="button"
            className="wl-icon-close"
            data-testid="wl-inspector-close"
            aria-label="Close CSS Inspector"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
        <div className="wl-panel-body">
          <div className="wl-empty-note" data-testid="wl-inspector-empty">
            Click any element on the webpage to inspect its computed CSS and experiment with live overrides.
          </div>
        </div>
      </motion.div>
    );
  }

  const tagName = validSelectedEl.tagName.toLowerCase();
  const cleanId = validSelectedEl.id || '';
  const classList = getCleanClasses(validSelectedEl);
  const domPath = getReadableDomPath(validSelectedEl, 5);
  const showPseudoEmpty =
    activeTab === 'computed' &&
    pseudo !== 'element' &&
    ((pseudo === '::before' && !pseudoAvailability.before) ||
      (pseudo === '::after' && !pseudoAvailability.after));

  return (
    <motion.div
      ref={panelRef}
      className="wl-panel wl-inspector-panel"
      data-testid="wl-inspector-panel"
      data-web-lego-ui="true"
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      {...motionProps}
    >
      {/* Header */}
      <div className="wl-panel-header" onPointerDown={startDrag}>
        <div>
          <div className="wl-panel-title">CSS Inspector</div>
          <div className="wl-panel-subtitle">{getElementLabel(validSelectedEl)}</div>
        </div>
        <button
          type="button"
          className="wl-icon-close"
          data-testid="wl-inspector-close"
          aria-label="Close CSS Inspector"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      {/* Selected Element Information */}
      <div className="wl-insp-meta" data-testid="wl-inspector-meta">
        <div className="wl-insp-identity-row">
          <div className="wl-insp-badges">
            <span className="wl-insp-tag" data-testid="wl-inspector-tag">
              &lt;{tagName}&gt;
            </span>
            {cleanId && (
              <span className="wl-insp-id" data-testid="wl-inspector-id">
                #{cleanId}
              </span>
            )}
            {classList.length > 0 && (
              <span
                className="wl-insp-classes"
                data-testid="wl-inspector-classes"
                title={classList.map((c) => `.${c}`).join(' ')}
              >
                {classList
                  .slice(0, 3)
                  .map((c) => `.${c}`)
                  .join('')}
                {classList.length > 3 ? ` +${classList.length - 3}` : ''}
              </span>
            )}
          </div>
          {canSelectParent && (
            <button
              type="button"
              className="wl-insp-parent-btn"
              data-testid="wl-inspector-parent"
              title="Inspect parent element"
              onClick={onSelectParent}
            >
              ↑ Parent
            </button>
          )}
        </div>

        <div className="wl-insp-path" data-testid="wl-inspector-dom-path" title={domPath}>
          {domPath}
        </div>

        {/* Pseudo-element switcher (Computed mode) */}
        <div className="wl-insp-pseudo-bar" aria-label="Target pseudo-element">
          {(['element', '::before', '::after'] as PseudoTarget[]).map((target) => {
            const hasContent =
              target === 'element' ||
              (target === '::before' ? pseudoAvailability.before : pseudoAvailability.after);
            const active =
              (activeTab === 'experiments' ? 'element' : pseudo) === target;
            return (
              <button
                key={target}
                type="button"
                disabled={activeTab === 'experiments' && target !== 'element'}
                data-testid={`wl-inspector-pseudo-${target.replace(/^::/, '')}`}
                className={`wl-insp-pseudo-btn${active ? ' active' : ''}${hasContent ? ' generated' : ''}`}
                onClick={() => {
                  setPseudo(target);
                  if (target !== 'element') {
                    setExpandedCats((prev) => ({ ...prev, Other: true }));
                  }
                }}
                title={
                  target === 'element'
                    ? 'Inspect selected element'
                    : hasContent
                      ? `Inspect generated ${target} pseudo-element`
                      : `${target} is not generated (content: none)`
                }
              >
                <span>{target === 'element' ? 'Element' : target}</span>
                {target !== 'element' && hasContent && <span className="wl-insp-dot" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="wl-insp-controls">
        <div
          className="wl-insp-tabs"
          role="tablist"
          aria-label="CSS Inspector views"
          onKeyDown={handleTabKeyDown}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'computed'}
            data-testid="wl-inspector-tab-computed"
            className={`wl-insp-tab${activeTab === 'computed' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('computed');
              setEditingProp(null);
              setValidationError(null);
            }}
          >
            Computed
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'experiments'}
            data-testid="wl-inspector-tab-experiments"
            className={`wl-insp-tab${activeTab === 'experiments' ? ' active' : ''}`}
            onClick={() => {
              setActiveTab('experiments');
              setPseudo('element');
            }}
          >
            <span>Experiments</span>
            {modifiedCount > 0 && (
              <span className="wl-insp-tab-badge" data-testid="wl-inspector-mod-count">
                {modifiedCount}
              </span>
            )}
          </button>
        </div>

        <div className="wl-insp-search-wrap">
          <Search size={12} className="wl-insp-search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            className="wl-insp-search"
            data-testid="wl-inspector-search"
            data-wl-escape-local="true"
            aria-label="Search CSS properties"
            placeholder="Filter CSS property or value..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                e.stopPropagation();
                setSearchQuery('');
              }
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="wl-insp-search-clear"
              data-testid="wl-inspector-search-clear"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
            >
              <X size={11} />
            </button>
          )}
        </div>
      </div>

      {/* Validation error banner */}
      {validationError && (
        <div
          className="wl-insp-error"
          role="alert"
          data-testid="wl-inspector-error"
        >
          <span>{validationError}</span>
          <button
            type="button"
            className="wl-insp-error-close"
            aria-label="Dismiss error"
            onClick={() => setValidationError(null)}
          >
            <X size={11} />
          </button>
        </div>
      )}

      {/* Property Categories */}
      <div
        className="wl-panel-body wl-insp-body"
        role="tabpanel"
        aria-label={activeTab === 'computed' ? 'Computed CSS' : 'CSS Experiments'}
      >
        {showPseudoEmpty ? (
          <div className="wl-empty-note" data-testid="wl-inspector-pseudo-empty">
            Pseudo-element <code>{pseudo}</code> is not generated on this element (<code>content: none</code>).
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="wl-empty-note" data-testid="wl-inspector-no-results">
            No CSS properties matched &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          filteredCategories.map((cat) => {
            const isExpanded = Boolean(normalizedQuery) || expandedCats[cat.id];
            const slug = toCatSlug(cat.id);

            return (
              <div key={cat.id} className="wl-insp-cat" data-testid={`wl-inspector-section-${slug}`}>
                <button
                  type="button"
                  className="wl-insp-cat-header"
                  aria-expanded={isExpanded}
                  data-testid={`wl-inspector-cat-${slug}`}
                  onClick={() =>
                    setExpandedCats((prev) => ({
                      ...prev,
                      [cat.id]: !prev[cat.id],
                    }))
                  }
                >
                  <span className="wl-insp-cat-left">
                    {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>{cat.id}</span>
                    <span className="wl-insp-cat-count">{cat.items.length}</span>
                  </span>
                  {cat.modifiedInCat > 0 && (
                    <span className="wl-insp-cat-mod">{cat.modifiedInCat} modified</span>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      className="wl-insp-rows"
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      animate={{
                        opacity: 1,
                        height: 'auto',
                        transition: {
                          height: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                          opacity: { duration: 0.16, ease: 'easeOut' },
                        },
                      }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0, transition: { duration: 0.08 } }
                          : {
                              opacity: 0,
                              height: 0,
                              transition: {
                                height: { duration: 0.15, ease: [0.4, 0, 1, 1] },
                                opacity: { duration: 0.1 },
                              },
                            }
                      }
                      style={{ overflow: 'hidden' }}
                    >
                      {cat.items.map((item: InspectedCssProperty) => {
                      const isElementTarget = activeTab === 'experiments' || pseudo === 'element';
                      const overrideVal = isElementTarget
                        ? activeOverrides[item.name]
                        : undefined;
                      const isModified = overrideVal !== undefined;
                      const originalVal =
                        isModified && validSelectedEl
                          ? editor.getOriginalComputedValue(validSelectedEl, item.name)
                          : null;
                      const isEditing = activeTab === 'experiments' && editingProp === item.name;

                      if (activeTab === 'computed') {
                        return (
                          <div
                            key={item.name}
                            className={`wl-insp-row${isModified ? ' modified' : ''}`}
                            data-testid={`wl-comp-row-${item.name}`}
                            data-modified={isModified ? 'true' : 'false'}
                          >
                            <div className="wl-insp-prop-col">
                              <span className="wl-insp-prop-name">{item.name}</span>
                              {item.inherited && (
                                <span
                                  className="wl-insp-inherited"
                                  data-testid={`wl-comp-inherited-${item.name}`}
                                >
                                  inherited
                                </span>
                              )}
                            </div>
                            <div className="wl-insp-val-col">
                              {item.isColor && (
                                <span
                                  className="wl-insp-swatch"
                                  style={{ backgroundColor: item.value }}
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className="wl-insp-val-text"
                                data-testid={`wl-comp-val-${item.name}`}
                                title={item.value}
                              >
                                {item.value}
                              </span>
                              {pseudo === 'element' && (
                                <button
                                  type="button"
                                  className="wl-insp-row-action"
                                  data-testid={`wl-comp-edit-${item.name}`}
                                  aria-label={`Experiment with ${item.name}`}
                                  title="Experiment with this property"
                                  onClick={() => beginEditProperty(item.name, item.value)}
                                >
                                  <Pencil size={11} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      // Experiments tab row
                      return (
                        <div
                          key={item.name}
                          className={`wl-insp-row wl-exp-row${isModified ? ' modified' : ''}`}
                          data-testid={`wl-exp-row-${item.name}`}
                          data-modified={isModified ? 'true' : 'false'}
                        >
                          <div className="wl-insp-prop-col">
                            <span className="wl-insp-prop-name">{item.name}</span>
                            {isModified && originalVal && (
                              <span
                                className="wl-insp-orig-val"
                                data-testid={`wl-exp-orig-${item.name}`}
                                title={`Original value: ${originalVal}`}
                              >
                                {originalVal}
                              </span>
                            )}
                          </div>

                          <div className="wl-insp-val-col">
                            {isEditing ? (
                              <input
                                ref={inlineInputRef}
                                type="text"
                                className={`wl-insp-inline-input${validationError ? ' invalid' : ''}`}
                                data-testid={`wl-exp-input-${item.name}`}
                                data-wl-escape-local="true"
                                aria-label={`Edit ${item.name}`}
                                value={draftValue}
                                onChange={(e) => handleDraftChange(item.name, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    commitOrValidateOnEnter(item.name);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    cancelEditProperty(item.name);
                                  }
                                }}
                                onBlur={() => handleBlurEdit(item.name)}
                              />
                            ) : (
                              <button
                                type="button"
                                className={`wl-insp-val-btn${isModified ? ' modified' : ''}`}
                                data-testid={`wl-exp-val-${item.name}`}
                                aria-label={`Edit ${item.name} value ${overrideVal ?? item.value}`}
                                onClick={() => beginEditProperty(item.name, item.value)}
                              >
                                {item.isColor && (
                                  <span
                                    className="wl-insp-swatch"
                                    style={{ backgroundColor: overrideVal ?? item.value }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="wl-insp-val-text">
                                  {overrideVal ?? item.value}
                                </span>
                              </button>
                            )}

                            {isModified && (
                              <button
                                type="button"
                                className="wl-insp-row-action reset"
                                data-testid={`wl-exp-reset-${item.name}`}
                                aria-label={`Reset ${item.name}`}
                                title={`Reset ${item.name} to original`}
                                onClick={() => {
                                  if (editingProp === item.name) {
                                    setEditingProp(null);
                                  }
                                  setValidationError(null);
                                  onResetCssProperty(item.name);
                                }}
                              >
                                <RotateCcw size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}

        {activeTab === 'experiments' && (
          <form
            className="wl-insp-add-form"
            data-testid="wl-inspector-add-wrap"
            onSubmit={handleAddCustomProperty}
          >
            <input
              type="text"
              className="wl-text-input wl-insp-add-name"
              data-testid="wl-inspector-add-name"
              data-wl-escape-local="true"
              aria-label="New CSS property name"
              placeholder="property (e.g. letter-spacing)"
              value={customPropName}
              onChange={(e) => setCustomPropName(e.target.value)}
            />
            <input
              type="text"
              className="wl-text-input wl-insp-add-val"
              data-testid="wl-inspector-add-value"
              data-wl-escape-local="true"
              aria-label="New CSS property value"
              placeholder="value (e.g. 0.08em)"
              value={customPropValue}
              onChange={(e) => setCustomPropValue(e.target.value)}
            />
            <button
              type="submit"
              className="wl-btn-sm"
              data-testid="wl-inspector-add-btn"
              aria-label="Add CSS property override"
              title="Add CSS property"
            >
              <Plus size={12} />
            </button>
          </form>
        )}
      </div>

      {/* Footer Actions */}
      <div className="wl-panel-footer wl-insp-footer">
        <div className="wl-insp-footer-left">
          <button
            type="button"
            className="wl-btn-sm"
            data-testid="wl-inspector-discard"
            disabled={!hasSessionExperiments}
            onClick={() => {
              setEditingProp(null);
              setValidationError(null);
              onDiscardAllExperiments();
            }}
            title="Discard uncommitted experiments on this element"
          >
            Discard All
          </button>
          <button
            type="button"
            className="wl-btn-sm danger"
            data-testid="wl-inspector-reset"
            disabled={modifiedCount === 0}
            onClick={() => {
              setEditingProp(null);
              setValidationError(null);
              onResetElementCss();
            }}
            title="Restore original CSS styling for this element"
          >
            <Trash2 size={11} />
            Reset
          </button>
        </div>

        <button
          type="button"
          className={`wl-btn-sm${isDirty ? ' primary' : ''}`}
          data-testid="wl-inspector-save"
          onClick={onSave}
        >
          <Save size={11} />
          {isDirty ? 'Save' : hasSavedData ? 'Saved' : 'Save'}
        </button>
      </div>
    </motion.div>
  );
};
