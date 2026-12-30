# Changelog

## 0.110.17

- Activity Bar clicks tolerate releases up to 12 CSS pixels outside the pressed button. Hold for 200 ms and move vertically by 10 CSS pixels to reorder. A quick swipe or release alone never starts sorting.

## 0.110.16

- Keep scrolled Activity Bar icons on the same axis as fixed actions. Activity and file views now use 2px overlay thumbs that widen to 4px on hover, keyboard focus or drag without moving content.

## 0.110.15

- OverlayScrollbars keeps the full native scroll area available. Independent horizontal and vertical thumbs expand on hover, keyboard focus and drag, with reduced-motion and forced-color support.

## 0.110.14

- Floating window resizing keeps its directional cursor across size limits without changing inherited document styles.
- Top bars expose stable row, brand and actions regions. Dropdowns accept a separate menuClass for their portaled root menu.

## 0.110.13

- HTML previews now run embedded WebAssembly while keeping JavaScript string evaluation blocked. A localized status reports browser policy violations, script errors and unhandled rejections without exposing page content.

## 0.110.12

- Floating windows reveal their edges around stationary text, keep the current header through dismissal and support releasing retained content with `onExitComplete`. Interrupted entrances no longer cut exits short.
- The folder picker restores input focus before the next paint when its popup reopens during dismissal.

## 0.110.11

- File grids and lists limit compositor travel between painted updates while keeping native scrolling and keyboard navigation. Resizing columns or text keeps the current row in view near the end of a directory.

## 0.110.10

- File grids and lists keep a bounded reserve of rows ahead of scrolling and reuse it through small reversals. Grid offsets track the rendered tile height and gap when text is enlarged.

## 0.110.9

- Workbench uses soft dimensional Dock artwork, including composition tools and compact widget headers. Scoped SVG paint keeps simultaneous instances independent. The icons entry exports DockIconTile for product artwork and matching project, automation, document and container icons.

## 0.110.8

- Activity Bar clicks survive a focus transfer from a previously opened page while preserving cancellation on window blur, capture loss and drag.

## 0.110.7

- Activity Bar buttons show an immediate press state and select without a background fade. Hover keeps its soft transition. Canceled presses and drags leave the active page unchanged.
- File icons omit unused gradients at each display size while keeping the original artwork and colors.

## 0.110.6

- Shell can present retained desktop Activity pages with their selection. Cold and mobile navigation keep the previous ordering. Rail labels wait for hover and open immediately on keyboard focus.
- Context sources can select a page without forcing layout or replacing an active nested document.

## 0.110.5

- Porcelain Light now highlights selected text in soft blue with dark lettering. Primary actions keep their graphite fill.

## 0.110.4

- Rapid clicks within a single Activity Bar button now activate it even when the pointer travels across the icon. Reordering starts only after vertical movement leaves the pressed row and meets the minimum drag distance.

## 0.110.3

- Activity Bar clicks tolerate horizontal drift and small vertical movements. Dragging starts after 8 CSS pixels of vertical travel. Label and badge updates preserve a pending click.
- The workspace and both starter templates use parse5 8.1.1 for build tooling.

## 0.110.2

- Workbench zoom now keeps compact documents at a stable layout size and settles visible frames individually. Wheel input preserves each pointer anchor, the scale display follows the live camera, and button zoom continues from the displayed scale.

## 0.110.1

- Settings navigation keeps label typography and position stable when switching categories. Selection uses the row background and text and icon colors, including in forced colors mode.

## 0.110.0

- Dropdown items can explain an unavailable action with a localized `disabledReason`.
- SplitWorkspace supports per-pane minimum sizes. Pointer and keyboard resizing preserve nested pane bounds, and hosts can use `constrainSplitWorkspace` to check available space before adding panes.

## 0.109.0

- Activity Bar items can set `tooltip: false` to keep a hover panel as the only label. Disabling a Tooltip preserves its trigger, accessible name and keyboard focus.

## 0.108.1

- Align Boot, Protocol and the Go smoke peer on Flowersec 8.3.6. The browser SDK releases stale proxy sessions when the active connection changes.

## 0.108.0

- Refine the built-in shell palettes and add High Contrast Dark. Both high-contrast modes use the same feature contract for controls, navigation, window activation and keyboard focus. Existing preset IDs and per-mode preferences are preserved.
- Tabs use a filled selection by default. Set `features.indicator.mode` to `pill` for animated full-face selection. Explicit line indicators remain available. Tab overflow, closing the last tab, compact window headers and reduced motion retain keyboard access.
- Form fields keep consistent label spacing. Buttons, menus, choices, progress, file views and shell chrome share the updated visual roles. Inactive window titles avoid a WebKit cold-start crash.
- The demo includes a live theme gallery and responsive workspace scenarios.

## 0.107.3

- Notifications wrap long file paths within the available width and preserve line breaks and selectable text. Very long details scroll independently of the dismiss button.

## 0.107.2

- Streaming Markdown keeps unfinished link destinations behind their labels inside lists and block quotes, including nested items.

## 0.107.1

- Boot and Protocol use the updated Flowersec WebSocket dependency.
- Workbench pans composite projected background regions independently, avoiding a full canvas repaint as frames, fills and hatching move.
- Document widgets can opt into `compact_zoom` to draw at the displayed size when the canvas is zoomed out. Their contents retain world-space dimensions and their frames follow the same projected coordinates.

## 0.107.0

- Public browser connections can require hybrid key exchange with a matching grant and enabled peer; HTTP Direct and Desktop private-loopback remain separate profiles.
- An unspent lease retired by the SDK no longer prevents a replacement session from connecting.

## 0.106.1

- Floating windows apply each delivered drag position immediately. Resizing still groups layout updates by animation frame.

## 0.106.0

- Chat Markdown media can opt into a reading-column layout. HTML, image and video frames follow the host width without enlarging small images or stretching audio controls.

## 0.105.4

- Chat HTML previews support host-defined byte budgets and compact, actionable terminal failures without changing inline fences or sandbox permissions.

## 0.105.3

- Boot and Protocol support Gateways that accept direct WebSocket sessions through explicitly configured forwarded ports.

## 0.105.2

- Porcelain Light pairs warm navigation with white reading surfaces, graphite Markdown references, neutral block quotes and a blue selected-theme border.

## 0.105.0

- Streaming Markdown consumers can opt into detached table-row patches and inert labels for unfinished inline links. Existing append and Worker update formats are unchanged by default.

## 0.104.1

- Established browser sessions can reconnect after network interruptions and runtime restarts. Protocol and policy failures still stop the controller.

## 0.104.0

- Upgrade the issuing control plane, tunnel and session peers together: public connections require Transport v5 and do not negotiate the older wire.
- Keep image annotation drags through native mouse capture loss. The matching pointer release commits the final geometry; cancellation or blur discards the gesture.

## 0.103.7

- Failed Markdown image previews retain the authorized remote source link alongside Retry without moving the conversation.

## 0.103.6

- Canvas panning keeps pointer capture and cursor styling local to the canvas, applies the first displacement immediately, and coalesces subsequent input before paint. Retained shell headers expose their presentation state for global dialog placement.

## 0.103.5

- Desktop shells can replace the command field with a header accessory without changing title bar height. A retained companion can expand down from its top anchor.

## 0.103.4

- Line and monitoring charts reserve space for rendered Y-axis ticks without shrinking the gutter between updates. An optional scale resolver can round the visible domain and display a single unit above the ticks without changing tooltip values.

## 0.103.3

- Theme choices retain the normal pointer and confirmed checkmark during saves. Only slow requests show a local indicator, and a rejected choice presents its error at the control.

## 0.103.2

- Publish the streaming Markdown improvement from the unpublished 0.103.1 candidate. Restore the unmodified workspace registry audit after withdrawal of the temporary build dependency advisories; generated projects retain their existing build filter behavior.

## 0.103.1

- Streaming Markdown retains short literal words in one append region between bounded checkpoints, avoiding a new inline element for every word without delaying content or changing Markdown syntax.

## 0.103.0

- Theme Studio passes a live preset accessor to custom previews. Read the accessor inside the preview component to retain view and focus while editing or comparing drafts.

## 0.102.1

- Start a standalone light or dark palette, design from the current unsaved draft, and preserve named links and host-specific overrides when re-exporting a resolved theme.

## 0.102.0

- Export independent shell themes with a complete semantic palette, window shadows, terminal overrides and ordered editor syntax rules. Read legacy theme files without changing their appearance.
- Edit searchable theme fields, named colors and references in the shared studio. Draft edits support undo and redo; host appearance features no longer require a built-in installation identity.

## 0.101.52

- Create, preview, import and export portable shell themes through the optional ThemePicker studio. Hosts can register presets at runtime and offer a theme generation action.
- Apply a verified, build-only picomatch mitigation pending an upstream release.

## 0.101.51

- On the image annotation surface, clicking a numbered pin selects it; starting a new rectangle on the same pin keeps the drag through release.

## 0.101.50

- Keep fitted annotation images at the full viewport size without reserving unused scrollbar space.
- Let contextual PromptCards avoid selected regions while respecting measured card size, visible viewport, scaled surface boundaries and the existing consumer bundle budget.

## 0.101.48

- Keep InfiniteCanvas navigation in its transformed viewport so native focus and scrolling cannot offset or clip nodes after fitting, panning or zooming. Verify the visible geometry in Chromium, WebKit and Firefox.

## 0.101.47

- Let image annotation hosts choose one consistent cursor for selection, numbered pins, resize handles and panning, while preserving contextual cursors by default.

## 0.101.46

- Refine image annotations with fine blue outlines, subtle region fills and compact numbered badges. Screen review and exported PNGs use identical markup and original-image geometry.

## 0.101.43

- Position dropdowns and nested menus from their full layout dimensions so entry motion cannot push content beyond viewport or scaled Workbench boundaries.

## 0.101.42

- Restrict inactive image-annotation hit targets to numbered pins so existing regions do not swallow overlapping new selections.

## 0.101.41

- Support ordered image annotations with selectable numbered markers and matching multi-marker PNG export. Existing single-annotation editing remains compatible.

## 0.101.28

- Await observed narrow Workbench toolbar placement in browser qualification, preserving its viewport boundary assertion across WebKit resize scheduling.

## 0.101.27

- Keep graph hover targets stable while nodes travel beneath a stationary pointer; resume on deliberate pointer movement after settlement.

## 0.101.26

- Clip entering and departing child nodes to their animating group bounds.
- Keep route-only focus updates independent of graph geometry copies for large canvases.

## 0.101.25

- Add opt-in graph layout motion with synchronized node bounds, routes and minimap, interruptible transitions and reduced-motion support.
- Retain graph owners and keyboard focus across group expansion; fade departing nodes without allowing stale interaction.
- Correct release version checks after the unpublished 0.101.24 candidate.

## 0.101.23

- Build pointer-lock browser fixture styles directly from source so clean release workers verify the opaque guidance without a preexisting dist directory.

## 0.101.22

- Stabilize image annotation measurements with visible system scrollbars; defer resize measurements outside observer delivery and retain exact coordinates across zoom. Add explicit pointer/touch panning without changing annotations.

## 0.101.21

- Give pointer-lock exit guidance an opaque theme background so it remains legible over arbitrary 3D and HTML content. Verify the computed background in the browser.

## 0.101.20

- Add the isolated `image-annotation` entrypoint for immutable image point/region selection, resizing, keyboard adjustment, zoom and original-pixel PNG export. The editor and export share one validated overlay.

## 0.101.19

- Enable user-activated pointer lock in opaque HTML previews, release it on inactivity or blur, and show localized Escape guidance without moving the document.

## 0.101.17

- Expose Workbench Dock action button references for host-owned anchored surfaces and pointer/keyboard entry, with explicit disposal.

## 0.101.16

- Apply live CodeEditor options after asynchronous initialization, including read-only transitions, without replacing the editor or its document.

## 0.101.15

- Keep compact segmented controls icon-only in both the native buttons and the moving selected ink, including resizing, interrupted selection, and localized layouts.

## 0.101.14

- Preserve embedded menu focus throughout pointer activation in floating windows, including Shadow DOM menus and multiline editor selections.

## 0.101.13

- Preserve overlay input and drafts when related editor menus dispatch composed events through Shadow DOM.

## 0.101.12

- Resolve editor context actions from the Monaco model selection, preserving indentation and multiline text in floating previews and ordinary editors.

## 0.101.11

- Let controlled Tabs delegate activation timing to an existing host transaction while preserving shared indicator motion and keyboard behavior.

## 0.101.10

- Keep segmented-control labels stationary and readable throughout selection travel, reversal, resizing and forced-color rendering without duplicating accessible names.

## 0.101.9

- Pin scaffold Rollup to the available 4.68.1 artifact while registry metadata advertises a missing 4.68.2 tarball; keep npm and pnpm overrides identical.

## 0.101.8

- Keep dialog height measurements in the same layout-pixel space so fractional Firefox/WebKit sizing settles after a content change.

## 0.101.7

- Record the additive disclosure exports in the reviewed public API inventory.

## 0.101.6 (unpublished)

- Add SettingsDisclosure with shared rounded settings surfaces, reversible height and chevron motion, reduced-motion support, accessible focus return, lazy first mount and retained content.

## 0.101.5

- Show the appearance check only on the committed preset using native wrapper visibility; verify rendered checks in the published consumer.

## 0.101.4

- Export a controlled, compact ThemePicker with responsive previews, keyboard navigation, pending feedback and shared theme tokens.

- Keep settings selection on the row surface without a decorative edge rail; preserve keyboard focus.
- Omit empty navigation group labels so ungrouped categories have no blank heading spacer.

## 0.101.3

- Resolve settings control, body and navigation search slots once so stateful controls own one portal and one cleanup lifecycle.
- Require real controlled-select settings acceptance after package build and before publication.

## 0.101.2

- Let later-mounted owned floating windows consume Escape before their containing bottom bar companion.
- Add `SettingsSection.showHeading` for dialog-owned page identity while retaining accessible naming, metadata, actions and body state.

## 0.101.1

- Qualify retained preview loading and inertness in one browser observation so CI cannot compare different document generations.

## 0.101.0

- Allow anchored application commands to use the viewport portal above retained windows while preserving surface-local placement by default.
- Measure and observe the selected portal boundary consistently when positioning, flipping and resizing anchored panels.

## 0.100.0

- Add document-engine search integration, private HTML preview search and all-slide PPTX search.

## 0.99.1

- Keep context menus open while unrelated panes scroll, and dismiss only when their source anchor moves.

## 0.99.0

- Allow global context menus to use the viewport portal above retained prompts while preserving local menu ownership.
- Give the full release qualification and registry propagation sufficient time to finish without cancelling publication readback.

## 0.98.1

- Align the release gate contract with preview search qualification and allow renderer-free cleanup.

## 0.98.0

- Add scoped rendered-text search with keyboard navigation, CSS highlights and retained document state.
- Keep Monaco control tooltips within their owning editor and prevent right-edge reflow from covering controls.
- Suppress all inactive retained-panel paint without changing document layout or identity.


## 0.97.3

- Pin scaffold Tailwind dependencies to the verified release so new consumers do not resolve partially published native dependency sets.

## 0.97.2

- Preserve host-declared response headers in authenticated session HTTP across direct and bridged connections.
- Keep prompt drafts open during secondary-pointer context-menu invocation.

## 0.97.1

- Add logical start/end alignment to anchored panels while preserving default centering, boundary clamping and side placement.

## 0.97.0

- Add explicit target capture, unavailable owner boundaries and non-activating context sources.
- Bound contributed menu icons independently of custom menu row styling and preserve compact slots in Workbench and Notes.

