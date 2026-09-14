import { CubeColor, Face, MoveNotation } from '../types/cube';

// Hex color values for display and 3D rendering
export const CUBE_COLOR_HEX: Record<CubeColor, string> = {
  W: '#FFFFFF', // Up / White
  Y: '#FFD500', // Down / Yellow
  G: '#009E60', // Front / Green
  B: '#0051BA', // Back / Blue
  O: '#FF5800', // Left / Orange
  R: '#C41E3A'  // Right / Red
};

export const CUBE_COLOR_NAMES: Record<CubeColor, string> = {
  W: 'Bianco',
  Y: 'Giallo',
  G: 'Verde',
  B: 'Blu',
  O: 'Arancione',
  R: 'Rosso'
};

export const FACES: Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_NAMES: Record<Face, string> = {
  U: 'Superiore (Up)',
  R: 'Destra (Right)',
  F: 'Frontale (Front)',
  D: 'Inferiore (Down)',
  L: 'Sinistra (Left)',
  B: 'Posteriore (Back)'
};

// Standard solved facelet state (9 of each color for U, R, F, D, L, B)
export const SOLVED_FACELETS: CubeColor[] = [
  ...Array(9).fill('W' as CubeColor), // U (0-8)
  ...Array(9).fill('R' as CubeColor), // R (9-17)
  ...Array(9).fill('G' as CubeColor), // F (18-26)
  ...Array(9).fill('Y' as CubeColor), // D (27-35) - Yellow in standard WCA scheme
  ...Array(9).fill('O' as CubeColor), // L (36-44)
  ...Array(9).fill('B' as CubeColor)  // B (45-53)
];

// Face offset indices in 54-facelet array
export const FACE_OFFSETS: Record<Face, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45
};

// Opposite colors in standard Rubik's cube
export const OPPOSITE_COLORS: Record<CubeColor, CubeColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R'
};

// Italian descriptions for each move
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
  'B2': 'Ruota la faccia posteriore (Blu) di 180°'
};
