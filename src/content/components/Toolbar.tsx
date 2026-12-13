import React, { useEffect, useRef, useState } from 'react';
import {
  EyeOff,
  GripVertical,
  MousePointer2,
  Move,
  Palette,
  Redo2,
  Save,
  Scaling,
  Settings,
  Undo2,
  X,
} from 'lucide-react';
import { ActiveTool, EditingTool } from '../../shared/types';

interface ToolbarProps {
  activeTool: ActiveTool;
  onSelectTool: (tool: EditingTool) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  hasSavedData: boolean;
  hiddenCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onClose: () => void;
  position: { x: number; y: number } | null;
  onPositionChange: (pos: { x: number; y: number }) => void;
}

interface ToolButtonProps {
  id: string;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  tooltipBelow?: boolean;
  badge?: React.ReactNode;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolButton: React.FC<ToolButtonProps> = ({
  id,
  label,
  shortcut,
  active,
  disabled,
  danger,
  tooltipBelow,
  badge,
  onClick,
  children,
}) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="wl-btn-wrap"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        data-testid={`wl-btn-${id}`}
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        className={`wl-tool-btn${active ? ' active' : ''}${danger ? ' danger' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        {children}
        {badge}
      </button>
      {hovered && (
        <div className={`wl-tooltip${tooltipBelow ? ' below' : ''}`} role="tooltip">
          <span>{label}</span>
          {shortcut && <span className="wl-tooltip-kbd">{shortcut}</span>}
        </div>
      )}
    </div>
  );
};

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  onSelectTool,
  settingsOpen,
  onToggleSettings,
  canUndo,
  canRedo,
  isDirty,
  hasSavedData,
  hiddenCount,
  onUndo,
  onRedo,
  onSave,
  onClose,
  position,
  onPositionChange,
}) => {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  // Center toolbar at bottom on initial mount if position is null
  useEffect(() => {
    if (position !== null) return;
    const el = toolbarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(12, Math.round((window.innerWidth - rect.width) / 2));
    const y = Math.max(12, Math.round(window.innerHeight - rect.height - 22));
    onPositionChange({ x, y });
  }, [position, onPositionChange]);

  // Keep toolbar inside viewport on window resize
  useEffect(() => {
    const handleResize = () => {
      if (!position || !toolbarRef.current) return;
      const rect = toolbarRef.current.getBoundingClientRect();
      const maxX = Math.max(12, window.innerWidth - rect.width - 12);
      const maxY = Math.max(12, window.innerHeight - rect.height - 12);
      const clampedX = Math.min(Math.max(12, position.x), maxX);
      const clampedY = Math.min(Math.max(12, position.y), maxY);
      if (clampedX !== position.x || clampedY !== position.y) {
        onPositionChange({ x: clampedX, y: clampedY });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [position, onPositionChange]);

  const startDrag = (e: React.PointerEvent) => {
    // Only drag when grabbing grip or empty bar background (not buttons)
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    const el = toolbarRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = el.getBoundingClientRect();
    dragOffset.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
    };
    setIsDragging(true);

    const onPointerMove = (moveEvt: PointerEvent) => {
      const barRect = el.getBoundingClientRect();
      const maxX = Math.max(12, window.innerWidth - barRect.width - 12);
      const maxY = Math.max(12, window.innerHeight - barRect.height - 12);
      const nextX = Math.min(Math.max(12, moveEvt.clientX - dragOffset.current.dx), maxX);
      const nextY = Math.min(Math.max(12, moveEvt.clientY - dragOffset.current.dy), maxY);
      onPositionChange({ x: Math.round(nextX), y: Math.round(nextY) });
    };

    const onPointerUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
    };

    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
  };

  const tooltipBelow = position ? position.y < 68 : false;

  const style: React.CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : { left: '50%', bottom: '22px', transform: 'translateX(-50%)' };

  return (
    <div
      ref={toolbarRef}
      data-testid="wl-toolbar"
      data-web-lego-ui="true"
      className={`wl-toolbar${isDragging ? ' dragging' : ''}`}
      style={style}
      onPointerDown={startDrag}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="wl-drag-grip"
        data-testid="wl-toolbar-grip"
        title="Drag toolbar"
      >
        <GripVertical size={13} strokeWidth={1.8} />
      </div>

      {/* Group 1: Core interaction tools */}
      <ToolButton
        id="select"
        label="Select Element"
        shortcut="1"
        active={activeTool === 'select'}
        tooltipBelow={tooltipBelow}
        onClick={() => onSelectTool('select')}
      >
        <MousePointer2 size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="move"
        label="Move Element"
        shortcut="2"
        active={activeTool === 'move'}
        tooltipBelow={tooltipBelow}
        onClick={() => onSelectTool('move')}
      >
        <Move size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="resize"
        label="Resize Element"
        shortcut="3"
        active={activeTool === 'resize'}
        tooltipBelow={tooltipBelow}
        onClick={() => onSelectTool('resize')}
      >
        <Scaling size={15} strokeWidth={1.8} />
      </ToolButton>

      <div className="wl-sep" />

      {/* Group 2: Hide & Visual Style */}
      <ToolButton
        id="hide"
        label="Hide Element"
        shortcut="H"
        active={activeTool === 'hide'}
        tooltipBelow={tooltipBelow}
        onClick={() => onSelectTool('hide')}
      >
        <EyeOff size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="style"
        label="Style Editor"
        shortcut="S"
        active={activeTool === 'style'}
        tooltipBelow={tooltipBelow}
        onClick={() => onSelectTool('style')}
      >
        <Palette size={15} strokeWidth={1.8} />
      </ToolButton>

      <div className="wl-sep" />

      {/* Group 3: History & Save */}
      <ToolButton
        id="undo"
        label="Undo"
        shortcut="Ctrl+Z"
        disabled={!canUndo}
        tooltipBelow={tooltipBelow}
        onClick={onUndo}
      >
        <Undo2 size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="redo"
        label="Redo"
        shortcut="Ctrl+Y"
        disabled={!canRedo}
        tooltipBelow={tooltipBelow}
        onClick={onRedo}
      >
        <Redo2 size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="save"
        label={isDirty ? 'Save Changes (Unsaved)' : hasSavedData ? 'Saved' : 'Save Page'}
        tooltipBelow={tooltipBelow}
        badge={
          isDirty ? (
            <span className="wl-status-dot" data-testid="wl-dirty-dot" />
          ) : hasSavedData ? (
            <span className="wl-status-dot saved" data-testid="wl-saved-dot" />
          ) : null
        }
        onClick={onSave}
      >
        <Save size={15} strokeWidth={1.8} />
      </ToolButton>

      <div className="wl-sep" />

      {/* Group 4: Settings & Close */}
      <ToolButton
        id="settings"
        label="Settings, Hidden & Themes"
        active={settingsOpen}
        tooltipBelow={tooltipBelow}
        badge={
          hiddenCount > 0 ? (
            <span className="wl-badge-count" data-testid="wl-hidden-count">
              {hiddenCount}
            </span>
          ) : undefined
        }
        onClick={onToggleSettings}
      >
        <Settings size={15} strokeWidth={1.8} />
      </ToolButton>

      <ToolButton
        id="close"
        label="Close Web Lego"
        shortcut="Esc"
        danger
        tooltipBelow={tooltipBelow}
        onClick={onClose}
      >
        <X size={15} strokeWidth={1.9} />
      </ToolButton>
    </div>
  );
};
