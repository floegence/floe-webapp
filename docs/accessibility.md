# Accessibility Contract

Floe Webapp targets a reusable WCAG 2.2 AA baseline for shared application chrome and core interaction primitives.

This document describes:

- what the framework guarantees upstream,
- what downstream applications still need to own,
- how to compose custom UI without fighting the accessibility model.

## Shared guarantees

### Named value selectors

`Select` accepts `ariaLabel`, `ariaLabelledBy`, and `ariaDescribedBy`. Prefer a visible field label referenced by `ariaLabelledBy`; otherwise provide a localized `ariaLabel`. A selected option is a value, not a substitute for the field identity. `Dropdown` exposes corresponding `triggerAriaLabel`, `triggerAriaLabelledBy`, and `triggerAriaDescribedBy` properties on its existing trigger without changing geometry or focus ownership.

### Shell landmarks and skip navigation

`Shell` reads `config.accessibility` and provides a shared accessibility contract for application chrome:

- a stable skip link that targets the main content region,
- explicit accessible names for the top bar, primary navigation, mobile navigation, sidebar, and main region,
- a consistent main-region `id` and `tabIndex={-1}` target for focus recovery.

Use this shared contract instead of adding page-specific landmark wrappers around Floe shell chrome.

### Keyboard-safe navigation primitives

The shared navigation primitives carry the keyboard behavior that downstream apps should rely on:

- `Tabs` items may provide `domId` and `panelId` to connect host-owned panels with `aria-controls`. Set the matching `TabPanel` `id` and `labelledBy`; namespace these DOM identities per instance. Logical item IDs and selection, keyboard, focus, and presentation behavior remain unchanged.
- `Tabs` defaults to activation after paint. Set `activationTiming="immediate"` only when the host already owns the UI-first content transaction; pointer and keyboard requests then enter that owner synchronously, while the shared indicator still animates. Avoid stacking two deferred activation owners.
- `Tabs` and `MobileTabBar` implement roving `tabIndex` plus arrow/home/end navigation. Mobile navigation items forward the same disclosure state, controlled surface ID, popup kind, and trigger reference as `ActivityBar`, so product drawers can announce their state and restore focus to the actual mobile trigger.

### Mobile shell navigation panels

`Shell` accepts `topBarMobileMode="hidden"` to reclaim the toolbar row below the configured mobile breakpoint. Shell retains the top safe area. The default remains `visible`.

`mobileNavigationActions` takes `MobileTabBarItem[]` and renders fixed 64px action buttons after the scrolling tabs. These are disclosure buttons rather than page tabs; supply localized labels, `ariaExpanded`, `ariaControls`, `ariaHasPopup`, and `buttonRef` as appropriate.

`mobileNavigationPanel` takes `MobileNavigationPanelProps`: a stable `id`, controlled `open` and `onOpenChange`, localized `title`, `children`, and optional `trigger`, `closeLabel`, `header`, `class`, `contentClass`, `onKeyDown`, and `onPresenceChange`. Its default header supplies identity and a close button. `header={null}` lets an existing content surface supply these controls; mark its intended entry focus with `data-floe-autofocus`. Guidance belongs in the body.

Entry focus runs only when the panel opens or its identity changes. Updating the title, content, or a reactive `open` expression that remains true must preserve focus in the panel or navigation. Pending entry focus is cancelled when that entry ends.

The panel is local to the Shell content area. Its backdrop and exit animation never cover bottom navigation. Covered content remains inert through exit, while Tab can traverse the panel and navigation. A panel is not a global modal and does not set `aria-modal`. Real global Dialogs retain precedence. The Shell keeps navigation visible above the software keyboard while a panel is present. Changing to desktop closes the panel without recreating page content.

Hosts close the controlled panel when selecting a page and coordinate mutually exclusive product disclosures. Escape bubbles through nested controls first. Default close and backdrop dismissal restore the supplied trigger without scrolling; navigation-driven closes leave focus to the destination. The executable example in `packages/core/test/browser/mobile-navigation.tsx` demonstrates disclosure, retained content, search, and a nested global confirmation.
- `Dropdown` exposes a semantic trigger wrapper, `aria-haspopup`, `aria-expanded`, and wrapped menu-item traversal rules.
- `SidebarPane` mobile overlays use dialog semantics instead of visually-only drawers.

If a downstream feature needs product-specific behavior, extend it on top of these primitives instead of rebuilding tab or menu semantics locally.

### Disclosure and live-region defaults

Shared chat/file/tooling surfaces now use explicit button/disclosure semantics where interaction is expandable or actionable.

Notifications use role and live-region defaults by severity:

- `status` + polite for informational/success flows,
- `alert` + assertive for warning/error flows.

### Contrast-sensitive defaults

The shared light-theme muted foreground and activity-bar foreground tokens were adjusted to keep common shell text/icon treatments in an AA-safe range.

Downstream apps should continue to prefer semantic tokens instead of hard-coded low-contrast colors.

## Modal drawers and nested layers

`Dialog` accepts `presentation="bottom-drawer"` for a bottom-aligned floating
modal with reduced-motion-aware enter/exit transitions. `header={null}` removes
the default visible header while retaining the accessible `title`;
applications supply their own visible close action. `contentClass`
customizes the body layout. `onPresenceChange` includes the closing animation so
hosts can keep background input isolated until the overlay is removed.

Dialog headers contain identity and controls only. `Dialog` and `ConfirmDialog`
accept `bodyDescription` for plain-text guidance at the start of the body, linked
through `aria-describedby`. This remains visible with a custom or hidden header.
The former `description` prop is removed in 0.64.0: migrate it to
`bodyDescription`, or put rich guidance in `children` in the content viewport.
Do not recreate a subtitle in `title` or `header`. Description-only confirmations
have one populated body between the header and footer, without empty placeholders.
When customizing body padding or scrolling, keep the guidance inside that layout.

Product-wide management drawers should use `DialogPlacementProvider mode="global"`
when their background canvas is inert. Automatic placement intentionally follows
the owning interaction surface and is appropriate for widget-local dialogs.
Never place a management overlay inside the branch it disables.

Dialog-owned menus mount in the dialog's shared floating layer. Nested overlays
coordinate through `useOverlayMask`: the top applicable layer owns keyboard and
scroll input, independent local Workbench surfaces remain independent, and
deferred autofocus respects focus already placed inside the active layer. Escape
closes a menu or confirmation before its parent; Tab from a menu closes it and
returns focus to its trigger. Closing a drawer retains a hit-testable backdrop
until its exit completes.

Automatic entry focus and restoration preserve ancestor scroll positions. In
particular, a drawer's translated entry frame must not cause the browser to
scroll its clipped page or projected surface to reveal the focused close button.
Explicit Tab navigation still reveals targets inside the overlay's own scrollable
content. Validate the entire enter/exit sequence, not only settled geometry.

## Downstream responsibilities

Floe Webapp can guarantee shared structure and primitive behavior, but application teams still own product semantics.

Downstream applications must still:

- label product-specific forms, toggles, dialogs, and empty states,
- connect validation/help text with `aria-describedby` where needed,
- preserve visible focus styling on custom controls,
- avoid pointer-only affordances for product actions,
- write tests for product-specific keyboard flows and error/focus recovery.

## `Dropdown` trigger guidance

`Dropdown` now separates trigger content from trigger interaction:

- `trigger`: presentational content rendered inside the interactive wrapper
- `triggerClass`: classes for the semantic trigger wrapper
- `triggerAriaLabel`: explicit name for icon-only or visually ambiguous triggers

Prefer this pattern:

```tsx
<Dropdown
  trigger={<span>Actions</span>}
  triggerClass="inline-flex items-center rounded-md border px-3 h-8"
  items={items}
  onSelect={handleSelect}
/>
```

Avoid passing a nested `<button>` as `trigger`, because the wrapper already owns the menu-button semantics.

Selecting a closing menu item focuses the trigger before dispatching the deferred action. A dialog opened by that action therefore captures a stable return target; closing it returns to the menu trigger. Items with `keepOpen` retain menu focus, and a destination can explicitly move focus after dispatch.

## Suggested downstream checklist

When adopting Floe Webapp in an application shell, verify:

- `config.accessibility` names match the product language and IA,
- skip navigation lands on the correct primary content surface,
- custom widgets do not suppress focus-visible styles,
- custom keyboard flows do not conflict with the shared tab/menu behavior,
- contrast overrides remain token-based and are validated in both light and dark themes.

## Surface material

The [surface style](surface-style.md) keeps inputs on the existing border-only focus contract. Decorative shadows remain static on focus. Independent keyboard indicators compose with material; compound input buttons use local fill. The `high-contrast` feature works in both modes, including portable themes with a new installation ID. High Contrast Light and Dark distinguish selection with a solid face and paired text, not a subtle tint. Forced colors take precedence and use system colors. Reduced motion removes material transitions. Shadows never provide the sole control, selection, or focus affordance.
