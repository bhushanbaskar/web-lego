import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ActiveTool,
  EditingTool,
  ElementEdit,
  PageCustomization,
  ResizeDirection,
  StyleOverrides,
  ThemePresetId,
} from '../shared/types';
import { CssInspector } from './components/CssInspector';
import { Overlays, RectBox } from './components/Overlays';
import { SettingsPanel } from './components/SettingsPanel';
import { StyleEditor } from './components/StyleEditor';
import { Toolbar } from './components/Toolbar';
import {
  applyCssPropertyToEdit,
  isEditEmpty,
  PageEditorEngine,
} from './editor';
import { EditSnapshot, HistoryManager, cloneSnapshot } from './history';
import {
  getNextEligibleParent,
  isEligibleElement,
  isExtensionUI,
  normalizeTargetElement,
} from './identifier';
import {
  clearPageCustomization,
  createEmptyCustomization,
  getPageKey,
  loadPageCustomization,
  savePageCustomization,
} from './storage';
import { applyThemePreset } from './themes';

interface WebLegoAppProps {
  active: boolean;
  onClose: () => void;
  editor: PageEditorEngine;
  initialData: PageCustomization | null;
  initialUnresolvedCount: number;
}

function getBox(el: HTMLElement | null): RectBox | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
  };
}

function shallowEqualRecords(
  a: Record<string, string | undefined>,
  b: Record<string, string | undefined>
): boolean {
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined && a[k] !== '');
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined && b[k] !== '');
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a[k] === b[k]);
}

export const WebLegoApp: React.FC<WebLegoAppProps> = ({
  active,
  onClose,
  editor,
  initialData,
  initialUnresolvedCount,
}) => {
  const pageKey = useMemo(() => getPageKey(), []);
  const historyRef = useRef(new HistoryManager(60));
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [elements, setElements] = useState<Record<string, ElementEdit>>(
    () => initialData?.elements ?? {}
  );
  const [themePreset, setThemePreset] = useState<ThemePresetId>(
    () => initialData?.themePreset ?? 'none'
  );
  const [savedAt, setSavedAt] = useState<number>(() => initialData?.savedAt ?? 0);
  const [isDirty, setIsDirty] = useState(false);
  const [unresolvedCount, setUnresolvedCount] = useState(initialUnresolvedCount);

  const [activeTool, setActiveTool] = useState<ActiveTool>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolbarPos, setToolbarPos] = useState<{ x: number; y: number } | null>(null);

  const [hoveredEl, setHoveredEl] = useState<HTMLElement | null>(null);
  const [hoveredRect, setHoveredRect] = useState<RectBox | null>(null);
  const [selectedEl, setSelectedEl] = useState<HTMLElement | null>(null);
  const [selectedRect, setSelectedRect] = useState<RectBox | null>(null);
  const [liveBadge, setLiveBadge] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const isInteractingRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const pendingHideTargetRef = useRef<{
    el: HTMLElement;
    x: number;
    y: number;
  } | null>(null);
  const pausedMediaGuardRef = useRef<WeakSet<HTMLMediaElement>>(new WeakSet());
  const inspectorSessionBaselineRef = useRef<
    Record<string, { styles: StyleOverrides; customStyles?: Record<string, string> }>
  >({});

  const styleOpen = activeTool === 'style';
  const inspectorOpen = activeTool === 'inspector';

  // Refs to access fresh state inside native DOM listeners
  const stateRef = useRef({
    active,
    activeTool,
    selectedEl,
    elements,
    themePreset,
    settingsOpen,
  });
  stateRef.current = {
    active,
    activeTool,
    selectedEl,
    elements,
    themePreset,
    settingsOpen,
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyRef.current.canUndo());
    setCanRedo(historyRef.current.canRedo());
  }, []);

  const refreshRects = useCallback(() => {
    editor.syncPromotedPositions();
    const sel = stateRef.current.selectedEl;
    const hov = hoveredEl;
    setSelectedRect(sel && sel.isConnected ? getBox(sel) : null);
    setHoveredRect(hov && hov.isConnected ? getBox(hov) : null);
  }, [editor, hoveredEl]);

  // Reset tool state, default toolbar position, and transient overlays when closed
  useEffect(() => {
    if (!active) {
      setActiveTool(null);
      setHoveredEl(null);
      setHoveredRect(null);
      setSelectedEl(null);
      setSelectedRect(null);
      setSettingsOpen(false);
      setToolbarPos(null);
      setLiveBadge(null);
      inspectorSessionBaselineRef.current = {};
    }
  }, [active]);

  // Clear hover outlines when no editing tool is active
  useEffect(() => {
    if (activeTool === null) {
      setHoveredEl(null);
      setHoveredRect(null);
    }
  }, [activeTool]);

  // Sync initialData if loaded asynchronously after mount
  useEffect(() => {
    if (!initialData) return;
    setElements(initialData.elements);
    setThemePreset(initialData.themePreset);
    setSavedAt(initialData.savedAt);
    setUnresolvedCount(initialUnresolvedCount);
  }, [initialData, initialUnresolvedCount]);

  // Keep overlay rects and promoted elements aligned on scroll and window resize
  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        refreshRects();
      });
    };
    window.addEventListener('scroll', scheduleSync, true);
    window.addEventListener('resize', scheduleSync);
    return () => {
      window.removeEventListener('scroll', scheduleSync, true);
      window.removeEventListener('resize', scheduleSync);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, refreshRects]);

  // Helper to commit a new elements/theme snapshot with undo support
  const applySnapshot = useCallback(
    (next: EditSnapshot, recordHistory = true, coalesceKey?: string) => {
      if (recordHistory) {
        historyRef.current.push(
          {
            elements: stateRef.current.elements,
            themePreset: stateRef.current.themePreset,
          },
          coalesceKey
        );
      }

      const { unresolvedKeys } = editor.reconcileAll(next.elements);
      applyThemePreset(next.themePreset);

      setElements(next.elements);
      setThemePreset(next.themePreset);
      setUnresolvedCount(unresolvedKeys.length);
      setIsDirty(true);
      syncHistoryFlags();

      window.requestAnimationFrame(() => {
        const sel = stateRef.current.selectedEl;
        if (sel && (!sel.isConnected || window.getComputedStyle(sel).display === 'none')) {
          setSelectedEl(null);
          setSelectedRect(null);
        } else if (sel) {
          setSelectedRect(getBox(sel));
        }
      });
    },
    [editor, syncHistoryFlags]
  );

  // Start overlay-based unclipped Move drag on an element
  const startMoveDrag = useCallback(
    (el: HTMLElement, startEvt: PointerEvent) => {
      isInteractingRef.current = true;
      const { key, fingerprint } = editor.getOrRegisterElement(el);
      const currentSnapshot: EditSnapshot = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });

      const existingEdit: ElementEdit = currentSnapshot.elements[key]
        ? {
          ...currentSnapshot.elements[key],
          layout: { ...currentSnapshot.elements[key].layout },
          styles: { ...currentSnapshot.elements[key].styles },
        }
        : {
          key,
          fingerprint,
          hidden: false,
          layout: {},
          styles: {},
        };

      const { startRect } = editor.beginOverlayDrag(el);
      const startX = startEvt.clientX;
      const startY = startEvt.clientY;
      const baseTx = existingEdit.layout.translateX ?? 0;
      const baseTy = existingEdit.layout.translateY ?? 0;
      let latestTx = baseTx;
      let latestTy = baseTy;
      let moved = false;

      const prevUserSelect = document.documentElement.style.userSelect;
      document.documentElement.style.userSelect = 'none';

      const onMove = (me: PointerEvent) => {
        const dx = me.clientX - startX;
        const dy = me.clientY - startY;
        if (Math.hypot(dx, dy) >= 2) {
          moved = true;
        }
        latestTx = Math.round(baseTx + dx);
        latestTy = Math.round(baseTy + dy);

        editor.updateOverlayDragPosition(el, startRect.left + dx, startRect.top + dy);
        setSelectedRect(getBox(el));
        setLiveBadge({
          text: `${latestTx >= 0 ? '+' : ''}${latestTx}px, ${latestTy >= 0 ? '+' : ''}${latestTy}px`,
          x: me.clientX,
          y: me.clientY,
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        document.documentElement.style.userSelect = prevUserSelect;
        isInteractingRef.current = false;
        setLiveBadge(null);

        if (moved) {
          suppressNextClickRef.current = true;
          window.setTimeout(() => {
            suppressNextClickRef.current = false;
          }, 80);
          const nextElements = { ...currentSnapshot.elements };
          const updatedEdit: ElementEdit = {
            ...existingEdit,
            layout: {
              ...existingEdit.layout,
              translateX: latestTx,
              translateY: latestTy,
            },
          };
          if (isEditEmpty(updatedEdit)) {
            delete nextElements[key];
          } else {
            nextElements[key] = updatedEdit;
          }
          applySnapshot(
            { elements: nextElements, themePreset: currentSnapshot.themePreset },
            true
          );
        } else {
          editor.reconcileAll(currentSnapshot.elements);
          setSelectedRect(getBox(el));
        }
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
    },
    [applySnapshot, editor]
  );

  // Start Resize drag from an overlay handle (only permitted when Resize tool is active)
  const handleStartResize = useCallback(
    (dir: ResizeDirection, startEvt: React.PointerEvent) => {
      if (stateRef.current.activeTool !== 'resize') return;
      const el = stateRef.current.selectedEl;
      if (!el) return;

      startEvt.preventDefault();
      isInteractingRef.current = true;

      const touchesWidth = dir.includes('e') || dir.includes('w');
      const touchesHeight = dir.includes('n') || dir.includes('s');

      const { key, fingerprint } = editor.getOrRegisterElement(el);
      const currentSnapshot: EditSnapshot = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });

      const existingEdit: ElementEdit = currentSnapshot.elements[key]
        ? {
          ...currentSnapshot.elements[key],
          layout: { ...currentSnapshot.elements[key].layout },
          styles: { ...currentSnapshot.elements[key].styles },
        }
        : {
          key,
          fingerprint,
          hidden: false,
          layout: {},
          styles: {},
        };

      const startRect = el.getBoundingClientRect();
      const startX = startEvt.clientX;
      const startY = startEvt.clientY;
      const baseW = existingEdit.layout.width ?? startRect.width;
      const baseH = existingEdit.layout.height ?? startRect.height;
      const baseTx = existingEdit.layout.translateX ?? 0;
      const baseTy = existingEdit.layout.translateY ?? 0;

      let latestW = existingEdit.layout.width;
      let latestH = existingEdit.layout.height;
      let latestTx = Math.round(baseTx);
      let latestTy = Math.round(baseTy);
      let resized = false;

      const prevUserSelect = document.documentElement.style.userSelect;
      document.documentElement.style.userSelect = 'none';

      const onMove = (me: PointerEvent) => {
        const dx = me.clientX - startX;
        const dy = me.clientY - startY;
        if (Math.hypot(dx, dy) >= 2) {
          resized = true;
        }

        let nextW = baseW;
        let nextH = baseH;
        let nextTx = baseTx;
        let nextTy = baseTy;

        if (dir.includes('e')) {
          nextW = Math.max(20, baseW + dx);
        }
        if (dir.includes('s')) {
          nextH = Math.max(20, baseH + dy);
        }
        if (dir.includes('w')) {
          const clampedW = Math.max(20, baseW - dx);
          const actualDeltaW = baseW - clampedW;
          nextW = clampedW;
          nextTx = baseTx + actualDeltaW;
        }
        if (dir.includes('n')) {
          const clampedH = Math.max(20, baseH - dy);
          const actualDeltaH = baseH - clampedH;
          nextH = clampedH;
          nextTy = baseTy + actualDeltaH;
        }

        latestW = touchesWidth ? Math.round(nextW) : existingEdit.layout.width;
        latestH = touchesHeight ? Math.round(nextH) : existingEdit.layout.height;
        latestTx = Math.round(nextTx);
        latestTy = Math.round(nextTy);

        const previewEdit: ElementEdit = {
          ...existingEdit,
          layout: {
            ...existingEdit.layout,
            width: latestW,
            height: latestH,
            translateX: latestTx,
            translateY: latestTy,
          },
        };
        editor.applyEditToElement(el, previewEdit);
        const liveBox = getBox(el);
        setSelectedRect(liveBox);
        setLiveBadge({
          text: `${Math.round(liveBox?.width ?? nextW)} × ${Math.round(liveBox?.height ?? nextH)}`,
          x: me.clientX,
          y: me.clientY,
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        document.documentElement.style.userSelect = prevUserSelect;
        isInteractingRef.current = false;
        setLiveBadge(null);

        if (resized) {
          suppressNextClickRef.current = true;
          window.setTimeout(() => {
            suppressNextClickRef.current = false;
          }, 80);
          const nextElements = { ...currentSnapshot.elements };
          nextElements[key] = {
            ...existingEdit,
            layout: {
              ...existingEdit.layout,
              width: latestW,
              height: latestH,
              translateX: latestTx,
              translateY: latestTy,
            },
          };
          applySnapshot(
            { elements: nextElements, themePreset: currentSnapshot.themePreset },
            true
          );
        }
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
    },
    [applySnapshot, editor]
  );

  const hideElement = useCallback(
    (el: HTMLElement) => {
      const { key, fingerprint } = editor.getOrRegisterElement(el);
      const next = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });
      const prevEdit = next.elements[key] ?? {
        key,
        fingerprint,
        hidden: false,
        layout: {},
        styles: {},
      };
      next.elements[key] = {
        ...prevEdit,
        hidden: true,
      };
      applySnapshot(next, true);
      setSelectedEl((curr) => (curr === el ? null : curr));
      setSelectedRect((curr) => (stateRef.current.selectedEl === el ? null : curr));
      setHoveredEl((curr) => (curr === el ? null : curr));
      setHoveredRect(null);
      showToast(`Hidden ${fingerprint.label}`);
    },
    [applySnapshot, editor, showToast]
  );

  // Capture-phase host interaction guard & tool event listeners
  // Only active when Web Lego is open AND an editing tool is active (activeTool !== null)
  useEffect(() => {
    if (!active || activeTool === null) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (isInteractingRef.current) return;
      if (isExtensionUI(e.target)) {
        setHoveredEl(null);
        setHoveredRect(null);
        return;
      }
      const el = normalizeTargetElement(e.target);
      setHoveredEl(el);
      setHoveredRect(el ? getBox(el) : null);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (isExtensionUI(e.target)) return;

      suppressNextClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const rawTarget = e.target instanceof Element ? e.target : null;
      const media = rawTarget?.closest('video, audio');
      if (media instanceof HTMLMediaElement && media.paused) {
        pausedMediaGuardRef.current.add(media);
        window.setTimeout(() => pausedMediaGuardRef.current.delete(media), 350);
      }

      const el = normalizeTargetElement(e.target);
      if (!el) {
        pendingHideTargetRef.current = null;
        setSelectedEl(null);
        setSelectedRect(null);
        return;
      }

      if (stateRef.current.activeTool === 'hide') {
        pendingHideTargetRef.current = { el, x: e.clientX, y: e.clientY };
        return;
      }

      pendingHideTargetRef.current = null;
      if (stateRef.current.activeTool === 'move') {
        setSelectedEl(el);
        setSelectedRect(getBox(el));
        startMoveDrag(el, e);
      }
    };

    const blockHostEvent = (e: Event) => {
      if (isExtensionUI(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      // Fallback for media/UA-shadow elements where click may not bubble after pointerup
      if (
        e.type === 'pointerup' &&
        stateRef.current.activeTool === 'hide' &&
        pendingHideTargetRef.current &&
        e instanceof PointerEvent
      ) {
        const pending = pendingHideTargetRef.current;
        if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) <= 6) {
          window.setTimeout(() => {
            if (
              pendingHideTargetRef.current === pending &&
              stateRef.current.activeTool === 'hide' &&
              pending.el.isConnected
            ) {
              pendingHideTargetRef.current = null;
              hideElement(pending.el);
            }
          }, 0);
        } else {
          pendingHideTargetRef.current = null;
        }
      }
    };

    const handleMediaPlayGuard = (e: Event) => {
      const target = e.target;
      if (
        target instanceof HTMLMediaElement &&
        pausedMediaGuardRef.current.has(target)
      ) {
        target.pause();
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (isExtensionUI(e.target)) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }

      const el = normalizeTargetElement(e.target);
      if (!el) {
        setSelectedEl(null);
        setSelectedRect(null);
        return;
      }

      if (stateRef.current.activeTool === 'hide') {
        pendingHideTargetRef.current = null;
        hideElement(el);
        return;
      }

      setSelectedEl(el);
      setSelectedRect(getBox(el));
    };

    document.addEventListener('pointermove', handlePointerMove, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('mousedown', blockHostEvent, true);
    document.addEventListener('mouseup', blockHostEvent, true);
    document.addEventListener('pointerup', blockHostEvent, true);
    document.addEventListener('dblclick', blockHostEvent, true);
    document.addEventListener('auxclick', blockHostEvent, true);
    document.addEventListener('submit', blockHostEvent, true);
    document.addEventListener('click', handleClick, true);
    document.addEventListener('play', handleMediaPlayGuard, true);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('mousedown', blockHostEvent, true);
      document.removeEventListener('mouseup', blockHostEvent, true);
      document.removeEventListener('pointerup', blockHostEvent, true);
      document.removeEventListener('dblclick', blockHostEvent, true);
      document.removeEventListener('auxclick', blockHostEvent, true);
      document.removeEventListener('submit', blockHostEvent, true);
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('play', handleMediaPlayGuard, true);
    };
  }, [active, activeTool, hideElement, startMoveDrag]);

  // Unified toggleable tool selector
  const handleSelectTool = useCallback((tool: EditingTool) => {
    setActiveTool((prev) => {
      const next = prev === tool ? null : tool;
      if (next === null) {
        setHoveredEl(null);
        setHoveredRect(null);
        setSelectedEl(null);
        setSelectedRect(null);
      } else if (next === 'hide') {
        setSelectedEl(null);
        setSelectedRect(null);
      }
      return next;
    });
  }, []);

  const handleRestoreHiddenElement = useCallback(
    (key: string) => {
      const next = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });
      const existing = next.elements[key];
      if (!existing) return;
      const updated: ElementEdit = { ...existing, hidden: false };
      if (isEditEmpty(updated)) {
        delete next.elements[key];
      } else {
        next.elements[key] = updated;
      }
      applySnapshot(next, true);
      const live = editor.getLiveElement(key, existing.fingerprint);
      if (live) {
        setSelectedEl(live);
        setSelectedRect(getBox(live));
      }
      showToast(`Restored ${existing.fingerprint.label}`);
    },
    [applySnapshot, editor, showToast]
  );

  const handleRestoreAllHidden = useCallback(() => {
    const next = cloneSnapshot({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    let restored = 0;
    for (const [key, item] of Object.entries(next.elements)) {
      if (item.hidden) {
        restored++;
        const updated: ElementEdit = { ...item, hidden: false };
        if (isEditEmpty(updated)) {
          delete next.elements[key];
        } else {
          next.elements[key] = updated;
        }
      }
    }
    if (restored > 0) {
      applySnapshot(next, true);
      showToast(`Restored ${restored} hidden element(s)`);
    }
  }, [applySnapshot, showToast]);

  const handleUpdateStyle = useCallback(
    (patch: Partial<StyleOverrides>, coalesceKey?: string) => {
      const el = stateRef.current.selectedEl;
      if (!el) return;
      const { key, fingerprint } = editor.getOrRegisterElement(el);
      const next = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });
      const existing = next.elements[key] ?? {
        key,
        fingerprint,
        hidden: false,
        layout: {},
        styles: {},
      };
      const mergedStyles: StyleOverrides = { ...existing.styles, ...patch };
      for (const k of Object.keys(mergedStyles) as Array<keyof StyleOverrides>) {
        if (mergedStyles[k] === '') {
          delete mergedStyles[k];
        }
      }
      const updated: ElementEdit = {
        ...existing,
        styles: mergedStyles,
      };
      if (isEditEmpty(updated)) {
        delete next.elements[key];
      } else {
        next.elements[key] = updated;
      }
      applySnapshot(next, true, coalesceKey ? `${key}:${coalesceKey}` : undefined);
    },
    [applySnapshot, editor]
  );

  const handleResetStyle = useCallback(() => {
    const el = stateRef.current.selectedEl;
    if (!el) return;
    const key = editor.getKeyForElement(el);
    if (!key || !stateRef.current.elements[key]) return;
    const next = cloneSnapshot({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    const updated: ElementEdit = {
      ...next.elements[key],
      styles: {},
    };
    delete updated.customStyles;
    if (isEditEmpty(updated)) {
      delete next.elements[key];
    } else {
      next.elements[key] = updated;
    }
    delete inspectorSessionBaselineRef.current[key];
    applySnapshot(next, true);
    showToast('Element style reset');
  }, [applySnapshot, editor, showToast]);

  const handleUpdateInspectorCss = useCallback(
    (property: string, value: string | undefined, coalesceKey?: string) => {
      const el = stateRef.current.selectedEl;
      if (!el) return;
      const { key, fingerprint } = editor.getOrRegisterElement(el);
      const next = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });
      const existing = next.elements[key] ?? {
        key,
        fingerprint,
        hidden: false,
        layout: {},
        styles: {},
      };

      if (!(key in inspectorSessionBaselineRef.current)) {
        inspectorSessionBaselineRef.current[key] = {
          styles: { ...existing.styles },
          customStyles: existing.customStyles ? { ...existing.customStyles } : undefined,
        };
      }

      const updated = applyCssPropertyToEdit(existing, property, value);
      if (isEditEmpty(updated)) {
        delete next.elements[key];
      } else {
        next.elements[key] = updated;
      }
      applySnapshot(next, true, coalesceKey ? `${key}:${coalesceKey}` : undefined);
    },
    [applySnapshot, editor]
  );

  const handleResetInspectorCssProp = useCallback(
    (property: string) => {
      handleUpdateInspectorCss(property, undefined);
      showToast(`Reset ${property}`);
    },
    [handleUpdateInspectorCss, showToast]
  );

  const handleDiscardAllExperiments = useCallback(() => {
    const el = stateRef.current.selectedEl;
    if (!el) return;
    const key = editor.getKeyForElement(el);
    if (!key) return;
    const baseline = inspectorSessionBaselineRef.current[key];
    if (!baseline) return;

    const next = cloneSnapshot({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    const existing = next.elements[key];
    if (!existing) return;

    const updated: ElementEdit = {
      ...existing,
      styles: { ...baseline.styles },
    };
    if (baseline.customStyles && Object.keys(baseline.customStyles).length > 0) {
      updated.customStyles = { ...baseline.customStyles };
    } else {
      delete updated.customStyles;
    }

    if (isEditEmpty(updated)) {
      delete next.elements[key];
    } else {
      next.elements[key] = updated;
    }
    applySnapshot(next, true);
    showToast('Experiments discarded');
  }, [applySnapshot, editor, showToast]);

  const handleResetSelectedElement = useCallback(() => {
    const el = stateRef.current.selectedEl;
    if (!el) return;
    const key = editor.getKeyForElement(el);
    if (!key || !stateRef.current.elements[key]) {
      editor.restoreElementToBaseline(el);
      return;
    }
    const next = cloneSnapshot({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    delete next.elements[key];
    applySnapshot(next, true);
    showToast('Element reset to original');
  }, [applySnapshot, editor, showToast]);

  const handleSelectTheme = useCallback(
    (preset: ThemePresetId) => {
      if (stateRef.current.themePreset === preset) return;
      const next = cloneSnapshot({
        elements: stateRef.current.elements,
        themePreset: stateRef.current.themePreset,
      });
      next.themePreset = preset;
      applySnapshot(next, true);
      showToast(preset === 'none' ? 'Theme removed' : `Theme: ${preset}`);
    },
    [applySnapshot, showToast]
  );

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.undo({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    if (!prev) return;
    applySnapshot(prev, false);
    showToast('Undone');
  }, [applySnapshot, showToast]);

  const handleRedo = useCallback(() => {
    const next = historyRef.current.redo({
      elements: stateRef.current.elements,
      themePreset: stateRef.current.themePreset,
    });
    if (!next) return;
    applySnapshot(next, false);
    showToast('Redone');
  }, [applySnapshot, showToast]);

  const handleSave = useCallback(async () => {
    const customization: PageCustomization = {
      ...createEmptyCustomization(pageKey),
      themePreset: stateRef.current.themePreset,
      elements: stateRef.current.elements,
      savedAt: Date.now(),
    };
    const hasAnything =
      Object.keys(customization.elements).length > 0 ||
      customization.themePreset !== 'none';

    const ok = hasAnything
      ? await savePageCustomization(customization)
      : await clearPageCustomization(pageKey);

    if (ok) {
      inspectorSessionBaselineRef.current = {};
      setSavedAt(hasAnything ? customization.savedAt : 0);
      setIsDirty(false);
      showToast(hasAnything ? 'Page customizations saved' : 'Saved clean state');
    } else {
      showToast('Failed to save to storage');
    }
  }, [pageKey, showToast]);

  const handleResetPage = useCallback(async () => {
    editor.resetAllTracked();
    applyThemePreset('none');
    historyRef.current.clear();
    inspectorSessionBaselineRef.current = {};
    await clearPageCustomization(pageKey);

    setElements({});
    setThemePreset('none');
    setSavedAt(0);
    setIsDirty(false);
    setUnresolvedCount(0);
    setSelectedEl(null);
    setSelectedRect(null);
    syncHistoryFlags();
    showToast('Page restored to original');
  }, [editor, pageKey, showToast, syncHistoryFlags]);

  const handleSelectParent = useCallback(() => {
    const el = stateRef.current.selectedEl;
    if (!el) return;
    const parent = getNextEligibleParent(el);
    if (parent && isEligibleElement(parent)) {
      setSelectedEl(parent);
      setSelectedRect(getBox(parent));
    }
  }, []);

  // Keyboard shortcuts & keyboard activation guard while editing
  useEffect(() => {
    if (!active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const pathTarget = e.composedPath()[0];
      const target =
        pathTarget instanceof HTMLElement
          ? pathTarget
          : (e.target as HTMLElement | null);
      const inExtension = isExtensionUI(target);

      // Block Enter/Space activation on host elements while an editing tool is active
      if (
        stateRef.current.activeTool !== null &&
        !inExtension &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }

      const inEditableHost =
        target &&
        !inExtension &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inEditableHost) return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const inShadowInput =
        target &&
        inExtension &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (inShadowInput && e.key !== 'Escape') return;
      if (
        inShadowInput &&
        e.key === 'Escape' &&
        target.getAttribute('data-wl-escape-local') === 'true' &&
        (target.getAttribute('data-testid')?.startsWith('wl-exp-input-') ||
          (target instanceof HTMLInputElement && target.value !== ''))
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (stateRef.current.activeTool === 'style' || stateRef.current.activeTool === 'inspector') {
          setActiveTool(null);
        } else if (stateRef.current.settingsOpen) {
          setSettingsOpen(false);
        } else if (stateRef.current.selectedEl && stateRef.current.activeTool !== null) {
          setSelectedEl(null);
          setSelectedRect(null);
        } else if (stateRef.current.activeTool !== null) {
          setActiveTool(null);
        } else {
          onClose();
        }
        return;
      }

      if (mod) return;
      const clearShadowFocus = () => {
        const sr = document.getElementById('web-lego-root')?.shadowRoot;
        if (sr?.activeElement instanceof HTMLElement) {
          sr.activeElement.blur();
        }
      };
      switch (e.key.toLowerCase()) {
        case '1':
          clearShadowFocus();
          handleSelectTool('select');
          break;
        case '2':
          clearShadowFocus();
          handleSelectTool('move');
          break;
        case '3':
          clearShadowFocus();
          handleSelectTool('resize');
          break;
        case 'h':
          clearShadowFocus();
          if (stateRef.current.selectedEl) {
            hideElement(stateRef.current.selectedEl);
          } else {
            handleSelectTool('hide');
          }
          break;
        case 's':
          clearShadowFocus();
          handleSelectTool('style');
          break;
        case 'i':
          clearShadowFocus();
          handleSelectTool('inspector');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [active, handleRedo, handleSelectTool, handleUndo, hideElement, onClose]);

  const selectedKey = selectedEl ? editor.getKeyForElement(selectedEl) : undefined;
  const selectedEdit = selectedKey ? elements[selectedKey] : undefined;
  const hiddenElements = Object.values(elements).filter((item) => item.hidden);
  const canSelectParent = Boolean(selectedEl && getNextEligibleParent(selectedEl));

  const hasSessionExperiments = useMemo(() => {
    if (!selectedKey) return false;
    const baseline = inspectorSessionBaselineRef.current[selectedKey];
    if (!baseline) return false;
    return (
      !shallowEqualRecords(
        (selectedEdit?.styles ?? {}) as Record<string, string | undefined>,
        (baseline.styles ?? {}) as Record<string, string | undefined>
      ) ||
      !shallowEqualRecords(
        selectedEdit?.customStyles ?? {},
        baseline.customStyles ?? {}
      )
    );
  }, [selectedKey, selectedEdit]);

  void loadPageCustomization;

  return (
    <div className="wl-root" data-web-lego-ui="true">
      {active && (
        <Overlays
          hoveredEl={hoveredEl}
          hoveredRect={hoveredRect}
          selectedEl={selectedEl}
          selectedRect={selectedRect}
          canSelectParent={canSelectParent}
          onSelectParent={handleSelectParent}
          activeTool={activeTool}
          onStartResize={handleStartResize}
          liveBadge={liveBadge}
        />
      )}

      <AnimatePresence>
        {active && styleOpen && (
          <StyleEditor
            key="wl-style-editor"
            selectedEl={selectedEl}
            selectedRect={selectedRect}
            styles={selectedEdit?.styles ?? {}}
            toolbarPos={toolbarPos}
            onUpdateStyle={handleUpdateStyle}
            onResetStyle={handleResetStyle}
            onResetElement={handleResetSelectedElement}
            onClose={() => setActiveTool(null)}
          />
        )}

        {active && inspectorOpen && (
          <CssInspector
            key="wl-css-inspector"
            selectedEl={selectedEl}
            selectedRect={selectedRect}
            edit={selectedEdit}
            editor={editor}
            toolbarPos={toolbarPos}
            canSelectParent={canSelectParent}
            onSelectParent={handleSelectParent}
            hasSessionExperiments={hasSessionExperiments}
            isDirty={isDirty}
            hasSavedData={savedAt > 0}
            onUpdateCssProperty={handleUpdateInspectorCss}
            onResetCssProperty={handleResetInspectorCssProp}
            onDiscardAllExperiments={handleDiscardAllExperiments}
            onResetElementCss={handleResetStyle}
            onSave={() => void handleSave()}
            onClose={() => setActiveTool(null)}
          />
        )}

        {active && settingsOpen && (
          <SettingsPanel
            key="wl-settings-panel"
            pageKey={pageKey}
            editedCount={Object.keys(elements).length}
            hiddenElements={hiddenElements}
            themePreset={themePreset}
            hasSelection={Boolean(selectedEl)}
            savedAt={savedAt}
            unresolvedCount={unresolvedCount}
            toolbarPos={toolbarPos}
            onRestoreElement={handleRestoreHiddenElement}
            onRestoreAllHidden={handleRestoreAllHidden}
            onSelectTheme={handleSelectTheme}
            onResetSelected={handleResetSelectedElement}
            onResetPage={() => void handleResetPage()}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {active && toast && (
          <motion.div
            key="wl-toast"
            className="wl-toast"
            data-testid="wl-toast"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.06 } }
                : { opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.12 } }
            }
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <Toolbar
        visible={active}
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
        canUndo={canUndo}
        canRedo={canRedo}
        isDirty={isDirty}
        hasSavedData={savedAt > 0}
        hiddenCount={hiddenElements.length}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={() => void handleSave()}
        onClose={onClose}
        position={toolbarPos}
        onPositionChange={setToolbarPos}
      />
    </div>
  );
};
