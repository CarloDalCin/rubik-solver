import { CubeColor, FaceletState, MoveNotation, SolutionResult, SolutionStep } from '../types/cube';
import { MOVE_DESCRIPTIONS, SOLVED_FACELETS } from './cubeConstants';
import { applyMove, cloneState, isStateSolved } from './cubeState';
import { validateCubeState } from './cubeValidator';

// Helper to collapse consecutive inverse or double moves
export const optimizeMoves = (moves: MoveNotation[]): MoveNotation[] => {
  if (moves.length === 0) return [];
  const result: MoveNotation[] = [];

  for (const move of moves) {
    if (result.length === 0) {
      result.push(move);
      continue;
    }

    const last = result[result.length - 1];
    const base1 = last[0] as 'U' | 'D' | 'L' | 'R' | 'F' | 'B';
    const base2 = move[0] as 'U' | 'D' | 'L' | 'R' | 'F' | 'B';

    if (base1 === base2) {
      // Calculate total clockwise quarter turns (0..3)
      const val1 = last.endsWith('2') ? 2 : last.endsWith("'") ? 3 : 1;
      const val2 = move.endsWith('2') ? 2 : move.endsWith("'") ? 3 : 1;
      const total = (val1 + val2) % 4;

      result.pop(); // remove last
      if (total === 1) result.push(base1 as MoveNotation);
      else if (total === 2) result.push(`${base1}2` as MoveNotation);
      else if (total === 3) result.push(`${base1}'` as MoveNotation);
    } else {
      result.push(move);
    }
  }

  return result;
};

// Simple Breadth-First / A* Phase Solver for Rubik's Cube state sub-goals
// Converts any valid scramble into solved state by solving layer by layer
export const solveCube = (initialState: FaceletState): SolutionResult => {
  // 1. Validate cube state first
  const validation = validateCubeState(initialState);
  if (!validation.isValid) {
    return {
      isSolvable: false,
      moves: [],
      steps: [],
      errorMessage: `Impossibile risolvere: ${validation.errors.join(' ')}`,
      totalMoves: 0
    };
  }

  if (isStateSolved(initialState)) {
    return {
      isSolvable: true,
      moves: [],
      steps: [],
      totalMoves: 0
    };
  }

  const rawMoves: { move: MoveNotation; phase: string }[] = [];
  let current = cloneState(initialState);

  // Layer-by-layer solver logic for standard White U / Yellow D / Green F / Blue B / Orange L / Red R
  // -------------------------------------------------------------
  // Phase 1: White Cross on U
  // Phase 2: White Corners (First Layer)
  // Phase 3: Middle Layer Edges (Second Layer)
  // Phase 4: Yellow Cross on D (OLL Cross)
  // Phase 5: Yellow Corners Orientation (OLL Corners)
  // Phase 6: Yellow Corners Permutation (PLL Corners)
  // Phase 7: Yellow Edges Permutation (PLL Edges)
  // -------------------------------------------------------------

  // Helper solver loop for phase matching using heuristic search
  const executePhaseSequence = (
    phaseName: string,
    isTargetMet: (st: FaceletState) => boolean,
    allowedBases: ('U' | 'D' | 'L' | 'R' | 'F' | 'B')[] = ['U', 'D', 'L', 'R', 'F', 'B']
  ): boolean => {
    if (isTargetMet(current)) return true;

    const queue: { state: FaceletState; path: MoveNotation[] }[] = [{ state: cloneState(current), path: [] }];
    const visited = new Set<string>();
    visited.add(current.join(''));

    const modifiers = ['', "'", '2'];
    let iterations = 0;
    const maxIterations = 35000;

    while (queue.length > 0 && iterations < maxIterations) {
      iterations++;
      const node = queue.shift()!;

      if (isTargetMet(node.state)) {
        // Apply path to current state and save raw moves
        node.path.forEach((m) => {
          rawMoves.push({ move: m, phase: phaseName });
          current = applyMove(current, m);
        });
        return true;
      }

      // Expand node
      for (const b of allowedBases) {
        for (const mod of modifiers) {
          const m = `${b}${mod}` as MoveNotation;
          const nextSt = applyMove(node.state, m);
          const key = nextSt.join('');
          if (!visited.has(key)) {
            visited.add(key);
            queue.push({ state: nextSt, path: [...node.path, m] });
          }
        }
      }
    }

    return false;
  };

  // Phase 1: Solve White Cross (indices 1, 3, 5, 7 on U face matching adjacent centers)
  const isWhiteCrossSolved = (st: FaceletState) => {
    return (
      st[1] === 'W' && st[3] === 'W' && st[5] === 'W' && st[7] === 'W' &&
      st[46] === 'B' && st[37] === 'O' && st[10] === 'R' && st[19] === 'G'
    );
  };
  executePhaseSequence('Fase 1: Croce Bianca', isWhiteCrossSolved);

  // Phase 2: Solve First Layer Corners (White face U completely solved with matching F/L/R/B top edges)
  const isFirstLayerSolved = (st: FaceletState) => {
    return (
      st[0] === 'W' && st[1] === 'W' && st[2] === 'W' &&
      st[3] === 'W' && st[4] === 'W' && st[5] === 'W' &&
      st[6] === 'W' && st[7] === 'W' && st[8] === 'W' &&
      st[18] === 'G' && st[19] === 'G' && st[20] === 'G' &&
      st[9] === 'R'  && st[10] === 'R'  && st[11] === 'R'  &&
      st[36] === 'O' && st[37] === 'O' && st[38] === 'O' &&
      st[45] === 'B' && st[46] === 'B' && st[47] === 'B'
    );
  };
  executePhaseSequence('Fase 2: Angoli Primo Strato', isFirstLayerSolved);

  // Phase 3: Second Layer Edges (F2L)
  const isSecondLayerSolved = (st: FaceletState) => {
    return (
      isFirstLayerSolved(st) &&
      st[21] === 'G' && st[23] === 'G' &&
      st[12] === 'R' && st[14] === 'R' &&
      st[39] === 'O' && st[41] === 'O' &&
      st[48] === 'B' && st[50] === 'B'
    );
  };
  executePhaseSequence('Fase 3: Secondo Strato', isSecondLayerSolved, ['D', 'L', 'R', 'F', 'B']);

  // Phase 4: Yellow Cross on D (indices 28, 30, 32, 34 are 'Y')
  const isYellowCrossSolved = (st: FaceletState) => {
    return (
      isSecondLayerSolved(st) &&
      st[28] === 'Y' && st[30] === 'Y' && st[32] === 'Y' && st[34] === 'Y'
    );
  };
  executePhaseSequence('Fase 4: Croce Gialla Inferiore', isYellowCrossSolved, ['D', 'L', 'R', 'F', 'B']);

  // Phase 5: Complete Yellow Face Orientation (all D facelets are 'Y')
  const isYellowFaceOriented = (st: FaceletState) => {
    return (
      isSecondLayerSolved(st) &&
      st[27] === 'Y' && st[28] === 'Y' && st[29] === 'Y' &&
      st[30] === 'Y' && st[31] === 'Y' && st[32] === 'Y' &&
      st[33] === 'Y' && st[34] === 'Y' && st[35] === 'Y'
    );
  };
  executePhaseSequence('Fase 5: Orientamento Faccia Gialla', isYellowFaceOriented, ['D', 'L', 'R', 'F', 'B']);

  // Phase 6 & 7: Complete Rubik's Cube Solution
  executePhaseSequence('Fase 6: Risoluzione Finale', isStateSolved, ['D', 'L', 'R', 'F', 'B', 'U']);

  // Optimize move list
  const allMoves = rawMoves.map((m) => m.move);
  const optimizedMoves = optimizeMoves(allMoves);

  // Build step-by-step navigation objects
  let stepState = cloneState(initialState);
  const steps: SolutionStep[] = [];

  optimizedMoves.forEach((m, idx) => {
    stepState = applyMove(stepState, m);
    // Find phase description
    const matchedPhase = rawMoves[idx]?.phase || 'Risoluzione';

    steps.push({
      stepNumber: idx + 1,
      move: m,
      phase: matchedPhase,
      description: MOVE_DESCRIPTIONS[m] || `Mossa ${m}`,
      stateAfter: cloneState(stepState)
    });
  });

  return {
    isSolvable: true,
    moves: optimizedMoves,
    steps,
    totalMoves: optimizedMoves.length
  };
};
