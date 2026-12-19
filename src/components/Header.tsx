import React from 'react';
import { Box, Camera, RefreshCw, Shuffle, Smartphone, Monitor, Sparkles } from 'lucide-react';
import { AppMode } from '../types/cube';
import { PWAInstallPrompt } from './PWAInstallPrompt';

interface HeaderProps {
  appMode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onOpenScanner: () => void;
  onScramble: () => void;
  onReset: () => void;
  onSolve: () => void;
  isSolvable: boolean;
  isBusy: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  appMode,
  onModeChange,
  onOpenScanner,
  onScramble,
  onReset,
  onSolve,
  isSolvable,
  isBusy,
}) => {
  return (
    <header className="app-header">
      <div className="header-inner">
        {/* Brand */}
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h1 className="brand-title">Rubik 3D Solver</h1>
            <p className="brand-subtitle">Kociemba Two-Phase · Algebra SO(3) · Scanner Fotocamera</p>
          </div>
        </div>

        {/* Mode switch + Quick actions */}
        <div className="header-controls">
          <div className="mode-switch" role="group" aria-label="Modalità interfaccia">
            <button
              type="button"
              className={`mode-switch-btn ${appMode === 'simple' ? 'is-active' : ''}`}
              onClick={() => onModeChange('simple')}
              aria-pressed={appMode === 'simple'}
              title="Vista semplificata ideale per smartphone"
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Semplice</span>
            </button>
            <button
              type="button"
              className={`mode-switch-btn ${appMode === 'full' ? 'is-active' : ''}`}
              onClick={() => onModeChange('full')}
              aria-pressed={appMode === 'full'}
              title="Vista completa con editor 2D e algebra lineare"
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Completa</span>
            </button>
          </div>

          {appMode === 'full' && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenScanner}
                disabled={isBusy}
                title="Scansiona il cubo con la fotocamera"
              >
                <Camera className="w-4 h-4 icon-accent" aria-hidden="true" />
                <span className="hide-xs">Scansiona</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onScramble}
                disabled={isBusy}
                title="Genera mescolamento casuale"
              >
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                <span className="hide-xs">Mescola</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onReset}
                disabled={isBusy}
                aria-label="Ripristina cubo risolto"
                title="Ripristina cubo risolto"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span className="hide-xs">Reset</span>
              </button>

              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={onSolve}
                disabled={!isSolvable || isBusy}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Risolvi</span>
              </button>
            </>
          )}

          {appMode === 'simple' && (
            <button
              type="button"
              className="icon-btn"
              onClick={onReset}
              disabled={isBusy}
              aria-label="Ripristina cubo risolto"
              title="Ripristina cubo risolto"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <PWAInstallPrompt />
        </div>
      </div>
    </header>
  );
};
