import { CubeColor, MoveNotation } from '../src/types/cube';
import { SOLVED_FACELETS } from '../src/utils/cubeConstants';
import {
  applyMove,
  applyMoves,
  generateScramble,
  invertMove,
  isStateSolved,
  isStateSolvedUpToRotation,
} from '../src/utils/cubeState';
import { solveCube } from '../src/utils/cubeSolver';
import { validateCubeState } from '../src/utils/cubeValidator';
import { initKociembaTables } from '../src/utils/kociembaSolver';
import { ALL_MOVES, MOVE_TRANSFORMS, VALID_CUBE_ROTATIONS_SO3 } from '../src/utils/linearAlgebra';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

console.log('=== 1. Linear Algebra SO(3) & Permutation Matrix Axioms ===');
assert(VALID_CUBE_ROTATIONS_SO3.length === 24, `Expected 24 SO(3) cube rotations, got ${VALID_CUBE_ROTATIONS_SO3.length}`);
for (const m of ALL_MOVES) {
  const t = MOVE_TRANSFORMS[m];
  assert(t.isOrthogonal, `Move ${m} rotation matrix is not orthogonal`);
  assert(t.determinant === 1, `Move ${m} determinant is ${t.determinant}, expected +1`);
  assert(new Set(t.permutation).size === 54, `Move ${m} permutation is not a bijection on 54 facelets`);

  // m then inv(m) === identity
  const roundTrip = applyMove(applyMove(SOLVED_FACELETS, m), invertMove(m));
  assert(isStateSolved(roundTrip), `Move ${m} * inv(${m}) !== identity`);

  // m^4 === identity
  const four = applyMoves(SOLVED_FACELETS, [m, m, m, m]);
  assert(isStateSolved(four), `Move ${m}^4 !== identity`);
}
console.log('PASS: All 18 moves satisfy SO(3) orthogonality, det=+1, bijection, inverse, and order | 4.');

console.log('\n=== 2. Validator Invariants ===');
assert(validateCubeState(SOLVED_FACELETS).isValid, 'Solved state must be valid');

for (let i = 0; i < 30; i++) {
  const { finalState } = generateScramble(25);
  const v = validateCubeState(finalState);
  assert(v.isValid, `Random scramble #${i} failed validation: ${v.errors.join(' | ')}`);
}

// Single corner twist (swap 8,9,20 cyclically) -> must fail
const twisted = [...SOLVED_FACELETS];
[twisted[8], twisted[9], twisted[20]] = [twisted[9], twisted[20], twisted[8]];
assert(!validateCubeState(twisted).isValid, 'Single twisted corner must be invalid');

// Single flipped edge (swap UF indices 7 and 19) -> must fail
const flipped = [...SOLVED_FACELETS];
[flipped[7], flipped[19]] = [flipped[19], flipped[7]];
assert(!validateCubeState(flipped).isValid, 'Single flipped edge must be invalid');

// 2-edge swap parity violation (swap UF and UR) -> must fail
const swapped = [...SOLVED_FACELETS];
[swapped[7], swapped[5]] = [swapped[5], swapped[7]];
[swapped[19], swapped[10]] = [swapped[10], swapped[19]];
assert(!validateCubeState(swapped).isValid, '2-edge swap parity violation must be invalid');

// Wrong color count -> must fail
const badCount = [...SOLVED_FACELETS];
badCount[0] = 'R';
assert(!validateCubeState(badCount).isValid, 'Wrong color count must be invalid');

// Valid rotated center scheme (swap U/D? No, apply 90° whole-cube y rotation: F->L, R->F, B->R, L->B)
const colorMap: Record<CubeColor, CubeColor> = { W: 'W', Y: 'Y', G: 'O', R: 'G', B: 'R', O: 'B' };
const rotatedSolved = SOLVED_FACELETS.map((c) => colorMap[c]);
const rotVal = validateCubeState(rotatedSolved);
assert(rotVal.isValid, `Valid SO(3) rotated cube must validate: ${rotVal.errors.join(' | ')}`);
assert(rotVal.warnings.length > 0, 'Non-standard rotated centers should emit an informative warning');

// Invalid mirrored centers (swap R and L centers only) -> must fail
const mirrored = [...SOLVED_FACELETS];
mirrored[13] = 'O';
mirrored[40] = 'R';
assert(!validateCubeState(mirrored).isValid, 'Mirrored center colors must be invalid');

console.log('PASS: Validator passed all positive and negative invariant tests.');

console.log('\n=== 3. Kociemba Two-Phase Solver Initialization & Stress Test ===');
const t0 = performance.now();
initKociembaTables();
const initMs = Math.round(performance.now() - t0);
console.log(`Table initialization time: ${initMs} ms`);

const testCases: { name: string; moves: MoveNotation[]; rotateCenters?: boolean }[] = [
  { name: 'Already solved', moves: [] },
  { name: '1-move U', moves: ['U'] },
  { name: "1-move R'", moves: ["R'"] },
  { name: '1-move F2', moves: ['F2'] },
  {
    name: 'Checkerboard',
    moves: ['U2', 'D2', 'F2', 'B2', 'L2', 'R2'],
  },
  {
    name: 'Superflip',
    moves: [
      'U', "R2", 'F', 'B', 'R', "B2", 'R', 'U2', 'L', 'B2', 'R', "U'", "D'", 'R2', 'F', "R'", 'L', 'B2', 'U2', 'F2',
    ],
  },
  {
    name: 'Cube-in-a-Cube',
    moves: ['F', 'L', 'F', "U'", 'R', 'U', 'F2', 'L2', "U'", "L'", 'B', "D'", "B'", 'L2', 'U'],
  },
  {
    name: 'Rotated-center scramble',
    moves: ['R', 'U2', "F'", 'D', 'L2', 'B', "R'", 'U', 'F', "D2"],
    rotateCenters: true,
  },
];

for (const tc of testCases) {
  let state = applyMoves(SOLVED_FACELETS, tc.moves);
  if (tc.rotateCenters) {
    state = state.map((c) => colorMap[c]);
  }
  const res = solveCube(state);
  assert(res.isSolvable, `Case "${tc.name}" failed: ${res.errorMessage}`);
  const final = applyMoves(state, res.moves);
  assert(isStateSolvedUpToRotation(final), `Case "${tc.name}" solution did not solve cube!`);
  console.log(`  ✓ ${tc.name}: ${res.totalMoves} moves (${res.solveTimeMs} ms) -> ${res.moves.join(' ')}`);
}

// 50 random 25-move scrambles
let totalMovesSum = 0;
let maxMoves = 0;
let maxTimeMs = 0;

for (let i = 0; i < 50; i++) {
  const { finalState } = generateScramble(25);
  const res = solveCube(finalState);
  assert(res.isSolvable, `Random #${i} failed: ${res.errorMessage}`);
  const verified = applyMoves(finalState, res.moves);
  assert(isStateSolvedUpToRotation(verified), `Random #${i} did not reach solved state!`);
  totalMovesSum += res.totalMoves;
  if (res.totalMoves > maxMoves) maxMoves = res.totalMoves;
  if ((res.solveTimeMs ?? 0) > maxTimeMs) maxTimeMs = res.solveTimeMs ?? 0;
}

const avgMoves = (totalMovesSum / 50).toFixed(2);
console.log(`\nPASS: 50/50 random 25-move scrambles solved & verified!`);
console.log(`  Average moves: ${avgMoves} | Max moves: ${maxMoves} | Max solve time: ${maxTimeMs} ms`);

console.log('\n=== 4. Scan Orientation & Auto-Rotation Fixer ===');
import { autoOrientScannedFaces, rotateFaceGridCW, SCAN_STEPS } from '../src/utils/scanOrientation';

assert(SCAN_STEPS.length === 6, 'Expected 6 guided scan steps');
// Rotating a 3x3 grid 4 times CW must return the original grid
const sampleGrid = [0, 1, 2, 3, 4, 5, 6, 7, 8];
assert(
  JSON.stringify(rotateFaceGridCW(sampleGrid, 4)) === JSON.stringify(sampleGrid),
  '4x CW face rotation must be identity'
);
assert(
  JSON.stringify(rotateFaceGridCW(rotateFaceGridCW(sampleGrid, 1), -1)) === JSON.stringify(sampleGrid),
  'CW followed by CCW face rotation must be identity'
);

// Scramble a cube, then deliberately mis-orient 2 scanned faces (R by +90°, U by +180°)
const testScramble = applyMoves(SOLVED_FACELETS, ['R', 'U', "F'", 'D2', 'L', "B'", 'R2', 'U']);
const misoriented = [...testScramble];
// Rotate R (offset 9) by 90° CW
const rRot = rotateFaceGridCW(misoriented.slice(9, 18), 1);
for (let i = 0; i < 9; i++) misoriented[9 + i] = rRot[i];
// Rotate U (offset 0) by 180°
const uRot = rotateFaceGridCW(misoriented.slice(0, 9), 2);
for (let i = 0; i < 9; i++) misoriented[i] = uRot[i];

assert(!validateCubeState(misoriented).isValid, 'Misoriented cube should initially fail validation');
const fixed = autoOrientScannedFaces(misoriented);
assert(fixed.foundValid && fixed.fixed, 'autoOrientScannedFaces must find a valid orientation');
assert(validateCubeState(fixed.state).isValid, 'Fixed state must pass validator');
const solvedAfterFix = solveCube(fixed.state);
assert(solvedAfterFix.isSolvable, 'Fixed state must be solvable by Kociemba');
assert(isStateSolvedUpToRotation(applyMoves(fixed.state, solvedAfterFix.moves)), 'Solution must solve auto-oriented cube');
console.log(
  `PASS: autoOrientScannedFaces repaired 2 misoriented faces (rotated ${fixed.rotatedFacesCount} faces) and Kociemba solved it in ${solvedAfterFix.totalMoves} moves!`
);
