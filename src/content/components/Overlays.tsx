import React from 'react';
import { ResizeDirection, ToolId } from '../../shared/types';
import { getElementLabel } from '../identifier';

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OverlaysProps {
  hoveredEl: HTMLElement | null;
  hoveredRect: RectBox | null;
  selectedEl: HTMLElement | null;
  selectedRect: RectBox | null;
  swapContainerRect: RectBox | null;
  isSwapping: boolean;
  altPreviewActive: boolean;
  canSelectParent: boolean;
  onSelectParent: () => void;
  canSelectChild: boolean;
  onSelectChild: () => void;
  cycleInfo: { index: number; total: number } | null;
  onCycleCandidate: () => void;
  activeTool: ToolId;
  onStartResize: (dir: ResizeDirection, e: React.PointerEvent) => void;
  liveBadge: { text: string; x: number; y: number } | null;
}

const RESIZE_DIRECTIONS: ResizeDirection[] = [
  'nw',
  'n',
  'ne',
  'e',
  'se',
  's',
  'sw',
  'w',
];

export const Overlays: React.FC<OverlaysProps> = ({
  hoveredEl,
  hoveredRect,
  selectedEl,
  selectedRect,
  swapContainerRect,
  isSwapping,
  altPreviewActive,
  canSelectParent,
  onSelectParent,
  canSelectChild,
  onSelectChild,
  cycleInfo,
  onCycleCandidate,
  activeTool,
  onStartResize,
  liveBadge,
}) => {
  const showHover =
    activeTool !== null &&
    !isSwapping &&
    hoveredEl &&
    hoveredRect &&
    hoveredEl !== selectedEl &&
    hoveredRect.width > 0 &&
    hoveredRect.height > 0;

  const showSelection =
    activeTool !== null &&
    activeTool !== 'swap' &&
    selectedEl &&
    selectedRect &&
    selectedRect.width > 0 &&
    selectedRect.height > 0;

  const showSwapContainer =
    activeTool === 'swap' &&
    swapContainerRect &&
    swapContainerRect.width > 0 &&
    swapContainerRect.height > 0;

  const showHandles = Boolean(showSelection && activeTool === 'resize');
  const barBelow = selectedRect ? selectedRect.top < 34 : false;
  const isNestedHover = Boolean(
    showHover &&
      showSelection &&
      hoveredEl &&
      selectedEl &&
      (selectedEl.contains(hoveredEl) || hoveredEl.contains(selectedEl))
  );
  const hoverTagBelow = Boolean(
    hoveredRect &&
      (hoveredRect.top < 28 ||
        (isNestedHover &&
          selectedRect &&
          Math.abs(hoveredRect.top - selectedRect.top) < 30 &&
          Math.abs(hoveredRect.left - selectedRect.left) < 240))
  );

  return (
    <>
      {showSwapContainer && swapContainerRect && (
        <div
          className="wl-swap-container-box"
          data-testid="wl-swap-container-box"
          style={{
            top: `${swapContainerRect.top}px`,
            left: `${swapContainerRect.left}px`,
            width: `${swapContainerRect.width}px`,
            height: `${swapContainerRect.height}px`,
          }}
        />
      )}

      {showHover && hoveredEl && hoveredRect && (
        <div
          className={`wl-hover-box${activeTool === 'swap' ? ' swap' : ''}${isNestedHover ? ' nested' : ''}`}
          data-testid="wl-hover-box"
          style={{
            top: `${hoveredRect.top}px`,
            left: `${hoveredRect.left}px`,
            width: `${hoveredRect.width}px`,
            height: `${hoveredRect.height}px`,
          }}
        >
          <div className={`wl-hover-tag${hoverTagBelow ? ' below' : ''}`}>
            {activeTool === 'swap'
              ? '⇄ Swap · '
              : altPreviewActive
                ? '↑ Parent · '
                : ''}
            {getElementLabel(hoveredEl)} · {Math.round(hoveredRect.width)}×
            {Math.round(hoveredRect.height)}
          </div>
        </div>
      )}

      {showSelection && selectedEl && selectedRect && (
        <div
          className="wl-select-box"
          data-testid="wl-select-box"
          style={{
            top: `${selectedRect.top}px`,
            left: `${selectedRect.left}px`,
            width: `${selectedRect.width}px`,
            height: `${selectedRect.height}px`,
          }}
        >
          <div
            className={`wl-select-bar${barBelow ? ' wl-select-bar-below' : ''}`}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span data-testid="wl-select-label">
              {getElementLabel(selectedEl)} · {Math.round(selectedRect.width)}×
              {Math.round(selectedRect.height)}
            </span>
            {canSelectParent && (
              <button
                type="button"
                data-testid="wl-parent-btn"
                className="wl-parent-btn"
                title="Select parent element (Alt+Click)"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectParent();
                }}
              >
                ↑ Parent
              </button>
            )}
            {canSelectChild && (
              <button
                type="button"
                data-testid="wl-child-btn"
                className="wl-parent-btn"
                title="Return to nested child element"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectChild();
                }}
              >
                ↓ Child
              </button>
            )}
            {cycleInfo && cycleInfo.total > 1 && (
              <button
                type="button"
                data-testid="wl-cycle-btn"
                className="wl-parent-btn"
                title="Cycle through nested elements at this point"
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleCandidate();
                }}
              >
                ↻ {cycleInfo.index + 1}/{cycleInfo.total}
              </button>
            )}
          </div>

          {showHandles &&
            RESIZE_DIRECTIONS.map((dir) => (
              <div
                key={dir}
                data-testid={`wl-resize-${dir}`}
                className={`wl-resize-handle ${dir}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartResize(dir, e);
                }}
              />
            ))}
        </div>
      )}

      {liveBadge && (
        <div
          className="wl-live-badge"
          data-testid="wl-live-badge"
          style={{
            left: `${Math.min(liveBadge.x + 14, window.innerWidth - 140)}px`,
            top: `${Math.max(10, liveBadge.y - 28)}px`,
          }}
        >
          {liveBadge.text}
        </div>
      )}
    </>
  );
};
