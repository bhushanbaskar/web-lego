import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import {
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ActiveTool, EditingTool } from '../../shared/types';
import { MacGenieWrapper } from './MacGenieDock';
import {
  CloseIcon,
  GripDotsIcon,
  HideIcon,
  InspectorIcon,
  MoveIcon,
  RedoIcon,
  ResizeIcon,
  SaveIcon,
  SelectIcon,
  SettingsGearIcon,
  StyleIcon,
  SwapIcon,
  UndoIcon,
} from './ToolbarIcons';

interface ToolbarProps {
  visible: boolean;
  activeTool: ActiveTool;
  onSelectTool: (tool: EditingTool) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  helpOpen: boolean;
  onToggleHelp: () => void;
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
  mouseX: MotionValue<number>;
  reducedMotion: boolean;
  onMouseEnterExtra?: () => void;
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
  mouseX,
  reducedMotion,
  onMouseEnterExtra,
  onClick,
  children,
}) => {
  const [hovered, setHovered] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  const distance = useTransform(mouseX, (val) => {
    if (reducedMotion || disabled || !Number.isFinite(val) || !btnRef.current) {
      return 120;
    }
    const rect = btnRef.current.getBoundingClientRect();
    return val - (rect.left + rect.width / 2);
  });

  const rawScale = useTransform(distance, [-54, 0, 54], [1, 1.18, 1]);
  const rawY = useTransform(distance, [-54, 0, 54], [0, -5, 0]);
  const scale = useSpring(rawScale, { stiffness: 440, damping: 26, mass: 0.65 });
  const y = useSpring(rawY, { stiffness: 440, damping: 26, mass: 0.65 });

  return (
    <div
      className="wl-btn-wrap"
      onMouseEnter={() => {
        setHovered(true);
        onMouseEnterExtra?.();
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        ref={btnRef}
        type="button"
        data-testid={`wl-btn-${id}`}
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        className={`wl-tool-btn${active ? ' active' : ''}${danger ? ' danger' : ''}`}
        onPointerDown={(e) => {
          if (e.button === 0) e.preventDefault();
        }}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onClick();
        }}
      >
        <motion.span
          className="wl-tool-visual"
          style={reducedMotion || disabled ? undefined : { scale, y }}
        >
          {children}
          {badge}
        </motion.span>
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
  visible,
  activeTool,
  onSelectTool,
  settingsOpen,
  onToggleSettings,
  helpOpen,
  onToggleHelp,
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
  const [rightZoneHovered, setRightZoneHovered] = useState(false);
  const [earHovered, setEarHovered] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const mouseX = useMotionValue(Infinity);
  const prefersReducedMotion = Boolean(useReducedMotion());

  // Center toolbar at bottom using un-transformed offsetWidth/offsetHeight before paint
  useLayoutEffect(() => {
    if (!visible || position !== null) return;
    const el = toolbarRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w <= 0 || h <= 0) return;
    const x = Math.max(12, Math.round((window.innerWidth - w) / 2));
    const y = Math.max(12, Math.round(window.innerHeight - h - 24));
    onPositionChange({ x, y });
  }, [visible, position, onPositionChange]);

  // Keep toolbar inside viewport on window resize
  useEffect(() => {
    const handleResize = () => {
      if (!position || !toolbarRef.current) return;
      const el = toolbarRef.current;
      const maxX = Math.max(12, window.innerWidth - el.offsetWidth - 12);
      const maxY = Math.max(12, window.innerHeight - el.offsetHeight - 12);
      const clampedX = Math.min(Math.max(12, position.x), maxX);
      const clampedY = Math.min(Math.max(12, position.y), maxY);
      if (clampedX !== position.x || clampedY !== position.y) {
        onPositionChange({ x: clampedX, y: clampedY });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [position, onPositionChange]);

  const startDrag = (e: React.PointerEvent, fromGrip = false) => {
    const target = e.target as HTMLElement;
    if (!fromGrip && target.closest('button')) return;
    const el = toolbarRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();

    mouseX.set(Infinity);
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

  const tooltipBelow = position ? position.y < 74 : false;
  const earVisible = rightZoneHovered || earHovered || isDragging;

  const anchorStyle: React.CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : {
        left: `${Math.max(12, Math.round((window.innerWidth - 490) / 2))}px`,
        top: `${Math.max(12, window.innerHeight - 76)}px`,
      };

  return (
    <MacGenieWrapper visible={visible} anchorStyle={anchorStyle}>
      <div
        className="wl-toolbar-shell"
        data-web-lego-ui="true"
        onMouseLeave={() => {
          mouseX.set(Infinity);
          setRightZoneHovered(false);
          setEarHovered(false);
        }}
      >
        {/* Slide-out Move Toolbar ear tucked behind the Close (X) side */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Move Toolbar"
          data-testid="wl-toolbar-grip"
          className={`wl-move-ear${earVisible ? ' revealed' : ''}${isDragging ? ' dragging' : ''}`}
          onMouseEnter={() => setEarHovered(true)}
          onMouseLeave={() => setEarHovered(false)}
          onPointerDown={(e) => startDrag(e, true)}
        >
          <GripDotsIcon size={18} />
          {earHovered && !isDragging && (
            <div className={`wl-tooltip${tooltipBelow ? ' below' : ''}`} role="tooltip">
              <span>Move toolbar</span>
            </div>
          )}
        </div>

        {/* Main smooth dark pill */}
        <div
          ref={toolbarRef}
          data-testid="wl-toolbar"
          data-web-lego-ui="true"
          className={`wl-toolbar${isDragging ? ' dragging' : ''}`}
          onMouseMove={(e) => {
            if (!isDragging && !prefersReducedMotion) {
              mouseX.set(e.clientX);
            }
          }}
          onPointerDown={(e) => startDrag(e, false)}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Group 1: Core interaction tools */}
          <ToolButton
            id="select"
            label="Select Element"
            shortcut="1"
            active={activeTool === 'select'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('select')}
          >
            <SelectIcon size={20} />
          </ToolButton>

          <ToolButton
            id="move"
            label="Move Element"
            shortcut="2"
            active={activeTool === 'move'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('move')}
          >
            <MoveIcon size={20} />
          </ToolButton>

          <ToolButton
            id="resize"
            label="Resize Element"
            shortcut="3"
            active={activeTool === 'resize'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('resize')}
          >
            <ResizeIcon size={20} />
          </ToolButton>

          <ToolButton
            id="swap"
            label="Swap Elements"
            shortcut="W"
            active={activeTool === 'swap'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('swap')}
          >
            <SwapIcon size={20} />
          </ToolButton>

          <div className="wl-sep" />

          {/* Group 2: Hide & Visual Style */}
          <ToolButton
            id="hide"
            label="Hide Element"
            shortcut="H"
            active={activeTool === 'hide'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('hide')}
          >
            <HideIcon size={20} />
          </ToolButton>

          <ToolButton
            id="style"
            label="Style Editor"
            shortcut="S"
            active={activeTool === 'style'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('style')}
          >
            <StyleIcon size={20} />
          </ToolButton>

          <ToolButton
            id="inspector"
            label="CSS Inspector"
            shortcut="I"
            active={activeTool === 'inspector'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={() => onSelectTool('inspector')}
          >
            <InspectorIcon size={20} />
          </ToolButton>

          <div className="wl-sep" />

          {/* Group 3: History & Save */}
          <ToolButton
            id="undo"
            label="Undo"
            shortcut="Ctrl+Z"
            disabled={!canUndo}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={onUndo}
          >
            <UndoIcon size={20} />
          </ToolButton>

          <ToolButton
            id="redo"
            label="Redo"
            shortcut="Ctrl+Y"
            disabled={!canRedo}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            onClick={onRedo}
          >
            <RedoIcon size={20} />
          </ToolButton>

          <ToolButton
            id="save"
            label={isDirty ? 'Save Changes (Unsaved)' : hasSavedData ? 'Saved' : 'Save Page'}
            tooltipBelow={tooltipBelow}
            mouseX={mouseX}
            reducedMotion={prefersReducedMotion}
            onMouseEnterExtra={() => setRightZoneHovered(false)}
            badge={
              isDirty ? (
                <span className="wl-status-dot" data-testid="wl-dirty-dot" />
              ) : hasSavedData ? (
                <span className="wl-status-dot saved" data-testid="wl-saved-dot" />
              ) : null
            }
            onClick={onSave}
          >
            <SaveIcon size={20} />
          </ToolButton>

          <div className="wl-sep" />

          {/* Group 4: Settings, Help & Close (hovering reveals Move Toolbar ear) */}
          <div
            className="wl-utility-zone"
            onMouseEnter={() => setRightZoneHovered(true)}
          >
            <ToolButton
              id="settings"
              label="Settings, Hidden & Themes"
              active={settingsOpen}
              tooltipBelow={tooltipBelow}
              mouseX={mouseX}
              reducedMotion={prefersReducedMotion}
              badge={
                hiddenCount > 0 ? (
                  <span className="wl-badge-count" data-testid="wl-hidden-count">
                    {hiddenCount}
                  </span>
                ) : undefined
              }
              onClick={onToggleSettings}
            >
              <SettingsGearIcon size={20} />
            </ToolButton>

            <ToolButton
              id="help"
              label="Help & User Guide"
              shortcut="?"
              active={helpOpen}
              tooltipBelow={tooltipBelow}
              mouseX={mouseX}
              reducedMotion={prefersReducedMotion}
              onClick={onToggleHelp}
            >
              <CircleHelp size={20} strokeWidth={2} />
            </ToolButton>

            <ToolButton
              id="close"
              label="Close Web Lego"
              shortcut="Esc"
              danger
              tooltipBelow={tooltipBelow}
              mouseX={mouseX}
              reducedMotion={prefersReducedMotion}
              onClick={onClose}
            >
              <CloseIcon size={19} />
            </ToolButton>
          </div>
        </div>
      </div>
    </MacGenieWrapper>
  );
};
