.PHONY: check install flowersec-smoke-peer lint typecheck test build verify packed-consumer window-status workbench-header persistent-scrollbar chat-media activity-navigation

# Local CI entrypoint.
# Keep it deterministic (no watch mode) so it can be used in automation.
check: install flowersec-smoke-peer lint typecheck test build verify packed-consumer window-status workbench-header persistent-scrollbar chat-media activity-navigation bottom-bar-companion settings input-history pdf asset-recovery resource-cache reload-placeholder remote-input remote-pointer mobile-viewport overlay-viewport file-loading compact-surfaces dialog directory-favorites adaptive-layout async-layout svg-editor-security graph-blob-workers graph-production tabs-accessibility inline-code long-thread-primitives split-workspace business-controls consumer-budgets button-contrast checkbox-states prompt-card context-menu-actions preview-search

.PHONY: async-layout
async-layout:
	node scripts/check-async-layout-browser.mjs
	node scripts/check-status-indicator-browser.mjs

.PHONY: pre-push
pre-push: check
	./scripts/bin/pnpm audit:dependencies
	./scripts/bin/pnpm test:workbench-composition
	node scripts/check-image-annotation-browser.mjs
	./scripts/bin/pnpm test:input-focus
	node scripts/check-content-sizing-browser.mjs
	node scripts/check-chart-axis-browser.mjs
	node scripts/check-html-search-browser.mjs
	./scripts/bin/pnpm test:event-stream-media
	node scripts/check-directory-create-browser.mjs
	node scripts/check-bar-customization-browser.mjs
	./scripts/bin/pnpm test:mobile-navigation
	./scripts/bin/pnpm test:file-menu
	node scripts/check-pptx-browser.mjs
	node scripts/check-graph-browser.mjs
	./scripts/bin/pnpm test:progress-shimmer
	node scripts/check-porcelain-visibility-browser.mjs
	node scripts/check-floating-panel-browser.mjs
	node scripts/check-floating-panel-lifecycle.mjs
	./scripts/bin/pnpm test:diagrams
	./scripts/bin/pnpm test:code-highlight

install:
	./scripts/bin/pnpm install --frozen-lockfile

flowersec-smoke-peer:
	cd scripts/flowersec-smoke-peer && GOWORK=off go test ./... && GOWORK=off go vet ./...

lint:
	./scripts/bin/pnpm lint

typecheck:
	./scripts/bin/pnpm typecheck

test:
	./scripts/bin/pnpm test -- --run

build:
	./scripts/bin/pnpm build

verify:
	./scripts/bin/pnpm verify
	node scripts/check-public-api.mjs

packed-consumer:
	node scripts/verify-npm-release-consumer.mjs --packed

workbench-header:
	./scripts/bin/pnpm test:workbench-header

persistent-scrollbar:
	./scripts/bin/pnpm test:persistent-scrollbar

activity-navigation:
	./scripts/bin/pnpm test:activity-navigation
	node scripts/check-keep-alive-browser.mjs

.PHONY: bottom-bar-companion
bottom-bar-companion:
	node scripts/check-bottom-bar-companion-browser.mjs

.PHONY: settings
settings:
	./scripts/bin/pnpm test:settings

chat-media:
	node scripts/check-chat-media-browser.mjs
	node scripts/check-html-pointer-lock-browser.mjs
	node scripts/check-html-preview-browser.mjs
	node scripts/check-preview-continuity-browser.mjs

.PHONY: input-history
input-history:
	node scripts/check-input-history-browser.mjs

.PHONY: pdf
pdf:
	./scripts/bin/pnpm test:pdf

.PHONY: asset-recovery
asset-recovery:
	node scripts/check-asset-recovery-browser.mjs

.PHONY: resource-cache
resource-cache:
	node scripts/check-resource-cache-browser.mjs

window-status:
	./scripts/bin/pnpm test:window-status

.PHONY: reload-placeholder
reload-placeholder:
	node scripts/check-reload-placeholder-browser.mjs

.PHONY: remote-input
remote-input:
	node scripts/check-remote-input-browser.mjs
.PHONY: remote-pointer
remote-pointer:
	node scripts/check-remote-pointer-browser.mjs --all
.PHONY: mobile-viewport
mobile-viewport:
	node scripts/check-mobile-viewport-browser.mjs

.PHONY: overlay-viewport
overlay-viewport:
	node scripts/check-canvas-viewport-browser.mjs
	node scripts/check-floating-window-drag-browser.mjs
	node scripts/check-overlay-viewport-browser.mjs
	node scripts/check-anchored-layer-browser.mjs

.PHONY: file-loading
file-loading:
	node scripts/check-file-loading-browser.mjs

.PHONY: compact-surfaces
compact-surfaces:
	./scripts/bin/pnpm test:compact-surfaces

.PHONY: dialog
dialog:
	./scripts/bin/pnpm test:dialog

.PHONY: adaptive-layout
adaptive-layout:
	./scripts/bin/pnpm test:adaptive-layout

.PHONY: svg-editor-security
svg-editor-security:
	node scripts/check-svg-editor-security-browser.mjs

.PHONY: graph-blob-workers
graph-blob-workers:
	node scripts/check-graph-blob-workers.mjs

.PHONY: graph-production
graph-production:
	node scripts/check-graph-production.mjs
	node scripts/check-graph-motion-browser.mjs

.PHONY: tabs-accessibility
tabs-accessibility:
	node scripts/check-tabs-accessibility-browser.mjs

.PHONY: inline-code
inline-code:
	node scripts/check-inline-code-browser.mjs

.PHONY: directory-favorites
directory-favorites:
	node scripts/check-directory-favorites-browser.mjs

.PHONY: long-thread-primitives
long-thread-primitives:
	node scripts/check-virtual-list-browser.mjs
	node scripts/check-markdown-session-browser.mjs


.PHONY: split-workspace
split-workspace:
	node scripts/check-split-workspace-browser.mjs

.PHONY: business-controls consumer-budgets
business-controls:
	./scripts/bin/pnpm test:business-controls

consumer-budgets:
	./scripts/bin/pnpm test:consumer-budgets

.PHONY: button-contrast
button-contrast:
	./scripts/bin/pnpm test:button-contrast

.PHONY: checkbox-states
checkbox-states:
	./scripts/bin/pnpm test:checkbox-states

.PHONY: prompt-card
prompt-card:
	node scripts/check-prompt-card-browser.mjs --all

.PHONY: context-menu-actions
context-menu-actions:
	node scripts/check-context-menu-actions-browser.mjs --all
	node scripts/check-dropdown-bounds-browser.mjs --all

.PHONY: preview-search
preview-search:
	node scripts/check-editor-options-browser.mjs --dist
	node scripts/check-editor-preview-browser.mjs --dist
	node scripts/check-text-search-browser.mjs --all --dist
