# floe-ui

With default features this library provides host-independent Rust primitives for virtualized surfaces and interactive controls. It builds for native targets and wasm32-unknown-unknown without a browser, graphics context, JS bindings or file access. Applications own window events, user data, language catalogs, focus and presentation. The optional [app feature](../README.md) adds a shared application runtime and platform hosts.

Use one `Viewport` per pane. Call `layout` on content or height changes, feed fractional logical pixels to `scroll`, and use `visible`, `top` and `hit` in the same coordinate system. `reveal` keeps a keyboard selection visible. The thumb is a position indicator.

Initialize each Canvas with an opaque fill. Paint in logical pixels using RGBA colors (red in the high byte), then present the resulting RGBA8 buffer at its physical size. Allocation is limited to 16 megapixels (16,777,216 pixels), 16,384 pixels per side and integer scales 1 through 3. Labels clip to their own rectangles. Use a trusted, bundled font with the required glyphs and weights. The glyph cache is bounded, missing glyphs use a square or the font's missing glyph, and line drawing is capped at 16 KiB. Wrap bounded left-to-right paragraphs separately. Hosts own paragraph limits and line breaking at explicit newlines. Full bidi, font fallback and CSS are outside this API.

Use `FileGrid` with the file panel width, the default root font size and a row viewport with `FileGrid::PITCH`. Paint and hit-test the same tile rectangles so gaps remain inactive. `FileIcon` provides common artwork rasterized from the same approved SVG paths and palette as FileBrowser. Cache icons at the host scale, and discard them on size or theme changes. Only pass trusted application artwork to `Icon::from_svg`. Regenerate both outputs from the repository root with `node scripts/generate-file-icon-artwork.mjs`.

Use `Grid` to place visible cells with explicit gaps. Paint a `Control` through `Palette::control` and use its returned foreground for child labels and icons. Pass selection, keyboard focus and hover intensity independently. Register only interactive, clipped rectangles in a `HitMap` in paint order. Resolve pointer events against the displayed frame ID and validate the stable action identity against current data before activation.

Drive `Motion` and keyed `Hover` transitions with elapsed milliseconds from the host's monotonic clock. Use `FAST_MS` for pointer feedback and `BASE_MS` for navigation. These transitions use the Web shell's ease-out curve, preserve the last sample on reversal and support immediate settling for reduced motion. Request another frame only while a transition is active.

Run in this directory with the corresponding Rust target installed.

```sh
cargo fmt --check
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked --target wasm32-unknown-unknown
```
