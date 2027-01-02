<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Floe Webapp, a Solid.js workspace framework for application shells, deck layouts, workbench canvases, and typed protocol wiring">
</p>

<p align="center">
  <a href="https://webapp-demo.floegence.io"><strong>Live Demo</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#quick-start">Quick Start</a>
  &nbsp;&middot;&nbsp;
  <a href="#surfaces">Surfaces</a>
  &nbsp;&middot;&nbsp;
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <code>Solid.js</code> &middot; <code>TypeScript</code> &middot; <code>Activity</code> &middot; <code>Deck</code> &middot; <code>Workbench</code>
</p>

Floe Webapp is a composable application framework for products that need more than a page and a sidebar. It provides the shared chrome, interaction contracts, workspace surfaces, and extension points behind file-centric tools, operator consoles, browser companions, and connected SaaS applications.

Your product keeps control of its routes, business state, RPC contract, and branded experience. Floe supplies the reusable system around them.

Chat Markdown supports Chinese, Japanese, and Korean emphasis around punctuation.
Custom chat renderers can reuse `createMarkdownParser` from
`@floegence/floe-webapp-core/markdown`; see the [rendering guide](docs/chat-ui-first-rendering.md).

## One Shell, Three Ways To Work

Workbench gives product-owned tools a persistent canvas with shared window chrome, navigation, themes, focus behavior, and widget lifecycle semantics. The demo opens in work mode with a clean, non-overlapping layout.

<p align="center">
  <img src="./assets/readme/workbench-dark.webp" width="100%" alt="Floe Workbench in dark mode with Terminal, Files, Flower, and Codex widgets arranged in a two-by-two workspace">
</p>

<table>
  <tr>
    <td width="50%">
      <img src="./assets/readme/activity-dark.webp" width="100%" alt="Floe Activity mode in dark theme with activity bar, file tree, and Monaco editor">
    </td>
    <td width="50%">
      <img src="./assets/readme/deck-dark.webp" width="100%" alt="Floe Deck mode in dark theme with file browser and terminal widgets">
    </td>
  </tr>
  <tr>
    <td><strong>Activity</strong><br>Familiar navigation, sidebar contributions, commands, search, settings, and focused pages.</td>
    <td><strong>Deck</strong><br>Resizable grid layouts for tools that belong side by side, with shared drag and resize behavior.</td>
  </tr>
</table>

## Why Floe

- **Start with a complete product shell.** Top bar, activity bar, sidebar, bottom bar, mobile navigation, command palette, notifications, and display modes share one layout model.
- **Compose instead of forking.** Register product pages, navigation, commands, status items, and Workbench widgets through public extension contracts.
- **Reuse real workspace surfaces.** File browsing, Monaco editing, terminal integration, chat blocks with inline image, video, audio, and isolated interactive [HTML preview canvases](docs/html-preview-canvas.md), Notes, launchpad flows, Deck, and Workbench are built to live together.
- **Keep interaction behavior coherent.** Themes, keyboard navigation, focus, local scrolling, text selection, dialogs, menus, and accessibility patterns are owned at the right surface boundary.
- **Connect only when needed.** The optional protocol package adds reconnect-aware typed RPC without coupling the UI framework to one business contract.

## Quick Start

Create a new application with the scaffolding CLI:

```bash
pnpm dlx @floegence/floe-webapp-init my-app
cd my-app
pnpm install
pnpm dev
```

For npm, run `npx @floegence/floe-webapp-init my-app`, then `npm install` and `npm run dev` in the project directory. Only `pnpm dlx` scaffolds pin the pnpm version.

The default `minimal` template starts with `FloeApp` and one page. Use the fuller reference application when you want sample pages, settings, and theme switching:

```bash
npx @floegence/floe-webapp-init my-app --template full
```

To add Floe to an existing Solid.js application:

```bash
pnpm add @floegence/floe-webapp-core solid-js
```

Add `@floegence/floe-webapp-protocol` only when the application needs Flowersec-backed sessions or typed remote capabilities. See the [getting started guide](docs/getting-started.md) for styles, providers, and a complete `FloeApp` example.

Existing applications must include the following root `package.json` constraints
before installing or updating. The CLI includes them in both templates. Monaco
0.57.0 pins DOMPurify 3.4.15; npm does not inherit dependency overrides, so the
application owns this explicit patched resolution. Keep this constraint until a
Monaco integration uses DOMPurify 3.5.1 or newer. Use Solid 1.9.17 or newer
for its patched Seroval dependency. Mermaid still requests an older KaTeX minor;
the root override selects the patched, non-deprecated 0.18.10 release. Keep that
override until Mermaid requests a patched KaTeX release itself. Run your package
manager's full audit after installation.

```json
{
  "overrides": { "dompurify": "^3.5.1", "katex": "0.18.10" },
  "pnpm": { "overrides": { "dompurify": "^3.5.1", "katex": "0.18.10" } }
}
```

## Surfaces

| Surface   | What it provides                                                                         | Start here                                       |
| --------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| App shell | `FloeApp`, `Shell`, navigation bars, panels, commands, notifications, mobile navigation  | [Getting started](docs/getting-started.md)       |
| UI system | Buttons, inputs, dialogs, dropdowns, tooltips, tabs, loading states, menus, theme tokens | [Configuration](docs/configuration.md)           |
| Workspace | File browser, launchpad, chat, editor, terminal helpers, Notes, Deck, Workbench          | [Component registry](docs/component-registry.md) |
| Protocol  | `ProtocolProvider`, `useProtocol()`, `useRpc()`, reconnect-aware typed RPC               | [Protocol](docs/protocol.md)                     |
| Boot      | Session, handshake, and bounded fetch-SSE helpers for browser runtime flows              | [Runtime](docs/runtime.md)                       |

### Activity

Use Activity mode for focused pages inside a familiar application frame. The component registry lets a product contribute sidebar views, commands, settings, and status surfaces without taking ownership of the shell implementation.

### Deck

Use Deck when several tools need stable grid placement. Floe owns snapped drag and resize behavior, shared top-bar integration, and widget chrome while product code supplies the widget bodies.

### Workbench

Use Workbench for a persistent spatial workspace. Product-defined widgets share canvas navigation, window actions, focus and selection semantics, themes, filtering, and optional projected surfaces for pixel-stable editors, terminals, and previews.

Workbench also exposes explicit APIs for centering, fitting, overview navigation, annotations, text, sticky notes, and background regions. The interaction architecture keeps canvas zoom, local scrolling, native text selection, and widget activation separate so rich embedded tools remain predictable.

## How It Fits Together

```text
Your product
  routes + business state + branded views + RPC contract
       |
       v
@floegence/floe-webapp-core
  FloeApp + registry + UI + Activity + Deck + Workbench
       |
       +---- @floegence/floe-webapp-protocol  typed remote capabilities
       |
       +---- @floegence/floe-webapp-boot      multi-window boot helpers
```

The packages are independently consumable:

| Package                           | Role                                                                      |
| --------------------------------- | ------------------------------------------------------------------------- |
| `@floegence/floe-webapp-core`     | Shell, UI primitives, workspace surfaces, themes, and extension contracts |
| `@floegence/floe-webapp-protocol` | Flowersec-aware connection state and typed RPC wiring                     |
| `@floegence/floe-webapp-boot`     | Browser session, handshake, reconnect assembly, and fetch-SSE helpers     |
| `@floegence/floe-webapp-init`     | CLI and templates for new Floe applications                               |

## Documentation

The [floe-ui Rust crate](crates/floe-ui/) provides standalone viewport and text rendering primitives for native and WebAssembly reading surfaces.

| Goal                                                                | Guide                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------ |
| Build and run the first app                                         | [Getting started](docs/getting-started.md)                   |
| Restore successful resource data while refreshing                   | [Resource cache](docs/resource-cache.md)                     |
| Own client composition and keyboard input for a remote surface      | [Remote input](docs/remote-input.md)                         |
| Configure strings, storage, keybindings, themes, and shell defaults | [Configuration](docs/configuration.md)                       |
| Register views, commands, navigation, and status contributions      | [Component registry](docs/component-registry.md)             |
| Understand wheel, focus, activation, and selection ownership        | [Interaction architecture](docs/interaction-architecture.md) |
| Adopt the shared accessibility baseline                             | [Accessibility](docs/accessibility.md)                       |
| Connect sessions and typed RPC contracts                            | [Protocol](docs/protocol.md)                                 |
| Build multi-window and sandbox launch flows                         | [Runtime](docs/runtime.md)                                   |
| Work with canonical picker paths                                    | [Picker path semantics](docs/picker-paths.md)                |

### Compound graph packing

The `graph` entry point accepts `GraphLayoutOptions.aspectRatio` for compact
automatic layout of independent objects and group members. Each containment
level is laid out as peers at the requested width-to-height ratio, then the
complete graph is routed with its original identities and ports. Connected
relationships retain their flow direction; packing never adds relationships.
Saved positions and inspection anchors keep their existing contracts. Omit the
option to retain the default hierarchical layout.

Packed and positioned graphs use joint orthogonal routing through
libavoid. Free connections use the available spans on all four node and group
borders, avoid intervening objects, and separate shared segments into lanes.
Automatic anchors include clear corridors beside obstacle boundaries. Their
border choices are resolved jointly, so independent fan-in connections can
reach different parts of a group without being forced across one another.
Explicit port sides remain fixed.
Set `GraphLayoutOptions.edgeClearance` to adjust obstacle spacing for routed
connectors without moving nodes or changing their port anchors. It accepts
finite nonnegative world units and defaults to 4. Setting it also opts the
default hierarchical layout into joint routing; routes may extend beyond the
node bounds and contribute to the graph bounds.

## Develop This Repository

Use Node.js `24.20.0` from `.node-version`. The repository launcher selects Corepack `0.37.0` from `.corepack-version` and pnpm `10.34.10` from `package.json` without changing global tools.

```bash
./scripts/bin/pnpm install --frozen-lockfile
./scripts/bin/pnpm dev
```

Useful commands:

```bash
./scripts/bin/pnpm dev:dist  # run the demo against built package outputs
make check                   # lint, typecheck, test, build, and verify distributions
```

The development lint engine uses ESLint 10 with the ESLint 9 recommended rule policy. Solid lint supports that engine. The pnpm override selects minimatch 11.0.25 for affected development dependencies.

The live workspace development server imports `packages/*` source directly for fast startup and HMR. For the Cloudflare Pages demo, build with `./scripts/bin/pnpm build:demo` and publish `apps/demo/dist` with `NODE_VERSION=24.20.0`.

<details>
<summary><strong>AI coding agents</strong></summary>

Load the repository-local Floe skill before implementation:

- `skills/floe-webapp/SKILL.md`
- `skills/floe-webapp/references/playbooks.md`

Scaffolded projects include the same skill package at `./skills/floe-webapp`.

</details>

## Accessibility

Floe targets a reusable WCAG 2.2 AA baseline for shared shell chrome and core interaction primitives. Tabs, menus, dialogs, skip links, landmarks, keyboard navigation, focus ownership, and mobile navigation are designed as framework contracts so downstream products can extend them consistently.

## File icon artwork

The shared file browser includes the reviewed source-code, project, design, office, installer, media and archive icon catalog. JSON, YAML and TOML have distinct outlined labels; product formats retain their product palettes across shell themes. `FileItemIcon` accepts an optional `size` in pixels (default 24): sizes up to 20 use compact artwork. Built-in list, tree and picker views use 16 px; the grid uses 40 px. Custom icon overrides and symbolic-link decorations retain precedence. Directory packages such as `.xcodeproj`, `.xcassets` and `.app` remain navigable directories with specific artwork.

Filename rules match exact names, patterns and the longest registered suffix before an extension hint for extensionless entries. The icon catalog identifies naming conventions; archive extraction and file preview support remain separate capabilities. The approved standalone study is retained only as a private regression fixture at `packages/core/test/fixtures/approved-file-icons.html`; it is not shipped in the demo. Tests verify all 156 approved families against frozen compact/detail geometry, palettes and matching rules; existing generic code aliases remain supported as an additional family.

## License

[MIT](LICENSE)

### Standalone first-party documents

Import `@floegence/floe-webapp-core/standalone.css` for lightweight host-owned
windows that do not render the shell. It includes the same built-in theme tokens,
typography and shape tokens, surface material, and input focus rules. Desktop
controls use 28px inline and 32px default sizes; control text uses 12px/18px and body
text uses 12px/20px. Ordinary list and navigation rows occupy 28px in total.
Virtual file lists measure that same CSS row geometry for scroll offsets and reveal.
The shared line and control-height tokens let product layouts
use the same scale without changing the root font size. Settings use compact
16px page headings and naturally wrapping rows. On coarse pointers, standard
buttons and fields keep at least 44px targets, navigation retains 13px/20px,
body text retains 14px/22px, and editable fields use at least 16px text.
These rules do not scale editor, terminal, or embedded app content.
Set `.light`
or `.dark`, `data-floe-shell-theme`, and `data-floe-surface-style` on the document
root; declare `data-floe-surface` on each visible material boundary. Host code
owns layout, locale and actions. Do not inject these styles into third-party
application documents. This entry contains no renderer JavaScript or utility scan.

### Inline Markdown code

Inline code consumes the paired `--inline-code-foreground` and
`--inline-code-background` theme tokens. Every built-in shell theme supplies
its own saturated blue, teal, ochre, or gold foreground on a quiet fill, including
Classic and both High Contrast presets. Reference accents avoid purple and remain
visually distinct from ordinary body text.
The shared renderer uses a borderless, wrapping code span; fenced code keeps its
separate surface and highlighting. Native text selection remains available, and
forced-colors mode uses system colors. Product Markdown renderers can consume the
same pair without keeping a second theme palette. Custom presets created with
`createShellThemePreset` may provide `inlineCode: { foreground, background }`;
omitting it uses that custom palette's foreground and muted surface.

### Floating window identity

`FloatingWindow` accepts an optional `titleIcon` beside its plain-text `title`.
The icon is decorative and excluded from the window's accessible name. The
identity remains part of the shared drag region; `headerActions` and native
window controls retain their own pointer and keyboard ownership.
Nested menus and dialogs own Escape before the containing window can close.
Selection controls also retain focus on their trigger and close only their
listbox on the first Escape. A second Escape closes the focused window; consumed
Escape events and active text composition never dismiss it.

### Whole-window status surfaces

`@floegence/floe-webapp-core/window-status.css` provides the opt-in
`floe-window-status` layout and its `__content`, `__illustration`, `__identity`,
`__title`, `__description`, `__activity`, `__label`, `__actions`, `__button`,
`__details`, and `__form` slots. Mount it inside a positioned host-window root.
It is not a dialog or a Workbench/floating-window material. The default backdrop
is opaque; only `data-backdrop="workspace"` enables one 8 px glass layer over a
retained, inert workspace. Access gates always use the opaque default. Hosts own
inertness, focus, operation state, accessible names, localization, and actions.

Load normal Floe theme styles or `standalone.css` first. Standalone documents
can inline the published `progress-shimmer.css` with their selected Floe theme
tokens; it is also included by the standard style entries. Mark only active
working text with `data-floe-progress-shimmer="text"` and remove it on settlement.
This preserves one accessible text copy and respects reduced motion and forced
colors. During a shared drag or resize interaction, shimmer holds its current
phase and resumes afterward; content and operation state keep updating. Do not add
spinning icons or animated progress bars to this surface.

The browser-neutral `@floegence/floe-webapp-core/window-status` entry exports
`windowStatusIllustrationSvg('access' | 'editor' | 'service')` and
`windowStatusRefreshSvg`. These are trusted, fixed SVG strings without user
input, scripts, or renderer dependencies. The retry artwork shares geometry
with the renderer's `Refresh` icon. Hosts must escape their own dynamic copy.

### Desktop chrome ends at the content area

`Shell` has no global desktop status bar. Shell-wide chrome stops at the content
area, so per-widget and per-page affordances own everything below it and host
apps place their own status language where it belongs. `BottomBarCompanion`
remains available and accepts a measurable layout anchor, including an
independent anchor inside `AppViewport`. Set `anchorEdge="top"` for a disclosure
that grows down from the header. `Shell` and `DisplayModePageShell` accept a
`topBarAccessory` render function in place of the default command button;
the header keeps its standard height and command bindings remain registered.

### Stable observed lists

Use the exported KeyedFor from @floegence/floe-webapp-core/ui when immutable
observations replace list objects while users interact with their controls.
The each prop supplies the current list; by returns a unique string or number
identity. Children receive item and index accessors. Read these in reactive
properties and event handlers so retained nodes use current labels, permissions
and callbacks. Removed identities dispose their owners; duplicate identities are
rejected. Stepper applies this contract to StepItem.id.

Anchored popup motion follows the resolved opening side, including viewport flips:
menus above their trigger rise from the bottom edge, menus below descend from the
top edge, and side panels move away from their anchor. `SurfaceAnchoredLayer`
provides the placement for its direct `.floe-floating-menu` child; Dropdown and
Popover use the same motion rules. Closing returns toward the anchor. Clamped
edge panels fade in place, and reduced-motion preferences suppress travel.

Segmented controls use one moving selected face, with interrupted selections continuing from their current position. Labels and native radio state update immediately; reduced motion and forced colors settle directly. Geometry follows option resizing in local CSS pixels, including inside scaled Workbench surfaces.

The shared [`PromptCard`](docs/business-controls.md#contextual-prompt-card) provides compact, immediately editable contextual questions with retained directional motion and host-owned drafts. `capturePromptCardAnchor` preserves a control’s viewport position across menu dismissal and asynchronous preparation.

Contextual host actions use `ContextMenuActions` from `/ui`: capture the origin once,
contribute to existing menus, and provide a scoped fallback on blank surfaces. See
[the interaction contract](docs/interaction-architecture.md#context-menu-actions).
Floating previews preserve embedded menu focus throughout pointer activation,
including Shadow DOM menus, so contextual actions can open their prompt reliably.

### Retained document previews

`RetainedPanel` from `@floegence/floe-webapp-core/ui` overlays a positioned host
viewport and switches visibility without removing inactive documents from layout.
It preserves iframe identity and scroll, and marks inactive content inert and
ARIA-hidden. Hosts retain stable DOM order, own disposal and pass activation to
embedded renderers; do not combine this primitive with `hidden`/`display:none`.

`SandboxedHtmlFrame` exposes `renderPending`, `onPresentationStateChange` and
`active`. Each source revision stays noninteractive behind the host's localized
pending surface until its private document-load message and rendering opportunities
complete. This signals initial document presentation, not completion of arbitrary
asynchronous application code. Superseded documents cannot release the pending
surface or publish stale link errors. Inactive HTML pauses native audio/video;
reactivation never autoplays. Scripts and canvases are not forcibly suspended.
The opaque sandbox, CSP and trusted user-activated link boundary remain unchanged.

Anchored menus may set `align="start"` or `align="end"` to follow the logical
edge of their trigger instead of its changing center. The default remains
centered; all alignments retain surface boundary clamping and side placement.

### Document search and retained editor surfaces

`createTextSearch` and `TextSearchBar` provide scoped literal search over rendered text.
Pass the content element, optional local scroll viewport, document identity and active
state; pass localized labels to the bar. Wire `onKeyDown` on the owning surface and
`show(trigger)` to its search button. Search highlights preserve the DOM and reading
selection, match across inline formatting, skip controls and hidden content, and retain
queries while inactive. Source replacement resets the search.

`RetainedPanel` suppresses the whole inactive painted subtree, including descendants
that explicitly declare visibility, without changing layout or remounting documents.
`CodeEditor` observes live options before asynchronous initialization and applies later
read-only changes without replacing the editor or its model. The default remains
read-only; editable consumers must explicitly provide their current admission state.
Acceptance: `node scripts/check-editor-options-browser.mjs --dist`.

`CodeEditor` keeps Monaco pointer tooltips within the target editor and uses intrinsic
hover widths so right-edge placement cannot wrap over the hovered control.

Acceptance: `node scripts/check-editor-preview-browser.mjs` and
`node scripts/check-text-search-browser.mjs --all`.

### Appearance settings

Use the controlled `ThemePicker` from `@floegence/floe-webapp-core/ui` for inline
appearance settings. Supply localized mode/preset labels and callbacks; the host
owns persistence, pending admission and failures. Its intrinsic mode rail and
responsive preview grid share the control scale, keyboard navigation and reduced
motion/forced-color behavior. Settings navigation indicates selection through the
row background and the text and icon colors. Labels retain their typography and
position. Keyboard focus remains independently visible.

### Settings disclosures

`SettingsDisclosure` from the `ui` entry groups optional settings in the same
rounded surface as `SettingsList`. Use `title`, optional `description`, controlled
`open`/`onOpenChange` or `defaultOpen`, and children. The entire header is a keyboard
button with an animated chevron and `aria-expanded`/`aria-controls`. Both directions
animate natural content height using Floe motion tokens; reduced motion settles
immediately. Nested and changing content stays in normal flow without fixed-height
limits. Content mounts on first expansion and retains its owner thereafter. Closing
makes the panel inert and accessibility-hidden immediately and returns contained
focus to the trigger. Hosts remain responsible for admission and visibility of
portalled controls; use the same authoritative `open` state for those controls.

Scaffold templates pin Rollup 4.68.1 in both package-manager overrides: the 4.68.2 registry tarball returns 404 as of 2026-11-09. Revisit this pin when a verified successor is available; packed-consumer installation and audit remain required.

### Image annotations

`@floegence/floe-webapp-core/image-annotation` exposes `ImageAnnotationSurface`, original-image pixel geometry and `annotateImage`. Hosts own image capture, identity, draft persistence and submission. Click selects a point, drag selects a rectangle, handles resize, and arrow keys move by one original pixel (Shift: ten). The fitted surface uses the full viewport without a reserved scrollbar; zoomed views retain stable scrolling. The surface fits the image without including letterboxing in selection coordinates; `zoom` enlarges the same image and its overlay in a scrollable viewport; `panning` enables mouse/touch dragging without editing the annotation. `cursor` optionally fixes the pointer across selection, numbered pins, resize handles and panning (for example, `cursor="default"` for visual review); omitting it retains the contextual cursors. `label` is supplied by the host localization. The PNG exporter uses the identical numeric overlay and retains original image dimensions. No iframe access, live capture or object tracking is implied.

Image review surfaces can pass ordered `annotations`, an `activeIndex`, and
`onSelect` to `ImageAnnotationSurface`. When placing new annotations, a click on a pin selects it and a drag from that same pin creates a rectangle. Keep `annotation` and `onChange` bound to
the active selection; pass the same ordered list to `annotateImage` to export
matching numbered markers. Coordinates remain original-image pixels; lists
are limited to 99 markers.
Fine blue outlines, a subtle region fill and compact numbered badges keep the
underlying content readable. A white halo preserves contrast on dark images;
the exported PNG uses the same styling as the interactive surface.

InfiniteCanvas keeps one authoritative transformed viewport. Its host clips overflow without native scrolling, so keyboard focus and scroll-into-view cannot offset world coordinates. Local scrolling remains owned by explicitly constrained content surfaces.
