# Design and Demo Contract

## Ownership

Floe retains its existing visual language: opaque reading planes, restrained neutral controls, semantic status colors, concentric radii and compact typography. `language.css` owns the visual roles. Public components own interaction and accessibility; the demo owns fictional domain data and example outcomes. Hosts retain routes, authorization, business state and localized copy. Do not introduce a second theme owner or demo-only copies of core controls.

Home prioritizes complete workflows. Components retains the executable state matrix, usage guidance and public API examples. Guidance remains visible without borrowing warning or success styling for emphasis. The showcase catalog remains the owner of navigation names and page membership.

## Composition and tab geometry

Stacked fields use `FormField` and `FormLabel` for control association and `--floe-gap-control` (0.375rem) between a caption and the visible input boundary. For native controls, use a block label or a grid gap, never vertical margins on inline text. Compound controls and responsive columns must fit the available panel width, including beside an open sidebar.

Scenarios uses one lazy demo stylesheet, Floe tokens, and responsive container queries. Related examples stay in three DOM-ordered columns at wide sizes, two columns when space allows, and one column on narrow surfaces. Cards use intrinsic content heights and a consistent gutter; no JavaScript masonry or size observers are needed. Overview pairs summary metrics with the chart. Files and tasks share a primary workspace plus a secondary context/output panel. The visible field width follows its containing form.

Shared Tabs use a quiet tonal selected face by default: there is no decorative underline, full-width divider, or resting shadow competing with the label. Hosts that need a visible marker can opt into the existing active-border or measured slider modes; those markers remain paint-only and never displace labels or close controls. Overflow arrows stay neutral until needed, while the gallery demonstrates connected panels, compact filters, editable files, and real add/close state.

## State semantics

Activity rail icons share a 24-unit frame, round 1.5-unit ink and a 20px desktop slot. A 13% current-color face becomes a solid silhouette on selection; alpha cutouts reveal the actual surface in every theme. Monitoring retains its rounded trace and restrained area fill; switch arrows retain slender shafts. ActivityBar and MobileTabBar pass the optional reactive icon active prop from navigation selection or an expanded disclosure, without changing navigation ownership or making hover appear selected. Product-specific marks use the exported ActivityRailGlyph recipe; destinations reuse the shared Rail icons.

- Numeric direction and business assessment are independent. Falling duration can improve; increasing activity can remain neutral. Percentage-point differences are explicit.
- Overview metrics, comparison periods, chart totals and deployment rows derive from one deterministic fixture ending October 31, 2026. Search and environment filters scope the history; the chart explicitly remains all environments.
- Local demo status is neutral. A real failed connection remains an error; successful transport is never invented.
- No results, empty data, loading, cancellation, denial and failure need their own explanation and applicable next action. Domain policy is not inferred from a label or color.
- A completed timer is not a successful save. File success follows the stored snapshot; failure preserves the draft. Task success follows every completed step. Cancelled and failed tasks stop scheduling until explicitly restarted.

## Navigation and retention

First-time visits open Home. Persisted preferences remain authoritative unless an explicit route is supplied. `?view=showcase&section=scenarios&scenario=overview|files|task|compositions` addresses a workflow directly. Browser history restores the selected example. Other activity pages use the activity view and tab parameter; URL updates observe committed layout state, including commands and activity navigation. Activity, Deck and Workbench remain top-level modes.

The Activity session stays mounted across display-mode switches. Showcase families and scenario tabs use the shared lazy KeepAliveStack. Hidden content is inert and retained inputs keep their identity. Each scenario has a stable tabpanel identity. Concise scenario tab names fit narrow viewports without shrinking controls or adding layout measurements to the shared Tabs component. Drafts and saved snapshots use separate demo-scoped persistence keys. Resetting example files requires an explicit discard action and never clears global theme preferences or other examples.

## Interaction and accessibility

Button labels and their geometry remain stable through busy states. Loading occupies the reserved icon slot. Success feedback uses FeedbackIndicator in an existing action row; blocking errors remain visible. Inputs keep their border-only focus contract. Dialog headers carry identity; guidance belongs in the body. Select fields declare an accessible name independently of the selected option.

The display switcher moves focus with Left, Right, Home and End. Enter or Space changes the workspace; exploring the modes must not mount a new one. The mobile tab strip keeps a keyboard entry point even when no sidebar is selected, without interrupting the open navigation panel's focus loop.

In command search, arrow keys follow the visible category order and keep the active option in view. Enter never runs a stale result while filtering or commits an IME candidate as a command. Escape returns focus to the opener unless another surface has taken focus.

Validate 390×844, 430×932, 768×1024 and desktop widths in light and dark. Check before/during/after async geometry, long labels, reduced motion, keyboard focus, scrolling and native selection. Do not shrink controls merely to avoid responsive reflow.

## Runtime and performance

Scenario modules load on first entry. The landing page does not start the editor, terminal or every example. Syntax highlighting uses a shared initialization promise when code or rich content needs it. Lazy loading must retain the feature's complete behavior. Dispose timers and invalidate stale asynchronous completions.

Do not add blur, decorative animation loops, per-pointer theme writes, blanket layer promotion or hot-path geometry transitions. Preserve preview/commit, focus, selection and wheel ownership. Cosmetic changes must not cause repeatable performance regressions. Existing alert thresholds are investigation triggers, not an allowance to spend.

Compare the same workload at the same viewport, theme, DPR and renderer using interleaved repetitions. Retain failed samples and traces. Record startup resources separately from input, scrolling, streaming, drag and resize cost. Never reduce data, stop streams or suppress output to pass.

## Verification

- `make check`: repository quality gate and packed consumers.
- `pnpm test:demo-workflows`: complete local workflows, failure/recovery, retained files and responsive screenshots; set FLOE_DEMO_URL to an isolated demo.
- `pnpm test:visual-refinement`: narrow shell widths down to 320px, keyboard navigation, command search, input icon alignment, button and tab geometry, and responsive compositions.
- Existing surface style, motion, theme, focus and Workbench checks remain authoritative.
- Surface performance and drag qualification use separately prepared baseline/current packages. Reports are local evidence, not browser guarantees.

Publish shared changes before downstream integration. Downstream products validate their own workloads and resource budgets using published artifacts. Demo results do not certify a downstream application.
