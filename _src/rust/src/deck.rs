use super::{blend, ease, RefCell, PI};
struct Deck {
    elapsed: f32,
    arrival: f32,
    swipe: f32,
    x: f32,
    y: f32,
    // root transform, three screens, four stars, key light and dust
    frame: [f32; 56],
}
const POSES: [[f32; 7]; 3] = [
    [0., 0., 0., 0.077, -0.19, 0.034, 1.],
    [0.16, 0.18, -0.48, 0.05, -0.12, 0.104, 0.44],
    [0.22, 0.30, -0.94, 0.038, -0.15, 0.166, 0.19],
];
const SPARKS: [[f32; 3]; 4] = [
    [-3.24, -1.48, 0.9],
    [2.96, 1.92, 1.],
    [3.44, 1.39, 0.42],
    [-3.37, -0.93, 0.75],
];
thread_local! {
    static DECK:RefCell<Deck>=const{RefCell::new(Deck{elapsed:0.,arrival:0.,swipe:0.,x:0.,y:0.,frame:[0.;56]})};
}

#[no_mangle]
pub extern "C" fn pose(
    dt: f32,
    moving: bool,
    px: f32,
    py: f32,
    swipe: f32,
    scroll: f32,
    s: f32,
    dir: f32,
) -> *const f32 {
    DECK.with(|state| {
        let d = &mut *state.borrow_mut();
        if moving {
            d.arrival = (d.arrival + dt / 1.08).min(1.);
            d.elapsed += dt;
            d.x = blend(d.x, px, 6., dt);
            d.y = blend(d.y, py, 6., dt);
            d.swipe = blend(d.swipe, swipe, 14., dt);
        } else {
            d.arrival = 1.;
            d.elapsed = 0.;
            d.swipe = 0.;
            d.x = 0.;
            d.y = 0.;
        }
        let (x, y, pull, clock) = (d.x, d.y, d.swipe, d.elapsed);
        let intro = (1. - d.arrival).powi(3);
        let t = ease(s);
        let swing = (PI * t).sin();
        let out = &mut d.frame;
        out[..6].copy_from_slice(&[
            pull * 2.2 + intro * 1.25,
            (clock * 1.8).sin() * 0.065 + scroll * 0.42 - intro * 0.92,
            -scroll * 0.9 - 2.8 * intro,
            -y * 0.105 + scroll * 0.55 + intro * 0.34,
            x * 0.22 + (clock * 0.8).sin() * 0.055 + pull * 0.48 - intro * 0.88,
            -x * 0.021 + pull * 0.13 - intro * 0.24,
        ]);
        for i in 0..3 {
            let k = 6 + i * 8;
            let from = POSES[i];
            let to = POSES[(i + 2) % 3];
            for j in 0..7 {
                out[k + j] = from[j] + (to[j] - from[j]) * t;
            }
            out[k + 7] = 1.;
            if i == 0 && s > 0. {
                let arc = ease(s * 1.7);
                out[k..k + 6].copy_from_slice(&[
                    -dir * 4.1 * arc,
                    arc,
                    1.55 * arc,
                    0.08 + arc * 0.24,
                    -0.19 - dir * arc * 0.74,
                    0.034 + dir * arc * 0.23,
                ]);
                out[k + 7] = 1. - arc * arc;
            } else {
                out[k] += dir * swing * 0.47;
                out[k + 1] -= swing * 0.14;
                out[k + 4] += dir * swing * 0.2;
                out[k + 5] += i as f32 * 0.09 * (d.arrival * PI).sin() - dir * swing * 0.082;
            }
        }
        for (i, [bx, by, z]) in SPARKS.into_iter().enumerate() {
            let k = 30 + 6 * i;
            let a = clock * 1.6 + i as f32 * 2.;
            out[k..k + 6].copy_from_slice(&[
                bx + x * z * 0.14 + a.cos() * 0.046,
                by - y * z * 0.16 + a.sin() * 0.09,
                z + swing * 0.22,
                0.21 * a.cos(),
                clock * 0.88 + i as f32 * 0.4 + dir * t * PI * 2.,
                -0.16 + a.sin() * 0.22,
            ]);
        }
        out[54] = -3. + x * 3. + clock.sin();
        out[55] = clock * 0.022;
        out.as_ptr()
    })
}
