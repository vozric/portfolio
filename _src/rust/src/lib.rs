//! Motion for CreatorMew. The browser passes CSS pixels, seconds and input events.
//! All exported buffers are fixed in place and consumed before the next frame.
use std::{cell::RefCell, f32::consts::PI};
mod deck;

fn blend(a: f32, b: f32, rate: f32, dt: f32) -> f32 {
    a + (b - a) * (1.0 - (-rate * dt).exp())
}
fn ease(x: f32) -> f32 {
    let t = x.clamp(0., 1.);
    t * t * (3. - 2. * t)
}
const MAX_DOTS: usize = 132 * 68;
struct Field {
    age: f32,
    clock: f32,
    progress: f32,
    pointer: [f32; 2],
    goal: [f32; 2],
    ripple: [f32; 3],
    offset: f32,
    velocity: f32,
    dragging: bool,
    // First 10 floats are controls. Each point then takes four floats.
    data: [f32; MAX_DOTS * 4 + 10],
}

impl Field {
    const fn new() -> Self {
        Self {
            age: 0.,
            clock: 0.,
            progress: 0.,
            pointer: [0., 0.],
            goal: [0., 0.],
            ripple: [0.; 3],
            offset: 0.,
            velocity: 0.,
            dragging: false,
            data: [0.; MAX_DOTS * 4 + 10],
        }
    }
    fn advance(&mut self, dt: f32, w: f32, h: f32, complete: u32, intro: bool, total: u32) {
        let dt = dt.clamp(0., 0.08);
        self.age += dt;
        self.clock += dt;
        let t = self.clock;
        let [mx, my] = self.goal;
        self.pointer[0] = blend(self.pointer[0], mx, 8., dt);
        self.pointer[1] = blend(self.pointer[1], my, 8., dt);
        let [px, py] = self.pointer;
        if self.ripple[2] > 0. {
            self.ripple[2] += dt;
        }
        let [rx, ry, rt] = self.ripple;
        // One step each for Wasm, the typeface, each thumbnail and the scene.
        // Smooth completed steps only. The last segment requires a ready scene.
        let target = (complete.count_ones() as f32 / total.max(1) as f32).min(1.);
        self.progress = (self.progress + dt * 0.78).min(target).max(self.progress);
        let unit = w.min(h);
        if !self.dragging {
            self.velocity = blend(self.velocity, -unit * (0.18 + px * 0.25), 5., dt);
            self.offset += self.velocity * dt;
        }
        let enter = (1. - (self.age / 0.49).min(1.)).powi(3);
        self.data[0] = self.progress;
        self.data[1] = self.offset + enter * w * 0.69;
        self.data[2] = -2.1 + py * 1.1 - enter * 7.;
        self.data[3] = px * 15.;
        self.data[4] = py * 4. + (t * 3.).sin() * 3.;
        self.data[5] = px * 22.;
        self.data[6] = py * (-16.);
        self.data[7] = 1. - enter;
        self.data[8] = 1. - 0.94 * (1. - ((self.age % 3.8 - 0.94) / 0.078).abs()).max(0.);
        // Two sheets of light in perspective. The centre stays clear for the belt.
        let cols = if w < 610. {
            66
        } else if intro {
            132
        } else {
            100
        };
        let rows = if intro { 34 } else { 22 };
        let pointer_x = (0.5 + px * 0.5) * w;
        let pointer_y = (0.5 + py * 0.5) * h;
        let mut n = 0;
        for side in [-1., 1.] {
            for j in 0..rows {
                let f = j as f32 / rows as f32;
                let depth = 0.36 + 0.64 * f * f;
                let row = f * 6.5 + side * 0.41;
                let horizon = 0.014 + f * f * 0.49;
                let edge = (1. - ease((f - 0.83) * 6.)) * ease(f * 9.);
                let span = 1.15 + 0.48 * depth;
                let scale = (unit / 800.).clamp(0.65, 1.4);
                for i in 0..cols {
                    let u = i as f32 / cols as f32 - 0.5;
                    let phase = u * 11. + side * 0.52;
                    let a = (phase + row - t * 0.65).sin();
                    let b = (phase * 1.9 - row * 0.78 + t * 0.49).cos();
                    let c = (0.72 * phase + row * 1.21 + t * 0.92).sin();
                    let mut x = w * (0.5 + u * span + px * depth * 0.062 + 0.017 * c);
                    let mut y = h
                        * (0.5
                            + side * (0.5 - horizon + 0.10 * a + 0.044 * b + 0.04 * c)
                            + py * depth * 0.07);
                    if !intro {
                        y += side * h * 0.08;
                    }
                    let dx = x - pointer_x;
                    let dy = y - pointer_y;
                    let heat = (1. - (dx * dx + dy * dy) / (unit * 0.31).powi(2))
                        .max(0.)
                        .powi(3);
                    x += dx * heat * 0.76;
                    y += dy * heat * 0.76;
                    let mut pulse = 0.;
                    if rt > 0. && rt < 1.6 {
                        let r = ((x - rx).powi(2) + (y - ry).powi(2)).sqrt() / unit;
                        let z = (r - rt * 0.84) * 16.;
                        pulse = (1. - z.abs() * 0.35).max(0.) * (1. - rt / 1.6);
                        y += z.sin() * pulse * unit * 0.068;
                    }
                    if x < -4. || x > w + 4. || y < -4. || y > h + 4. {
                        continue;
                    }
                    let intensity =
                        (0.25 + 0.17 * a + 0.15 * b + 0.08 * c + 0.65 * heat + 1.25 * pulse)
                            .clamp(0.04, 1.);
                    let size = (0.65 + depth * 2.1 + intensity * 1.1) * scale;
                    let alpha = edge * intensity * (if intro { 0.98 } else { 0.38 + heat * 0.3 });
                    let k = 10 + n * 4;
                    self.data[k..k + 4].copy_from_slice(&[x, y, size, alpha]);
                    n += 1;
                }
            }
        }
        self.data[9] = n as f32;
    }
}

thread_local! {
    static FIELD: RefCell<Field> = const {RefCell::new(Field::new())};
}
#[no_mangle]
pub extern "C" fn restart() {
    FIELD.with(|f| {
        let mut s = f.borrow_mut();
        s.age = 0.;
        s.progress = 0.;
        s.velocity = 0.;
        s.offset = 0.;
        s.dragging = false;
    });
}
#[no_mangle]
pub extern "C" fn drag_belt(dx: f32, dt: f32, pressed: bool) {
    FIELD.with(|f| {
        let mut s = f.borrow_mut();
        if pressed {
            s.offset += dx;
            s.velocity = (dx / dt.max(0.008)).clamp(-2600., 2600.);
        } else if dt > 0.12 {
            s.velocity = 0.;
        }
        s.dragging = pressed;
    });
}
#[no_mangle]
pub extern "C" fn point(x: f32, y: f32) {
    FIELD.with(|f| f.borrow_mut().goal = [x.clamp(-1., 1.), y.clamp(-1., 1.)]);
}
#[no_mangle]
pub extern "C" fn tap(x: f32, y: f32) {
    FIELD.with(|f| {
        let mut s = f.borrow_mut();
        s.ripple = [x, y, f32::EPSILON];
        s.velocity -= 520.;
    });
}
#[no_mangle]
pub extern "C" fn field(dt: f32, w: f32, h: f32, complete: u32, intro: bool, total: u32) -> *const f32 {
    FIELD.with(|f| {
        let mut s = f.borrow_mut();
        s.advance(dt, w.max(1.), h.max(1.), complete, intro, total);
        s.data.as_ptr()
    })
}
