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

    fn iter() -> impl Iterator<Item = Self> {
        use Color::*;
        [White, Yellow, Red, Orange, Green, Blue].into_iter()
    }

    fn index(&self) -> usize {
        Color::iter().position(|c| c == *self).unwrap()
    }
}

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Direction {
    Clockwise,
    CounterClockwise,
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

#[derive(Clone)]
pub struct Cube {
    pub up: Face,
    pub down: Face,
    pub left: Face,
    pub right: Face,
    pub front: Face,
    pub back: Face,
}

impl Cube {
    pub fn new() -> Self {
        Self {
            up: Face::new(Color::White),
            down: Face::new(Color::Yellow),
            left: Face::new(Color::Green),
            right: Face::new(Color::Blue),
            front: Face::new(Color::Red),
            back: Face::new(Color::Orange),
        }
    }

    // Esempio: Rotazione della faccia Front (F)
    pub fn move_f(&mut self) {
        self.front.rotate(Direction::Clockwise);
        // Attenzione: quando ruoti una faccia, cambiano anche i bordi delle facce adiacenti!
        // Questo è il motivo per cui la logica del cubo è complessa.
        let temp = [self.up.colors[6], self.up.colors[7], self.up.colors[8]];

        // Up <- Left
        self.up.colors[6] = self.left.colors[8];
        self.up.colors[7] = self.left.colors[5];
        self.up.colors[8] = self.left.colors[2];

        // Left <- Down
        self.left.colors[2] = self.down.colors[0];
        self.left.colors[5] = self.down.colors[1];
        self.left.colors[8] = self.down.colors[2];

        // Down <- Right
        self.down.colors[0] = self.right.colors[6];
        self.down.colors[1] = self.right.colors[3];
        self.down.colors[2] = self.right.colors[0];

        // Right <- Up
        self.right.colors[0] = temp[0];
        self.right.colors[3] = temp[1];
        self.right.colors[6] = temp[2];
    }
}
