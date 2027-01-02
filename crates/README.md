# Floe UI application preview

The Rust workspace is independent of the TypeScript packages. The default [floe-ui](floe-ui/README.md) library exports drawing and interaction primitives. Enable `app` to use the declarative application API. The executable in [examples/gallery](examples/gallery/src/main.rs) has one direct dependency and one entry point for every target.

## Build and run

Use Python 3, Cargo (tested with Rust 1.100.0), the wasm32-unknown-unknown standard library for Web, and the native GPUI 0.3.0 build dependencies for your platform. Linux builds need the Wayland, X11 and font development libraries. Native packaging runs on the target OS. From this directory use a writable output directory and the project's isolated test environment.


```sh
./floe dev gallery --target web --output "$FLOEGENCE_TEST_ARTIFACTS"
./floe build gallery --target web --release --output "$FLOEGENCE_TEST_ARTIFACTS"
./floe dev gallery --target macos --output "$FLOEGENCE_TEST_ARTIFACTS"
./floe build gallery --target windows --output "$FLOEGENCE_TEST_ARTIFACTS"
./floe build gallery --target linux --output "$FLOEGENCE_TEST_ARTIFACTS"
```

The web server prints its loopback URL. Stop it with Ctrl+C. Serve the Web output over HTTP(S) with the correct WASM MIME type and same-origin workers enabled. Each target directory has an asset manifest with SHA-256 digests. Native output is a local executable or macOS app bundle. Shipping, signing and installation require separate qualification.

## Create a page

`./floe new my-app` adds an example to this workspace and updates its lockfile. Implement `Application`, declare a message type, build elements in `view` and handle their messages in `update`. Use `floe_ui::launch!(MyApp)` once. Keep node and row IDs stable across sorting, filtering and width changes. Use cheap, indexed row providers for large collections. The [Overview page](examples/gallery/src/overview.rs) shows how to add a route using only shared elements. Applications own data and wording. The framework owns layout, focus, scrolling, editing bridges, animation, painting and the event loop.

## Check the application

```sh
cargo fmt --all --check
cargo test --locked --workspace
cargo clippy --locked --workspace --all-targets --features qualification -- -D warnings
cargo clippy --locked --workspace --target wasm32-unknown-unknown -- -D warnings
FLOE_SCENARIO="$PWD/benchmarks/gallery.json" FLOE_CAPTURES="$FLOEGENCE_TEST_REPORTS/native" FLOE_SIZE='[960,640]' cargo run --locked -p gallery --features qualification
node benchmarks/gallery.mjs "$URL" chromium "$FLOEGENCE_TEST_REPORTS/browser" --capture
```

Use the URL printed by the Web development server. Install the repository's pinned Playwright and the selected browser first. Repeat with `webkit` and `firefox`. Omit `--capture` to exercise the browser without screenshot instrumentation. Native replay uses an offscreen GPUI window and scoped input. Neither replay nor cross-compilation qualifies a live desktop or measures physical presentation.

The preview uses system fonts, a shared display list, Taffy layout, GPUI on desktop and a Worker with Canvas 2D and DOM accessibility/input bridges on Web. It rebuilds scenes and has limited text editing and accessibility coverage. Validate real IME, screen readers, GPU performance and resource lifetimes on each target before rolling out to end users.
