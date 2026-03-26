use crate::logic::{Color, Cube, Direction, Face, Side};
use dioxus::prelude::*;

pub fn view(cx: Scope) -> Element {
    let cube = use_state(cx, || Cube::new());

    cx.render(rsx! {
        style { "{include_str!(\"style.css\")}" }
        div { class: "container",
            h1 { "Rubik's Solver" }

            div { class: "cube-grid",
                div { class: "empty" }
                render_face(cx, &cube[Side::Up]) // Top
                div { class: "empty" }
                div { class: "empty" }

                render_face(cx, &cube[Side::Left])
                render_face(cx, &cube[Side::Front])
                render_face(cx, &cube[Side::Right])
                render_face(cx, &cube[Side::Back])

                div { class: "empty" }
                render_face(cx, &cube[Side::Down]) // Bottom
                div { class: "empty" }
                div { class: "empty" }
            }
            render_controls(cx, cube)
        }
    })
}

fn render_face<'a>(cx: Scope<'a>, face: &Face) -> Element<'a> {
    cx.render(rsx! {
        div { class: "face",
            face.colors.iter().map(|color| rsx! {
                div {
                    class: "sticker",
                    style: "background-color: {color.to_css()}"
                }
            })
        }
    })
}

fn render_controls<'a>(cx: Scope<'a>, state: &'a UseState<Cube>) -> Element<'a> {
    cx.render(rsx! {
        div { class: "controls-grid",
            // Creiamo i bottoni per ogni faccia in modo programmatico
            [Side::Up, Side::Down, Side::Left, Side::Right, Side::Front, Side::Back].iter().map(|side| {
                rsx! {
                    div { class: "control-group",
                    label { "{side:?}" } // Mostra il nome della faccia (es: "Up")
                button { 
                onclick: move |_| {
                    let mut new_cube = (**state).clone();
                    new_cube.rotate(*side, Direction::Clockwise);
                    state.set(new_cube);
                },
                "↻" 
            }
                button { 
                onclick: move |_| {
                    let mut new_cube = (**state).clone();
                    new_cube.rotate(*side, Direction::CounterClockwise);
                    state.set(new_cube);
                },
                "↺" 
            }
            }
            }
            })

        // Bottone Reset separato
        button { 
            class: "reset-btn",
            onclick: move |_| state.set(Cube::new()), 
            "Reset Cube" 
        }
    }
})
}
