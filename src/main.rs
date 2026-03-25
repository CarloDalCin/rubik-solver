#![allow(non_snake_case)]
use dioxus::prelude::*;

mod logic;
mod ui;

fn main() {
    dioxus_web::launch(ui::view);
}
