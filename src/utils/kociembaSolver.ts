import { Face, FaceletState, MoveNotation } from '../types/cube';
import { SOLVED_FACELETS } from './cubeConstants';
import { applyBaseMove } from './cubeState';
import { CubieState, extractCubieState } from './cubeValidator';

/**
 * Pure TypeScript Kociemba Two-Phase Rubik's Cube Solver.
 * Zero external dependencies. Derives its base move group directly from
 * linearAlgebra.ts via extractCubieState(applyBaseMove(SOLVED_FACELETS, face))
 * to guarantee 100% isomorphism with the 3D/permutation engine.
 */

const AXIS_FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
// All 18 moves ordered by axis (0..5) and power (0=90° CW, 1=180°, 2=90° CCW)
const MOVE_NAMES: readonly MoveNotation[] = [
  'U', 'U2', "U'",
  'R', 'R2', "R'",
  'F', 'F2', "F'",
  'D', 'D2', "D'",
  'L', 'L2', "L'",
  'B', 'B2', "B'",
];

// Phase 2 (G1 subgroup) allows only U, U2, U', R2, F2, D, D2, D', L2, B2
const P2_MOVES: readonly number[] = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2_MOVE_SET = new Set<number>(P2_MOVES);
const P2_AXES = new Int8Array(P2_MOVES.map((m) => Math.floor(m / 3)));

// Coordinates dimensions
const N_TWIST = 2187; // 3^7
const N_FLIP = 2048;  // 2^11
const N_SLICE = 495;  // C(12, 4)
const N_CP = 40320;   // 8!
const N_UDEP = 40320; // 8!
const N_SP = 24;      // 4!

// Precomputed binomial coefficients C(n, k)
const BINOM: number[][] = Array.from({ length: 13 }, (_, n) =>
  Array.from({ length: 5 }, (_, k) => {
    if (k === 0) return 1;
    if (k > n) return 0;
    let res = 1;
    for (let i = 1; i <= k; i++) {
      res = (res * (n - i + 1)) / i;
    }
    return Math.round(res);
  })
);

const createSolvedCubie = (): CubieState => ({
  cp: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]),
  co: new Uint8Array(8),
  ep: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
  eo: new Uint8Array(12),
});

const multiplyCubie = (a: CubieState, b: CubieState): CubieState => {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);

  for (let i = 0; i < 8; i++) {
    const src = b.cp[i];
    cp[i] = a.cp[src];
    co[i] = (a.co[src] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const src = b.ep[i];
    ep[i] = a.ep[src];
    eo[i] = (a.eo[src] + b.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
};

// --- Phase 1 coordinate encoders/decoders ---
const getTwist = (c: CubieState): number => {
  let ret = 0;
  for (let i = 0; i < 7; i++) ret = ret * 3 + c.co[i];
  return ret;
};

const setTwist = (c: CubieState, twist: number): void => {
  let parity = 0;
  let t = twist;
  for (let i = 6; i >= 0; i--) {
    const v = t % 3;
    c.co[i] = v;
    parity += v;
    t = (t - v) / 3;
  }
  c.co[7] = (3 - (parity % 3)) % 3;
};

const getFlip = (c: CubieState): number => {
  let ret = 0;
  for (let i = 0; i < 11; i++) ret = ret * 2 + c.eo[i];
  return ret;
};

const setFlip = (c: CubieState, flip: number): void => {
  let parity = 0;
  let f = flip;
  for (let i = 10; i >= 0; i--) {
    const v = f & 1;
    c.eo[i] = v;
    parity ^= v;
    f >>= 1;
  }
  c.eo[11] = parity;
};

// Slice coordinate: 0 when E-slice edges {8,9,10,11} occupy slots {8,9,10,11}.
const getSlice = (c: CubieState): number => {
  let idx = 0;
  let k = 1;
  for (let j = 0; j < 12; j++) {
    if (c.ep[j] >= 8) {
      idx += BINOM[j][k];
      k++;
    }
  }
  return N_SLICE - 1 - idx;
};

// Reusable scratch buffers to avoid heap allocations during table generation (critical for QuickJS)
const scratchPerm = new Uint8Array(8);
const scratchOut = new Uint8Array(8);
const scratchUsed = new Uint8Array(8);
const scratchDigits = new Int32Array(8);
const scratchCo = new Uint8Array(8);
const scratchEo = new Uint8Array(12);
const scratchEp = new Uint8Array(12);
const scratchEpOut = new Uint8Array(12);
const scratchCoOut = new Uint8Array(8);
const scratchEoOut = new Uint8Array(12);
const scratchSliceSlot = new Uint8Array(12);

const setSlice = (c: CubieState, slice: number): void => {
  setSliceEp(c.ep, slice);
};

const setSliceEp = (ep: Uint8Array, slice: number): void => {
  let target = N_SLICE - 1 - slice;
  let k = 4;
  let sliceEdge = 8;
  let otherEdge = 0;
  scratchSliceSlot.fill(0);

  for (let j = 11; j >= 0 && k > 0; j--) {
    const b = BINOM[j][k];
    if (target >= b) {
      target -= b;
      scratchSliceSlot[j] = 1;
      k--;
    }
  }

  for (let j = 0; j < 12; j++) {
    ep[j] = scratchSliceSlot[j] ? sliceEdge++ : otherEdge++;
  }
};

const getSliceEp = (ep: ArrayLike<number>): number => {
  let idx = 0;
  let k = 1;
  for (let j = 0; j < 12; j++) {
    if (ep[j] >= 8) {
      idx += BINOM[j][k];
      k++;
    }
  }
  return N_SLICE - 1 - idx;
};

const setTwistCo = (co: Uint8Array, twist: number): void => {
  let parity = 0;
  let t = twist;
  for (let i = 6; i >= 0; i--) {
    const v = t % 3;
    co[i] = v;
    parity += v;
    t = (t - v) / 3;
  }
  co[7] = (3 - (parity % 3)) % 3;
};

const getTwistCo = (co: ArrayLike<number>): number => {
  let ret = 0;
  for (let i = 0; i < 7; i++) ret = ret * 3 + co[i];
  return ret;
};

const setFlipEo = (eo: Uint8Array, flip: number): void => {
  let parity = 0;
  let f = flip;
  for (let i = 10; i >= 0; i--) {
    const v = f & 1;
    eo[i] = v;
    parity ^= v;
    f >>= 1;
  }
  eo[11] = parity;
};

const getFlipEo = (eo: ArrayLike<number>): number => {
  let ret = 0;
  for (let i = 0; i < 11; i++) ret = ret * 2 + eo[i];
  return ret;
};

// --- Lehmer code permutation encoders/decoders ---
const encodePerm = (arr: ArrayLike<number>, start: number, len: number, offset: number): number => {
  let idx = 0;
  for (let i = len - 1; i >= 1; i--) {
    let s = 0;
    const vi = arr[start + i] - offset;
    for (let j = i - 1; j >= 0; j--) {
      if (arr[start + j] - offset > vi) s++;
    }
    idx = (idx + s) * i;
  }
  return idx;
};

const decodePerm = (arr: Uint8Array, start: number, len: number, offset: number, idx: number): void => {
  // Convert idx to factoradic digits for right-to-left Lehmer code (matches encodePerm)
  for (let i = 0; i < len; i++) {
    scratchUsed[i] = 0;
    scratchDigits[i] = 0;
  }
  let x = idx;
  for (let i = 1; i < len; i++) {
    scratchDigits[i] = x % (i + 1);
    x = Math.floor(x / (i + 1));
  }

  for (let i = len - 1; i >= 0; i--) {
    let count = scratchDigits[i];
    for (let v = len - 1; v >= 0; v--) {
      if (!scratchUsed[v]) {
        if (count === 0) {
          arr[start + i] = offset + v;
          scratchUsed[v] = 1;
          break;
        }
        count--;
      }
    }
  }
};

const getCP = (c: CubieState): number => encodePerm(c.cp, 0, 8, 0);
const setCP = (c: CubieState, idx: number): void => decodePerm(c.cp, 0, 8, 0, idx);

const getUDEP = (c: CubieState): number => encodePerm(c.ep, 0, 8, 0);
const setUDEP = (c: CubieState, idx: number): void => decodePerm(c.ep, 0, 8, 0, idx);

const getSP = (c: CubieState): number => encodePerm(c.ep, 8, 4, 8);
const setSP = (c: CubieState, idx: number): void => decodePerm(c.ep, 8, 4, 8, idx);

// --- Cached Move & Pruning Tables ---
let moveCubies: CubieState[] | null = null;
let twistMove: Uint16Array | null = null;
let flipMove: Uint16Array | null = null;
let sliceMove: Uint16Array | null = null;
let cpMove: Uint16Array | null = null;
let udepMove: Uint16Array | null = null;
let spMove: Uint8Array | null = null;

let sliceTwistPrun: Uint8Array | null = null;
let sliceFlipPrun: Uint8Array | null = null;
let spCpPrun: Uint8Array | null = null;
let spUdepPrun: Uint8Array | null = null;

let tablesReady = false;

export const isKociembaReady = (): boolean => tablesReady;

const buildPrunTable = (
  sizeA: number,
  sizeB: number,
  moveA: ArrayLike<number>,
  moveB: ArrayLike<number>,
  numMoves: number
): Uint8Array => {
  const total = sizeA * sizeB;
  const table = new Uint8Array(total);
  table.fill(0xff);
  const queueA = new Uint16Array(total);
  const queueB = new Uint16Array(total);

  table[0] = 0;
  let head = 0;
  let tail = 0;
  queueA[tail] = 0;
  queueB[tail] = 0;
  tail++;

  while (head < tail) {
    const a = queueA[head];
    const b = queueB[head];
    head++;
    const dist = table[b * sizeA + a] + 1;
    const baseA = a * numMoves;
    const baseB = b * numMoves;

    for (let m = 0; m < numMoves; m++) {
      const nextA = moveA[baseA + m];
      const nextB = moveB[baseB + m];
      const nextState = nextB * sizeA + nextA;
      if (table[nextState] === 0xff) {
        table[nextState] = dist;
        queueA[tail] = nextA;
        queueB[tail] = nextB;
        tail++;
      }
    }
  }

  return table;
};

const buildPrunTableAsync = async (
  sizeA: number,
  sizeB: number,
  moveA: ArrayLike<number>,
  moveB: ArrayLike<number>,
  numMoves: number,
  yieldEvery = 16384
): Promise<Uint8Array> => {
  const total = sizeA * sizeB;
  const table = new Uint8Array(total);
  table.fill(0xff);
  const queueA = new Uint16Array(total);
  const queueB = new Uint16Array(total);

  table[0] = 0;
  let head = 0;
  let tail = 0;
  queueA[tail] = 0;
  queueB[tail] = 0;
  tail++;

  let ops = 0;
  while (head < tail) {
    const a = queueA[head];
    const b = queueB[head];
    head++;
    const dist = table[b * sizeA + a] + 1;
    const baseA = a * numMoves;
    const baseB = b * numMoves;

    for (let m = 0; m < numMoves; m++) {
      const nextA = moveA[baseA + m];
      const nextB = moveB[baseB + m];
      const nextState = nextB * sizeA + nextA;
      if (table[nextState] === 0xff) {
        table[nextState] = dist;
        queueA[tail] = nextA;
        queueB[tail] = nextB;
        tail++;
      }
    }

    if (++ops >= yieldEvery) {
      ops = 0;
      await yieldToHost();
    }
  }

  return table;
};

export const initKociembaTables = (): void => {
  if (tablesReady) return;

  // 1. Build 18 Cubie move definitions directly from linearAlgebra.ts
  moveCubies = new Array<CubieState>(18);
  for (let axis = 0; axis < 6; axis++) {
    const baseFacelets = applyBaseMove(SOLVED_FACELETS, AXIS_FACES[axis]);
    const baseCubie = extractCubieState(baseFacelets);
    if (!baseCubie) {
      throw new Error(`Failed to extract base cubie move for face ${AXIS_FACES[axis]}`);
    }
    const sq = multiplyCubie(baseCubie, baseCubie);
    const inv = multiplyCubie(sq, baseCubie);
    moveCubies[axis * 3 + 0] = baseCubie;
    moveCubies[axis * 3 + 1] = sq;
    moveCubies[axis * 3 + 2] = inv;
  }

  // 2. Phase 1 move tables
  twistMove = new Uint16Array(N_TWIST * 18);
  flipMove = new Uint16Array(N_FLIP * 18);
  sliceMove = new Uint16Array(N_SLICE * 18);

  const tmp = createSolvedCubie();

  for (let i = 0; i < N_TWIST; i++) {
    setTwist(tmp, i);
    for (let m = 0; m < 18; m++) {
      twistMove[i * 18 + m] = getTwist(multiplyCubie(tmp, moveCubies[m]));
    }
  }

  for (let i = 0; i < N_FLIP; i++) {
    setFlip(tmp, i);
    for (let m = 0; m < 18; m++) {
      flipMove[i * 18 + m] = getFlip(multiplyCubie(tmp, moveCubies[m]));
    }
  }

  for (let i = 0; i < N_SLICE; i++) {
    setSlice(tmp, i);
    for (let m = 0; m < 18; m++) {
      sliceMove[i * 18 + m] = getSlice(multiplyCubie(tmp, moveCubies[m]));
    }
  }

  // 3. Phase 2 move tables
  cpMove = new Uint16Array(N_CP * 10);
  udepMove = new Uint16Array(N_UDEP * 10);
  spMove = new Uint8Array(N_SP * 10);

  for (let i = 0; i < N_CP; i++) {
    setCP(tmp, i);
    for (let mi = 0; mi < 10; mi++) {
      cpMove[i * 10 + mi] = getCP(multiplyCubie(tmp, moveCubies[P2_MOVES[mi]]));
    }
  }

  for (let i = 0; i < N_UDEP; i++) {
    setUDEP(tmp, i);
    for (let mi = 0; mi < 10; mi++) {
      udepMove[i * 10 + mi] = getUDEP(multiplyCubie(tmp, moveCubies[P2_MOVES[mi]]));
    }
  }

  for (let i = 0; i < N_SP; i++) {
    setSP(tmp, i);
    for (let mi = 0; mi < 10; mi++) {
      spMove[i * 10 + mi] = getSP(multiplyCubie(tmp, moveCubies[P2_MOVES[mi]]));
    }
  }

  // 4. Pruning tables using dual Uint16Array BFS
  sliceTwistPrun = buildPrunTable(N_SLICE, N_TWIST, sliceMove, twistMove, 18);
  sliceFlipPrun = buildPrunTable(N_SLICE, N_FLIP, sliceMove, flipMove, 18);
  spCpPrun = buildPrunTable(N_SP, N_CP, spMove, cpMove, 10);
  spUdepPrun = buildPrunTable(N_SP, N_UDEP, spMove, udepMove, 10);

  tablesReady = true;
};

let asyncInitPromise: Promise<void> | null = null;
const yieldToHost = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Chunked non-blocking table initializer for QuickJS (Native Shell mobile/desktop)
 * and smooth browser UI responsiveness. Yields between chunks so no single JS call
 * blocks the event loop or hits a runtime execution budget.
 */
export const ensureKociembaTablesAsync = (): Promise<void> => {
  if (tablesReady) return Promise.resolve();
  if (asyncInitPromise) return asyncInitPromise;

  asyncInitPromise = (async () => {
    try {
      // 1. Base cubies
      const mc = new Array<CubieState>(18);
      for (let axis = 0; axis < 6; axis++) {
        const baseFacelets = applyBaseMove(SOLVED_FACELETS, AXIS_FACES[axis]);
        const baseCubie = extractCubieState(baseFacelets);
        if (!baseCubie) throw new Error(`Failed to extract base cubie move for face ${AXIS_FACES[axis]}`);
        const sq = multiplyCubie(baseCubie, baseCubie);
        const inv = multiplyCubie(sq, baseCubie);
        mc[axis * 3 + 0] = baseCubie;
        mc[axis * 3 + 1] = sq;
        mc[axis * 3 + 2] = inv;
      }
      moveCubies = mc;

      const twM = new Uint16Array(N_TWIST * 18);
      const flM = new Uint16Array(N_FLIP * 18);
      const slM = new Uint16Array(N_SLICE * 18);

      // Zero-allocation Phase 1 move tables
      for (let i = 0; i < N_TWIST; i++) {
        setTwistCo(scratchCo, i);
        const row = i * 18;
        for (let m = 0; m < 18; m++) {
          const mv = mc[m];
          const mcp = mv.cp;
          const mco = mv.co;
          for (let j = 0; j < 8; j++) {
            scratchCoOut[j] = (scratchCo[mcp[j]] + mco[j]) % 3;
          }
          twM[row + m] = getTwistCo(scratchCoOut);
        }
        if ((i & 511) === 511) await yieldToHost();
      }
      await yieldToHost();

      for (let i = 0; i < N_FLIP; i++) {
        setFlipEo(scratchEo, i);
        const row = i * 18;
        for (let m = 0; m < 18; m++) {
          const mv = mc[m];
          const mep = mv.ep;
          const meo = mv.eo;
          for (let j = 0; j < 12; j++) {
            scratchEoOut[j] = scratchEo[mep[j]] ^ meo[j];
          }
          flM[row + m] = getFlipEo(scratchEoOut);
        }
        if ((i & 511) === 511) await yieldToHost();
      }
      await yieldToHost();

      for (let i = 0; i < N_SLICE; i++) {
        setSliceEp(scratchEp, i);
        const row = i * 18;
        for (let m = 0; m < 18; m++) {
          const mep = mc[m].ep;
          for (let j = 0; j < 12; j++) {
            scratchEpOut[j] = scratchEp[mep[j]];
          }
          slM[row + m] = getSliceEp(scratchEpOut);
        }
      }
      twistMove = twM;
      flipMove = flM;
      sliceMove = slM;
      await yieldToHost();

      // 2. Zero-allocation Phase 2 move tables in small chunks
      const p2Cubies = P2_MOVES.map((m) => mc[m]);

      const cpM = new Uint16Array(N_CP * 10);
      for (let start = 0; start < N_CP; start += 1024) {
        const end = Math.min(N_CP, start + 1024);
        for (let i = start; i < end; i++) {
          decodePerm(scratchPerm, 0, 8, 0, i);
          const row = i * 10;
          for (let mi = 0; mi < 10; mi++) {
            const mcp = p2Cubies[mi].cp;
            for (let j = 0; j < 8; j++) scratchOut[j] = scratchPerm[mcp[j]];
            cpM[row + mi] = encodePerm(scratchOut, 0, 8, 0);
          }
        }
        await yieldToHost();
      }
      cpMove = cpM;

      const udM = new Uint16Array(N_UDEP * 10);
      for (let start = 0; start < N_UDEP; start += 1024) {
        const end = Math.min(N_UDEP, start + 1024);
        for (let i = start; i < end; i++) {
          decodePerm(scratchPerm, 0, 8, 0, i);
          const row = i * 10;
          for (let mi = 0; mi < 10; mi++) {
            const mep = p2Cubies[mi].ep;
            for (let j = 0; j < 8; j++) scratchOut[j] = scratchPerm[mep[j]];
            udM[row + mi] = encodePerm(scratchOut, 0, 8, 0);
          }
        }
        await yieldToHost();
      }
      udepMove = udM;

      const spM = new Uint8Array(N_SP * 10);
      for (let i = 0; i < N_SP; i++) {
        decodePerm(scratchPerm, 0, 4, 8, i);
        const row = i * 10;
        for (let mi = 0; mi < 10; mi++) {
          const mep = p2Cubies[mi].ep;
          for (let j = 0; j < 4; j++) scratchOut[j] = scratchPerm[mep[8 + j] - 8];
          spM[row + mi] = encodePerm(scratchOut, 0, 4, 8);
        }
      }
      spMove = spM;
      await yieldToHost();

      // 3. Pruning tables (chunked BFS so every QuickJS turn stays well under budget)
      sliceTwistPrun = await buildPrunTableAsync(N_SLICE, N_TWIST, slM, twM, 18, 16384);
      await yieldToHost();
      sliceFlipPrun = await buildPrunTableAsync(N_SLICE, N_FLIP, slM, flM, 18, 16384);
      await yieldToHost();
      spCpPrun = await buildPrunTableAsync(N_SP, N_CP, spM, cpM, 10, 16384);
      await yieldToHost();
      spUdepPrun = await buildPrunTableAsync(N_SP, N_UDEP, spM, udM, 10, 16384);

      tablesReady = true;
    } catch (err) {
      asyncInitPromise = null;
      throw err;
    }
  })();

  return asyncInitPromise;
};

// Avoid consecutive moves on the same axis and canonicalize opposite-face pairs (U before D, R before L, F before B)
const isDisallowedNextAxis = (axis: number, lastAxis: number): boolean => {
  if (lastAxis === -1) return false;
  if (axis === lastAxis) return true;
  if (axis - lastAxis === 3) return false; // allow D after U? Wait: forbid U after D (lastAxis - axis === 3)
  if (lastAxis - axis === 3) return true;
  return false;
};

export interface KociembaSolution {
  moves: MoveNotation[];
  phase1Moves: MoveNotation[];
  phase2Moves: MoveNotation[];
  solveTimeMs: number;
}

export const solveKociemba = (
  canonicalFacelets: FaceletState,
  targetMoves = 22,
  softTimeMs = 120,
  hardTimeMs = 1500
): KociembaSolution | null => {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  if (!tablesReady) initKociembaTables();
  const _mc = moveCubies!;
  const _twM = twistMove!;
  const _flM = flipMove!;
  const _slM = sliceMove!;
  const _cpM = cpMove!;
  const _udM = udepMove!;
  const _spM = spMove!;
  const _stP = sliceTwistPrun!;
  const _sfP = sliceFlipPrun!;
  const _scP = spCpPrun!;
  const _suP = spUdepPrun!;

  const startCubie = extractCubieState(canonicalFacelets);
  if (!startCubie) return null;

  const initTwist = getTwist(startCubie);
  const initFlip = getFlip(startCubie);
  const initSlice = getSlice(startCubie);

  // Already solved check
  if (
    initTwist === 0 &&
    initFlip === 0 &&
    initSlice === 0 &&
    getCP(startCubie) === 0 &&
    getUDEP(startCubie) === 0 &&
    getSP(startCubie) === 0
  ) {
    return {
      moves: [],
      phase1Moves: [],
      phase2Moves: [],
      solveTimeMs: now() - startTime,
    };
  }

  let bestP1: number[] = [];
  let bestP2: number[] = [];
  let bestLen = 100;
  let timedOut = false;
  let p1Nodes = 0;

  const p1Path = new Int8Array(32);
  const p2Path = new Int8Array(32);

  const searchP2 = (
    cp: number,
    udep: number,
    sp: number,
    depth: number,
    maxDepth: number,
    lastAxis: number
  ): boolean => {
    const h1 = _scP[cp * N_SP + sp];
    const h2 = _suP[udep * N_SP + sp];
    const h = h1 > h2 ? h1 : h2;
    if (h > maxDepth - depth) return false;

    if (depth === maxDepth) {
      return cp === 0 && udep === 0 && sp === 0;
    }

    const cpBase = cp * 10;
    const udBase = udep * 10;
    const spBase = sp * 10;

    for (let mi = 0; mi < 10; mi++) {
      const axis = P2_AXES[mi];
      if (isDisallowedNextAxis(axis, lastAxis)) continue;

      p2Path[depth] = P2_MOVES[mi];
      if (
        searchP2(
          _cpM[cpBase + mi],
          _udM[udBase + mi],
          _spM[spBase + mi],
          depth + 1,
          maxDepth,
          axis
        )
      ) {
        return true;
      }
    }
    return false;
  };

  const tryPhase2FromPhase1 = (d1: number, lastAxisP1: number): boolean => {
    const maxP2 = Math.min(bestLen - 1 - d1, 18);
    if (maxP2 < 0) return false;

    let c = startCubie;
    for (let i = 0; i < d1; i++) {
      c = multiplyCubie(c, _mc[p1Path[i]]);
    }

    const cp = getCP(c);
    const udep = getUDEP(c);
    const sp = getSP(c);

    if (cp === 0 && udep === 0 && sp === 0) {
      if (d1 < bestLen) {
        bestLen = d1;
        bestP1 = Array.from(p1Path.subarray(0, d1));
        bestP2 = [];
        return true;
      }
      return false;
    }

    const h1 = _scP[cp * N_SP + sp];
    const h2 = _suP[udep * N_SP + sp];
    const startD2 = h1 > h2 ? h1 : h2;

    for (let d2 = startD2; d2 <= maxP2; d2++) {
      if (searchP2(cp, udep, sp, 0, d2, lastAxisP1)) {
        bestLen = d1 + d2;
        bestP1 = Array.from(p1Path.subarray(0, d1));
        bestP2 = Array.from(p2Path.subarray(0, d2));
        return true;
      }
    }
    return false;
  };

  const searchP1 = (
    twist: number,
    flip: number,
    slice: number,
    depth: number,
    maxDepth: number,
    lastAxis: number
  ): boolean => {
    if (timedOut) return false;
    if (bestLen <= targetMoves) {
      timedOut = true;
      return true;
    }
    if ((p1Nodes++ & 511) === 0) {
      const elapsed = now() - startTime;
      if (bestLen < 100 && elapsed >= softTimeMs) {
        timedOut = true;
        return true;
      }
      if (elapsed >= hardTimeMs) {
        timedOut = true;
        return bestLen < 100;
      }
    }

    const h1 = _stP[twist * N_SLICE + slice];
    const h2 = _sfP[flip * N_SLICE + slice];
    const h = h1 > h2 ? h1 : h2;
    if (h > maxDepth - depth) return false;

    if (depth === maxDepth) {
      if (twist === 0 && flip === 0 && slice === 0) {
        // Avoid redundant phase1 ending on a G1 move unless d1 === 0
        if (depth > 0 && P2_MOVE_SET.has(p1Path[depth - 1])) {
          return false;
        }
        tryPhase2FromPhase1(depth, lastAxis);
        return bestLen <= targetMoves;
      }
      return false;
    }

    const twBase = twist * 18;
    const flBase = flip * 18;
    const slBase = slice * 18;

    for (let m = 0; m < 18; m++) {
      const axis = Math.floor(m / 3);
      if (isDisallowedNextAxis(axis, lastAxis)) continue;

      p1Path[depth] = m;
      if (
        searchP1(
          _twM[twBase + m],
          _flM[flBase + m],
          _slM[slBase + m],
          depth + 1,
          maxDepth,
          axis
        )
      ) {
        return true;
      }
      if (timedOut) return bestLen < 100;
    }
    return false;
  };

  // Iterative deepening on Phase 1
  const hInit = Math.max(
    _stP[initTwist * N_SLICE + initSlice],
    _sfP[initFlip * N_SLICE + initSlice]
  );

  for (let d1 = hInit; d1 <= 12; d1++) {
    if (d1 >= bestLen) break;
    searchP1(initTwist, initFlip, initSlice, 0, d1, -1);
    const elapsed = now() - startTime;
    if (bestLen < 100 && (bestLen <= targetMoves || elapsed >= softTimeMs)) break;
    if (elapsed >= hardTimeMs) break;
  }

  if (bestLen >= 100) return null;

  const phase1Moves = bestP1.map((m) => MOVE_NAMES[m]);
  const phase2Moves = bestP2.map((m) => MOVE_NAMES[m]);
  return {
    moves: [...phase1Moves, ...phase2Moves],
    phase1Moves,
    phase2Moves,
    solveTimeMs: Math.round((now() - startTime) * 10) / 10,
  };
};
