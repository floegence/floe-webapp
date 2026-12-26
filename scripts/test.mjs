#!/usr/bin/env node
import { spawn } from 'node:child_process';

const CORE_CLIENT_TEST_ROOT_PATHS = [
  'packages/core/test/context-menu-actions.test.tsx',
  'packages/core/test/context-source.test.tsx',
  'packages/core/test/interaction-continuity.test.tsx',
  'packages/core/test/layout-persistence.test.tsx',
  'packages/core/test/document-asset-recovery.test.ts',
  'packages/core/test/code-block-copy.test.tsx',
  'packages/core/test/resize-observer.test.tsx',
  'packages/core/test/choice-controls.test.tsx',
  'packages/core/test/activity-bar-trigger-context.test.tsx',
  'packages/core/test/dock-icons.test.tsx',
  'packages/core/test/activity-rail-icons.test.tsx',
  'packages/core/test/bottom-bar-companion.test.tsx',
  'packages/core/test/settings-section.test.tsx',
  'packages/core/test/deck-pointer-session.test.tsx',
  'packages/core/test/dialog-placement-provider.test.tsx',
  'packages/core/test/dialog-surface-scope.test.tsx',
  'packages/core/test/dropdown-surface-scope.test.tsx',
  'packages/core/test/file-context-menu-surface-scope.test.tsx',
  'packages/core/test/file-open-picker.test.tsx',
  'packages/core/test/file-icon-sizing.test.tsx',
  'packages/core/test/directory-picker.test.tsx',
  'packages/core/test/file-browser-status-bar.test.tsx',
  'packages/core/test/file-browser-set-current-path.test.tsx',
  'packages/core/test/floating-presence.test.tsx',
  'packages/core/test/prompt-card-anchor.test.tsx',
  'packages/core/test/floating-window-open-cycle.test.tsx',
  'packages/core/test/floe-registry-contributions.test.tsx',
  'packages/core/test/surface-floating-layer.test.tsx',
  'packages/core/test/surface-floating-panel-geometry.test.ts',
  'packages/core/test/surface-floating-panel.test.tsx',
  'packages/core/test/pointer-session.test.ts',
  'packages/core/test/infinite-canvas-wheel-routing.test.tsx',
  'packages/core/test/keep-alive-activation.test.tsx',
  'packages/core/test/notes-overlay.test.tsx',
  'packages/core/test/overlay-mask-hotkeys.test.tsx',
  'packages/core/test/shell-ui-first-selection.test.tsx',
  'packages/core/test/tabs-slider-geometry.test.tsx',
  'packages/core/test/tabs-reorder.test.tsx',
  'packages/core/test/theme-shell-context.test.tsx',
  'packages/core/test/workbench-projected-surface.test.tsx',
  'packages/core/test/workbench-navigation-center.test.ts',
  'packages/core/test/workbench-context-menu.test.tsx',
  'packages/core/test/workbench-canvas-menu-verb.test.ts',
  'packages/core/test/workbench-layer-objects.test.tsx',
  'packages/core/test/workbench-widget-interaction.test.tsx',
  'packages/core/test/workbench-widget-header.test.tsx',
  'packages/core/test/workbench-widget-instance-identity.test.tsx',
  'packages/core/test/workbench-filter-bar-pointer-session.test.tsx',
  'packages/core/test/workbench-dock-focus-cycle.test.ts',
  'packages/core/test/workbench-surface-canvas-authority.test.tsx',
  'packages/core/test/workbench-surface-wheel-selection.test.tsx',
  'packages/core/test/workbench-surface-api.test.tsx',
  'packages/core/test/workbench-surface-dock-focus-cycle.test.tsx',
  'packages/core/test/workbench-ui-first-activation.test.tsx',
  'packages/core/test/chat-markdown-media-component.test.tsx',
];

function isFlag(arg) {
  return arg.startsWith('-');
}

function isCoreClientTestPath(arg) {
  return CORE_CLIENT_TEST_ROOT_PATHS.some(
    (path) => arg.includes(path) || arg.endsWith(path.replace(/^packages\/core\//, ''))
  );
}

function normalizePackagePath(arg) {
  return arg.replace(/^packages\/core\//, '');
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(' ')} exited with code ${code ?? 'unknown'}`));
    });
  });
}

const rawArgs = process.argv.slice(2);
// pnpm 10 forwards the script separator. Vitest would stop parsing --exclude
// flags after it and run the client-only tests in the root SSR environment.
if (rawArgs[0] === '--') rawArgs.shift();
const flags = rawArgs.filter(isFlag);
const positional = rawArgs.filter((arg) => !isFlag(arg));
const coreClientTestArgs = positional.filter(isCoreClientTestPath);
const otherArgs = positional.filter((arg) => !isCoreClientTestPath(arg));
const normalizedFlags = flags.includes('--run') ? flags : ['--run', ...flags];

const shouldRunRootSuite = positional.length === 0 || otherArgs.length > 0;
const shouldRunCoreClientSuite = positional.length === 0 || coreClientTestArgs.length > 0;

if (shouldRunRootSuite) {
  await run('pnpm', [
    'exec',
    'vitest',
    ...normalizedFlags,
    ...otherArgs,
    ...CORE_CLIENT_TEST_ROOT_PATHS.flatMap((path) => ['--exclude', path]),
  ]);
}

if (shouldRunCoreClientSuite) {
  const packagePaths =
    coreClientTestArgs.length > 0
      ? coreClientTestArgs.map(normalizePackagePath)
      : CORE_CLIENT_TEST_ROOT_PATHS.map(normalizePackagePath);

  await run('pnpm', [
    '--dir',
    'packages/core',
    'exec',
    'vitest',
    ...normalizedFlags,
    ...packagePaths,
  ]);
}
