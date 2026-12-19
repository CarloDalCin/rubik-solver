import { Face, FaceletState, MoveNotation, SolutionResult, SolutionStep } from '../types/cube';
import { getDynamicMoveDescription, SIMPLE_MOVE_INSTRUCTIONS } from './cubeConstants';
import {
  applyMove,
  applyMoves,
  cloneState,
  getCenterColors,
  isStateSolvedUpToRotation,
  normalizeFaceletsByCenters,
} from './cubeState';
import { validateCubeState } from './cubeValidator';
import { solveKociemba } from './kociembaSolver';
import { MOVE_TRANSFORMS } from './linearAlgebra';

// Collapse consecutive moves on the same face
export const optimizeMoves = (moves: MoveNotation[]): MoveNotation[] => {
  if (moves.length === 0) return [];
  const result: MoveNotation[] = [];

  for (const move of moves) {
    if (result.length === 0) {
      result.push(move);
      continue;
    }

    const last = result[result.length - 1];
    const base1 = last[0] as Face;
    const base2 = move[0] as Face;

    if (base1 === base2) {
      const val1 = last.endsWith('2') ? 2 : last.endsWith("'") ? 3 : 1;
      const val2 = move.endsWith('2') ? 2 : move.endsWith("'") ? 3 : 1;
      const total = (val1 + val2) % 4;

      result.pop();
      if (total === 1) result.push(base1);
      else if (total === 2) result.push(`${base1}2` as MoveNotation);
      else if (total === 3) result.push(`${base1}'` as MoveNotation);
    } else {
      result.push(move);
    }
  }

  return result;
};

export const solveCube = (initialState: FaceletState): SolutionResult => {
  const validation = validateCubeState(initialState);
  if (!validation.isValid) {
    return {
      isSolvable: false,
      moves: [],
      steps: [],
      errorMessage: `Impossibile risolvere: ${validation.errors.join(' ')}`,
      totalMoves: 0,
    };
  }

  if (isStateSolvedUpToRotation(initialState)) {
    return {
      isSolvable: true,
      moves: [],
      steps: [],
      totalMoves: 0,
      solveTimeMs: 0,
      phase1Length: 0,
      phase2Length: 0,
      algorithm: 'Kociemba Two-Phase',
    };
  }

  const centers = getCenterColors(initialState);
  const canonical = normalizeFaceletsByCenters(initialState);
  const kResult = solveKociemba(canonical);

  if (!kResult) {
    return {
      isSolvable: false,
      moves: [],
      steps: [],
      errorMessage: 'Tempo massimo superato nel calcolo della soluzione. Riprova.',
      totalMoves: 0,
    };
  }

  // Merge and cancel any boundary moves between Phase 1 and Phase 2
  const p1LenRaw = kResult.phase1Moves.length;
  const rawMoves = kResult.moves;
  const optimizedMoves = optimizeMoves(rawMoves);

  // Verify the solution mathematically solves the original state
  const verifiedState = applyMoves(initialState, optimizedMoves);
  if (!isStateSolvedUpToRotation(verifiedState)) {
    return {
      isSolvable: false,
      moves: [],
      steps: [],
      errorMessage: 'Verifica interna fallita: la sequenza calcolata non risolve il cubo.',
      totalMoves: 0,
    };
  }

  const boundaryCancelled = rawMoves.length - optimizedMoves.length;
  const effectiveP1Len = Math.max(0, p1LenRaw - Math.ceil(boundaryCancelled / 2));

  let stepState = cloneState(initialState);
  const steps: SolutionStep[] = optimizedMoves.map((move, idx) => {
    stepState = applyMove(stepState, move);
    const phaseIndex: 1 | 2 = idx < effectiveP1Len ? 1 : 2;
    const transform = MOVE_TRANSFORMS[move];
    return {
      stepNumber: idx + 1,
      move,
      phase: phaseIndex === 1 ? 'Fase 1: Riduzione G₁' : 'Fase 2: Risoluzione Finale',
      phaseIndex,
      description: getDynamicMoveDescription(move, centers),
      simpleInstruction: SIMPLE_MOVE_INSTRUCTIONS[move],
      axis: transform.axis,
      angleDeg: transform.angleDeg,
      stateAfter: cloneState(stepState),
    };
  });

  return {
    isSolvable: true,
    moves: optimizedMoves,
    steps,
    totalMoves: optimizedMoves.length,
    solveTimeMs: kResult.solveTimeMs,
    phase1Length: effectiveP1Len,
    phase2Length: optimizedMoves.length - effectiveP1Len,
    algorithm: 'Kociemba Two-Phase (SO(3) + G₁)',
  };
};
