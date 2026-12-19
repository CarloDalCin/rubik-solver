import { CubeColor, Face, FaceletGeometry, Mat3, MoveNotation, MoveTransform, Vec3 } from '../types/cube';

export const vec3Dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const vec3Cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const vec3Add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const vec3Scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

export const vec3Equals = (a: Vec3, b: Vec3, eps = 1e-9): boolean =>
  Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps && Math.abs(a[2] - b[2]) < eps;

export const mat3MulVec3 = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];

export const mat3Mul = (a: Mat3, b: Mat3): Mat3 => {
  const res: [number, number, number][] = [];
  for (let r = 0; r < 3; r++) {
    res.push([
      a[r][0] * b[0][0] + a[r][1] * b[1][0] + a[r][2] * b[2][0],
      a[r][0] * b[0][1] + a[r][1] * b[1][1] + a[r][2] * b[2][1],
      a[r][0] * b[0][2] + a[r][1] * b[1][2] + a[r][2] * b[2][2],
    ]);
  }
  return res as unknown as Mat3;
};

export const mat3Transpose = (m: Mat3): Mat3 => [
  [m[0][0], m[1][0], m[2][0]],
  [m[0][1], m[1][1], m[2][1]],
  [m[0][2], m[1][2], m[2][2]],
];

export const mat3Det = (m: Mat3): number =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
  m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
  m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

export const IDENTITY_MAT3: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const mat3IsOrthogonal = (m: Mat3, eps = 1e-6): boolean => {
  const prod = mat3Mul(mat3Transpose(m), m);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const expected = r === c ? 1 : 0;
      if (Math.abs(prod[r][c] - expected) > eps) return false;
    }
  }
  return true;
};

const snapNearInt = (x: number): number => {
  const rounded = Math.round(x);
  return Math.abs(x - rounded) < 1e-9 ? (rounded === 0 ? 0 : rounded) : x;
};

/**
 * Rodrigues' rotation formula: R = I + sin(θ)K + (1 - cos(θ))K²
 * for a unit rotation axis vector u = [ux, uy, uz] and angle θ (radians).
 */
export const rodriguesMatrix = (axis: Vec3, angleRad: number): Mat3 => {
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const x = axis[0] / len;
  const y = axis[1] / len;
  const z = axis[2] / len;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t = 1 - c;

  return [
    [snapNearInt(t * x * x + c), snapNearInt(t * x * y - s * z), snapNearInt(t * x * z + s * y)],
    [snapNearInt(t * x * y + s * z), snapNearInt(t * y * y + c), snapNearInt(t * y * z - s * x)],
    [snapNearInt(t * x * z - s * y), snapNearInt(t * y * z + s * x), snapNearInt(t * z * z + c)],
  ];
};

export const FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_NORMALS: Record<Face, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

/**
 * Exact 3D positions and outward unit normals for all 54 facelets
 * in right-handed ℝ³ (+X = R, +Y = U, +Z = F).
 * Order: U (0..8), R (9..17), F (18..26), D (27..35), L (36..44), B (45..53).
 */
export const FACELET_GEOMETRY: readonly FaceletGeometry[] = (() => {
  const list: FaceletGeometry[] = [];
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const face = FACE_ORDER[faceIdx];
    const normal = FACE_NORMALS[face];
    for (let posInFace = 0; posInFace < 9; posInFace++) {
      const row = Math.floor(posInFace / 3);
      const col = posInFace % 3;
      const index = faceIdx * 9 + posInFace;
      let pos: Vec3;
      switch (face) {
        case 'U':
          pos = [col - 1, 1, row - 1];
          break;
        case 'R':
          pos = [1, 1 - row, 1 - col];
          break;
        case 'F':
          pos = [col - 1, 1 - row, 1];
          break;
        case 'D':
          pos = [col - 1, -1, 1 - row];
          break;
        case 'L':
          pos = [-1, 1 - row, col - 1];
          break;
        case 'B':
          pos = [1 - col, 1 - row, -1];
          break;
      }
      list.push({ index, face, row, col, pos, normal });
    }
  }
  return list;
})();

const geomKey = (pos: Vec3, normal: Vec3): string =>
  `${Math.round(pos[0])},${Math.round(pos[1])},${Math.round(pos[2])}|${Math.round(normal[0])},${Math.round(normal[1])},${Math.round(normal[2])}`;

const GEOM_LOOKUP = new Map<string, number>();
for (const g of FACELET_GEOMETRY) {
  GEOM_LOOKUP.set(geomKey(g.pos, g.normal), g.index);
}

export const formatFaceletIndex = (index: number): string => {
  const face = FACE_ORDER[Math.floor(index / 9)];
  const pos = (index % 9) + 1;
  return `${face}${pos}`;
};

export const applyPermutation = <T>(state: readonly T[], perm: readonly number[]): T[] => {
  const next = new Array<T>(state.length);
  for (let from = 0; from < perm.length; from++) {
    next[perm[from]] = state[from];
  }
  return next;
};

/** Compose permutations p1 then p2: (p2 ∘ p1)[i] = p2[p1[i]]. */
export const composePermutations = (p1: readonly number[], p2: readonly number[]): number[] =>
  p1.map((idx) => p2[idx]);

export const invertPermutation = (perm: readonly number[]): number[] => {
  const inv = new Array<number>(perm.length);
  for (let i = 0; i < perm.length; i++) {
    inv[perm[i]] = i;
  }
  return inv;
};

export const getCycleDecomposition = (perm: readonly number[]): number[][] => {
  const visited = new Uint8Array(perm.length);
  const cycles: number[][] = [];
  for (let i = 0; i < perm.length; i++) {
    if (visited[i]) continue;
    const cycle: number[] = [];
    let cur = i;
    while (!visited[cur]) {
      visited[cur] = 1;
      cycle.push(cur);
      cur = perm[cur];
    }
    if (cycle.length > 1) {
      cycles.push(cycle);
    }
  }
  return cycles;
};

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
};

const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

export const getPermutationOrder = (cycles: readonly (readonly number[])[]): number => {
  if (cycles.length === 0) return 1;
  return cycles.reduce((acc, c) => lcm(acc, c.length), 1);
};

/** Returns 0 for even permutation, 1 for odd permutation. */
export const getPermutationParity = (perm: ArrayLike<number>): number => {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) inversions++;
    }
  }
  return inversions % 2;
};

export const ALL_MOVES: readonly MoveNotation[] = [
  'U', "U'", 'U2',
  'R', "R'", 'R2',
  'F', "F'", 'F2',
  'D', "D'", 'D2',
  'L', "L'", 'L2',
  'B', "B'", 'B2',
];

const buildMoveTransform = (move: MoveNotation): MoveTransform => {
  const base = move[0] as Face;
  const layerNormal = FACE_NORMALS[base];
  // Looking from outside along -layerNormal, clockwise rotation is -90° around +layerNormal (right-hand rule).
  const angleDeg = move.endsWith("'") ? 90 : move.endsWith('2') ? 180 : -90;
  const angleRad = (angleDeg * Math.PI) / 180;
  const rotationMatrix = rodriguesMatrix(layerNormal, angleRad);

  const permutation = new Array<number>(54);
  for (const g of FACELET_GEOMETRY) {
    if (vec3Dot(g.pos, layerNormal) === 1) {
      const nextPos = mat3MulVec3(rotationMatrix, g.pos);
      const nextNormal = mat3MulVec3(rotationMatrix, g.normal);
      const targetIdx = GEOM_LOOKUP.get(geomKey(nextPos, nextNormal));
      if (targetIdx === undefined) {
        throw new Error(`Invalid rotated facelet lookup for move ${move} index ${g.index}`);
      }
      permutation[g.index] = targetIdx;
    } else {
      permutation[g.index] = g.index;
    }
  }

  const cycles = getCycleDecomposition(permutation);
  const determinant = snapNearInt(mat3Det(rotationMatrix));
  const isOrthogonal = mat3IsOrthogonal(rotationMatrix);
  const order = getPermutationOrder(cycles);

  return {
    move,
    base,
    axis: layerNormal,
    angleDeg,
    angleRad,
    layerNormal,
    rotationMatrix,
    permutation,
    cycles,
    determinant,
    isOrthogonal,
    order,
  };
};

export const MOVE_TRANSFORMS: Record<MoveNotation, MoveTransform> = ALL_MOVES.reduce(
  (acc, m) => {
    acc[m] = buildMoveTransform(m);
    return acc;
  },
  {} as Record<MoveNotation, MoveTransform>
);

/**
 * Generates all 24 proper 3D rotations of the cube (chiral octahedral group O ⊂ SO(3)).
 * Every valid physical center orientation must correspond to one of these 24 matrices.
 */
export const VALID_CUBE_ROTATIONS_SO3: readonly Mat3[] = (() => {
  const matKey = (m: Mat3): string =>
    `${m[0][0]},${m[0][1]},${m[0][2]}|${m[1][0]},${m[1][1]},${m[1][2]}|${m[2][0]},${m[2][1]},${m[2][2]}`;
  const seen = new Set<string>();
  const queue: Mat3[] = [IDENTITY_MAT3];
  seen.add(matKey(IDENTITY_MAT3));

  const generators: Mat3[] = [
    rodriguesMatrix([1, 0, 0], Math.PI / 2),
    rodriguesMatrix([0, 1, 0], Math.PI / 2),
    rodriguesMatrix([0, 0, 1], Math.PI / 2),
  ];

  while (queue.length < 24) {
    let added = false;
    for (const cur of [...queue]) {
      for (const gen of generators) {
        const next = mat3Mul(gen, cur);
        const k = matKey(next);
        if (!seen.has(k)) {
          seen.add(k);
          queue.push(next);
          added = true;
        }
      }
    }
    if (!added) break;
  }
  return queue;
})();

export const STANDARD_COLOR_VECTORS: Record<CubeColor, Vec3> = {
  W: FACE_NORMALS.U,
  R: FACE_NORMALS.R,
  G: FACE_NORMALS.F,
  Y: FACE_NORMALS.D,
  O: FACE_NORMALS.L,
  B: FACE_NORMALS.B,
};

/**
 * Verifies whether the 6 center colors form a physically reachable orientation
 * (i.e., a proper rotation in SO(3), det = +1, not a mirror reflection).
 */
export const checkCenterOrientationSO3 = (centers: Record<Face, CubeColor>): {
  isValidSO3: boolean;
  isStandard: boolean;
  rotationMatrix: Mat3 | null;
} => {
  const values = Object.values(centers);
  if (new Set(values).size !== 6) {
    return { isValidSO3: false, isStandard: false, rotationMatrix: null };
  }

  // Basis columns are images of canonical (R, U, F) axes mapped to where those colors currently sit.
  const colorToFace = {} as Record<CubeColor, Face>;
  for (const f of FACE_ORDER) {
    colorToFace[centers[f]] = f;
  }

  const colR = FACE_NORMALS[colorToFace['R']];
  const colU = FACE_NORMALS[colorToFace['W']];
  const colF = FACE_NORMALS[colorToFace['G']];
  const colL = FACE_NORMALS[colorToFace['O']];
  const colD = FACE_NORMALS[colorToFace['Y']];
  const colB = FACE_NORMALS[colorToFace['B']];

  // Opposites must remain exact negatives
  if (
    !vec3Equals(colL, vec3Scale(colR, -1)) ||
    !vec3Equals(colD, vec3Scale(colU, -1)) ||
    !vec3Equals(colB, vec3Scale(colF, -1))
  ) {
    return { isValidSO3: false, isStandard: false, rotationMatrix: null };
  }

  const candidate: Mat3 = [
    [colR[0], colU[0], colF[0]],
    [colR[1], colU[1], colF[1]],
    [colR[2], colU[2], colF[2]],
  ];

  const isValidSO3 = mat3IsOrthogonal(candidate) && snapNearInt(mat3Det(candidate)) === 1;
  const isStandard =
    centers.U === 'W' &&
    centers.R === 'R' &&
    centers.F === 'G' &&
    centers.D === 'Y' &&
    centers.L === 'O' &&
    centers.B === 'B';

  return {
    isValidSO3,
    isStandard,
    rotationMatrix: isValidSO3 ? candidate : null,
  };
};

export const formatMatrixRow = (row: Vec3): string =>
  row.map((v) => (v < 0 ? `${v}` : ` ${v}`)).join('  ');
