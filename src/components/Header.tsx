import React from 'react';
import { Box, Download, Moon, RefreshCw, Sun } from 'lucide-react';
import { PWAInstallPrompt } from './PWAInstallPrompt';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onReset: () => void;
  isBusy: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onReset,
  isBusy,
}) => {
  return (
    <header className="m3-top-bar">
      <div className="m3-top-bar-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h1 className="brand-title">Rubik Solver 3D</h1>
            <p className="brand-subtitle">Material 3 · Kociemba · SO(3)</p>
          </div>
        </div>

        <div className="header-controls">
          <a
            href="https://github.com/CarloDalCin/rubik-solver/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-tonal btn-sm"
            title="Scarica APK Android nativo"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span className="hide-xs">APK Android</span>
          </a>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
            title={theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'}
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Moon className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="btn btn-outlined btn-sm"
            onClick={onReset}
            disabled={isBusy}
            aria-label="Ripristina cubo risolto"
            title="Ripristina cubo risolto"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span className="hide-xs">Reset</span>
          </button>

          <PWAInstallPrompt />
        </div>
      </div>
    </header>
  );
};
