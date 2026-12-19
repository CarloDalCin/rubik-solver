import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Grid, LayoutGrid } from 'lucide-react';
import { CubeColor, Face, FaceletState } from '../types/cube';
import {
  CUBE_COLOR_HEX,
  CUBE_COLOR_NAMES,
  FACE_NAMES,
  FACE_OFFSETS,
  FACE_SHORT_NAMES,
} from '../utils/cubeConstants';

interface ColorPickerNetProps {
  facelets: FaceletState;
  selectedColor: CubeColor;
  onSelectColor: (color: CubeColor) => void;
  onFaceletClick: (index: number) => void;
  colorCounts: Record<CubeColor, number>;
  defaultView?: 'single' | 'net';
}

const COLORS: CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];
const SINGLE_FACE_ORDER: Face[] = ['F', 'R', 'B', 'L', 'U', 'D'];

export const ColorPickerNet: React.FC<ColorPickerNetProps> = ({
  facelets,
  selectedColor,
  onSelectColor,
  onFaceletClick,
  colorCounts,
  defaultView = 'net',
}) => {
  const [viewMode, setViewMode] = useState<'single' | 'net'>(defaultView);
  const [activeFaceIdx, setActiveFaceIdx] = useState(0);

  const activeFace = SINGLE_FACE_ORDER[activeFaceIdx];
  const activeOffset = FACE_OFFSETS[activeFace];

  const renderNetFace = (face: Face, gridColumn: number, gridRow: number) => {
    const startIndex = FACE_OFFSETS[face];
    return (
      <div
        key={face}
        className="net-face-box"
        style={{ gridColumn, gridRow }}
      >
        <span className="net-face-label">
          {face} · {FACE_SHORT_NAMES[face]}
        </span>
        <div className="net-face-grid">
          {Array.from({ length: 9 }, (_, i) => {
            const idx = startIndex + i;
            const color = facelets[idx] || 'W';
            const isCenter = i === 4;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onFaceletClick(idx)}
                className={`net-cell ${isCenter ? 'is-center' : ''}`}
                style={{ backgroundColor: CUBE_COLOR_HEX[color] }}
                aria-label={`${face} faccetta ${i + 1}: ${CUBE_COLOR_NAMES[color]}`}
                title={`${face}${i + 1} (${CUBE_COLOR_NAMES[color]})`}
              >
                {isCenter && <span className="net-cell-tag">{face}</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Palette */}
      <div className="palette-row" role="group" aria-label="Tavolozza colori">
        {COLORS.map((col) => {
          const count = colorCounts[col] || 0;
          const isSelected = selectedColor === col;
          const isExact = count === 9;
          return (
            <button
              key={col}
              type="button"
              onClick={() => onSelectColor(col)}
              className={`palette-chip ${isSelected ? 'is-selected' : ''}`}
              aria-pressed={isSelected}
            >
              <span
                className="palette-swatch"
                style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
              />
              <span>{CUBE_COLOR_NAMES[col].slice(0, 5)}</span>
              <span className={`palette-count ${isExact ? 'is-ok' : 'is-off'}`}>
                {count}/9
              </span>
            </button>
          );
        })}
      </div>

      {/* View Toggle: Single Face (touch friendly) vs Full 2D Net */}
      <div className="editor-view-toggle">
        <span className="subtle-note">
          {viewMode === 'single' ? 'Tocca le celle della faccia selezionata' : 'Sviluppo piano U-L-F-R-B-D'}
        </span>
        <div className="mode-switch" role="group" aria-label="Modalità editor colori">
          <button
            type="button"
            className={`mode-switch-btn ${viewMode === 'single' ? 'is-active' : ''}`}
            onClick={() => setViewMode('single')}
          >
            <Grid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Faccia</span>
          </button>
          <button
            type="button"
            className={`mode-switch-btn ${viewMode === 'net' ? 'is-active' : ''}`}
            onClick={() => setViewMode('net')}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rete 2D</span>
          </button>
        </div>
      </div>

      {/* Single Face View */}
      {viewMode === 'single' && (
        <div className="single-face-editor">
          <div className="single-face-nav">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveFaceIdx((i) => (i - 1 + SINGLE_FACE_ORDER.length) % SINGLE_FACE_ORDER.length)}
              aria-label="Faccia precedente"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="single-face-title">{FACE_NAMES[activeFace]}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveFaceIdx((i) => (i + 1) % SINGLE_FACE_ORDER.length)}
              aria-label="Faccia successiva"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="single-face-grid">
            {Array.from({ length: 9 }, (_, i) => {
              const idx = activeOffset + i;
              const color = facelets[idx] || 'W';
              const isCenter = i === 4;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onFaceletClick(idx)}
                  className={`single-face-cell ${isCenter ? 'is-center' : ''}`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[color] }}
                  aria-label={`${activeFace} faccetta ${i + 1}: ${CUBE_COLOR_NAMES[color]}`}
                >
                  {isCenter ? <span className="sticker-tag">{activeFace}</span> : null}
                </button>
              );
            })}
          </div>

          <div className="scanner-face-pills" style={{ width: '100%' }}>
            {SINGLE_FACE_ORDER.map((f, idx) => (
              <button
                key={f}
                type="button"
                className={`face-pill ${idx === activeFaceIdx ? 'is-current' : ''}`}
                onClick={() => setActiveFaceIdx(idx)}
              >
                <span
                  className="color-dot-xs"
                  style={{ backgroundColor: CUBE_COLOR_HEX[facelets[FACE_OFFSETS[f] + 4]] }}
                />
                <span>{f}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full 2D Cross Net View */}
      {viewMode === 'net' && (
        <div className="net-scroll" role="region" aria-label="Rete 2D del cubo" tabIndex={0}>
          <div className="net-layout">
            {renderNetFace('U', 2, 1)}
            {renderNetFace('L', 1, 2)}
            {renderNetFace('F', 2, 2)}
            {renderNetFace('R', 3, 2)}
            {renderNetFace('B', 4, 2)}
            {renderNetFace('D', 2, 3)}
          </div>
        </div>
      )}
    </div>
  );
};
