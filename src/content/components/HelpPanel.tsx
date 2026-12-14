import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  X,
} from 'lucide-react';
import { CREATOR_INFO } from '../../shared/constants';
import { getPanelMotionProps } from '../motionPresets';
import {
  HideIcon,
  InspectorIcon,
  MoveIcon,
  ResizeIcon,
  SaveIcon,
  SelectIcon,
  SettingsGearIcon,
  StyleIcon,
  SwapIcon,
  UndoIcon,
} from './ToolbarIcons';

interface HelpPanelProps {
  toolbarPos: { x: number; y: number } | null;
  onClose: () => void;
}

interface ToolGuideItem {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
}

const TOOL_GUIDES: ToolGuideItem[] = [
  {
    id: 'select',
    name: 'Select',
    description: 'Hover over and click webpage elements to select them.',
    icon: <SelectIcon size={16} />,
  },
  {
    id: 'move',
    name: 'Move',
    description: 'Drag selected elements to change their position.',
    icon: <MoveIcon size={16} />,
  },
  {
    id: 'resize',
    name: 'Resize',
    description: "Use resize handles to adjust an element's dimensions.",
    icon: <ResizeIcon size={16} />,
  },
  {
    id: 'hide',
    name: 'Hide',
    description: 'Temporarily hide webpage elements.',
    icon: <HideIcon size={16} />,
  },
  {
    id: 'style',
    name: 'Style',
    description: 'Customize colors, typography, spacing, borders, and appearance.',
    icon: <StyleIcon size={16} />,
  },
  {
    id: 'swap',
    name: 'Swap',
    description: 'Exchange positions of sibling elements.',
    icon: <SwapIcon size={16} />,
  },
  {
    id: 'inspector',
    name: 'CSS Inspector',
    description: 'Inspect computed styles and test live CSS overrides.',
    icon: <InspectorIcon size={16} />,
  },
  {
    id: 'undo-redo',
    name: 'Undo / Redo',
    description: 'Reverse or restore editing actions.',
    icon: <UndoIcon size={16} />,
  },
  {
    id: 'save',
    name: 'Save',
    description: 'Save your webpage customizations.',
    icon: <SaveIcon size={16} />,
  },
  {
    id: 'settings',
    name: 'Settings',
    description: 'Manage hidden elements, themes, and reset options.',
    icon: <SettingsGearIcon size={16} />,
  },
];

export const HelpPanel: React.FC<HelpPanelProps> = ({ toolbarPos, onClose }) => {
  const [toolsOpen, setToolsOpen] = useState(true);
  const [swapGuideOpen, setSwapGuideOpen] = useState(true);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const motionProps = getPanelMotionProps(prefersReducedMotion);

  const panelStyle: React.CSSProperties = toolbarPos
    ? {
        left: `${Math.min(Math.max(12, toolbarPos.x + 20), Math.max(12, window.innerWidth - 512))}px`,
        ...(toolbarPos.y > window.innerHeight / 2
          ? { bottom: `${Math.max(16, window.innerHeight - toolbarPos.y + 12)}px` }
          : { top: `${toolbarPos.y + 62}px` }),
      }
    : { right: '18px', bottom: '82px' };

  const accordionMotion = {
    initial: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 },
    animate: {
      opacity: 1,
      height: 'auto',
      transition: {
        height: { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const },
        opacity: { duration: 0.16, ease: 'easeOut' as const },
      },
    },
    exit: prefersReducedMotion
      ? { opacity: 0, transition: { duration: 0.08 } }
      : {
          opacity: 0,
          height: 0,
          transition: {
            height: { duration: 0.15, ease: [0.4, 0, 1, 1] as const },
            opacity: { duration: 0.1 },
          },
        },
  };

  return (
    <motion.div
      className="wl-panel wl-help-panel"
      data-testid="wl-help-panel"
      data-web-lego-ui="true"
      role="dialog"
      aria-label="Web Lego Help & User Guide"
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      {...motionProps}
    >
      <div className="wl-panel-header" style={{ cursor: 'default' }}>
        <div>
          <div className="wl-panel-title">Help & User Guide</div>
          <div className="wl-panel-subtitle">Tools, Swap workflow & shortcuts</div>
        </div>
        <button
          type="button"
          className="wl-icon-close"
          data-testid="wl-help-close"
          aria-label="Close help panel"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      <div className="wl-panel-body wl-help-body" data-testid="wl-help-body">
        {/* A. Getting Started */}
        <div className="wl-section">
          <button
            type="button"
            className="wl-help-acc-btn"
            data-testid="wl-help-acc-tools"
            aria-expanded={toolsOpen}
            onClick={() => setToolsOpen((prev) => !prev)}
          >
            <span className="wl-section-label">Getting Started</span>
            {toolsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>

          <AnimatePresence initial={false}>
            {toolsOpen && (
              <motion.div
                className="wl-help-acc-content"
                style={{ overflow: 'hidden' }}
                {...accordionMotion}
              >
                <div className="wl-help-tools-list">
                  {TOOL_GUIDES.map((tool) => (
                    <div key={tool.id} className="wl-help-tool-row">
                      <span className="wl-help-tool-icon" aria-hidden="true">
                        {tool.icon}
                      </span>
                      <div className="wl-help-tool-copy">
                        <div className="wl-help-tool-name">{tool.name}</div>
                        <div className="wl-help-tool-desc">{tool.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* B. Detailed Swap Tool Tutorial */}
        <div className="wl-section">
          <button
            type="button"
            className="wl-help-acc-btn"
            data-testid="wl-help-acc-swap"
            aria-expanded={swapGuideOpen}
            onClick={() => setSwapGuideOpen((prev) => !prev)}
          >
            <span className="wl-section-label">Swap Tool Guide</span>
            {swapGuideOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>

          <AnimatePresence initial={false}>
            {swapGuideOpen && (
              <motion.div
                className="wl-help-acc-content"
                style={{ overflow: 'hidden' }}
                {...accordionMotion}
              >
                <div className="wl-help-swap-stack" data-testid="wl-help-swap-guide">
                  {/* Phase 1 */}
                  <div className="wl-help-phase-card">
                    <div className="wl-help-phase-head">
                      <span className="wl-help-phase-badge">Phase 1</span>
                      <span className="wl-help-phase-title">
                        Select and Confirm the Element
                      </span>
                    </div>

                    <ol className="wl-help-steps">
                      <li>Activate the Swap Tool from the toolbar.</li>
                      <li>Click the webpage element you want to swap.</li>
                      <li>
                        If the wrong container or nested element is selected, refine it with
                        the directional arrows:
                      </li>
                    </ol>

                    <div className="wl-help-nav-grid" aria-label="Directional navigation keys">
                      <div className="wl-help-nav-item">
                        <span className="wl-help-kbd">
                          <ArrowUp size={10} />
                        </span>
                        <span>Up · Select parent</span>
                      </div>
                      <div className="wl-help-nav-item">
                        <span className="wl-help-kbd">
                          <ArrowDown size={10} />
                        </span>
                        <span>Down · Select child</span>
                      </div>
                      <div className="wl-help-nav-item">
                        <span className="wl-help-kbd">
                          <ArrowLeft size={10} />
                        </span>
                        <span>Left · Previous sibling</span>
                      </div>
                      <div className="wl-help-nav-item">
                        <span className="wl-help-kbd">
                          <ArrowRight size={10} />
                        </span>
                        <span>Right · Next sibling</span>
                      </div>
                    </div>

                    <ol className="wl-help-steps" start={4}>
                      <li>
                        Once the exact element is highlighted, click{' '}
                        <strong className="wl-help-inline-chip">
                          Done — Confirm Element
                        </strong>
                        .
                      </li>
                    </ol>

                    <div className="wl-help-callout">
                      Swapping is not enabled until you confirm the selected element.
                    </div>
                  </div>

                  {/* Phase 2 */}
                  <div className="wl-help-phase-card">
                    <div className="wl-help-phase-head">
                      <span className="wl-help-phase-badge phase2">Phase 2</span>
                      <span className="wl-help-phase-title">Swap with Siblings</span>
                    </div>

                    <ol className="wl-help-steps">
                      <li>
                        Eligible siblings under the same DOM parent highlight as available swap
                        targets.
                      </li>
                      <li>
                        Click or drag any highlighted sibling to exchange positions with your
                        confirmed source element.
                      </li>
                      <li>
                        The confirmed source stays locked after each swap, so you can keep
                        swapping with other siblings without repeating Phase 1.
                      </li>
                      <li>
                        Click <strong className="wl-help-inline-chip">✕ Cancel</strong> (or
                        press <span className="wl-help-inline-chip">Esc</span>) to unlock and
                        return to Phase 1.
                      </li>
                    </ol>

                    <div className="wl-help-diagram" aria-label="Repeated sibling swap flow">
                      <div className="wl-help-diagram-row">
                        <span className="wl-help-box source">A*</span>
                        <span className="wl-help-box">B</span>
                        <span className="wl-help-box">C</span>
                      </div>
                      <span className="wl-help-diagram-arrow">→ click B →</span>
                      <div className="wl-help-diagram-row">
                        <span className="wl-help-box">B</span>
                        <span className="wl-help-box source">A*</span>
                        <span className="wl-help-box">C</span>
                      </div>
                      <span className="wl-help-diagram-arrow">→ click C →</span>
                      <div className="wl-help-diagram-row">
                        <span className="wl-help-box">B</span>
                        <span className="wl-help-box">C</span>
                        <span className="wl-help-box source">A*</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* C. Minimal Creator Footer */}
        <div className="wl-help-footer" data-testid="wl-help-creator">
          <span className="wl-help-footer-credit">
            Created with love by{' '}
            <strong className="wl-help-creator-name">{CREATOR_INFO.name}</strong>
          </span>
          <a
            href={CREATOR_INFO.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wl-help-creator-link"
            className="wl-help-creator-link"
          >
            <span>{CREATOR_INFO.websiteLabel}</span>
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
      </div>
    </motion.div>
  );
};
