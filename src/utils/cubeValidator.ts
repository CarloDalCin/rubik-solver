import { CubeColor, Face, FaceletState, ValidationResult } from '../types/cube';
import { CUBE_COLOR_NAMES, OPPOSITE_COLORS, STANDARD_CENTERS } from './cubeConstants';
import { getCenterColors, normalizeFaceletsByCenters } from './cubeState';
import { checkCenterOrientationSO3, getPermutationParity } from './linearAlgebra';

export interface CubieState {
  cp: Uint8Array; // length 8
  co: Uint8Array; // length 8 (0, 1, 2)
  ep: Uint8Array; // length 12
  eo: Uint8Array; // length 12 (0, 1)
}

/**
 * 8 corners with U/D facelet first and clockwise winding from outside ((n0 × n1) · p = -1).
 * Matches FACELET_GEOMETRY in linearAlgebra.ts exactly.
 */
export const CORNER_FACELETS: readonly { name: string; indices: readonly [number, number, number]; colors: readonly [CubeColor, CubeColor, CubeColor] }[] = [
  { name: 'URF', indices: [8, 9, 20],   colors: ['W', 'R', 'G'] },
  { name: 'UFL', indices: [6, 18, 38],  colors: ['W', 'G', 'O'] },
  { name: 'ULB', indices: [0, 36, 47],  colors: ['W', 'O', 'B'] },
  { name: 'UBR', indices: [2, 45, 11],  colors: ['W', 'B', 'R'] },
  { name: 'DFR', indices: [29, 26, 15], colors: ['Y', 'G', 'R'] },
  { name: 'DLF', indices: [27, 44, 24], colors: ['Y', 'O', 'G'] },
  { name: 'DBL', indices: [33, 53, 42], colors: ['Y', 'B', 'O'] },
  { name: 'DRB', indices: [35, 17, 51], colors: ['Y', 'R', 'B'] },
];

/**
 * 12 edges with primary reference facelet first (U/D for top/bottom layers, F/B for E-slice).
 * Matches FACELET_GEOMETRY in linearAlgebra.ts exactly.
 */
export const EDGE_FACELETS: readonly { name: string; indices: readonly [number, number]; colors: readonly [CubeColor, CubeColor] }[] = [
  { name: 'UR', indices: [5, 10],  colors: ['W', 'R'] },
  { name: 'UF', indices: [7, 19],  colors: ['W', 'G'] },
  { name: 'UL', indices: [3, 37],  colors: ['W', 'O'] },
  { name: 'UB', indices: [1, 46],  colors: ['W', 'B'] },
  { name: 'DR', indices: [32, 16], colors: ['Y', 'R'] },
  { name: 'DF', indices: [28, 25], colors: ['Y', 'G'] },
  { name: 'DL', indices: [30, 43], colors: ['Y', 'O'] },
  { name: 'DB', indices: [34, 52], colors: ['Y', 'B'] },
  { name: 'FR', indices: [23, 12], colors: ['G', 'R'] },
  { name: 'FL', indices: [21, 41], colors: ['G', 'O'] },
  { name: 'BL', indices: [50, 39], colors: ['B', 'O'] },
  { name: 'BR', indices: [48, 14], colors: ['B', 'R'] },
];

/**
 * Extracts cubie permutation & orientation coordinates from a canonically centered
 * 54-facelet state (U=W, R=R, F=G, D=Y, L=O, B=B).
 */
export const extractCubieState = (canonicalFacelets: FaceletState): CubieState | null => {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);

  for (let i = 0; i < 8; i++) {
    const [i0, i1, i2] = CORNER_FACELETS[i].indices;
    const c0 = canonicalFacelets[i0];
    const c1 = canonicalFacelets[i1];
    const c2 = canonicalFacelets[i2];

    let ori = -1;
    if (c0 === 'W' || c0 === 'Y') ori = 0;
    else if (c1 === 'W' || c1 === 'Y') ori = 1;
    else if (c2 === 'W' || c2 === 'Y') ori = 2;
    if (ori === -1) return null;

    const col0 = [c0, c1, c2][ori];
    const col1 = [c0, c1, c2][(ori + 1) % 3];
    const col2 = [c0, c1, c2][(ori + 2) % 3];

    let matched = -1;
    for (let j = 0; j < 8; j++) {
      const ref = CORNER_FACELETS[j].colors;
      if (col0 === ref[0] && col1 === ref[1] && col2 === ref[2]) {
        matched = j;
        break;
      }
    }
    if (matched === -1) return null;
    cp[i] = matched;
    co[i] = ori;
  }

  for (let i = 0; i < 12; i++) {
    const [i0, i1] = EDGE_FACELETS[i].indices;
    const c0 = canonicalFacelets[i0];
    const c1 = canonicalFacelets[i1];

    let matched = -1;
    let ori = 0;
    for (let j = 0; j < 12; j++) {
      const ref = EDGE_FACELETS[j].colors;
      if (c0 === ref[0] && c1 === ref[1]) {
        matched = j;
        ori = 0;
        break;
      }
      if (c0 === ref[1] && c1 === ref[0]) {
        matched = j;
        ori = 1;
        break;
      }
    }
    if (matched === -1) return null;
    ep[i] = matched;
    eo[i] = ori;
  }

  return { cp, co, ep, eo };
};

export const validateCubeState = (state: FaceletState): ValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!state || state.length !== 54) {
    return {
      isValid: false,
      errors: ['Stato del cubo non corretto (lunghezza diversa da 54 faccette).'],
      warnings: [],
    };
  }

  // 1. Color Counts Check
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (const color of state) {
    if (counts[color] !== undefined) counts[color]++;
  }

  const allColors: CubeColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
  let colorCountOk = true;
  for (const col of allColors) {
    const count = counts[col];
    if (count !== 9) {
      colorCountOk = false;
      if (count < 9) {
        errors.push(`Mancano ${9 - count} faccette del colore ${CUBE_COLOR_NAMES[col]}.`);
      } else {
        errors.push(`Ci sono ${count - 9} faccette di troppo per il colore ${CUBE_COLOR_NAMES[col]}.`);
      }
    }
  }

  // 2. Centers & SO(3) Orientation Check
  const centers: Record<Face, CubeColor> = getCenterColors(state);
  const centersFound = new Set<CubeColor>(Object.values(centers));
  if (centersFound.size !== 6) {
    errors.push('I 6 centri devono essere tutti di colore diverso.');
  }

  if (!colorCountOk || centersFound.size !== 6) {
    return { isValid: false, errors, warnings, colorCounts: counts };
  }

  const so3 = checkCenterOrientationSO3(centers);
  if (!so3.isValidSO3) {
    errors.push(
      'Orientamento dei centri fisicamente impossibile (riflessione o facce opposte non valide rispetto allo schema standard).'
    );
    return { isValid: false, errors, warnings, colorCounts: counts };
  }

  if (!so3.isStandard) {
    warnings.push(
      'Orientamento personalizzato valido (rotazione 3D in SO(3)): il risolutore normalizzerà automaticamente i centri.'
    );
  }

  // Normalize colors relative to the cube's valid SO(3) center orientation
  const canonical = so3.isStandard ? state : normalizeFaceletsByCenters(state);
  const uColor = STANDARD_CENTERS.U;
  const dColor = STANDARD_CENTERS.D;

  // 3. Corner pieces check & orientation parity
  let cornerTwistSum = 0;
  const foundCorners = new Set<number>();
  const cp = new Uint8Array(8);
  let cornersValid = true;

  for (let i = 0; i < 8; i++) {
    const corner = CORNER_FACELETS[i];
    const colors = corner.indices.map((idx) => canonical[idx]);

    if (new Set(colors).size !== 3) {
      errors.push(`L'angolo ${corner.name} ha colori duplicati.`);
      cornersValid = false;
      continue;
    }

    if (colors.some((c) => colors.includes(OPPOSITE_COLORS[c]))) {
      errors.push(`L'angolo ${corner.name} contiene colori opposti impossibili sullo stesso pezzo.`);
      cornersValid = false;
      continue;
    }

    let ori = -1;
    if (colors[0] === uColor || colors[0] === dColor) ori = 0;
    else if (colors[1] === uColor || colors[1] === dColor) ori = 1;
    else if (colors[2] === uColor || colors[2] === dColor) ori = 2;

    if (ori === -1) {
      errors.push(`L'angolo ${corner.name} non contiene alcun colore U/D.`);
      cornersValid = false;
      continue;
    }

    const col0 = colors[ori];
    const col1 = colors[(ori + 1) % 3];
    const col2 = colors[(ori + 2) % 3];

    let matchedId = -1;
    for (let j = 0; j < 8; j++) {
      const ref = CORNER_FACELETS[j].colors;
      if (col0 === ref[0] && col1 === ref[1] && col2 === ref[2]) {
        matchedId = j;
        break;
      }
    }

    if (matchedId === -1) {
      errors.push(`L'angolo ${corner.name} ha una disposizione speculare impossibile (smontato e rimontato male).`);
      cornersValid = false;
      continue;
    }

    if (foundCorners.has(matchedId)) {
      errors.push(`Angolo duplicato rilevato nella posizione ${corner.name}.`);
      cornersValid = false;
    } else {
      foundCorners.add(matchedId);
      cp[i] = matchedId;
    }

    cornerTwistSum += ori;
  }

  if (cornersValid && cornerTwistSum % 3 !== 0) {
    errors.push(
      `Orientamento angoli non valido (somma torsioni mod 3 = ${cornerTwistSum % 3}, attesa 0). Uno o più angoli sono stati ruotati fisicamente.`
    );
  }

  // 4. Edge pieces check & orientation parity
  let edgeFlipSum = 0;
  const foundEdges = new Set<number>();
  const ep = new Uint8Array(12);
  let edgesValid = true;

  for (let i = 0; i < 12; i++) {
    const edge = EDGE_FACELETS[i];
    const c0 = canonical[edge.indices[0]];
    const c1 = canonical[edge.indices[1]];

    if (c0 === c1) {
      errors.push(`Lo spigolo ${edge.name} ha due faccette dello stesso colore.`);
      edgesValid = false;
      continue;
    }

    if (OPPOSITE_COLORS[c0] === c1) {
      errors.push(`Lo spigolo ${edge.name} contiene colori opposti impossibili.`);
      edgesValid = false;
      continue;
    }

    let matchedId = -1;
    let ori = 0;
    for (let j = 0; j < 12; j++) {
      const ref = EDGE_FACELETS[j].colors;
      if (c0 === ref[0] && c1 === ref[1]) {
        matchedId = j;
        ori = 0;
        break;
      }
      if (c0 === ref[1] && c1 === ref[0]) {
        matchedId = j;
        ori = 1;
        break;
      }
    }

    if (matchedId === -1) {
      errors.push(`Spigolo non riconosciuto nella posizione ${edge.name}.`);
      edgesValid = false;
      continue;
    }

    if (foundEdges.has(matchedId)) {
      errors.push(`Spigolo duplicato rilevato nella posizione ${edge.name}.`);
      edgesValid = false;
    } else {
      foundEdges.add(matchedId);
      ep[i] = matchedId;
    }

    edgeFlipSum += ori;
  }

  if (edgesValid && edgeFlipSum % 2 !== 0) {
    errors.push(
      `Orientamento spigoli non valido (somma flip mod 2 = ${edgeFlipSum % 2}, attesa 0). Uno spigolo è stato inserito al contrario.`
    );
  }

  // 5. Global permutation parity check: sgn(cp) === sgn(ep)
  if (cornersValid && edgesValid && foundCorners.size === 8 && foundEdges.size === 12) {
    const cornerParity = getPermutationParity(cp);
    const edgeParity = getPermutationParity(ep);
    if (cornerParity !== edgeParity) {
      errors.push(
        'Parità delle permutazioni non valida: due angoli o due spigoli risultano scambiati fisicamente.'
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    colorCounts: counts,
  };
};
