import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Eye, RotateCcw, Trash2, X } from 'lucide-react';
import { ElementEdit, ThemePresetId } from '../../shared/types';
import { getPanelMotionProps } from '../motionPresets';
import { THEME_PRESETS } from '../themes';

interface SettingsPanelProps {
  pageKey: string;
  editedCount: number;
  hiddenElements: ElementEdit[];
  themePreset: ThemePresetId;
  hasSelection: boolean;
  savedAt: number;
  unresolvedCount: number;
  toolbarPos: { x: number; y: number } | null;
  onRestoreElement: (key: string) => void;
  onRestoreAllHidden: () => void;
  onSelectTheme: (preset: ThemePresetId) => void;
  onResetSelected: () => void;
  onResetPage: () => void;
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  pageKey,
  editedCount,
  hiddenElements,
  themePreset,
  hasSelection,
  savedAt,
  unresolvedCount,
  toolbarPos,
  onRestoreElement,
  onRestoreAllHidden,
  onSelectTheme,
  onResetSelected,
  onResetPage,
  onClose,
}) => {
  const panelStyle: React.CSSProperties = toolbarPos
    ? {
        left: `${Math.min(Math.max(12, toolbarPos.x + 60), Math.max(12, window.innerWidth - 380))}px`,
        ...(toolbarPos.y > window.innerHeight / 2
          ? { bottom: `${Math.max(16, window.innerHeight - toolbarPos.y + 12)}px` }
          : { top: `${toolbarPos.y + 62}px` }),
      }
    : { right: '18px', bottom: '82px' };

  const prefersReducedMotion = Boolean(useReducedMotion());
  const motionProps = getPanelMotionProps(prefersReducedMotion);

  const savedLabel =
    savedAt > 0
      ? new Date(savedAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Not saved yet';

  return (
    <motion.div
      className="wl-panel"
      data-testid="wl-settings-panel"
      data-web-lego-ui="true"
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      {...motionProps}
    >
      <div className="wl-panel-header" style={{ cursor: 'default' }}>
        <div>
          <div className="wl-panel-title">Web Lego Settings</div>
          <div className="wl-panel-subtitle">Page controls, hidden items & themes</div>
        </div>
        <button
          type="button"
          className="wl-icon-close"
          data-testid="wl-settings-close"
          aria-label="Close settings"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      <div className="wl-panel-body">
        {/* Page Status */}
        <div className="wl-section">
          <div className="wl-section-label">Page Status</div>
          <div className="wl-meta-box">
            <div
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: '#e4e4e7',
              }}
              title={pageKey}
            >
              {pageKey}
            </div>
            <div>
              Customized elements: <strong>{editedCount}</strong> · Last saved:{' '}
              <strong>{savedLabel}</strong>
            </div>
            {unresolvedCount > 0 && (
              <div style={{ color: '#fbbf24' }}>
                {unresolvedCount} saved element(s) could not be matched on this page.
              </div>
            )}
          </div>
        </div>

        {/* Hidden Elements */}
        <div className="wl-section">
          <div className="wl-row">
            <span className="wl-section-label">
              Hidden Elements ({hiddenElements.length})
            </span>
            {hiddenElements.length > 0 && (
              <button
                type="button"
                className="wl-btn-sm"
                data-testid="wl-restore-all-hidden"
                onClick={onRestoreAllHidden}
              >
                <Eye size={11} />
                Restore All
              </button>
            )}
          </div>

          {hiddenElements.length === 0 ? (
            <div className="wl-empty-note">No hidden elements on this page.</div>
          ) : (
            <div className="wl-hidden-list">
              {hiddenElements.map((item) => (
                <div key={item.key} className="wl-hidden-item">
                  <span className="wl-hidden-name" title={item.fingerprint.label}>
                    {item.fingerprint.label}
                  </span>
                  <button
                    type="button"
                    className="wl-btn-sm"
                    data-testid={`wl-restore-${item.key}`}
                    onClick={() => onRestoreElement(item.key)}
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Global Theme Presets */}
        <div className="wl-section">
          <div className="wl-section-label">Global Theme Presets</div>
          <div className="wl-theme-grid">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`wl-theme-${preset.id}`}
                className={`wl-theme-chip${themePreset === preset.id ? ' active' : ''}`}
                onClick={() => onSelectTheme(preset.id)}
              >
                <span
                  className="wl-theme-swatch"
                  style={{ background: preset.swatch }}
                >
                  <span
                    className="wl-theme-swatch-accent"
                    style={{ background: preset.accent }}
                  />
                </span>
                <span>{preset.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="wl-panel-footer">
        <button
          type="button"
          className="wl-btn-sm"
          disabled={!hasSelection}
          data-testid="wl-settings-reset-selected"
          onClick={onResetSelected}
        >
          <RotateCcw size={12} />
          Reset Selected
        </button>
        <button
          type="button"
          className="wl-btn-sm danger"
          data-testid="wl-reset-page"
          onClick={onResetPage}
        >
          <Trash2 size={12} />
          Reset Page
        </button>
      </div>
    </motion.div>
  );
};
