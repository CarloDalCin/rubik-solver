import { LabColor } from './scanOrientation';

export type { LabColor, ClassifiedFace, ScanStepInfo, TurnDirection, AutoOrientResult } from './scanOrientation';
export {
  rgbToLab,
  deltaE,
  STANDARD_CUBE_LAB,
  SCAN_STEPS,
  SCAN_FACE_ORDER,
  SCAN_FACE_EXPECTED_CENTER,
  getScanStep,
  classifyCellLive,
  classifyCapturedFaces,
  rotateFaceGridCW,
  autoOrientScannedFaces,
} from './scanOrientation';

import { rgbToLab } from './scanOrientation';

export interface SampledCell {
  lab: LabColor;
  rgb: readonly [number, number, number];
}

/**
 * Samples a 3×3 grid inside a centered square ROI from a <video>, <img>, or <canvas>.
 * Each cell averages the central 40% patch using a trimmed mean (discards darkest &
 * brightest 15% pixels by luminance) to reject specular glare and black borders.
 */
export const sampleFaceGridFromImageSource = (
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  roiSizeRatio = 0.72
): SampledCell[] | null => {
  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
      ? source.naturalWidth
      : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
      ? source.naturalHeight
      : source.height;

  if (!srcW || !srcH) return null;

  const side = Math.min(srcW, srcH) * roiSizeRatio;
  const sx = (srcW - side) / 2;
  const sy = (srcH - side) / 2;

  const canvasSize = 180; // 60×60 per cell
  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, sx, sy, side, side, 0, 0, canvasSize, canvasSize);
  const cellSize = canvasSize / 3;
  const patchSize = Math.floor(cellSize * 0.4);
  const patchOffset = Math.floor((cellSize - patchSize) / 2);

  const cells: SampledCell[] = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const px = Math.floor(col * cellSize) + patchOffset;
      const py = Math.floor(row * cellSize) + patchOffset;
      const data = ctx.getImageData(px, py, patchSize, patchSize).data;

      const pixels: { r: number; g: number; b: number; lum: number }[] = [];
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        pixels.push({ r, g, b, lum });
      }

      pixels.sort((a, b) => a.lum - b.lum);
      const trim = Math.floor(pixels.length * 0.15);
      const kept = pixels.slice(trim, pixels.length - trim || pixels.length);

      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (const p of kept) {
        sr += p.r;
        sg += p.g;
        sb += p.b;
      }
      const n = kept.length || 1;
      const rAvg = Math.round(sr / n);
      const gAvg = Math.round(sg / n);
      const bAvg = Math.round(sb / n);

      cells.push({
        rgb: [rAvg, gAvg, bAvg],
        lab: rgbToLab(rAvg, gAvg, bAvg),
      });
    }
  }

  return cells;
};
