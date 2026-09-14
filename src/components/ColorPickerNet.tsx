import React from 'react';
import { CubeColor, FaceletState } from '../types/cube';
import { CUBE_COLOR_HEX, CUBE_COLOR_NAMES, FACE_NAMES } from '../utils/cubeConstants';

interface ColorPickerNetProps {
  facelets: FaceletState;
  selectedColor: CubeColor;
  onSelectColor: (color: CubeColor) => void;
  onFaceletClick: (index: number) => void;
  colorCounts: Record<CubeColor, number>;
}

export const ColorPickerNet: React.FC<ColorPickerNetProps> = ({
  facelets,
  selectedColor,
  onSelectColor,
  onFaceletClick,
  colorCounts
}) => {
  const colors: CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

  // Render a 3x3 grid for a single face starting at startIndex
  const renderFaceGrid = (faceName: string, startIndex: number) => {
    const grid = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = startIndex + r * 3 + c;
        const color = facelets[idx];
        const isCenter = r === 1 && c === 1;

        grid.push(
          <button
            key={idx}
            onClick={() => onFaceletClick(idx)}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-md transition-transform transform active:scale-90 border border-black/40 flex items-center justify-center font-bold text-[10px] shadow-sm relative ${
              isCenter ? 'ring-2 ring-white/50 cursor-pointer' : 'hover:scale-105'
            }`}
            style={{ backgroundColor: CUBE_COLOR_HEX[color] }}
            title={`Faccetta #${idx + 1} (${color})`}
          >
            {isCenter && <span className="text-[9px] bg-black/60 text-white px-1 rounded">C</span>}
          </button>
        );
      }
    }

    return (
      <div className="flex flex-col items-center bg-slate-900/60 p-2 rounded-xl border border-slate-800">
        <span className="text-[11px] font-semibold text-slate-300 mb-1.5">{faceName}</span>
        <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1.5 rounded-lg border border-slate-800">
          {grid}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Palette Selector */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-slate-300">Seleziona Colore Tavolozza:</label>
        <div className="flex flex-wrap gap-2 items-center justify-between bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
          {colors.map((col) => {
            const count = colorCounts[col] || 0;
            const isSelected = selectedColor === col;
            const isExact = count === 9;

            return (
              <button
                key={col}
                onClick={() => onSelectColor(col)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isSelected
                    ? 'ring-2 ring-indigo-500 scale-105 shadow-lg bg-slate-800 text-white'
                    : 'bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-black/30 shadow-inner inline-block"
                  style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
                />
                <span>{CUBE_COLOR_NAMES[col]}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    isExact ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {count}/9
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2D Net Grid (U, L, F, R, B, D) */}
      <div className="flex flex-col items-center justify-center gap-2 py-2 overflow-x-auto">
        {/* Top: U face */}
        <div className="flex justify-center">{renderFaceGrid('U (Superiore)', 0)}</div>

        {/* Middle row: L, F, R, B */}
        <div className="flex gap-2 justify-center flex-wrap sm:flex-nowrap">
          {renderFaceGrid('L (Sinistra)', 36)}
          {renderFaceGrid('F (Frontale)', 18)}
          {renderFaceGrid('R (Destra)', 9)}
          {renderFaceGrid('B (Posteriore)', 45)}
        </div>

        {/* Bottom: D face */}
        <div className="flex justify-center">{renderFaceGrid('D (Inferiore)', 27)}</div>
      </div>
    </div>
  );
};
