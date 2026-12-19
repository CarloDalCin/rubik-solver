import { CubeColor, Face, MoveNotation } from '../types/cube';

// Hex color values for display and 3D rendering (WCA standard scheme)
export const CUBE_COLOR_HEX: Record<CubeColor, string> = {
  W: '#F8FAFC', // Up / White
  Y: '#FFD500', // Down / Yellow
  G: '#00A651', // Front / Green
  B: '#0051BA', // Back / Blue
  O: '#FF6B00', // Left / Orange
  R: '#D4202F', // Right / Red
};

export const CUBE_COLOR_NAMES: Record<CubeColor, string> = {
  W: 'Bianco',
  Y: 'Giallo',
  G: 'Verde',
  B: 'Blu',
  O: 'Arancione',
  R: 'Rosso',
};

export const FACES: Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_NAMES: Record<Face, string> = {
  U: 'Superiore (Up)',
  R: 'Destra (Right)',
  F: 'Frontale (Front)',
  D: 'Inferiore (Down)',
  L: 'Sinistra (Left)',
  B: 'Posteriore (Back)',
};

export const FACE_SHORT_NAMES: Record<Face, string> = {
  U: 'Sopra',
  R: 'Destra',
  F: 'Fronte',
  D: 'Sotto',
  L: 'Sinistra',
  B: 'Dietro',
};

// Standard solved facelet state (9 of each color for U, R, F, D, L, B)
export const SOLVED_FACELETS: CubeColor[] = [
  ...Array(9).fill('W' as CubeColor), // U (0-8)
  ...Array(9).fill('R' as CubeColor), // R (9-17)
  ...Array(9).fill('G' as CubeColor), // F (18-26)
  ...Array(9).fill('Y' as CubeColor), // D (27-35)
  ...Array(9).fill('O' as CubeColor), // L (36-44)
  ...Array(9).fill('B' as CubeColor), // B (45-53)
];

// Face offset indices in 54-facelet array
export const FACE_OFFSETS: Record<Face, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

// Canonical center colors
export const STANDARD_CENTERS: Record<Face, CubeColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

// Opposite colors in standard Rubik's cube
export const OPPOSITE_COLORS: Record<CubeColor, CubeColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R',
};

// Italian technical descriptions for each move
export const MOVE_DESCRIPTIONS: Record<MoveNotation, string> = {
  'U': 'Ruota la faccia superiore (Bianca) in senso orario (90°)',
  "U'": 'Ruota la faccia superiore (Bianca) in senso antiorario (90°)',
  'U2': 'Ruota la faccia superiore (Bianca) di 180°',
  'D': 'Ruota la faccia inferiore (Gialla) in senso orario (90°)',
  "D'": 'Ruota la faccia inferiore (Gialla) in senso antiorario (90°)',
  'D2': 'Ruota la faccia inferiore (Gialla) di 180°',
  'L': 'Ruota la faccia sinistra (Arancione) in senso orario (90°)',
  "L'": 'Ruota la faccia sinistra (Arancione) in senso antiorario (90°)',
  'L2': 'Ruota la faccia sinistra (Arancione) di 180°',
  'R': 'Ruota la faccia destra (Rossa) in senso orario (90°)',
  "R'": 'Ruota la faccia destra (Rossa) in senso antiorario (90°)',
  'R2': 'Ruota la faccia destra (Rossa) di 180°',
  'F': 'Ruota la faccia frontale (Verde) in senso orario (90°)',
  "F'": 'Ruota la faccia frontale (Verde) in senso antiorario (90°)',
  'F2': 'Ruota la faccia frontale (Verde) di 180°',
  'B': 'Ruota la faccia posteriore (Blu) in senso orario (90°)',
  "B'": 'Ruota la faccia posteriore (Blu) in senso antiorario (90°)',
  'B2': 'Ruota la faccia posteriore (Blu) di 180°',
};

// Plain-Italian physical instructions for smartphone simplified mode
export const SIMPLE_MOVE_INSTRUCTIONS: Record<MoveNotation, string> = {
  'U': 'Ruota lo strato SUPERIORE verso sinistra (1/4 di giro)',
  "U'": 'Ruota lo strato SUPERIORE verso destra (1/4 di giro)',
  'U2': 'Ruota lo strato SUPERIORE di mezzo giro (180°)',
  'D': 'Ruota lo strato INFERIORE verso destra (1/4 di giro)',
  "D'": 'Ruota lo strato INFERIORE verso sinistra (1/4 di giro)',
  'D2': 'Ruota lo strato INFERIORE di mezzo giro (180°)',
  'R': "Ruota il lato DESTRO verso l'alto (1/4 di giro)",
  "R'": 'Ruota il lato DESTRO verso il basso (1/4 di giro)',
  'R2': 'Ruota il lato DESTRO di mezzo giro (180°)',
  'L': 'Ruota il lato SINISTRO verso il basso (1/4 di giro)',
  "L'": "Ruota il lato SINISTRO verso l'alto (1/4 di giro)",
  'L2': 'Ruota il lato SINISTRO di mezzo giro (180°)',
  'F': 'Ruota la faccia DAVANTI in senso orario (1/4 di giro)',
  "F'": 'Ruota la faccia DAVANTI in senso antiorario (1/4 di giro)',
  'F2': 'Ruota la faccia DAVANTI di mezzo giro (180°)',
  'B': 'Ruota la faccia DIETRO verso sinistra guardando da davanti',
  "B'": 'Ruota la faccia DIETRO verso destra guardando da davanti',
  'B2': 'Ruota la faccia DIETRO di mezzo giro (180°)',
};

export const getDynamicMoveDescription = (
  move: MoveNotation,
  centerColors?: Record<Face, CubeColor>
): string => {
  const base = move[0] as Face;
  const colorName = centerColors ? CUBE_COLOR_NAMES[centerColors[base]] : CUBE_COLOR_NAMES[STANDARD_CENTERS[base]];
  const faceWord: Record<Face, string> = {
    U: 'superiore',
    D: 'inferiore',
    L: 'sinistra',
    R: 'destra',
    F: 'frontale',
    B: 'posteriore',
  };

  if (move.endsWith('2')) {
    return `Ruota la faccia ${faceWord[base]} (${colorName}) di 180°`;
  }
  if (move.endsWith("'")) {
    return `Ruota la faccia ${faceWord[base]} (${colorName}) in senso antiorario (90°)`;
  }
  return `Ruota la faccia ${faceWord[base]} (${colorName}) in senso orario (90°)`;
};
