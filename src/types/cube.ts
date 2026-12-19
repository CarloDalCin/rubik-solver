export type Face = 'U' | 'D' | 'L' | 'R' | 'F' | 'B';

export type CubeColor = 'W' | 'Y' | 'G' | 'B' | 'R' | 'O'; // White, Yellow, Green, Blue, Red, Orange

export type MoveNotation =
  | 'U' | "U'" | 'U2'
  | 'D' | "D'" | 'D2'
  | 'L' | "L'" | 'L2'
  | 'R' | "R'" | 'R2'
  | 'F' | "F'" | 'F2'
  | 'B' | "B'" | 'B2';

export type Vec3 = readonly [number, number, number];
export type Mat3 = readonly [Vec3, Vec3, Vec3];

export interface FaceletGeometry {
  index: number;
  face: Face;
  row: number;
  col: number;
  pos: Vec3;
  normal: Vec3;
}

export interface MoveTransform {
  move: MoveNotation;
  base: Face;
  axis: Vec3;
  angleDeg: number;
  angleRad: number;
  layerNormal: Vec3;
  rotationMatrix: Mat3;
  permutation: readonly number[];
  cycles: readonly (readonly number[])[];
  determinant: number;
  isOrthogonal: boolean;
  order: number;
}

export type AppMode = 'simple' | 'full';
export type WorkbenchTab = 'editor' | 'scramble' | 'algebra' | 'solver';

// 54 facelets array in standard order: U1..U9, R1..R9, F1..F9, D1..D9, L1..L9, B1..B9
export type FaceletState = CubeColor[];

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  colorCounts?: Record<CubeColor, number>;
}

export interface SolutionStep {
  stepNumber: number;
  move: MoveNotation;
  phase: string;
  phaseIndex: 1 | 2;
  description: string;
  simpleInstruction: string;
  axis: Vec3;
  angleDeg: number;
  stateAfter: FaceletState;
}

export interface SolutionResult {
  isSolvable: boolean;
  moves: MoveNotation[];
  steps: SolutionStep[];
  errorMessage?: string;
  totalMoves: number;
  solveTimeMs?: number;
  phase1Length?: number;
  phase2Length?: number;
  algorithm?: string;
}

export interface AnimatingMove {
  move: MoveNotation;
  id: number;
  durationMs?: number;
}
