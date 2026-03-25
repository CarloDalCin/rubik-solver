use dioxus::prelude::*;
use crate::logic::{Cube, Color, Face};

pub fn view(cx: Scope) -> Element {
    // In Dioxus, use_state permette di mantenere lo stato dell'applicazione
    let cube = use_state(cx, || Cube::new());

    cx.render(rsx! {
        style { "{include_str!(\"style.css\")}" }
        div { class: "container",
            h1 { "Rubik's Solver" }
            
            div { class: "cube-grid",
                div { class: "empty" }
                render_face(cx, &cube.up) // Top
                div { class: "empty" }
                div { class: "empty" }

                render_face(cx, &cube.left)
                render_face(cx, &cube.front)
                render_face(cx, &cube.right)
                render_face(cx, &cube.back)

                div { class: "empty" }
                render_face(cx, &cube.down) // Bottom
                div { class: "empty" }
                div { class: "empty" }
            }

            div { class: "controls",
                button { 
                    onclick: move |_| {
                        let mut new_cube = (**cube).clone();
                        new_cube.move_f();
                        cube.set(new_cube);
                    },
                    "Rotate Front (F)" 
                }
            }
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
