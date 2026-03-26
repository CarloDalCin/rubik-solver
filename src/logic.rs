use std::ops::{Index, IndexMut};

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Color {
    White,  // Top (U)
    Yellow, // Bottom (D)
    Red,    // Front (F)
    Orange, // Back (B)
    Green,  // Left (L)
    Blue,   // Right (R)
}

impl Color {
    // Helper per Dioxus: restituisce il colore CSS
    pub fn to_css(&self) -> &str {
        match self {
            Color::White => "white",
            Color::Yellow => "yellow",
            Color::Red => "red",
            Color::Orange => "orange",
            Color::Green => "green",
            Color::Blue => "blue",
        }
    }

    pub fn next(&self) -> Self {
        match self {
            Color::White => Color::Yellow,
            Color::Yellow => Color::Red,
            Color::Red => Color::Orange,
            Color::Orange => Color::Green,
            Color::Green => Color::Blue,
            Color::Blue => Color::White,
        }
    }

    pub fn iter() -> impl Iterator<Item = Self> {
        use Color::*;
        [White, Yellow, Red, Orange, Green, Blue].into_iter()
    }

    pub fn index(&self) -> usize {
        Color::iter().position(|c| c == *self).unwrap()
    }
}

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Direction {
    Clockwise,
    CounterClockwise,
}

#[repr(usize)]
#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Side {
    Up = 0,    // Top (U)
    Down = 1,  // Bottom (D)
    Front = 2, // Front (F)
    Back = 3,  // Back (B)
    Left = 4,  // Left (L)
    Right = 5, // Right (R)
}

impl Side {
    pub fn iter() -> impl Iterator<Item = Self> {
        use Side::*;
        [Up, Down, Front, Back, Left, Right].into_iter()
    }

    pub fn index(&self) -> usize {
        *self as usize
    }
}

#[derive(Clone, Copy)]
pub struct Face {
    pub colors: [Color; 9],
}

impl Face {
    fn new(c: Color) -> Self {
        Self { colors: [c; 9] }
    }

    // Rotate the 9 squares of a single face (90 degrees)
    // Mapping the indices for a 3x3 rotation for a clockwise rotation
    // 0 1 2    6 3 0
    // 3 4 5 -> 7 4 1
    // 6 7 8    8 5 2
    //
    // Counter clockwise
    // 0 1 2    2 5 8
    // 3 4 5 -> 1 4 7
    // 6 7 8    0 3 6
    fn rotate(&mut self, direction: Direction) {
        let old = self.colors;
        let map = match direction {
            Direction::Clockwise => |i: usize| (i % 3) * 3 + (2 - i / 3),
            Direction::CounterClockwise => |i: usize| (2 - (i % 3)) * 3 + (i / 3),
        };

        for i in 0..self.colors.len() {
            self.colors[map(i)] = old[i];
        }
    }

    /// Change the color of a square
    fn change_color(&mut self, color: Color, index: usize) {
        self.colors[index] = color;
    }
}

// Struct to abstract the adjacent faces
struct AdjEdge {
    side: Side,
    indices: [usize; 3],
}

#[derive(Clone)]
pub struct Cube {
    pub faces: [Face; 6],
}

impl Index<Side> for Cube {
    type Output = Face;

    fn index(&self, side: Side) -> &Self::Output {
        &self.faces[side.index()]
    }
}

impl IndexMut<Side> for Cube {
    fn index_mut(&mut self, side: Side) -> &mut Self::Output {
        &mut self.faces[side.index()]
    }
}

impl Cube {
    pub fn new() -> Self {
        Self {
            faces: [
                Face::new(Color::White),
                Face::new(Color::Yellow),
                Face::new(Color::Red),
                Face::new(Color::Orange),
                Face::new(Color::Green),
                Face::new(Color::Blue),
            ],
        }
    }

    // Helper for rotate()
    fn rotate_edges(&mut self, side: Side) {
        let adj = Self::get_adj_edges(side);

        // Salviamo i colori dell'ultimo bordo (il 4°) per non sovrascriverli
        let last_colors = [
            self[adj[3].side].colors[adj[3].indices[0]],
            self[adj[3].side].colors[adj[3].indices[1]],
            self[adj[3].side].colors[adj[3].indices[2]],
        ];

        // Spostiamo i colori a catena (3 -> 2, 2 -> 1, 1 -> 0)
        // Usiamo rev() per non sovrascrivere i dati prima di averli spostati
        for i in (1..4).rev() {
            let source_side = adj[i - 1].side;
            let source_indices = adj[i - 1].indices;
            let target_side = adj[i].side;
            let target_indices = adj[i].indices;

            for k in 0..3 {
                self[target_side].colors[target_indices[k]] =
                    self[source_side].colors[source_indices[k]];
            }
        }

        // Infine, mettiamo i colori salvati nel primo bordo
        for k in 0..3 {
            self[adj[0].side].colors[adj[0].indices[k]] = last_colors[k];
        }
    }

    // Rotate the front face 90 degrees
    pub fn rotate(&mut self, side: Side, direction: Direction) {
        // 1. Ruota la faccia stessa
        // 1. Rotate the face itself
        self[side].rotate(direction);

        // 2. Rotate the adjacent faces
        let repeat = match direction {
            Direction::Clockwise => 1,
            Direction::CounterClockwise => 3,
        };

        for _ in 0..repeat {
            self.rotate_edges(side);
        }
    }

    // Cycle the color of a square
    pub fn cycle_color(&mut self, side: Side, index: usize) {
        self[side].colors[index] = self[side].colors[index].next();
    }

    // Return the adjacent faces of a given side
    // helper function
    #[rustfmt::skip]
    fn get_adj_edges(side: Side) -> [AdjEdge; 4] {
        match side {
            Side::Up => [
                AdjEdge { side: Side::Back,  indices: [2, 1, 0] },
                AdjEdge { side: Side::Right, indices: [2, 1, 0] },
                AdjEdge { side: Side::Front, indices: [2, 1, 0] },
                AdjEdge { side: Side::Left,  indices: [2, 1, 0] },
            ],
            Side::Down => [
                AdjEdge { side: Side::Front, indices: [6, 7, 8] },
                AdjEdge { side: Side::Right, indices: [6, 7, 8] },
                AdjEdge { side: Side::Back,  indices: [6, 7, 8] },
                AdjEdge { side: Side::Left,  indices: [6, 7, 8] },
            ],
            Side::Front => [
                AdjEdge { side: Side::Up,    indices: [6, 7, 8] },
                AdjEdge { side: Side::Right, indices: [0, 3, 6] },
                AdjEdge { side: Side::Down,  indices: [2, 1, 0] },
                AdjEdge { side: Side::Left,  indices: [8, 5, 2] },
            ],
            Side::Back => [
                AdjEdge { side: Side::Up,    indices: [2, 1, 0] },
                AdjEdge { side: Side::Left,  indices: [0, 3, 6] },
                AdjEdge { side: Side::Down,  indices: [6, 7, 8] },
                AdjEdge { side: Side::Right, indices: [8, 5, 2] },
            ],
            Side::Left => [
                AdjEdge { side: Side::Up,    indices: [0, 3, 6] },
                AdjEdge { side: Side::Front, indices: [0, 3, 6] },
                AdjEdge { side: Side::Down,  indices: [0, 3, 6] },
                AdjEdge { side: Side::Back,  indices: [8, 5, 2] },
            ],
            Side::Right => [
                AdjEdge { side: Side::Up,    indices: [8, 5, 2] },
                AdjEdge { side: Side::Back,  indices: [0, 3, 6] },
                AdjEdge { side: Side::Down,  indices: [8, 5, 2] },
                AdjEdge { side: Side::Front, indices: [8, 5, 2] },
            ],
        } 
    }
}
