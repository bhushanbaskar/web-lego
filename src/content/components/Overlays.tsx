import React from 'react';
import { ResizeDirection, ToolId } from '../../shared/types';
import { getElementLabel } from '../identifier';
import { NavigatorCapabilities } from '../targeting';

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SwapCandidateBox {
  el: HTMLElement;
  rect: RectBox;
}

interface OverlaysProps {
  hoveredEl: HTMLElement | null;
  hoveredRect: RectBox | null;
  selectedEl: HTMLElement | null;
  selectedRect: RectBox | null;
  swapConfirmed: boolean;
  swapContainerRect: RectBox | null;
  swapCandidateBoxes: SwapCandidateBox[];
  isSwapping: boolean;
  navigator: NavigatorCapabilities;
  onNavigateUp: () => void;
  onNavigateDown: () => void;
  onNavigateLeft: () => void;
  onNavigateRight: () => void;
  onConfirmSwapSource: () => void;
  onCancelSwapSource: () => void;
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

const ArrowUpIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M6 9.5V2.5M6 2.5L2.75 5.75M6 2.5L9.25 5.75"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ArrowDownIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M6 2.5V9.5M6 9.5L2.75 6.25M6 9.5L9.25 6.25"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ArrowLeftIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M9.5 6H2.5M2.5 6L5.75 2.75M2.5 6L5.75 9.25"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ArrowRightIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M2.5 6H9.5M9.5 6L6.25 2.75M9.5 6L6.25 9.25"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Overlays: React.FC<OverlaysProps> = ({
  hoveredEl,
  hoveredRect,
  selectedEl,
  selectedRect,
  swapConfirmed,
  swapContainerRect,
  swapCandidateBoxes,
  isSwapping,
  navigator,
  onNavigateUp,
  onNavigateDown,
  onNavigateLeft,
  onNavigateRight,
  onConfirmSwapSource,
  onCancelSwapSource,
  activeTool,
  onStartResize,
  liveBadge,
}) => {
  const isSwapPhase1 = activeTool === 'swap' && !swapConfirmed;
  const isSwapPhase2 = activeTool === 'swap' && swapConfirmed;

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
    selectedEl &&
    selectedRect &&
    selectedRect.width > 0 &&
    selectedRect.height > 0 &&
    !isSwapping;

  const showSwapContainer =
    isSwapPhase2 &&
    swapContainerRect &&
    swapContainerRect.width > 0 &&
    swapContainerRect.height > 0;

  const showSwapCandidates =
    isSwapPhase2 && showSelection && swapCandidateBoxes.length > 0;

  const showNavigator = Boolean(showSelection && !isSwapPhase2);
  const showHandles = Boolean(showSelection && activeTool === 'resize');
  const barBelow = selectedRect ? selectedRect.top < 40 : false;
  const barClampRight = selectedRect ? selectedRect.left > window.innerWidth - 390 : false;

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
          Math.abs(hoveredRect.top - selectedRect.top) < 34 &&
          Math.abs(hoveredRect.left - selectedRect.left) < 280))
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

      {showSwapCandidates &&
        swapCandidateBoxes.map(({ el, rect }, idx) => {
          const isHoveredCand = hoveredEl === el;
          return (
            <div
              key={`${getElementLabel(el)}-${idx}`}
              className={`wl-swap-candidate-box${isHoveredCand ? ' hovered' : ''}`}
              data-testid="wl-swap-candidate-box"
              style={{
                top: `${rect.top}px`,
                left: `${rect.left}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              }}
            >
              <div className={`wl-swap-candidate-tag${rect.top < 24 ? ' below' : ''}`}>
                ⇄ Swap Target · {getElementLabel(el)}
              </div>
            </div>
          );
        })}

      {showHover && hoveredEl && hoveredRect && (!isSwapPhase2 || !swapCandidateBoxes.some((c) => c.el === hoveredEl)) && (
        <div
          className={`wl-hover-box${isNestedHover ? ' nested' : ''}`}
          data-testid="wl-hover-box"
          style={{
            top: `${hoveredRect.top}px`,
            left: `${hoveredRect.left}px`,
            width: `${hoveredRect.width}px`,
            height: `${hoveredRect.height}px`,
          }}
        >
          <div className={`wl-hover-tag${hoverTagBelow ? ' below' : ''}`}>
            {getElementLabel(hoveredEl)} · {Math.round(hoveredRect.width)}×
            {Math.round(hoveredRect.height)}
          </div>
        </div>
      )}

      {showSelection && selectedEl && selectedRect && (
        <div
          className={`wl-select-box${isSwapPhase2 ? ' swap-locked' : ''}`}
          data-testid="wl-select-box"
          style={{
            top: `${selectedRect.top}px`,
            left: `${selectedRect.left}px`,
            width: `${selectedRect.width}px`,
            height: `${selectedRect.height}px`,
          }}
        >
          <div
            className={`wl-select-bar${barBelow ? ' wl-select-bar-below' : ''}${barClampRight ? ' align-right' : ''}`}
            data-testid="wl-select-bar"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <span
              className={`wl-select-dot${isSwapPhase2 ? ' locked' : ''}`}
              aria-hidden="true"
            />
            <span className="wl-select-label" data-testid="wl-select-label">
              {getElementLabel(selectedEl)} · {Math.round(selectedRect.width)}×
              {Math.round(selectedRect.height)}
            </span>

            {showNavigator && (
              <>
                <span className="wl-nav-divider" aria-hidden="true" />
                <div
                  className="wl-elem-nav"
                  data-testid="wl-element-navigator"
                  role="group"
                  aria-label="Element Navigator"
                >
                  <button
                    type="button"
                    data-testid="wl-nav-up"
                    className="wl-nav-btn"
                    disabled={!navigator.canGoUp}
                    title="Select nearest eligible parent (Alt+↑)"
                    aria-label="Select parent element"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigateUp();
                    }}
                  >
                    <ArrowUpIcon />
                  </button>
                  <button
                    type="button"
                    data-testid="wl-nav-down"
                    className="wl-nav-btn"
                    disabled={!navigator.canGoDown}
                    title="Select eligible child (Alt+↓)"
                    aria-label="Select child element"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigateDown();
                    }}
                  >
                    <ArrowDownIcon />
                  </button>
                  <button
                    type="button"
                    data-testid="wl-nav-left"
                    className="wl-nav-btn"
                    disabled={!navigator.canGoLeft}
                    title="Select previous sibling (Alt+←)"
                    aria-label="Select previous sibling element"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigateLeft();
                    }}
                  >
                    <ArrowLeftIcon />
                  </button>
                  <button
                    type="button"
                    data-testid="wl-nav-right"
                    className="wl-nav-btn"
                    disabled={!navigator.canGoRight}
                    title="Select next sibling (Alt+→)"
                    aria-label="Select next sibling element"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigateRight();
                    }}
                  >
                    <ArrowRightIcon />
                  </button>
                </div>
              </>
            )}

            {isSwapPhase1 && (
              <>
                <span className="wl-nav-divider" aria-hidden="true" />
                <button
                  type="button"
                  data-testid="wl-swap-confirm-btn"
                  className="wl-swap-exec-btn"
                  title="Confirm element as locked Swap source and reveal sibling targets"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfirmSwapSource();
                  }}
                >
                  Done — Confirm Element
                </button>
              </>
            )}

            {isSwapPhase2 && (
              <>
                <span className="wl-nav-divider" aria-hidden="true" />
                <span
                  className="wl-swap-hint-pill"
                  data-testid="wl-swap-locked-pill"
                  title="Source locked: click or drag an eligible sibling target to swap"
                >
                  Locked · {swapCandidateBoxes.length}{' '}
                  {swapCandidateBoxes.length === 1 ? 'target' : 'targets'}
                </span>
                <button
                  type="button"
                  data-testid="wl-swap-cancel-source-btn"
                  className="wl-swap-cancel-btn"
                  title="Unlock and return to Phase 1 selection (Esc)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelSwapSource();
                  }}
                >
                  ✕ Cancel
                </button>
              </>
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
