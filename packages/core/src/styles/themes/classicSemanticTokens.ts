import { createProgressTokens } from './progressTokens.ts';
import { LIGHT_WINDOW_TOKENS, DARK_WINDOW_TOKENS } from './windowTokens.ts';
import type { FloeThemeTokenMap } from './index';

function resolveTokenReferences(tokens: Readonly<FloeThemeTokenMap>): Readonly<FloeThemeTokenMap> {
  const resolved: FloeThemeTokenMap = {};
  const resolveValue = (name: `--${string}`, seen = new Set<string>()): string | undefined => {
    const value = tokens[name];
    if (!value || seen.has(name)) return value;
    const reference = /^var\((--[\w-]+)\)$/u.exec(value)?.[1] as `--${string}` | undefined;
    if (!reference) return value;
    seen.add(name);
    return resolveValue(reference, seen);
  };
  for (const name of Object.keys(tokens) as Array<`--${string}`>) {
    resolved[name] = resolveValue(name);
  }
  return Object.freeze(resolved);
}

const classicLightPalette = {
  ...LIGHT_WINDOW_TOKENS,
  '--floe-window-background': 'var(--popover)',
  '--floe-window-titlebar-background': 'var(--popover)',
  '--background': '#f6f7fb', '--foreground': '#1e2538',
  '--inline-code-foreground': '#a32556', '--inline-code-background': '#f6edf4',
  '--primary': '#5146c5', '--primary-foreground': '#ffffff',
  '--secondary': '#e9edf5', '--secondary-foreground': '#3f4a61',
  '--muted': '#eff1f7', '--muted-foreground': '#566178',
  '--accent': '#e8e9fa', '--accent-foreground': '#343078',
  '--border': '#dfe3ed', '--input': '#bcc4d4',
  '--ring': '#2463bf', '--chrome-border': '#dce1ed',
  '--top-bar-border': 'var(--chrome-border)', '--activity-bar-border': 'var(--chrome-border)',
  '--bottom-bar-border': 'var(--chrome-border)', '--terminal-panel-border': 'var(--chrome-border)',
  '--card': '#ffffff', '--card-foreground': 'var(--foreground)',
  '--popover': '#ffffff', '--popover-foreground': 'var(--foreground)',
  '--success': '#227a50', '--success-foreground': '#ffffff',
  '--warning': '#8f5c0d', '--warning-foreground': '#ffffff',
  '--error': '#b8352c', '--error-foreground': '#ffffff',
  '--info': '#2a5f9e', '--info-foreground': '#ffffff',
  '--highlight-block-info-accent': 'oklch(0.52 0.13 250)',
  '--highlight-block-warning-accent': 'oklch(0.64 0.13 72)',
  '--highlight-block-success-accent': 'oklch(0.55 0.12 160)',
  '--highlight-block-error-accent': 'oklch(0.55 0.17 27)',
  '--highlight-block-note-accent': 'oklch(0.53 0.15 292)',
  '--highlight-block-tip-accent': 'oklch(0.56 0.09 195)',
  '--sidebar': '#eff2f8', '--sidebar-foreground': 'var(--foreground)',
  '--sidebar-primary': 'var(--primary)', '--sidebar-primary-foreground': 'var(--primary-foreground)',
  '--sidebar-accent': '#d6e9eb', '--sidebar-accent-foreground': '#086464',
  '--sidebar-border': 'var(--chrome-border)', '--sidebar-ring': 'var(--ring)',
  '--activity-bar': '#e3e8f2', '--activity-bar-foreground': '#52617a',
  '--activity-bar-foreground-active': '#096867',
  '--activity-bar-badge': 'var(--primary)', '--activity-bar-badge-foreground': 'var(--primary-foreground)',
  '--terminal-background': '#14182a', '--terminal-foreground': '#e5eafa',
  '--chart-1': '#6054ce', '--chart-2': '#00847d', '--chart-3': '#bd600d',
  '--chart-4': '#be4174', '--chart-5': '#266dc3',
  '--selection-bg': '#d3defd', '--selection-fg': '#19264a',
  '--selection-on-primary-bg': '#ffdaa1', '--selection-on-primary-fg': '#281b21',
  '--selection-code-bg': '#d6e8fd', '--selection-code-fg': '#182447',
  '--glow': '#6054ce',
} as const satisfies FloeThemeTokenMap;

const classicDarkPalette = {
  ...DARK_WINDOW_TOKENS,
  '--floe-window-background': 'var(--popover)',
  '--floe-window-titlebar-background': 'var(--popover)',
  '--background': '#11131d', '--foreground': '#eff1fa',
  '--inline-code-foreground': '#f3abc9', '--inline-code-background': '#2a1e2c',
  '--primary': '#aca5ff', '--primary-foreground': '#181634',
  '--secondary': '#282e41', '--secondary-foreground': '#d0d5e7',
  '--muted': '#222735', '--muted-foreground': '#a8b0c7',
  '--accent': '#2e3050', '--accent-foreground': '#d8d5ff',
  '--border': '#323849', '--input': '#50596f',
  '--ring': '#83baff', '--chrome-border': '#292f40',
  '--top-bar-border': 'var(--chrome-border)', '--activity-bar-border': 'var(--chrome-border)',
  '--bottom-bar-border': 'var(--chrome-border)', '--terminal-panel-border': 'var(--chrome-border)',
  '--card': '#1b1f2d', '--card-foreground': 'var(--foreground)',
  '--popover': '#232838', '--popover-foreground': 'var(--foreground)',
  '--success': '#62bf93', '--success-foreground': '#07200f',
  '--warning': '#d9ac5f', '--warning-foreground': '#1d1607',
  '--error': '#e8756b', '--error-foreground': '#210907',
  '--info': '#79a9e6', '--info-foreground': '#061322',
  '--highlight-block-info-accent': 'oklch(0.7 0.12 248)',
  '--highlight-block-warning-accent': 'oklch(0.78 0.12 76)',
  '--highlight-block-success-accent': 'oklch(0.74 0.12 160)',
  '--highlight-block-error-accent': 'oklch(0.68 0.17 25)',
  '--highlight-block-note-accent': 'oklch(0.7 0.14 292)',
  '--highlight-block-tip-accent': 'oklch(0.7 0.09 192)',
  '--sidebar': '#161a27', '--sidebar-foreground': 'var(--foreground)',
  '--sidebar-primary': 'var(--primary)', '--sidebar-primary-foreground': 'var(--primary-foreground)',
  '--sidebar-accent': '#203940', '--sidebar-accent-foreground': '#83e1d4',
  '--sidebar-border': 'var(--chrome-border)', '--sidebar-ring': 'var(--ring)',
  '--activity-bar': '#0d101a', '--activity-bar-foreground': '#a0abc4',
  '--activity-bar-foreground-active': '#70dacb',
  '--activity-bar-badge': 'var(--primary)', '--activity-bar-badge-foreground': 'var(--primary-foreground)',
  '--terminal-background': '#0b0e18', '--terminal-foreground': '#e3e8fa',
  '--chart-1': '#a298ff', '--chart-2': '#52cebd', '--chart-3': '#ffb568',
  '--chart-4': '#fa87b0', '--chart-5': '#72b5ff',
  '--selection-bg': '#384579', '--selection-fg': '#f7f8ff',
  '--selection-on-primary-bg': '#2a225c', '--selection-on-primary-fg': '#f7f5ff',
  '--selection-code-bg': '#304671', '--selection-code-fg': '#f3f7ff',
  '--glow': '#968bff',
} as const satisfies FloeThemeTokenMap;

export const CLASSIC_LIGHT_CSS_TOKENS = { ...classicLightPalette, ...createProgressTokens('light', classicLightPalette) };
export const CLASSIC_DARK_CSS_TOKENS = { ...classicDarkPalette, ...createProgressTokens('dark', classicDarkPalette) };

export const CLASSIC_LIGHT_SEMANTIC_TOKENS = resolveTokenReferences(CLASSIC_LIGHT_CSS_TOKENS);
export const CLASSIC_DARK_SEMANTIC_TOKENS = resolveTokenReferences(CLASSIC_DARK_CSS_TOKENS);
