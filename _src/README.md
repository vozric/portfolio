# CreatorMew portfolio

GitHub Pages serves the files at the repository root. From the root, run
`python -m http.server 4173 --bind 127.0.0.1` and open http://127.0.0.1:4173/.

## Editing the site

Edit `page.html` for the page structure and prices, `content.json` for the contact link, review and terms, and `build.cjs` for the project list. Keep the pricing cards and calculator rates in sync.

The gallery uses Three.js in `deck.js`. The intro, gallery controls and pricing animations use `intro.js` and `start.js`. The Play Menu, sound controls, cat and calculator use `extras.js`. Styles live in `motion.css` and `extras.css`.

Run these commands from `_src` with Node.js and npm installed.

```sh
npm ci
node build.cjs
```

Commit the updated site files in the root along with the source changes. The build also creates an offline copy at `_src/CreatorMew-Rust.html` for local use.

## Rust motion

The build reuses the checked-in `mew.wasm` unless a compiled copy exists in the Rust release directory. After editing `rust/src/lib.rs` or `rust/src/deck.rs`, run these commands from `_src`.

```sh
rustup target add wasm32-unknown-unknown
cargo build --manifest-path rust/Cargo.toml --release --target wasm32-unknown-unknown
node build.cjs
```
