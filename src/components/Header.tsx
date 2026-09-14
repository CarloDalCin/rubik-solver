import React from 'react';
import { PWAInstallPrompt } from './PWAInstallPrompt';
import { Box, Shuffle, RefreshCw, Sparkles } from 'lucide-react';

interface HeaderProps {
  onScramble: () => void;
  onReset: () => void;
  onSolve: () => void;
  isSolvable: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onScramble, onReset, onSolve, isSolvable }) => {
  return (
    <header className="w-full bg-slate-900/80 border-b border-slate-800 backdrop-blur-md sticky top-0 z-50 px-4 py-3 sm:px-6">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <Box className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
              Rubik 3D Solver <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">PWA</span>
            </h1>
            <p className="text-xs text-slate-400 hidden sm:block">
              Configuratore, validatore e risolutore 3D step-by-step
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Scramble button */}
          <button
            onClick={onScramble}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all active:scale-95"
            title="Genera mescolamento casuale valido"
          >
            <Shuffle className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Mescola</span>
          </button>

          {/* Reset button */}
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all active:scale-95"
            title="Ripristina cubo risolto"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          {/* Primary Solve Button */}
          <button
            onClick={onSolve}
            disabled={!isSolvable}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold transition-all shadow-lg ${
              isSolvable
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20 active:scale-95'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4 fill-current" />
            <span>Risolvi Cubo</span>
          </button>

          {/* PWA Install Button */}
          <PWAInstallPrompt />
        </div>
      </div>
    </header>
  );
};
