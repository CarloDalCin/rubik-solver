import { CubeColor, Face, FaceletState, MoveNotation } from '../types/cube';
import { FACE_OFFSETS, SOLVED_FACELETS, STANDARD_CENTERS } from './cubeConstants';
import { applyPermutation, MOVE_TRANSFORMS } from './linearAlgebra';

export const cloneState = (state: FaceletState): FaceletState => [...state];

/** Apply a single base clockwise move using its exact 54×54 permutation matrix. */
export const applyBaseMove = (state: FaceletState, moveChar: Face): FaceletState =>
  applyPermutation(state, MOVE_TRANSFORMS[moveChar].permutation);

/** Apply any Singmaster move (U, U', U2, ...) via its linear algebra permutation. */
export const applyMove = (state: FaceletState, move: MoveNotation): FaceletState =>
  applyPermutation(state, MOVE_TRANSFORMS[move].permutation);

/** Apply a sequence of moves. */
export const applyMoves = (state: FaceletState, moves: readonly MoveNotation[]): FaceletState => {
  let current = cloneState(state);
  for (const m of moves) {
    current = applyPermutation(current, MOVE_TRANSFORMS[m].permutation);
  }
  return current;
};

export const invertMove = (move: MoveNotation): MoveNotation => {
  const base = move[0] as Face;
  if (move.endsWith('2')) return move;
  if (move.endsWith("'")) return base;
  return `${base}'` as MoveNotation;
};

export const invertMoves = (moves: readonly MoveNotation[]): MoveNotation[] =>
  [...moves].reverse().map(invertMove);

export const getCenterColors = (state: FaceletState): Record<Face, CubeColor> => ({
  U: state[FACE_OFFSETS.U + 4],
  R: state[FACE_OFFSETS.R + 4],
  F: state[FACE_OFFSETS.F + 4],
  D: state[FACE_OFFSETS.D + 4],
  L: state[FACE_OFFSETS.L + 4],
  B: state[FACE_OFFSETS.B + 4],
});

/**
 * Remaps facelet colors so the cube's 6 current center colors map to the canonical
 * WCA centers (U=W, R=R, F=G, D=Y, L=O, B=B). Enables solving cubes held in any
 * valid SO(3) orientation.
 */
export const normalizeFaceletsByCenters = (state: FaceletState): FaceletState => {
  const centers = getCenterColors(state);
  const map: Partial<Record<CubeColor, CubeColor>> = {
    [centers.U]: STANDARD_CENTERS.U,
    [centers.R]: STANDARD_CENTERS.R,
    [centers.F]: STANDARD_CENTERS.F,
    [centers.D]: STANDARD_CENTERS.D,
    [centers.L]: STANDARD_CENTERS.L,
    [centers.B]: STANDARD_CENTERS.B,
  };
  return state.map((c) => map[c] ?? c);
};

// Generate a random valid scramble sequence
export const generateScramble = (
  numMoves = 22
): { scrambleStr: string; moves: MoveNotation[]; finalState: FaceletState } => {
  const bases: Face[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const modifiers = ['', "'", '2'];
  const opposite: Record<Face, Face> = {
    U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F',
  };
  const moves: MoveNotation[] = [];

  let lastBase: Face | null = null;
  let secondLastBase: Face | null = null;

  for (let i = 0; i < numMoves; i++) {
    const validBases = bases.filter((b) => {
      if (b === lastBase) return false;
      if (lastBase && secondLastBase && b === secondLastBase && opposite[b] === lastBase) {
        return false;
      }
      return true;
    });

    const chosenBase = validBases[Math.floor(Math.random() * validBases.length)];
    const chosenMod = modifiers[Math.floor(Math.random() * modifiers.length)];
    const move = `${chosenBase}${chosenMod}` as MoveNotation;

    moves.push(move);
    secondLastBase = lastBase;
    lastBase = chosenBase;
  }

  const finalState = applyMoves(SOLVED_FACELETS, moves);
  return {
    scrambleStr: moves.join(' '),
    moves,
    finalState,
  };
};

// Check if state is solved in canonical orientation
export const isStateSolved = (state: FaceletState): boolean => {
  if (state.length !== 54) return false;
  return state.every((val, idx) => val === SOLVED_FACELETS[idx]);
};

// Check if every face has a single uniform color (solved in any valid cube rotation)
export const isStateSolvedUpToRotation = (state: FaceletState): boolean => {
  if (state.length !== 54) return false;
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const start = faceIdx * 9;
    const center = state[start + 4];
    for (let i = 0; i < 9; i++) {
      if (state[start + i] !== center) return false;
    }
  }
  return true;
};
