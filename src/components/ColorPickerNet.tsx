import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Grid, LayoutGrid, RotateCcw, RotateCw } from 'lucide-react';
import { CubeColor, Face, FaceletState } from '../types/cube';
import {
  CUBE_COLOR_HEX,
  CUBE_COLOR_NAMES,
  FACE_NAMES,
  FACE_OFFSETS,
  FACE_SHORT_NAMES,
} from '../utils/cubeConstants';
import { getScanStep, SCAN_FACE_ORDER } from '../utils/scanOrientation';

interface ColorPickerNetProps {
  facelets: FaceletState;
  selectedColor: CubeColor;
  onSelectColor: (color: CubeColor) => void;
  onFaceletClick: (index: number) => void;
  onRotateFace?: (face: Face, quarterTurns: number) => void;
  colorCounts: Record<CubeColor, number>;
  defaultView?: 'single' | 'net';
}

const COLORS: CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

export const ColorPickerNet: React.FC<ColorPickerNetProps> = ({
  facelets,
  selectedColor,
  onSelectColor,
  onFaceletClick,
  onRotateFace,
  colorCounts,
  defaultView = 'single',
}) => {
  const [viewMode, setViewMode] = useState<'single' | 'net'>(defaultView);
  const [activeFaceIdx, setActiveFaceIdx] = useState(0);

  const activeFace = SCAN_FACE_ORDER[activeFaceIdx];
  const activeStep = getScanStep(activeFace);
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
    <div className="m3-colors-wrap">
      {/* Palette: 2-column M3 filter chips */}
      <div className="palette-grid" role="group" aria-label="Tavolozza colori">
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
              <span className="palette-chip-left">
                <span
                  className="palette-swatch"
                  style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
                />
                <span>{CUBE_COLOR_NAMES[col]}</span>
              </span>
              <span className={`palette-count ${isExact ? 'is-ok' : 'is-off'}`}>
                {count}/9
              </span>
            </button>
          );
        })}
      </div>

      {/* M3 Segmented Button Toggle */}
      <div className="segmented-toggle" role="group" aria-label="Modalità editor colori">
        <button
          type="button"
          className={`segmented-btn ${viewMode === 'single' ? 'is-active' : ''}`}
          onClick={() => setViewMode('single')}
          aria-pressed={viewMode === 'single'}
        >
          <Grid className="w-4 h-4" aria-hidden="true" />
          <span>Faccia Singola</span>
        </button>
        <button
          type="button"
          className={`segmented-btn ${viewMode === 'net' ? 'is-active' : ''}`}
          onClick={() => setViewMode('net')}
          aria-pressed={viewMode === 'net'}
        >
          <LayoutGrid className="w-4 h-4" aria-hidden="true" />
          <span>Rete 2D Completa</span>
        </button>
      </div>

      {viewMode === 'single' ? (
        <div className="single-face-card">
          <div className="single-face-head">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveFaceIdx((i) => (i - 1 + SCAN_FACE_ORDER.length) % SCAN_FACE_ORDER.length)}
              aria-label="Faccia precedente"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="single-face-title">
              <strong>{FACE_NAMES[activeFace]}</strong>
              <span>{activeStep.shortHint}</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveFaceIdx((i) => (i + 1) % SCAN_FACE_ORDER.length)}
              aria-label="Faccia successiva"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* 3x3 face with 4 colored neighbor references */}
          <div className="scanner-neighbor-wrap">
            <span className="neighbor-pill">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.top.color] }} />
              ↑ {FACE_SHORT_NAMES[activeStep.neighbors.top.face]} ({CUBE_COLOR_NAMES[activeStep.neighbors.top.color]})
            </span>

            <div className="scanner-neighbor-mid">
              <span
                className="neighbor-side-bar"
                title={`Sinistra: ${FACE_SHORT_NAMES[activeStep.neighbors.left.face]}`}
                style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.left.color] }}
              />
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
                      {isCenter && <span className="net-cell-tag">{activeFace}</span>}
                    </button>
                  );
                })}
              </div>
              <span
                className="neighbor-side-bar"
                title={`Destra: ${FACE_SHORT_NAMES[activeStep.neighbors.right.face]}`}
                style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.right.color] }}
              />
            </div>

            <span className="neighbor-pill">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.bottom.color] }} />
              ↓ {FACE_SHORT_NAMES[activeStep.neighbors.bottom.face]} ({CUBE_COLOR_NAMES[activeStep.neighbors.bottom.color]})
            </span>
          </div>

          {onRotateFace && (
            <div className="scanner-rotate-row">
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                style={{ flex: 1 }}
                onClick={() => onRotateFace(activeFace, -1)}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Ruota -90°</span>
              </button>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                style={{ flex: 1 }}
                onClick={() => onRotateFace(activeFace, 1)}
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                <span>Ruota +90°</span>
              </button>
            </div>
          )}

          <div className="face-pills-row">
            {SCAN_FACE_ORDER.map((face, i) => (
              <button
                key={face}
                type="button"
                className={`face-pill-btn ${i === activeFaceIdx ? 'is-active' : ''}`}
                onClick={() => setActiveFaceIdx(i)}
              >
                <span
                  className="face-pill-dot"
                  style={{ backgroundColor: CUBE_COLOR_HEX[facelets[FACE_OFFSETS[face] + 4] || 'W'] }}
                />
                <span>{face}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="net-scroll-wrap">
          <div className="net-cross-grid">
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
