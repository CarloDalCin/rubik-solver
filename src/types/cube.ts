export type Face = 'U' | 'D' | 'L' | 'R' | 'F' | 'B';

export type CubeColor = 'W' | 'Y' | 'G' | 'B' | 'R' | 'O'; // White, Yellow, Green, Blue, Red, Orange

export type MoveNotation = 
  | 'U' | "U'" | 'U2'
  | 'D' | "D'" | 'D2'
  | 'L' | "L'" | 'L2'
  | 'R' | "R'" | 'R2'
  | 'F' | "F'" | 'F2'
  | 'B' | "B'" | 'B2';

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
  description: string;
  stateAfter: FaceletState;
}

export interface SolutionResult {
  isSolvable: boolean;
  moves: MoveNotation[];
  steps: SolutionStep[];
  errorMessage?: string;
  totalMoves: number;
}
