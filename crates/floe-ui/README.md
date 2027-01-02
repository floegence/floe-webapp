# floe-ui

A small, host-independent Rust library for virtualized reading panes. It builds for native targets and wasm32-unknown-unknown without a browser, graphics context, JS bindings or file access. Applications own window events, user data, language catalogs, focus and presentation.

Use one `Viewport` per pane. Call `layout` on content or height changes, feed fractional logical pixels to `scroll`, and use `visible`, `top` and `hit` in the same coordinate system. `reveal` keeps a keyboard selection visible. The thumb is a position indicator.

Initialize each Canvas with an opaque fill. Paint in logical pixels using RGBA colors (red in the high byte), then present the resulting RGBA8 buffer at its physical size. Allocation is limited to 16 megapixels (16,777,216 pixels), 16,384 pixels per side and integer scales 1 through 3. Labels clip to their own rectangles. Use a trusted, bundled font with the required glyphs and weights. The glyph cache is bounded, missing glyphs use a square or the font's missing glyph, and line drawing is capped at 16 KiB. Wrap bounded left-to-right paragraphs separately. Hosts own paragraph limits and line breaking at explicit newlines. Full bidi, font fallback and CSS are outside this API.

Use `FileGrid` with the file panel width, the default root font size and a row viewport with `FileGrid::PITCH`. Paint and hit-test the same tile rectangles so gaps remain inactive. `FileIcon` provides common artwork rasterized from the same approved SVG paths and palette as FileBrowser. Cache icons at the host scale, and discard them on size or theme changes. Only pass trusted application artwork to `Icon::from_svg`. Regenerate both outputs from the repository root with `node scripts/generate-file-icon-artwork.mjs`.

Run in this directory with the corresponding Rust target installed.

```sh
cargo fmt --check
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked --target wasm32-unknown-unknown
```
