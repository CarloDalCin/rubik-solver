import { CubeColor, FaceletState, MoveNotation } from '../types/cube';
import { SOLVED_FACELETS } from './cubeConstants';

// Helper to copy state
export const cloneState = (state: FaceletState): FaceletState => [...state];

// Helper to rotate a single 3x3 face clockwise (9 facelets)
const rotateFaceClockwise = (state: FaceletState, offset: number) => {
  const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = [
    state[offset], state[offset + 1], state[offset + 2],
    state[offset + 3], state[offset + 4], state[offset + 5],
    state[offset + 6], state[offset + 7], state[offset + 8]
  ];
  state[offset + 0] = f6;
  state[offset + 1] = f3;
  state[offset + 2] = f0;
  state[offset + 3] = f7;
  state[offset + 4] = f4;
  state[offset + 5] = f1;
  state[offset + 6] = f8;
  state[offset + 7] = f5;
  state[offset + 8] = f2;
};

// Helper to rotate a single 3x3 face counter-clockwise
const rotateFaceCounterClockwise = (state: FaceletState, offset: number) => {
  const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = [
    state[offset], state[offset + 1], state[offset + 2],
    state[offset + 3], state[offset + 4], state[offset + 5],
    state[offset + 6], state[offset + 7], state[offset + 8]
  ];
  state[offset + 0] = f2;
  state[offset + 1] = f5;
  state[offset + 2] = f8;
  state[offset + 3] = f1;
  state[offset + 4] = f4;
  state[offset + 5] = f7;
  state[offset + 6] = f0;
  state[offset + 7] = f3;
  state[offset + 8] = f6;
};

// Apply a single base clockwise move (U, D, L, R, F, B)
export const applyBaseMove = (state: FaceletState, moveChar: 'U' | 'D' | 'L' | 'R' | 'F' | 'B'): FaceletState => {
  const next = cloneState(state);

  switch (moveChar) {
    case 'U': {
      rotateFaceClockwise(next, 0);
      const temp = [next[18], next[19], next[20]]; // F top
      next[18] = next[9];  next[19] = next[10]; next[20] = next[11]; // F <- R
      next[9]  = next[45]; next[10] = next[46]; next[11] = next[47]; // R <- B
      next[45] = next[36]; next[46] = next[37]; next[47] = next[38]; // B <- L
      next[36] = temp[0];  next[37] = temp[1];  next[38] = temp[2];  // L <- F
      break;
    }
    case 'D': {
      rotateFaceClockwise(next, 27);
      const temp = [next[24], next[25], next[26]]; // F bottom
      next[24] = next[39 + 3]; next[25] = next[40 + 3]; next[26] = next[41 + 3]; // F <- L (36+6..8 = 42..44)
      next[42] = next[51];     next[43] = next[52];     next[44] = next[53];     // L <- B
      next[51] = next[15];     next[52] = next[16];     next[53] = next[17];     // B <- R
      next[15] = temp[0];      next[16] = temp[1];      next[17] = temp[2];      // R <- F
      break;
    }
    case 'R': {
      rotateFaceClockwise(next, 9);
      const temp = [next[2], next[5], next[8]]; // U right
      next[2] = next[20]; next[5] = next[23]; next[8] = next[26]; // U <- F
      next[20] = next[29]; next[23] = next[32]; next[26] = next[35]; // F <- D
      next[29] = next[51]; next[32] = next[48]; next[35] = next[45]; // D <- B (reversed)
      next[51] = temp[0]; next[48] = temp[1]; next[45] = temp[2];   // B <- U (reversed)
      break;
    }
    case 'L': {
      rotateFaceClockwise(next, 36);
      const temp = [next[0], next[3], next[6]]; // U left
      next[0] = next[53]; next[3] = next[50]; next[6] = next[47]; // U <- B (reversed)
      next[53] = next[33]; next[50] = next[30]; next[47] = next[27]; // B <- D (reversed)
      next[33] = next[24]; next[30] = next[21]; next[27] = next[18]; // D <- F
      next[24] = temp[2]; next[21] = temp[1]; next[18] = temp[0];   // F <- U
      break;
    }
    case 'F': {
      rotateFaceClockwise(next, 18);
      const temp = [next[6], next[7], next[8]]; // U bottom
      next[6] = next[44]; next[7] = next[41]; next[8] = next[38]; // U <- L (reversed)
      next[44] = next[29]; next[41] = next[28]; next[38] = next[27]; // L <- D
      next[29] = next[11]; next[28] = next[14]; next[27] = next[17]; // D <- R (reversed)
      next[11] = temp[0]; next[14] = temp[1]; next[17] = temp[2];   // R <- U
      break;
    }
    case 'B': {
      rotateFaceClockwise(next, 45);
      const temp = [next[0], next[1], next[2]]; // U top
      next[0] = next[9]; next[1] = next[12]; next[2] = next[15]; // U <- R
      next[9] = next[35]; next[12] = next[34]; next[15] = next[33]; // R <- D (reversed)
      next[35] = next[42]; next[34] = next[39]; next[33] = next[36]; // D <- L
      next[42] = temp[2]; next[39] = temp[1]; next[36] = temp[0];   // L <- U (reversed)
      break;
    }
  }

  return next;
};

// Apply any MoveNotation (e.g. U, U', U2, R, R', R2...)
export const applyMove = (state: FaceletState, move: MoveNotation): FaceletState => {
  const base = move[0] as 'U' | 'D' | 'L' | 'R' | 'F' | 'B';
  const isPrime = move.endsWith("'");
  const isDouble = move.endsWith('2');

  if (isDouble) {
    let s = applyBaseMove(state, base);
    return applyBaseMove(s, base);
  } else if (isPrime) {
    let s = applyBaseMove(state, base);
    s = applyBaseMove(s, base);
    return applyBaseMove(s, base);
  } else {
    return applyBaseMove(state, base);
  }
};

// Apply a sequence of moves
export const applyMoves = (state: FaceletState, moves: MoveNotation[]): FaceletState => {
  return moves.reduce((acc, m) => applyMove(acc, m), cloneState(state));
};

// Generate a random valid scramble sequence (20-25 moves)
export const generateScramble = (numMoves = 22): { scrambleStr: string; moves: MoveNotation[]; finalState: FaceletState } => {
  const bases: ('U' | 'D' | 'L' | 'R' | 'F' | 'B')[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const modifiers = ['', "'", '2'];
  const moves: MoveNotation[] = [];
  
  let lastBase = '';
  let secondLastBase = '';

  for (let i = 0; i < numMoves; i++) {
    const validBases = bases.filter((b) => {
      if (b === lastBase) return false;
      // Prevent U D U redundant patterns
      if (lastBase && secondLastBase && b === secondLastBase && 
         ((b === 'U' && lastBase === 'D') || (b === 'D' && lastBase === 'U') ||
          (b === 'L' && lastBase === 'R') || (b === 'R' && lastBase === 'L') ||
          (b === 'F' && lastBase === 'B') || (b === 'B' && lastBase === 'F'))) {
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
    finalState
  };
};

// Check if state is solved
export const isStateSolved = (state: FaceletState): boolean => {
  if (state.length !== 54) return false;
  return state.every((val, idx) => val === SOLVED_FACELETS[idx]);
};
