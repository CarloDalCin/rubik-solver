import { signal, computed } from "nsh";
import { hapticImpact, hapticNotification, hapticSelection } from "./utils/haptics";
import type { AnimatingMove, CubeColor, Face, FaceletState, MoveNotation, SolutionResult } from "../src/types/cube";
import { SOLVED_FACELETS, FACE_OFFSETS } from "../src/utils/cubeConstants";
import { applyMove, generateScramble, isStateSolvedUpToRotation } from "../src/utils/cubeState";
import { validateCubeState } from "../src/utils/cubeValidator";
import { solveCube } from "../src/utils/cubeSolver";
import { ensureKociembaTablesAsync } from "../src/utils/kociembaSolver";
import { rotateFaceGridCW } from "../src/utils/scanOrientation";

// Centralized private reactive signals (Solid/NSH pattern: components read via getters)
const _baseFacelets = signal<FaceletState>([...SOLVED_FACELETS]);
const _selectedColor = signal<CubeColor>("W");
const _solution = signal<SolutionResult | null>(null);
const _currentStepIndex = signal<number>(0);
const _isScrambling = signal<boolean>(false);
const _isSolving = signal<boolean>(false);
const _scrambleText = signal<string>("");
const _currentScrambleMove = signal<MoveNotation | null>(null);
const _activeTabIndex = signal<number>(0); // 0=Cubo, 1=Scansiona, 2=Colori, 3=Algebra
const _paintMode3D = signal<boolean>(false);
const _animatingMove = signal<AnimatingMove | null>(null);
const _lastInspectedMove = signal<MoveNotation>("R");

let animCounter = 1;
let scrambleTimer: ReturnType<typeof setInterval> | null = null;

// Public reactive accessors
export const baseFacelets = () => _baseFacelets();
export const selectedColor = () => _selectedColor();
export const solution = () => _solution();
export const currentStepIndex = () => _currentStepIndex();
export const isScrambling = () => _isScrambling();
export const isSolving = () => _isSolving();
export const isBusy = () => _isScrambling() || _isSolving();
export const scrambleText = () => _scrambleText();
export const currentScrambleMove = () => _currentScrambleMove();
export const activeTabIndex = () => _activeTabIndex();
export const paintMode3D = () => _paintMode3D();
export const animatingMove = () => _animatingMove();
export const lastInspectedMove = () => _lastInspectedMove();

export const validation = computed(() => validateCubeState(_baseFacelets()));

export const displayedFacelets = computed<FaceletState>(() => {
  const sol = _solution();
  const idx = _currentStepIndex();
  if (sol && sol.isSolvable && sol.steps.length > 0 && idx > 0) {
    return sol.steps[idx - 1].stateAfter;
  }
  return _baseFacelets();
});

export const activeOverlayMove = computed<MoveNotation | null>(() => {
  const sol = _solution();
  const idx = _currentStepIndex();
  if (sol && sol.isSolvable && sol.steps.length > 0 && idx < sol.steps.length) {
    return sol.steps[idx].move;
  }
  return null;
});

// Lazy chunked Kociemba initialization (avoids blocking QuickJS turn budget)
export function scheduleSolverWarmup() {
  // Tables are initialized asynchronously in small chunks when the user requests a solve
}

function triggerAnimation(move: MoveNotation, durationMs = 220) {
  animCounter += 1;
  _animatingMove.set({ move, id: animCounter, durationMs });
}

// Actions
export function setActiveTab(index: number) {
  _activeTabIndex.set(index);
}

export function setSelectedColor(color: CubeColor) {
  _selectedColor.set(color);
  hapticSelection();
}

export function setPaintMode3D(paint: boolean) {
  _paintMode3D.set(paint);
  hapticSelection();
}

export function setInspectedMove(move: MoveNotation) {
  _lastInspectedMove.set(move);
  hapticSelection();
}

export function setFaceletColor(index: number, color?: CubeColor) {
  if (isBusy()) return;
  const col = color ?? _selectedColor();
  _solution.set(null);
  _currentStepIndex.set(0);
  _baseFacelets.update((prev) => {
    const next = [...prev];
    next[index] = col;
    return next;
  });
  hapticSelection();
}

export function rotateFaceInEditor(face: Face, quarterTurns: number) {
  if (isBusy()) return;
  const offset = FACE_OFFSETS[face];
  _solution.set(null);
  _currentStepIndex.set(0);
  _baseFacelets.update((prev) => {
    const next = [...prev];
    const rotated = rotateFaceGridCW(prev.slice(offset, offset + 9), quarterTurns);
    for (let i = 0; i < 9; i++) {
      next[offset + i] = rotated[i];
    }
    return next;
  });
  hapticSelection();
}

export function applySingleMove(move: MoveNotation) {
  if (isBusy()) return;
  _solution.set(null);
  _currentStepIndex.set(0);
  _currentScrambleMove.set(move);
  _lastInspectedMove.set(move);
  _baseFacelets.update((prev) => applyMove(prev, move));
  triggerAnimation(move, 200);
  hapticImpact("light");
}

export function resetCube() {
  if (scrambleTimer) {
    clearInterval(scrambleTimer);
    scrambleTimer = null;
  }
  _isScrambling.set(false);
  _isSolving.set(false);
  _scrambleText.set("");
  _currentScrambleMove.set(null);
  _solution.set(null);
  _currentStepIndex.set(0);
  _animatingMove.set(null);
  _baseFacelets.set([...SOLVED_FACELETS]);
  hapticImpact("light");
}

export function runRandomScramble(numMoves = 18) {
  if (isBusy()) return;
  const { scrambleStr, moves } = generateScramble(numMoves);
  runAnimatedSequence(moves, scrambleStr, false);
}

export function applyManualScramble(moves: MoveNotation[], scrambleStr: string, autoSolve = false) {
  runAnimatedSequence(moves, scrambleStr, autoSolve);
}

function runAnimatedSequence(moves: MoveNotation[], scrambleStr: string, autoSolve: boolean) {
  if (isBusy()) return;
  if (scrambleTimer) clearInterval(scrambleTimer);

  _scrambleText.set(scrambleStr);
  _solution.set(null);
  _currentStepIndex.set(0);
  _isScrambling.set(true);
  _activeTabIndex.set(0);

  let current = [...SOLVED_FACELETS];
  _baseFacelets.set(current);
  hapticImpact("medium");

  let idx = 0;
  scrambleTimer = setInterval(() => {
    if (idx < moves.length) {
      const move = moves[idx];
      _currentScrambleMove.set(move);
      _lastInspectedMove.set(move);
      current = applyMove(current, move);
      _baseFacelets.set(current);
      triggerAnimation(move, 125);
      idx++;
    } else {
      if (scrambleTimer) clearInterval(scrambleTimer);
      scrambleTimer = null;
      _isScrambling.set(false);
      _currentScrambleMove.set(null);
      if (autoSolve) {
        solveState(current);
      }
    }
  }, 150);
}

export function solveCurrentCube() {
  if (isBusy()) return;
  if (!validation().isValid) {
    hapticNotification("error");
    return;
  }
  solveState(_baseFacelets());
}

async function solveState(state: FaceletState) {
  _isSolving.set(true);
  try {
    if (!isStateSolvedUpToRotation(state)) {
      await ensureKociembaTablesAsync();
    }
    const result = solveCube(state);
    _solution.set(result);
    _currentStepIndex.set(0);
    _activeTabIndex.set(0);
    if (result.isSolvable) {
      hapticNotification("success");
      if (result.steps.length > 0) {
        _lastInspectedMove.set(result.steps[0].move);
      }
    } else {
      hapticNotification("error");
    }
  } catch (err) {
    _solution.set({
      isSolvable: false,
      moves: [],
      steps: [],
      totalMoves: 0,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    hapticNotification("error");
  } finally {
    _isSolving.set(false);
  }
}

export function stepTo(nextIndex: number, animate = false) {
  const sol = _solution();
  if (!sol || !sol.isSolvable) return;
  const clamped = Math.max(0, Math.min(sol.steps.length, nextIndex));
  const cur = _currentStepIndex();
  if (animate && clamped === cur + 1 && sol.steps[clamped - 1]) {
    triggerAnimation(sol.steps[clamped - 1].move, 230);
    _lastInspectedMove.set(sol.steps[clamped - 1].move);
    hapticImpact("light");
  }
  _currentStepIndex.set(clamped);
  if (clamped === sol.steps.length && sol.steps.length > 0) {
    hapticNotification("success");
  }
}

export function applyScannedCube(state: FaceletState, autoSolve = false) {
  _baseFacelets.set([...state]);
  _scrambleText.set("");
  _currentScrambleMove.set(null);
  _solution.set(null);
  _currentStepIndex.set(0);
  _activeTabIndex.set(autoSolve ? 0 : 2);
  hapticNotification("success");
  if (autoSolve) {
    solveState(state);
  }
}
