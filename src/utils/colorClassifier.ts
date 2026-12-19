import { CubeColor, Face } from '../types/cube';

export type LabColor = readonly [number, number, number]; // [L*, a*, b*]

export interface SampledCell {
  lab: LabColor;
  rgb: readonly [number, number, number];
}

export interface ClassifiedFace {
  colors: CubeColor[];
  confidences: number[];
}

// D65 reference white point for CIE Lab
const REF_X = 95.047;
const REF_Y = 100.0;
const REF_Z = 108.883;

const srgbToLinear = (c: number): number => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

const labPivot = (t: number): number =>
  t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;

export const rgbToLab = (r: number, g: number, b: number): LabColor => {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) * 100;
  const y = (rl * 0.2126 + gl * 0.7152 + bl * 0.0722) * 100;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) * 100;

  const fx = labPivot(x / REF_X);
  const fy = labPivot(y / REF_Y);
  const fz = labPivot(z / REF_Z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};

/** Perceptual color distance (CIE76 ΔE*). */
export const deltaE = (a: LabColor, b: LabColor): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Standard WCA Rubik's Cube sticker colors in CIE L*a*b* space (initial priors). */
export const STANDARD_CUBE_LAB: Record<CubeColor, LabColor> = {
  W: [96, 0, -2],
  Y: [87, -8, 86],
  G: [60, -54, 34],
  B: [36, 16, -62],
  O: [64, 52, 72],
  R: [44, 66, 38],
};

// Expected center color for each guided scan face
export const SCAN_FACE_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D'];

export const SCAN_FACE_EXPECTED_CENTER: Record<Face, CubeColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

const ALL_COLORS: readonly CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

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

export const classifyCellLive = (
  lab: LabColor,
  anchors: Partial<Record<CubeColor, LabColor>> = STANDARD_CUBE_LAB
): { color: CubeColor; confidence: number } => {
  let bestColor: CubeColor = 'W';
  let bestDist = Infinity;
  let secondDist = Infinity;

  for (const col of ALL_COLORS) {
    const ref = anchors[col] ?? STANDARD_CUBE_LAB[col];
    const d = deltaE(lab, ref);
    if (d < bestDist) {
      secondDist = bestDist;
      bestDist = d;
      bestColor = col;
    } else if (d < secondDist) {
      secondDist = d;
    }
  }

  const margin = secondDist === Infinity ? 1 : (secondDist - bestDist) / (secondDist + 1e-6);
  const confidence = Math.max(0.1, Math.min(1, 0.5 + margin * 0.6));
  return { color: bestColor, confidence };
};

/**
 * Classifies all captured faces using the center sticker (index 4) of each scanned
 * face as a lighting-calibrated anchor for that face's expected color.
 */
export const classifyCapturedFaces = (
  faceLabs: Partial<Record<Face, LabColor[]>>
): Partial<Record<Face, ClassifiedFace>> => {
  const anchors: Record<CubeColor, LabColor> = { ...STANDARD_CUBE_LAB };

  for (const face of SCAN_FACE_ORDER) {
    const labs = faceLabs[face];
    if (labs && labs.length === 9) {
      anchors[SCAN_FACE_EXPECTED_CENTER[face]] = labs[4];
    }
  }

  const result: Partial<Record<Face, ClassifiedFace>> = {};
  for (const face of SCAN_FACE_ORDER) {
    const labs = faceLabs[face];
    if (!labs || labs.length !== 9) continue;

    const colors: CubeColor[] = [];
    const confidences: number[] = [];
    for (let i = 0; i < 9; i++) {
      if (i === 4) {
        colors.push(SCAN_FACE_EXPECTED_CENTER[face]);
        confidences.push(1);
      } else {
        const res = classifyCellLive(labs[i], anchors);
        colors.push(res.color);
        confidences.push(res.confidence);
      }
    }
    result[face] = { colors, confidences };
  }

  return result;
};
