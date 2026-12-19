import { CubeColor, Face, FaceletState } from '../types/cube';
import { FACE_OFFSETS } from './cubeConstants';
import { validateCubeState } from './cubeValidator';

export type LabColor = readonly [number, number, number]; // [L*, a*, b*]

export interface ClassifiedFace {
  colors: CubeColor[];
  confidences: number[];
}

export type TurnDirection = 'start' | 'left' | 'right' | 'down' | 'up';

export interface ScanStepInfo {
  index: number;
  face: Face;
  centerColor: CubeColor;
  faceTitle: string;
  prevFace: Face | null;
  nextFace: Face | null;
  turnFromPrev: TurnDirection;
  arrowLabel: string;
  shortHint: string;
  instruction: string;
  neighbors: {
    top: { face: Face; color: CubeColor };
    bottom: { face: Face; color: CubeColor };
    left: { face: Face; color: CubeColor };
    right: { face: Face; color: CubeColor };
  };
}

/**
 * Guided 6-face capture sequence matched 1:1 with FACELET_GEOMETRY in linearAlgebra.ts:
 * F (Green) → R (Red) → B (Blue) → L (Orange) → U (White) → D (Yellow).
 * Each step specifies the exact physical turn direction from the previous face,
 * the arrow overlay prompt, and all 4 adjacent face-center color references.
 */
export const SCAN_STEPS: readonly ScanStepInfo[] = [
  {
    index: 0,
    face: 'F',
    centerColor: 'G',
    faceTitle: 'Fronte (Verde)',
    prevFace: null,
    nextFace: 'R',
    turnFromPrev: 'start',
    arrowLabel: 'Centro VERDE davanti · Bianco in alto',
    shortHint: 'Inizio: Verde davanti, Bianco sopra',
    instruction: 'Inquadra la faccia VERDE tenendo il centro BIANCO in alto e il ROSSO a destra.',
    neighbors: {
      top: { face: 'U', color: 'W' },
      bottom: { face: 'D', color: 'Y' },
      left: { face: 'L', color: 'O' },
      right: { face: 'R', color: 'R' },
    },
  },
  {
    index: 1,
    face: 'R',
    centerColor: 'R',
    faceTitle: 'Destra (Rosso)',
    prevFace: 'F',
    nextFace: 'B',
    turnFromPrev: 'left',
    arrowLabel: '← Ruota a SINISTRA (90°)',
    shortHint: 'Da Verde gira verso sinistra',
    instruction: 'Ruota tutto il cubo verso SINISTRA di 90° mantenendo il BIANCO in alto: la faccia VERDE va a sinistra.',
    neighbors: {
      top: { face: 'U', color: 'W' },
      bottom: { face: 'D', color: 'Y' },
      left: { face: 'F', color: 'G' },
      right: { face: 'B', color: 'B' },
    },
  },
  {
    index: 2,
    face: 'B',
    centerColor: 'B',
    faceTitle: 'Dietro (Blu)',
    prevFace: 'R',
    nextFace: 'L',
    turnFromPrev: 'left',
    arrowLabel: '← Ruota a SINISTRA (90°)',
    shortHint: 'Da Rosso gira verso sinistra',
    instruction: 'Ruota ancora il cubo verso SINISTRA di 90° (BIANCO sempre in alto): la faccia ROSSA va a sinistra.',
    neighbors: {
      top: { face: 'U', color: 'W' },
      bottom: { face: 'D', color: 'Y' },
      left: { face: 'R', color: 'R' },
      right: { face: 'L', color: 'O' },
    },
  },
  {
    index: 3,
    face: 'L',
    centerColor: 'O',
    faceTitle: 'Sinistra (Arancione)',
    prevFace: 'B',
    nextFace: 'U',
    turnFromPrev: 'left',
    arrowLabel: '← Ruota a SINISTRA (90°)',
    shortHint: 'Da Blu gira verso sinistra',
    instruction: 'Ruota ancora il cubo verso SINISTRA di 90° (BIANCO sempre in alto): la faccia BLU va a sinistra.',
    neighbors: {
      top: { face: 'U', color: 'W' },
      bottom: { face: 'D', color: 'Y' },
      left: { face: 'B', color: 'B' },
      right: { face: 'F', color: 'G' },
    },
  },
  {
    index: 4,
    face: 'U',
    centerColor: 'W',
    faceTitle: 'Sopra (Bianco)',
    prevFace: 'F',
    nextFace: 'D',
    turnFromPrev: 'down',
    arrowLabel: '↓ Inclina VERSO DI TE (da Verde)',
    shortHint: 'Torna al Verde, poi abbassa la parte alta',
    instruction: 'Riporta la faccia VERDE davanti, poi inclina la faccia BIANCA verso di te: il VERDE va in basso.',
    neighbors: {
      top: { face: 'B', color: 'B' },
      bottom: { face: 'F', color: 'G' },
      left: { face: 'L', color: 'O' },
      right: { face: 'R', color: 'R' },
    },
  },
  {
    index: 5,
    face: 'D',
    centerColor: 'Y',
    faceTitle: 'Sotto (Giallo)',
    prevFace: 'U',
    nextFace: null,
    turnFromPrev: 'up',
    arrowLabel: "↑ Inclina VERSO L'ALTO (Verde sopra)",
    shortHint: 'Dal Bianco ruota in su fino al Giallo',
    instruction: "Dal BIANCO inclina verso l'alto di 180° (passando dal VERDE): il VERDE resta in alto e il BLU in basso.",
    neighbors: {
      top: { face: 'F', color: 'G' },
      bottom: { face: 'B', color: 'B' },
      left: { face: 'L', color: 'O' },
      right: { face: 'R', color: 'R' },
    },
  },
];

export const SCAN_FACE_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D'];

export const SCAN_FACE_EXPECTED_CENTER: Record<Face, CubeColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

export const getScanStep = (face: Face): ScanStepInfo =>
  SCAN_STEPS.find((s) => s.face === face) ?? SCAN_STEPS[0];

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

const ALL_COLORS: readonly CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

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

/**
 * Rotates a 3×3 face grid (9 elements) clockwise by `quarterTurns * 90°`.
 * Positive values rotate clockwise, negative values rotate counter-clockwise.
 */
export const rotateFaceGridCW = <T,>(grid: readonly T[], quarterTurns = 1): T[] => {
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (turns === 0 || grid.length !== 9) return [...grid];

  let cur = [...grid];
  for (let t = 0; t < turns; t++) {
    cur = [
      cur[6], cur[3], cur[0],
      cur[7], cur[4], cur[1],
      cur[8], cur[5], cur[2],
    ];
  }
  return cur;
};

export interface AutoOrientResult {
  fixed: boolean;
  foundValid: boolean;
  rotations: Record<Face, number>; // clockwise quarter turns applied (0..3)
  rotatedFacesCount: number;
  state: FaceletState;
}

const ROTATION_ORDER: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];

const ALL_ORIENT_COMBOS: readonly [number, number, number, number, number, number][] = (() => {
  const combos: { c: [number, number, number, number, number, number]; cost: number }[] = [];
  for (let a = 0; a < 4; a++) {
    for (let b = 0; b < 4; b++) {
      for (let c = 0; c < 4; c++) {
        for (let d = 0; d < 4; d++) {
          for (let e = 0; e < 4; e++) {
            for (let f = 0; f < 4; f++) {
              const cost =
                (a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) +
                (d ? 1 : 0) + (e ? 1 : 0) + (f ? 1 : 0);
              combos.push({ c: [a, b, c, d, e, f], cost });
            }
          }
        }
      }
    }
  }
  combos.sort((x, y) => x.cost - y.cost);
  return combos.map((x) => x.c);
})();

/**
 * Automatically finds the minimal set of per-face ±90°/180° rotations
 * that transforms a scanned 54-facelet state (with valid 9×6 color counts)
 * into a physically valid Rubik's Cube configuration.
 */
export const autoOrientScannedFaces = (state: FaceletState): AutoOrientResult => {
  const zeroRotations: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };

  if (state.length !== 54) {
    return { fixed: false, foundValid: false, rotations: zeroRotations, rotatedFacesCount: 0, state: [...state] };
  }

  // Fast exit if already valid
  if (validateCubeState(state).isValid) {
    return { fixed: false, foundValid: true, rotations: zeroRotations, rotatedFacesCount: 0, state: [...state] };
  }

  // Rotating faces cannot fix color counts or duplicate centers
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (const col of state) counts[col]++;
  if (!ALL_COLORS.every((col) => counts[col] === 9)) {
    return { fixed: false, foundValid: false, rotations: zeroRotations, rotatedFacesCount: 0, state: [...state] };
  }

  // Precompute all 4 rotations for each face
  const precomputed: Record<Face, CubeColor[][]> = {} as Record<Face, CubeColor[][]>;
  for (const face of ROTATION_ORDER) {
    const offset = FACE_OFFSETS[face];
    const base = state.slice(offset, offset + 9);
    precomputed[face] = [
      base,
      rotateFaceGridCW(base, 1),
      rotateFaceGridCW(base, 2),
      rotateFaceGridCW(base, 3),
    ];
  }

  const candidate = new Array<CubeColor>(54);

  for (let idx = 1; idx < ALL_ORIENT_COMBOS.length; idx++) {
    const combo = ALL_ORIENT_COMBOS[idx];
    let rotatedCount = 0;

    for (let fi = 0; fi < 6; fi++) {
      const face = ROTATION_ORDER[fi];
      const q = combo[fi];
      if (q !== 0) rotatedCount++;
      const offset = FACE_OFFSETS[face];
      const grid = precomputed[face][q];
      for (let i = 0; i < 9; i++) {
        candidate[offset + i] = grid[i];
      }
    }

    if (validateCubeState(candidate).isValid) {
      const rotations: Record<Face, number> = {
        U: combo[0],
        D: combo[1],
        F: combo[2],
        B: combo[3],
        L: combo[4],
        R: combo[5],
      };
      return {
        fixed: true,
        foundValid: true,
        rotations,
        rotatedFacesCount: rotatedCount,
        state: [...candidate],
      };
    }
  }

  return { fixed: false, foundValid: false, rotations: zeroRotations, rotatedFacesCount: 0, state: [...state] };
};
