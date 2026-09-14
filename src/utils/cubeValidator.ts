import { CubeColor, FaceletState, ValidationResult } from '../types/cube';
import { CUBE_COLOR_NAMES, OPPOSITE_COLORS } from './cubeConstants';

// Indices of centers in standard 54-facelet array
const CENTER_INDICES = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49
};

// Corner definitions (U/D facelet index, second facelet, third facelet)
// Standard order for orientation: U/D facelet first
const CORNERS = [
  { name: 'UFL', indices: [8, 18, 38] },  // U, F, L
  { name: 'UFR', indices: [6, 20, 9] },   // U, F, R
  { name: 'UBL', indices: [0, 47, 36] },  // U, B, L
  { name: 'UBR', indices: [2, 45, 11] },  // U, B, R
  { name: 'DFL', indices: [27, 24, 44] }, // D, F, L
  { name: 'DFR', indices: [29, 26, 15] }, // D, F, R
  { name: 'DBL', indices: [33, 53, 42] }, // D, B, L
  { name: 'DBR', indices: [35, 51, 17] }  // D, B, R
];

// Edge definitions (primary facelet, secondary facelet)
const EDGES = [
  { name: 'UR', indices: [5, 10] },
  { name: 'UF', indices: [7, 19] },
  { name: 'UL', indices: [3, 37] },
  { name: 'UB', indices: [1, 46] },
  { name: 'DR', indices: [32, 16] },
  { name: 'DF', indices: [28, 25] },
  { name: 'DL', indices: [30, 43] },
  { name: 'DB', indices: [34, 52] },
  { name: 'FR', indices: [23, 12] },
  { name: 'FL', indices: [21, 41] },
  { name: 'BL', indices: [48, 39] },
  { name: 'BR', indices: [50, 14] }
];

export const validateCubeState = (state: FaceletState): ValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!state || state.length !== 54) {
    return {
      isValid: false,
      errors: ['Stato del cubo non corretto (lunghezza diversa da 54 faccette).'],
      warnings: []
    };
  }

  // 1. Color Counts Check
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  state.forEach((color) => {
    if (counts[color] !== undefined) {
      counts[color]++;
    }
  });

  const allColors: CubeColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
  let colorCountOk = true;

  allColors.forEach((col) => {
    const count = counts[col];
    if (count !== 9) {
      colorCountOk = false;
      if (count < 9) {
        errors.push(`Mancano ${9 - count} faccette del colore ${CUBE_COLOR_NAMES[col]} (${col}).`);
      } else {
        errors.push(`Ci sono ${count - 9} faccette di troppo per il colore ${CUBE_COLOR_NAMES[col]} (${col}).`);
      }
    }
  });

  // 2. Centers Check
  const centersFound = new Set<CubeColor>();
  const centerColors = {
    U: state[CENTER_INDICES.U],
    R: state[CENTER_INDICES.R],
    F: state[CENTER_INDICES.F],
    D: state[CENTER_INDICES.D],
    L: state[CENTER_INDICES.L],
    B: state[CENTER_INDICES.B]
  };

  Object.values(centerColors).forEach((c) => centersFound.add(c));
  if (centersFound.size !== 6) {
    errors.push('I centri dei 6 lati devono essere tutti di colore diverso.');
  }

  // Standard orientation check for centers
  if (centerColors.U !== 'W' || centerColors.D !== 'Y' ||
      centerColors.F !== 'G' || centerColors.B !== 'B' ||
      centerColors.L !== 'O' || centerColors.R !== 'R') {
    warnings.push('I centri sono stati modificati rispetto allo schema standard (W=U, Y=D, G=F, B=B, O=L, R=R).');
  }

  // If color counts fail, return early since piece checking requires 9 of each
  if (!colorCountOk || centersFound.size !== 6) {
    return {
      isValid: false,
      errors,
      warnings,
      colorCounts: counts
    };
  }

  // 3. Corner Pieces Check & Corner Orientation Parity
  let cornerTwistSum = 0;
  const foundCornerSignatures = new Set<string>();
  const uColor = state[CENTER_INDICES.U]; // Reference U color (White)
  const dColor = state[CENTER_INDICES.D]; // Reference D color (Yellow)

  for (const corner of CORNERS) {
    const colors = corner.indices.map((idx) => state[idx]);
    
    // Check invalid corner with duplicate colors or opposite colors
    if (new Set(colors).size !== 3) {
      errors.push(`L'angolo in posizione ${corner.name} ha due faccette dello stesso colore.`);
      continue;
    }

    if (colors.includes('W') && colors.includes('Y')) {
      errors.push(`L'angolo in posizione ${corner.name} contiene sia Bianco che Giallo (colori opposti impossibili sullo stesso pezzo).`);
    }
    if (colors.includes('G') && colors.includes('B')) {
      errors.push(`L'angolo in posizione ${corner.name} contiene sia Verde che Blu (colori opposti impossibili).`);
    }
    if (colors.includes('R') && colors.includes('O')) {
      errors.push(`L'angolo in posizione ${corner.name} contiene sia Rosso che Arancione (colori opposti impossibili).`);
    }

    // Unique corner signature (sorted colors)
    const sig = [...colors].sort().join('');
    if (foundCornerSignatures.has(sig)) {
      errors.push(`È stato rilevato un pezzo angolo duplicato (${colors.map((c) => CUBE_COLOR_NAMES[c]).join('-')}).`);
    } else {
      foundCornerSignatures.add(sig);
    }

    // Corner orientation calculation: position of U or D color
    let orientation = -1;
    if (colors[0] === uColor || colors[0] === dColor) {
      orientation = 0;
    } else if (colors[1] === uColor || colors[1] === dColor) {
      orientation = 1;
    } else if (colors[2] === uColor || colors[2] === dColor) {
      orientation = 2;
    }

    if (orientation !== -1) {
      cornerTwistSum += orientation;
    }
  }

  if (cornerTwistSum % 3 !== 0) {
    errors.push(`Orientamento angoli non valido: la somma delle torsioni degli angoli mod 3 è ${cornerTwistSum % 3} invece di 0. Uno o più angoli sono stati ruotati fisicamente.`);
  }

  // 4. Edge Pieces Check & Edge Orientation Parity
  let edgeFlipSum = 0;
  const foundEdgeSignatures = new Set<string>();

  for (const edge of EDGES) {
    const colors = edge.indices.map((idx) => state[idx]);

    if (colors[0] === colors[1]) {
      errors.push(`Lo spigolo in posizione ${edge.name} ha faccette dello stesso colore.`);
      continue;
    }

    if ((colors.includes('W') && colors.includes('Y')) ||
        (colors.includes('G') && colors.includes('B')) ||
        (colors.includes('R') && colors.includes('O'))) {
      errors.push(`Lo spigolo in posizione ${edge.name} contiene colori su facce opposte impossibili.`);
    }

    const sig = [...colors].sort().join('');
    if (foundEdgeSignatures.has(sig)) {
      errors.push(`È stato rilevato uno spigolo duplicato (${colors.map((c) => CUBE_COLOR_NAMES[c]).join('-')}).`);
    } else {
      foundEdgeSignatures.add(sig);
    }

    // Edge orientation calculation
    let orientation = 0;
    // Primary orientation rules relative to U/D and F/B
    const c0 = colors[0];
    const c1 = colors[1];
    if (c0 === uColor || c0 === dColor) {
      orientation = 0;
    } else if (c1 === uColor || c1 === dColor) {
      orientation = 1;
    } else if (c0 === 'G' || c0 === 'B') {
      orientation = 0;
    } else if (c1 === 'G' || c1 === 'B') {
      orientation = 1;
    }

    edgeFlipSum += orientation;
  }

  if (edgeFlipSum % 2 !== 0) {
    errors.push(`Orientamento spigoli non valido: la somma degli spigoli capovolti mod 2 è ${edgeFlipSum % 2} invece di 0. Uno spigolo è stato inserito al contrario.`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    colorCounts: counts
  };
};
