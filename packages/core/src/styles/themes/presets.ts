import { createProgressTokens } from './progressTokens.ts';
import { LIGHT_WINDOW_TOKENS, DARK_WINDOW_TOKENS } from './windowTokens.ts';
import type { FloeMonacoThemeDefinition, FloeThemePreset, FloeThemePresetMode, FloeThemeTokenMap } from './index';
import {
  CLASSIC_DARK_SEMANTIC_TOKENS,
  CLASSIC_LIGHT_SEMANTIC_TOKENS,
} from './classicSemanticTokens.ts';

export type FloeShellThemeMode = 'light' | 'dark';

export interface FloeShellThemeSelection {
  version: 1;
  light?: string;
  dark?: string;
}

export type FloeShellThemeDefaults = Partial<Record<FloeShellThemeMode, string>>;

type ShellThemeTokenName =
  | '--floe-window-background'
  | '--floe-window-foreground'
  | '--floe-window-muted-foreground'
  | '--floe-window-titlebar-background'
  | '--floe-window-border'
  | '--floe-window-shadow'
  | '--background'
  | '--foreground'
  | '--inline-code-foreground'
  | '--inline-code-background'
  | '--primary'
  | '--primary-foreground'
  | '--secondary'
  | '--secondary-foreground'
  | '--muted'
  | '--muted-foreground'
  | '--accent'
  | '--accent-foreground'
  | '--border'
  | '--input'
  | '--ring'
  | '--chrome-border'
  | '--top-bar-border'
  | '--activity-bar-border'
  | '--bottom-bar-border'
  | '--terminal-panel-border'
  | '--card'
  | '--card-foreground'
  | '--popover'
  | '--popover-foreground'
  | '--success'
  | '--success-foreground'
  | '--warning'
  | '--warning-foreground'
  | '--error'
  | '--error-foreground'
  | '--info'
  | '--info-foreground'
  | '--highlight-block-info-accent'
  | '--highlight-block-warning-accent'
  | '--highlight-block-success-accent'
  | '--highlight-block-error-accent'
  | '--highlight-block-note-accent'
  | '--highlight-block-tip-accent'
  | '--sidebar'
  | '--sidebar-foreground'
  | '--sidebar-primary'
  | '--sidebar-primary-foreground'
  | '--sidebar-accent'
  | '--sidebar-accent-foreground'
  | '--sidebar-border'
  | '--sidebar-ring'
  | '--activity-bar'
  | '--activity-bar-foreground'
  | '--activity-bar-foreground-active'
  | '--activity-bar-badge'
  | '--activity-bar-badge-foreground'
  | '--terminal-background'
  | '--terminal-foreground'
  | '--chart-1'
  | '--chart-2'
  | '--chart-3'
  | '--chart-4'
  | '--chart-5'
  | '--selection-bg'
  | '--selection-fg'
  | '--selection-on-primary-bg'
  | '--selection-on-primary-fg'
  | '--selection-code-bg'
  | '--selection-code-fg'
  | '--glow';

export const REQUIRED_SHELL_THEME_TOKENS: readonly ShellThemeTokenName[] = [
  '--floe-window-background',
  '--floe-window-foreground',
  '--floe-window-muted-foreground',
  '--floe-window-titlebar-background',
  '--floe-window-border',
  '--floe-window-shadow',

  '--background',
  '--foreground',
  '--inline-code-foreground',
  '--inline-code-background',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--border',
  '--input',
  '--ring',
  '--chrome-border',
  '--top-bar-border',
  '--activity-bar-border',
  '--bottom-bar-border',
  '--terminal-panel-border',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--success',
  '--success-foreground',
  '--warning',
  '--warning-foreground',
  '--error',
  '--error-foreground',
  '--info',
  '--info-foreground',
  '--highlight-block-info-accent',
  '--highlight-block-warning-accent',
  '--highlight-block-success-accent',
  '--highlight-block-error-accent',
  '--highlight-block-note-accent',
  '--highlight-block-tip-accent',
  '--sidebar',
  '--sidebar-foreground',
  '--sidebar-primary',
  '--sidebar-primary-foreground',
  '--sidebar-accent',
  '--sidebar-accent-foreground',
  '--sidebar-border',
  '--sidebar-ring',
  '--activity-bar',
  '--activity-bar-foreground',
  '--activity-bar-foreground-active',
  '--activity-bar-badge',
  '--activity-bar-badge-foreground',
  '--terminal-background',
  '--terminal-foreground',
  '--chart-1',
  '--chart-2',
  '--chart-3',
  '--chart-4',
  '--chart-5',
  '--selection-bg',
  '--selection-fg',
  '--selection-on-primary-bg',
  '--selection-on-primary-fg',
  '--selection-code-bg',
  '--selection-code-fg',
  '--glow',
];

interface ShellThemePaletteDefinition {
  features?: readonly string[];
  name: string;
  displayName: string;
  description: string;
  mode: FloeShellThemeMode;
  background: string;
  foreground: string;
  /** Paired colors for inline code on reading surfaces. */
  inlineCode?: { foreground: string; background: string };
  card: string;
  muted: string;
  accent?: string;
  mutedForeground: string;
  primary: string;
  primaryForeground: string;
  border: string;
  input: string;
  ring?: string;
  sidebar: string;
  navigation?: { rail: string; ink: string; surface: string };
  terminalBackground: string;
  terminalForeground: string;
  selectionBackground: string;
  selectionForeground: string;
  chart: readonly [string, string, string, string, string];
  /**
   * Explicit glow accent color for glow/bloom effects. Optional.
   *
   * When omitted, the system auto-assigns based on mode:
   * - Light mode: `primary` (dark ink reads as a depth accent, not harsh)
   * - Dark mode: `selectionBackground` (already a theme-tuned saturated accent,
   *   avoids the white-bloom problem that comes from using a near-white primary)
   */
  glow?: string;
  /** File identification paint is independent of status text contrast. */
  fileIconColors?: Partial<Record<'primary' | 'warning' | 'info' | 'success' | 'error', string>>;
  status?: Partial<Record<keyof typeof LIGHT_STATUS, string>>;
  windowTokens?: Partial<Record<keyof typeof LIGHT_WINDOW_TOKENS, string>>;
  /** Authored material and reading roles, shared by CSS and non-renderer hosts. */
  semanticTokens?: FloeThemeTokenMap;
  /** Complete inherited editor roles when the base syntax is unsuitable. */
  monaco?: Partial<Pick<FloeMonacoThemeDefinition, 'rules' | 'colors'>>;
  syntax?: {
    comment: string;
    keyword: string;
    string: string;
    number: string;
    type: string;
    function: string;
    constant: string;
  };
}

const LIGHT_STATUS = {
  success: '#287A4B',
  successForeground: '#FFFFFF',
  warning: '#835800',
  warningForeground: '#FFFFFF',
  error: '#B42318',
  errorForeground: '#FFFFFF',
  info: '#245B9B',
  infoForeground: '#FFFFFF',
  note: '#6847A0',
  tip: '#1E6F73',
} as const;

const DARK_STATUS = {
  success: '#72D39C',
  successForeground: '#07160E',
  warning: '#F0C36A',
  warningForeground: '#1B1405',
  error: '#FF8A82',
  errorForeground: '#210706',
  info: '#79B8FF',
  infoForeground: '#061321',
  note: '#C19BE8',
  tip: '#71C8C0',
} as const;

export function createShellThemePreset(definition: ShellThemePaletteDefinition): FloeThemePreset {
  const status = {
    ...(definition.mode === 'light' ? LIGHT_STATUS : DARK_STATUS),
    ...definition.status,
  };
  const selectionOnPrimary =
    definition.mode === 'light'
      ? { background: '#F4C95D', foreground: '#243447' }
      : {
          background: definition.background,
          foreground: definition.foreground,
        };
  const [chart1, chart2, chart3, chart4, chart5] = definition.chart;
  const navigation = definition.navigation;

  const tokenMap: Record<ShellThemeTokenName, string> & FloeThemeTokenMap = {
    ...(definition.mode === 'dark' ? DARK_WINDOW_TOKENS : LIGHT_WINDOW_TOKENS),
    ...definition.windowTokens,
    '--background': definition.background,
    '--foreground': definition.foreground,
    '--inline-code-foreground': definition.inlineCode?.foreground ?? definition.foreground,
    '--inline-code-background': definition.inlineCode?.background ?? definition.muted,
    '--primary': definition.primary,
    '--primary-foreground': definition.primaryForeground,
    '--secondary': definition.muted,
    '--secondary-foreground': definition.foreground,
    '--muted': definition.muted,
    '--muted-foreground': definition.mutedForeground,
    '--accent': definition.accent ?? definition.muted,
    '--accent-foreground': definition.foreground,
    '--border': definition.border,
    '--input': definition.input,
    '--ring': definition.ring ?? definition.primary,
    '--chrome-border': definition.border,
    '--top-bar-border': definition.border,
    '--activity-bar-border': definition.border,
    '--bottom-bar-border': definition.border,
    '--terminal-panel-border': definition.border,
    '--card': definition.card,
    '--card-foreground': definition.foreground,
    '--popover': definition.card,
    '--popover-foreground': definition.foreground,
    '--success': status.success,
    '--success-foreground': status.successForeground,
    '--warning': status.warning,
    '--warning-foreground': status.warningForeground,
    '--error': status.error,
    '--error-foreground': status.errorForeground,
    '--info': status.info,
    '--info-foreground': status.infoForeground,
    '--highlight-block-info-accent': status.info,
    '--highlight-block-warning-accent': status.warning,
    '--highlight-block-success-accent': status.success,
    '--highlight-block-error-accent': status.error,
    '--highlight-block-note-accent': status.note,
    '--highlight-block-tip-accent': status.tip,
    '--sidebar': definition.sidebar,
    '--sidebar-foreground': definition.foreground,
    '--sidebar-primary': definition.primary,
    '--sidebar-primary-foreground': definition.primaryForeground,
    '--sidebar-accent': navigation?.surface ?? definition.accent ?? definition.muted,
    '--sidebar-accent-foreground': navigation?.ink ?? definition.foreground,
    '--sidebar-border': definition.border,
    '--sidebar-ring': definition.ring ?? definition.primary,
    '--activity-bar': navigation?.rail ?? definition.sidebar,
    '--activity-bar-foreground': definition.mutedForeground,
    '--activity-bar-foreground-active': navigation?.ink ?? definition.foreground,
    '--activity-bar-badge': definition.primary,
    '--activity-bar-badge-foreground': definition.primaryForeground,
    '--terminal-background': definition.terminalBackground,
    '--terminal-foreground': definition.terminalForeground,
    '--chart-1': chart1,
    '--chart-2': chart2,
    '--chart-3': chart3,
    '--chart-4': chart4,
    '--chart-5': chart5,
    '--selection-bg': definition.selectionBackground,
    '--selection-fg': definition.selectionForeground,
    '--selection-on-primary-bg': selectionOnPrimary.background,
    '--selection-on-primary-fg': selectionOnPrimary.foreground,
    '--selection-code-bg': '#58A6FF',
    '--selection-code-fg': '#08111D',
    // Glow: light mode uses primary (dark ink as depth accent); dark mode uses
    // selectionBackground so we don't inherit a near-white primary as glow source.
    '--glow': definition.glow ?? (definition.mode === 'light' ? definition.primary : definition.selectionBackground),
  };

  Object.assign(tokenMap, createProgressTokens(definition.mode, tokenMap));

  for (const [tone, color] of Object.entries(definition.fileIconColors ?? {})) {
    tokenMap[`--floe-file-icon-${tone}`] = color;
  }

  Object.assign(tokenMap, definition.semanticTokens);

  return projectShellTheme(definition, tokenMap);
}

function projectShellTheme(
  metadata: Pick<ShellThemePaletteDefinition, 'name' | 'displayName' | 'description' | 'features' | 'mode' | 'syntax' | 'monaco'>,
  tokenMap: Readonly<FloeThemeTokenMap>,
  inheritsBaseTokens = false,
): FloeThemePreset {
  const definition = {
    ...metadata,
    background: tokenMap['--background']!, foreground: tokenMap['--foreground']!,
    muted: tokenMap['--muted']!, mutedForeground: tokenMap['--muted-foreground']!,
    primary: tokenMap['--primary']!, card: tokenMap['--card']!, sidebar: tokenMap['--sidebar']!,
    border: tokenMap['--border']!, input: tokenMap['--input']!,
    selectionBackground: tokenMap['--selection-bg']!, selectionForeground: tokenMap['--selection-fg']!,
    chart: [tokenMap['--chart-1']!, tokenMap['--chart-2']!, tokenMap['--chart-3']!, tokenMap['--chart-4']!, tokenMap['--chart-5']!] as const,
  };
  const syntax = definition.syntax ?? {
    comment: definition.mutedForeground,
    keyword: definition.chart[0], string: definition.chart[1], number: definition.chart[3],
    type: definition.chart[2], function: definition.chart[4], constant: definition.chart[3],
  };
  return {
    name: definition.name,
    features: definition.features ?? [],
    displayName: definition.displayName,
    description: definition.description,
    mode: definition.mode,
    preview: {
      background: definition.background,
      surface: definition.card,
      primary: definition.primary,
      sidebar: definition.sidebar,
      border: definition.border,
      colors: definition.chart,
    },
    semanticTokens: tokenMap,
    monaco: {
      [definition.mode]: {
        base: definition.mode === 'light' ? 'vs' : 'vs-dark',
        inherit: true,
        rules: [
          { token: 'comment', foreground: syntax.comment, fontStyle: 'italic' },
          { token: 'comment.doc', foreground: syntax.comment, fontStyle: 'italic' },
          { token: 'keyword', foreground: syntax.keyword },
          { token: 'keyword.control', foreground: syntax.keyword },
          { token: 'storage', foreground: syntax.keyword },
          { token: 'string', foreground: syntax.string },
          { token: 'string.escape', foreground: syntax.constant },
          { token: 'number', foreground: syntax.number },
          { token: 'constant.numeric', foreground: syntax.number },
          { token: 'type', foreground: syntax.type },
          { token: 'type.identifier', foreground: syntax.type },
          { token: 'entity.name.type', foreground: syntax.type },
          { token: 'function', foreground: syntax.function },
          { token: 'entity.name.function', foreground: syntax.function },
          { token: 'support.function', foreground: syntax.function },
          { token: 'constant.language', foreground: syntax.constant },
          { token: 'variable.predefined', foreground: syntax.constant },
          ...(definition.monaco?.rules ?? []),
        ],
        colors: {
          'editor.background': definition.background,
          'editor.foreground': definition.foreground,
          'editorCursor.foreground': definition.primary,
          'editor.selectionBackground': definition.selectionBackground,
          'editor.selectionForeground': definition.selectionForeground,
          'editor.inactiveSelectionBackground': `${definition.selectionBackground}99`,
          'editor.selectionHighlightBackground': `${definition.selectionBackground}66`,
          'editor.lineHighlightBackground': definition.muted,
          'editor.lineHighlightBorder': definition.border,
          'editorLineNumber.foreground': definition.mutedForeground,
          'editorLineNumber.activeForeground': definition.foreground,
          'editorGutter.background': definition.background,
          'editorWhitespace.foreground': definition.border,
          'editorIndentGuide.background1': definition.border,
          'editorIndentGuide.activeBackground1': definition.input,
          'editor.findMatchBackground': definition.selectionBackground,
          'editor.findMatchHighlightBackground': `${definition.selectionBackground}66`,
          'editorBracketMatch.background': definition.muted,
          'editorBracketMatch.border': definition.primary,
          'editorWidget.background': definition.card,
          'editorWidget.border': definition.input,
          'editorSuggestWidget.background': definition.card,
          'editorSuggestWidget.border': definition.border,
          'editorSuggestWidget.selectedBackground': definition.muted,
          'editorHoverWidget.background': definition.card,
          'editorHoverWidget.border': definition.border,
          'editorError.foreground': tokenMap['--error']!,
          'editorWarning.foreground': tokenMap['--warning']!,
          'editorInfo.foreground': tokenMap['--info']!,
          'scrollbarSlider.background': `${definition.input}66`,
          'scrollbarSlider.hoverBackground': `${definition.input}99`,
          'scrollbarSlider.activeBackground': `${definition.input}CC`,
          ...definition.monaco?.colors,
        },
      },
    },
    ...(inheritsBaseTokens ? { inheritsBaseTokens: true } : { tokens: { [definition.mode]: tokenMap } }),
  };
}

const classicLightPreset = projectShellTheme({
    name: 'classic-light',
    displayName: 'Classic Light',
    description: 'Porcelain white, iris actions and deep lagoon navigation.',
    mode: 'light',
    syntax: {
      comment: '#606b80', keyword: '#7444ac', string: '#08705e', number: '#994908',
      type: '#05648e', function: '#434dc5', constant: '#ae345a',
    },
}, CLASSIC_LIGHT_SEMANTIC_TOKENS, true);

const classicDarkPreset = projectShellTheme({
    name: 'classic-dark',
    displayName: 'Classic Dark',
    description: 'Midnight ink, luminous periwinkle and sea-glass navigation.',
    mode: 'dark',
    syntax: {
      comment: '#929bb4', keyword: '#cbadff', string: '#85d6b5', number: '#ffc083',
      type: '#74d5e8', function: '#98baff', constant: '#ff97b1',
    },
}, CLASSIC_DARK_SEMANTIC_TOKENS, true);

const highContrast = {
  features: ['high-contrast'],
  windowTokens: {
    '--floe-window-background': 'var(--card)',
    '--floe-window-titlebar-background': 'var(--muted)',
    '--floe-window-border': 'var(--border)',
    '--floe-window-muted-foreground': 'var(--muted-foreground)',
    '--floe-window-shadow': 'none',
  },
} as const;

export const builtInShellThemePresets = [
  createShellThemePreset({
    name: 'porcelain-light',
    features: ['opaque-muted-ink'],
    inlineCode: { foreground: '#464541', background: '#F1F1F0' },
    displayName: 'Porcelain Light',
    description: 'White reading surfaces, warm porcelain navigation, and graphite references.',
    fileIconColors: {
      primary: '#343434',
      warning: 'hsl(38 92% 50%)',
      info: 'hsl(217 91% 60%)',
      success: 'oklch(0.68 0.16 150)',
      error: 'oklch(0.65 0.2 25)',
    },
    mode: 'light',
    background: '#FFFFFF',
    foreground: '#292927',
    card: '#FFFFFF',
    muted: '#F7F7F6',
    accent: '#F1F1F0',
    mutedForeground: '#696864',
    primary: '#343434',
    primaryForeground: '#FFFFFF',
    ring: '#2684FF',
    border: '#E9E8E6',
    input: '#878787',
    sidebar: '#FCFBFA',
    navigation: { rail: '#F4F3F1', ink: '#343434', surface: '#F1F1F0' },
    terminalBackground: '#202A37',
    terminalForeground: '#EBEBEB',
    selectionBackground: '#B1D2F8',
    selectionForeground: '#191918',
    chart: ['#40404A', '#22796F', '#AD5F22', '#AB4265', '#4369B7'],
    semanticTokens: {
      '--accent-foreground': '#353535',
      '--floe-choice-selected-edge': 'var(--ring)',
      '--floe-quote-ink': '#51504D',
      '--floe-quote-fill': '#F9F9F8',
      '--floe-quote-edge': '#CECDC9',
      '--sidebar-accent-foreground': '#353535',
      '--selection-on-primary-bg': '#EAEAEA',
      '--selection-on-primary-fg': '#292929',
      '--selection-code-bg': '#EAEAEA',
      '--selection-code-fg': '#292929',
      '--floe-progress-text-base': '#292929',
      '--floe-progress-text-peak': '#686868',
      '--floe-progress-primary-base': '#343434',
      '--floe-field-fill': '#FAFAFA',
      '--floe-field-fill-hover': '#F5F5F5',
      '--floe-field-placeholder': '#686868',
      '--floe-ink-quiet': '#686868',
      '--floe-ink-ghost': '#686868',
      '--floe-field-edge': '#C4C4C4',
      '--floe-field-edge-hover': '#A3A3A3',
      '--floe-control-edge': '#878787',
      '--floe-control-edge-hover': '#686868',
      '--floe-well': '#F7F7F6',
      '--floe-well-strong': '#F1F1F0',
      '--floe-well-on-plane': '#F7F7F6',
      '--floe-workbench-canvas': '#F7F7F6',
    },
    monaco: {
      rules: [
        { token: 'attribute.name', foreground: '#9C225E' },
        { token: 'attribute.value', foreground: '#26736F' },
        { token: 'attribute.value.number', foreground: '#8A5A00' },
        { token: 'attribute.value.unit', foreground: '#8A5A00' },
        { token: 'tag', foreground: '#245B9B' },
        { token: 'metatag', foreground: '#005FB8' },
        { token: 'metatag.content', foreground: '#26736F' },
        { token: 'delimiter', foreground: '#292929' },
        { token: 'delimiter.bracket', foreground: '#292929' },
        { token: 'operator', foreground: '#292929' },
        { token: 'regexp', foreground: '#26736F' },
        { token: 'invalid', foreground: '#B32635' },
        { token: 'string.invalid', foreground: '#B32635' },
      ],
      colors: {
        'editor.inactiveSelectionBackground': '#EAEAEA',
        'editor.selectionHighlightBackground': '#EAEAEA',
        'editor.findMatchBackground': '#EAEAEA',
        'editor.findMatchHighlightBackground': '#EEEEEE',
        'editor.findMatchBorder': '#343434',
        'editorBracketHighlight.foreground1': '#005FB8',
        'editorBracketHighlight.foreground2': '#26736F',
        'editorBracketHighlight.foreground3': '#674778',
        'editorBracketHighlight.foreground4': '#8A5A00',
        'editorBracketHighlight.foreground5': '#245B9B',
        'editorBracketHighlight.foreground6': '#9C225E',
        'editorBracketHighlight.unexpectedBracket.foreground': '#B32635',
      },
    },
    syntax: {
      comment: '#686868',
      keyword: '#005FB8',
      string: '#26736F',
      number: '#8A5A00',
      type: '#245B9B',
      function: '#6847A0',
      constant: '#9C225E',
    },
  }),
  createShellThemePreset({
    name: 'cloud-white',
    displayName: 'Cloud White',
    description: 'Pure white reading surfaces with soft graphite text and restrained blue actions.',
    mode: 'light',
    background: '#FFFFFF',
    foreground: '#30343B',
    card: '#FFFFFF',
    muted: '#F6F7F9',
    accent: '#EAF0FB',
    mutedForeground: '#666D79',
    primary: '#365FC0',
    primaryForeground: '#FFFFFF',
    border: '#E3E6EB',
    input: '#8A919B',
    sidebar: '#FAFBFC',
    navigation: { rail: '#EFF3F8', ink: '#345687', surface: '#E6EDF8' },
    ring: '#126E99',
    terminalBackground: '#FFFFFF',
    terminalForeground: '#30343B',
    selectionBackground: '#365FC0',
    selectionForeground: '#FFFFFF',
    inlineCode: { foreground: '#365FC0', background: '#F6F7F9' },
    chart: ['#365FC0', '#087B71', '#B25C1C', '#B5406A', '#8050AA'],
    status: {
      success: '#317456', warning: '#8A641D', error: '#B34751',
      info: '#365FC0', note: '#7B51A0', tip: '#287B83',
    },
    syntax: {
      comment: '#666D79', keyword: '#7B51A0', string: '#317456',
      number: '#8A641D', type: '#365FC0', function: '#287B83', constant: '#B34751',
    },
  }),
  classicLightPreset,
  createShellThemePreset({
    name: 'paper',
    inlineCode: { foreground: '#006D82', background: '#EAEBE3' },
    displayName: 'Paper',
    description: 'Ivory paper with terracotta actions and a fountain-pen blue index.',
    mode: 'light',
    background: '#F7F3EA',
    foreground: '#352F2A',
    card: '#FFFDF8',
    muted: '#EAE4D8',
    mutedForeground: '#5B6470',
    primary: '#9D4328',
    primaryForeground: '#FFFDF8',
    border: '#CEC6B8',
    input: '#7D7468',
    sidebar: '#F1EBDD',
    navigation: { rail: '#E6DDCA', ink: '#27536D', surface: '#DAE3E2' },
    ring: '#376397',
    accent: '#F2E4D6',
    status: { success: '#4A6C37', warning: '#86540B', error: '#AC3242', info: '#275D85' },
    terminalBackground: '#18202B',
    terminalForeground: '#EDF2F7',
    selectionBackground: '#245B8A',
    selectionForeground: '#FFFFFF',
    chart: ['#AC492F', '#2C608F', '#627729', '#A16A09', '#86467F'],
  }),
  createShellThemePreset({
    name: 'mist',
    inlineCode: { foreground: '#975006', background: '#EAECEC' },
    displayName: 'Mist',
    description: 'Pale mineral blue with petrol controls and a violet index.',
    mode: 'light',
    background: '#F1F6F8',
    foreground: '#1F3442',
    card: '#FFFFFF',
    muted: '#E2EAF0',
    mutedForeground: '#536574',
    primary: '#006674',
    primaryForeground: '#FFFFFF',
    border: '#C5D0D8',
    input: '#768895',
    sidebar: '#E7EFF4',
    navigation: { rail: '#DAE6EE', ink: '#554293', surface: '#E3E2F6' },
    ring: '#345EB8',
    accent: '#DCECEF',
    terminalBackground: '#111D26',
    terminalForeground: '#ECF4F8',
    selectionBackground: '#245B9B',
    selectionForeground: '#FFFFFF',
    chart: ['#007989', '#6055B5', '#B45436', '#357444', '#AE3B76'],
  }),
  createShellThemePreset({
    name: 'meadow',
    inlineCode: { foreground: '#1858B9', background: '#E4EDEA' },
    displayName: 'Meadow',
    description: 'Sage navigation, fresh linen and deep garden green.',
    mode: 'light',
    background: '#F7F7F0',
    foreground: '#20372D',
    card: '#FFFEFA',
    muted: '#EBEFE6',
    mutedForeground: '#52635A',
    primary: '#11664D',
    primaryForeground: '#FFFFFF',
    border: '#C3D0BE',
    input: '#7C8C77',
    sidebar: '#EAF0E5',
    navigation: { rail: '#D8E6D6', ink: '#87451F', surface: '#F1E0CA' },
    ring: '#346799',
    accent: '#E2ECDD',
    status: { success: '#387037', warning: '#865913', error: '#AE354B', info: '#345F97' },
    terminalBackground: '#10221B',
    terminalForeground: '#EEF6F0',
    selectionBackground: '#26734D',
    selectionForeground: '#FFFFFF',
    chart: ['#14745B', '#BE5B1C', '#4665B1', '#7D7520', '#914885'],
  }),
  createShellThemePreset({
    name: 'citrus',
    inlineCode: { foreground: '#08627D', background: '#F4EEDC' },
    displayName: 'Citrus',
    description: 'Lemon cream, blood orange actions and cool evergreen navigation.',
    mode: 'light',
    background: '#FFFAEE',
    foreground: '#3F2D1C',
    card: '#FFFEFA',
    muted: '#F3E7D0',
    mutedForeground: '#675B4B',
    primary: '#AA4013',
    primaryForeground: '#FFFFFF',
    border: '#DBC9AA',
    input: '#9F8C6C',
    sidebar: '#FBF1D8',
    navigation: { rail: '#F6E3B1', ink: '#1D624E', surface: '#DDEBD5' },
    ring: '#82469A',
    accent: '#FAE7D6',
    status: { success: '#217049', warning: '#835506', error: '#B52146', info: '#2D579E' },
    terminalBackground: '#261A11',
    terminalForeground: '#FFF5E1',
    selectionBackground: '#874000',
    selectionForeground: '#FFFFFF',
    chart: ['#C44A14', '#0A745C', '#9C7200', '#4564B6', '#AB357E'],
  }),
  createShellThemePreset({
    name: 'lilac',
    inlineCode: { foreground: '#006D68', background: '#EAEAF3' },
    displayName: 'Lilac',
    description: 'Orchid actions, lavender shadows and a mulberry index.',
    mode: 'light',
    background: '#F9F6FC',
    foreground: '#30253D',
    card: '#FFFDFF',
    muted: '#EAE1F2',
    mutedForeground: '#62566E',
    primary: '#713DB5',
    primaryForeground: '#FFFFFF',
    border: '#D4C5DF',
    input: '#9584A2',
    sidebar: '#F1EBF9',
    navigation: { rail: '#E6DCF2', ink: '#8F345D', surface: '#F5DFED' },
    ring: '#066E79',
    accent: '#EDE3FB',
    status: { success: '#117453', warning: '#895313', error: '#B02E43', info: '#385DB4' },
    terminalBackground: '#201827',
    terminalForeground: '#F7F0FB',
    selectionBackground: '#51407E',
    selectionForeground: '#FFFFFF',
    chart: ['#8044BD', '#087D7D', '#B34A76', '#A56511', '#3766C0'],
  }),
  createShellThemePreset({
    name: 'light-plus',
    inlineCode: { foreground: '#006D77', background: '#F4F8F9' },
    displayName: 'Light+',
    description: 'VS Code clarity with crisp blue actions and neutral chrome.',
    mode: 'light',
    background: '#FFFFFF',
    foreground: '#1F1F1F',
    card: '#F7F7F7',
    muted: '#EDEDED',
    mutedForeground: '#616161',
    primary: '#005FB8',
    primaryForeground: '#FFFFFF',
    border: '#D4D4D4',
    input: '#767676',
    sidebar: '#F3F3F3',
    navigation: { rail: '#E7E9ED', ink: '#164B82', surface: '#DCEAF9' },
    ring: '#006F83',
    terminalBackground: '#181818',
    terminalForeground: '#CCCCCC',
    selectionBackground: '#005FB8',
    selectionForeground: '#FFFFFF',
    chart: ['#0068BF', '#007967', '#AF384F', '#9A6200', '#7B42AA'],
    syntax: {
      comment: '#008000',
      keyword: '#0000FF',
      string: '#A31515',
      number: '#098658',
      type: '#267F99',
      function: '#795E26',
      constant: '#811F3F',
    },
  }),
  createShellThemePreset({
    name: 'quiet-light',
    inlineCode: { foreground: '#96520D', background: '#F1EEEB' },
    displayName: 'Quiet Light',
    description: 'Soft gray surfaces and calm indigo for long coding sessions.',
    mode: 'light',
    background: '#F5F5F5',
    foreground: '#333333',
    card: '#FFFFFF',
    muted: '#E8E8E8',
    mutedForeground: '#626262',
    primary: '#4B61B9',
    primaryForeground: '#FFFFFF',
    border: '#D2D2D2',
    input: '#777777',
    sidebar: '#EDEBF0',
    navigation: { rail: '#E2E0E7', ink: '#744563', surface: '#EDDFE7' },
    ring: '#44628C',
    terminalBackground: '#202020',
    terminalForeground: '#DADADA',
    selectionBackground: '#455FA0',
    selectionForeground: '#FFFFFF',
    chart: ['#4B5FBF', '#26736F', '#97543A', '#697428', '#8A427A'],
    syntax: {
      comment: '#777777',
      keyword: '#7A3E9D',
      string: '#A31515',
      number: '#098658',
      type: '#267F99',
      function: '#795E26',
      constant: '#4B5FBF',
    },
  }),
  createShellThemePreset({
    name: 'solarized-light',
    semanticTokens: {
      '--floe-control-edge': 'color-mix(in srgb, #586E75 85%, #FFFDF4)',
      '--floe-control-edge-hover': '#586E75',
    },
    inlineCode: { foreground: '#135BA7', background: '#F2EFE0' },
    displayName: 'Solarized Light',
    description: 'Solarized warmth with measured cyan, green, and amber syntax.',
    mode: 'light',
    background: '#FDF6E3',
    foreground: '#586E75',
    card: '#FFFDF4',
    muted: '#EEE8D5',
    mutedForeground: '#536970',
    primary: '#075E73',
    primaryForeground: '#FFFFFF',
    border: '#D9D1BA',
    input: '#7B7464',
    sidebar: '#F3ECD8',
    navigation: { rail: '#EAE0C6', ink: '#6D487E', surface: '#EAE0DB' },
    ring: '#225F9B',
    status: { success: '#556B16', warning: '#835700', error: '#B52F36', info: '#246096' },
    terminalBackground: '#002B36',
    terminalForeground: '#EEE8D5',
    selectionBackground: '#075E73',
    selectionForeground: '#FFFFFF',
    chart: ['#006F8A', '#65751A', '#AF355D', '#B04A00', '#6C4A9E'],
    syntax: {
      comment: '#657B83',
      keyword: '#6C4A9E',
      string: '#2C6E49',
      number: '#B04A00',
      type: '#006F8A',
      function: '#7A6A00',
      constant: '#B04A00',
    },
  }),
  createShellThemePreset({
    name: 'github-light',
    inlineCode: { foreground: '#96500C', background: '#F2F0EF' },
    displayName: 'GitHub Light',
    description: 'Clean repository neutrals with familiar blue and green accents.',
    mode: 'light',
    background: '#F6F8FA',
    foreground: '#24292F',
    card: '#FFFFFF',
    muted: '#EAEEF2',
    mutedForeground: '#57606A',
    primary: '#176F38',
    primaryForeground: '#FFFFFF',
    border: '#D0D7DE',
    input: '#6E7781',
    sidebar: '#F0F3F6',
    navigation: { rail: '#E4EAF0', ink: '#0959AD', surface: '#DCECFD' },
    ring: '#0969DA',
    status: { success: '#176F38', warning: '#805800', error: '#B81D29', info: '#095EBF' },
    terminalBackground: '#0D1117',
    terminalForeground: '#C9D1D9',
    selectionBackground: '#0969DA',
    selectionForeground: '#FFFFFF',
    chart: ['#0969DA', '#1A7F37', '#9A6700', '#CF222E', '#8250DF'],
    syntax: {
      comment: '#57606A',
      keyword: '#CF222E',
      string: '#0A3069',
      number: '#0550AE',
      type: '#953800',
      function: '#8250DF',
      constant: '#0550AE',
    },
  }),
  createShellThemePreset({
    ...highContrast,
    name: 'hc-light',
    inlineCode: { foreground: '#00499C', background: '#F4F7FB' },
    displayName: 'High Contrast Light',
    description: 'Cobalt selection, plum focus and crisp ink on white.',
    mode: 'light',
    background: '#FFFFFF',
    foreground: '#000000',
    card: '#F8F9FC',
    muted: '#E7ECF4',
    mutedForeground: '#2B3446',
    primary: '#09379D',
    primaryForeground: '#FFFFFF',
    border: '#626C7D',
    input: '#737A86',
    sidebar: '#F2F5FA',
    navigation: { rail: '#E2E8F2', ink: '#082C80', surface: '#D8E6FF' },
    ring: '#53003D',
    status: { success: '#00552F', warning: '#673D00', error: '#940626', info: '#004583', note: '#592588', tip: '#005259' },
    terminalBackground: '#000000',
    terminalForeground: '#FFFFFF',
    selectionBackground: '#09379D',
    selectionForeground: '#FFFFFF',
    semanticTokens: { '--selection-code-bg': '#132D6D', '--selection-code-fg': '#FFFFFF' },
    chart: ['#09379D', '#00623B', '#784900', '#A4002B', '#702397'],
    syntax: {
      comment: '#384356', keyword: '#0B3097', string: '#005225', number: '#870B35',
      type: '#004B60', function: '#612185', constant: '#694000',
    },
  }),
  createShellThemePreset({
    name: 'porcelain-dark',
    inlineCode: { foreground: '#E7B75A', background: '#1C1913' },
    displayName: 'Porcelain Dark',
    description: 'Warm white text and neutral controls on a near-black canvas with quiet charcoal surfaces.',
    mode: 'dark',
    background: '#0C0C0D',
    foreground: '#F2F1EE',
    card: '#1A1A1B',
    muted: '#252526',
    mutedForeground: '#B7B6B3',
    primary: '#E8E7E3',
    primaryForeground: '#161617',
    border: '#343435',
    // Idle fields use a quiet edge; --ring supplies the stronger focus boundary.
    input: '#383839',
    ring: '#BDBCB8',
    sidebar: '#111112',
    navigation: { rail: '#09090A', ink: '#E2E0DC', surface: '#282829' },
    terminalBackground: '#09090A',
    terminalForeground: '#F2F1EE',
    selectionBackground: '#454544',
    selectionForeground: '#FFFFFF',
    chart: ['#DEDAD4', '#80B3EC', '#D791AB', '#74C9AC', '#E1B66E'],
    syntax: {
      comment: '#B7B6B3',
      keyword: '#C19BE8',
      string: '#9AD49D',
      number: '#F0C36A',
      type: '#79B8FF',
      function: '#71C8C0',
      constant: '#E9A4A0',
    },
  }),
  createShellThemePreset({
    name: 'soft-black',
    displayName: 'Soft Black',
    description: 'Near-black surfaces, soft warm-gray text and muted semantic colors for quiet focus.',
    mode: 'dark',
    background: '#09090B',
    foreground: '#C6C5C1',
    card: '#101113',
    muted: '#17181B',
    accent: '#1C2432',
    mutedForeground: '#96979D',
    primary: '#9AAED3',
    primaryForeground: '#111722',
    border: '#292B30',
    input: '#666971',
    sidebar: '#0D0E10',
    navigation: { rail: '#070709', ink: '#D2BFA3', surface: '#292420' },
    ring: '#B3A3D2',
    terminalBackground: '#09090B',
    terminalForeground: '#C6C5C1',
    selectionBackground: '#38445C',
    selectionForeground: '#DEDDD8',
    inlineCode: { foreground: '#E2B766', background: '#1B1915' },
    chart: ['#88B3DA', '#82B8A3', '#D39195', '#D0B07B', '#B891DA'],
    status: {
      success: '#91B39B', warning: '#C8B28A', error: '#D29292',
      info: '#9AAED3', note: '#B5A1CA', tip: '#84B6BD',
    },
    windowTokens: {
      '--floe-window-background': 'var(--card)',
      '--floe-window-titlebar-background': 'color-mix(in srgb, var(--card) 95%, var(--foreground))',
    },
    syntax: {
      comment: '#96979D', keyword: '#B5A1CA', string: '#91B39B',
      number: '#C8B28A', type: '#9AAED3', function: '#84B6BD', constant: '#D29292',
    },
  }),
  classicDarkPreset,
  createShellThemePreset({
    name: 'ink',
    inlineCode: { foreground: '#F3BE62', background: '#1C2125' },
    displayName: 'Ink',
    description: 'Prussian blue, cornflower actions and a honey-gold index.',
    mode: 'dark',
    background: '#0B1420',
    foreground: '#EAF2F7',
    card: '#121F2D',
    muted: '#1A2938',
    mutedForeground: '#AAB8C7',
    primary: '#86B6FF',
    primaryForeground: '#0B1420',
    border: '#2B3D50',
    input: '#58708A',
    sidebar: '#0F1B28',
    navigation: { rail: '#080F1A', ink: '#EBC481', surface: '#35302B' },
    ring: '#74D2DE',
    accent: '#1C3351',
    status: { success: '#72D7AC', warning: '#ECC576', error: '#FA8992', info: '#81BBFF' },
    terminalBackground: '#070D14',
    terminalForeground: '#DFEAF1',
    selectionBackground: '#395C9F',
    selectionForeground: '#FFFFFF',
    chart: ['#7CA8FC', '#4ECAC8', '#FA8FA3', '#F1C86D', '#C19BE8'],
  }),
  createShellThemePreset({
    name: 'slate',
    inlineCode: { foreground: '#E9BD66', background: '#272727' },
    displayName: 'Slate',
    description: 'Gunmetal surfaces, pale steel buttons and cool turquoise selection.',
    mode: 'dark',
    background: '#171B22',
    foreground: '#EEF1F5',
    card: '#202832',
    muted: '#29323D',
    mutedForeground: '#AAB3BF',
    primary: '#C4CFDD',
    primaryForeground: '#171B22',
    border: '#38434F',
    input: '#68798C',
    sidebar: '#1C222B',
    navigation: { rail: '#12161D', ink: '#80D2D6', surface: '#253F48' },
    ring: '#A1BCFF',
    terminalBackground: '#0F1217',
    terminalForeground: '#E7EBEF',
    selectionBackground: '#52677E',
    selectionForeground: '#FFFFFF',
    chart: ['#83B5E8', '#71C8C0', '#DE8F99', '#E0B96D', '#C69CE5'],
  }),
  createShellThemePreset({
    name: 'forest',
    inlineCode: { foreground: '#E6BD6A', background: '#1B261D' },
    displayName: 'Forest',
    description: 'Pine rails frame a carbon canvas with copper actions and fern-green wayfinding.',
    mode: 'dark',
    background: '#101917',
    foreground: '#EDF6F1',
    card: '#1C2824',
    muted: '#25342E',
    mutedForeground: '#A7BDB3',
    primary: '#F2B47F',
    primaryForeground: '#2D180F',
    border: '#334A41',
    input: '#608473',
    sidebar: '#12221C',
    navigation: { rail: '#0B1613', ink: '#87D6A5', surface: '#223F30' },
    ring: '#81D5D5',
    accent: '#383129',
    status: { success: '#9BD385', warning: '#E9C66E', error: '#F19189', info: '#8DC1ED' },
    terminalBackground: '#06100E',
    terminalForeground: '#E5F1EB',
    selectionBackground: '#2D7D67',
    selectionForeground: '#FFFFFF',
    chart: ['#82D6A4', '#F2B47F', '#DB8EAB', '#6FBCDE', '#C7A6E8'],
  }),
  createShellThemePreset({
    name: 'ember',
    inlineCode: { foreground: '#66D8DF', background: '#222024' },
    displayName: 'Ember',
    description: 'Smoky aubergine with persimmon controls and soft lilac navigation.',
    mode: 'dark',
    background: '#1B151B',
    foreground: '#FFF1F1',
    card: '#292129',
    muted: '#362D36',
    mutedForeground: '#C4A9B0',
    primary: '#FF9B7A',
    primaryForeground: '#1D1115',
    border: '#4B3038',
    input: '#8C6270',
    sidebar: '#231A22',
    navigation: { rail: '#140F16', ink: '#D3A8F5', surface: '#403048' },
    ring: '#8CCBDD',
    accent: '#43302E',
    status: { success: '#90D9AC', warning: '#FFD37A', error: '#FF88A0', info: '#88C9F6' },
    terminalBackground: '#11090B',
    terminalForeground: '#FBEAED',
    selectionBackground: '#A94632',
    selectionForeground: '#FFFFFF',
    chart: ['#FF926F', '#88BEFA', '#77D8B7', '#F4CC75', '#D7A4F9'],
  }),
  createShellThemePreset({
    name: 'ocean',
    inlineCode: { foreground: '#EDC36C', background: '#18272A' },
    displayName: 'Ocean',
    description: 'Marine depths with glacial cyan controls and a coral index.',
    mode: 'dark',
    background: '#071A25',
    foreground: '#E9F7FC',
    card: '#0E2938',
    muted: '#153544',
    mutedForeground: '#A1BECA',
    primary: '#69D4FF',
    primaryForeground: '#071A25',
    border: '#254657',
    input: '#47788E',
    sidebar: '#0A2230',
    navigation: { rail: '#04131D', ink: '#FFB29C', surface: '#403339' },
    ring: '#BAABFF',
    accent: '#163E50',
    status: { success: '#64D6A8', warning: '#F8CB70', error: '#FF90A1', info: '#7DBBFF' },
    terminalBackground: '#030E14',
    terminalForeground: '#E0F3FA',
    selectionBackground: '#176C8E',
    selectionForeground: '#FFFFFF',
    chart: ['#69D4FF', '#64D9AE', '#FF947D', '#F2C879', '#C6A0FF'],
  }),
  createShellThemePreset({
    name: 'dark-plus',
    inlineCode: { foreground: '#79DEBE', background: '#252C2A' },
    displayName: 'Dark+',
    description: 'The familiar VS Code dark workbench with balanced syntax color.',
    mode: 'dark',
    background: '#1E1E1E',
    foreground: '#D4D4D4',
    card: '#252526',
    muted: '#2D2D30',
    mutedForeground: '#B4B4B4',
    primary: '#3794FF',
    primaryForeground: '#101010',
    border: '#3F3F46',
    input: '#737379',
    sidebar: '#181818',
    navigation: { rail: '#101113', ink: '#87C8FF', surface: '#23384E' },
    ring: '#62D8C2',
    terminalBackground: '#181818',
    terminalForeground: '#CCCCCC',
    selectionBackground: '#264F78',
    selectionForeground: '#FFFFFF',
    chart: ['#6DAAF0', '#4EC9B0', '#EA906F', '#DCDCAA', '#D497D0'],
    syntax: {
      comment: '#6A9955',
      keyword: '#C586C0',
      string: '#CE9178',
      number: '#B5CEA8',
      type: '#4EC9B0',
      function: '#DCDCAA',
      constant: '#569CD6',
    },
  }),
  createShellThemePreset({
    name: 'monokai',
    inlineCode: { foreground: '#70DDEA', background: '#2C3631' },
    displayName: 'Monokai',
    description: 'Warm charcoal with vivid pink, green, cyan, and yellow code.',
    mode: 'dark',
    background: '#272822',
    foreground: '#F8F8F2',
    card: '#30312B',
    muted: '#3A3B34',
    mutedForeground: '#C5C8B5',
    primary: '#FA2874',
    // Preserve the pink action fill while keeping its darker hover state readable.
    primaryForeground: '#050604',
    border: '#494A42',
    input: '#7B7D6E',
    sidebar: '#20211C',
    navigation: { rail: '#181914', ink: '#B1DD59', surface: '#344327' },
    ring: '#66D9EF',
    status: { success: '#A6E22E', warning: '#E6DB74', error: '#FF8195', info: '#66D9EF' },
    terminalBackground: '#1D1E19',
    terminalForeground: '#F8F8F2',
    selectionBackground: '#5A594E',
    selectionForeground: '#FFFFFF',
    chart: ['#FF5289', '#A6E22E', '#66D9EF', '#E6DB74', '#BC96FF'],
    syntax: {
      comment: '#A6A28C',
      keyword: '#F92672',
      string: '#A6E22E',
      number: '#AE81FF',
      type: '#66D9EF',
      function: '#E6DB74',
      constant: '#AE81FF',
    },
  }),
  createShellThemePreset({
    name: 'nord',
    inlineCode: { foreground: '#F0C675', background: '#3D3F44' },
    displayName: 'Nord',
    description: 'Arctic blue-gray surfaces with restrained frost accents.',
    mode: 'dark',
    background: '#2E3440',
    foreground: '#ECEFF4',
    card: '#3B4252',
    muted: '#434C5E',
    mutedForeground: '#D8DEE9',
    primary: '#88C0D0',
    primaryForeground: '#1B222C',
    border: '#4C566A',
    input: '#8B9AAF',
    sidebar: '#262C36',
    navigation: { rail: '#202631', ink: '#EBCB8B', surface: '#464440' },
    ring: '#B4BEFF',
    status: { success: '#ACD493', warning: '#EBCB8B', error: '#FFA6AC', info: '#96CBED' },
    terminalBackground: '#242933',
    terminalForeground: '#D8DEE9',
    selectionBackground: '#4C668A',
    selectionForeground: '#FFFFFF',
    chart: ['#88C9E4', '#ACCF90', '#EBCB8B', '#F59F8F', '#CFACE3'],
    syntax: {
      comment: '#A7B0C0',
      keyword: '#B48EAD',
      string: '#A3BE8C',
      number: '#B48EAD',
      type: '#8FBCBB',
      function: '#88C0D0',
      constant: '#D08770',
    },
  }),
  createShellThemePreset({
    name: 'dracula',
    inlineCode: { foreground: '#6FE0B5', background: '#2D3840' },
    displayName: 'Dracula',
    description: 'Deep violet charcoal with bright pink, green, and cyan syntax.',
    mode: 'dark',
    background: '#282A36',
    foreground: '#F8F8F2',
    card: '#303341',
    muted: '#3B3F51',
    mutedForeground: '#C9CCD6',
    primary: '#BD93F9',
    primaryForeground: '#1D1E26',
    border: '#44475A',
    input: '#78809C',
    sidebar: '#21222C',
    navigation: { rail: '#191A24', ink: '#FF95D3', surface: '#472F49' },
    ring: '#8BE9FD',
    status: { success: '#71E49B', warning: '#F1E889', error: '#FF8B91', info: '#8BD1FD' },
    terminalBackground: '#191A21',
    terminalForeground: '#F8F8F2',
    selectionBackground: '#52566D',
    selectionForeground: '#FFFFFF',
    chart: ['#BD93F9', '#64E898', '#8BE9FD', '#F1EA82', '#FF86C9'],
    syntax: {
      comment: '#A7AAC0',
      keyword: '#FF79C6',
      string: '#F1FA8C',
      number: '#BD93F9',
      type: '#8BE9FD',
      function: '#50FA7B',
      constant: '#BD93F9',
    },
  }),
  createShellThemePreset({
    name: 'abyss',
    inlineCode: { foreground: '#F1C56B', background: '#121A1E' },
    displayName: 'Abyss',
    description: 'Near-black ocean depth with electric cyan tool highlights.',
    mode: 'dark',
    background: '#000C18',
    foreground: '#DDEEFF',
    card: '#051A28',
    muted: '#0B2536',
    mutedForeground: '#A7C4D8',
    primary: '#00A4EF',
    primaryForeground: '#00111D',
    border: '#12374D',
    input: '#39758F',
    sidebar: '#00111D',
    navigation: { rail: '#000710', ink: '#C79EFA', surface: '#302A4C' },
    ring: '#35DBC2',
    terminalBackground: '#00070D',
    terminalForeground: '#D7E9F5',
    selectionBackground: '#005A8D',
    selectionForeground: '#FFFFFF',
    chart: ['#00A4EF', '#22C7A9', '#FF7896', '#FFCC66', '#C792EA'],
    syntax: {
      comment: '#77A4BC',
      keyword: '#C792EA',
      string: '#A6D957',
      number: '#FFCC66',
      type: '#22C7A9',
      function: '#00A4EF',
      constant: '#FFCC66',
    },
  }),
  createShellThemePreset({
    name: 'studio',
    inlineCode: { foreground: '#79C9F0', background: '#21272C' },
    displayName: 'Studio',
    description: 'Neutral editing surfaces, white actions and a warm amber playhead.',
    mode: 'dark',
    background: '#1A1A1C',
    foreground: '#E0E0E4',
    card: '#222226',
    muted: '#2C2C30',
    mutedForeground: '#93939B',
    primary: '#E0E0E4',
    primaryForeground: '#1A1A1C',
    border: '#323236',
    input: '#888890',
    sidebar: '#141416',
    navigation: { rail: '#101012', ink: '#F1BD70', surface: '#3A3228' },
    ring: '#8CB9FF',
    terminalBackground: '#0E0E10',
    terminalForeground: '#CCCCCC',
    selectionBackground: '#2060C0',
    selectionForeground: '#FFFFFF',
    chart: ['#E0E0E4', '#72C5B9', '#DC87AB', '#689BEE', '#EDB44F'],
    syntax: {
      comment: '#5A6880',
      keyword: '#7AB7FF',
      string: '#A8C97A',
      number: '#E8A838',
      type: '#5DB8D8',
      function: '#82B4D8',
      constant: '#E88060',
    },
  }),
  createShellThemePreset({
    name: 'graphite',
    inlineCode: { foreground: '#6DDEC9', background: '#222B2B' },
    displayName: 'Graphite',
    description: 'macOS system dark: neutral warm surfaces, system-blue active state, teal and amber chart palette.',
    mode: 'dark',
    background: '#1C1C1E',
    foreground: '#F2F2F7',
    card: '#2C2C2E',
    muted: '#3A3A3C',
    mutedForeground: '#AEAEB2',
    primary: '#499FFF',
    primaryForeground: '#101012',
    border: '#38383A',
    input: '#888888',
    ring: '#ADAEFF',
    sidebar: '#242426',
    navigation: { rail: '#151517', ink: '#70D6DC', surface: '#243F43' },
    status: { success: '#55D976', warning: '#FFBE50', error: '#FF847D', info: '#73B9FF' },
    terminalBackground: '#141416',
    terminalForeground: '#E5E5EA',
    selectionBackground: '#0070E0',
    selectionForeground: '#FFFFFF',
    chart: ['#2DD4D4', '#FFA63C', '#5FAAFF', '#58D67B', '#DD90FF'],
    syntax: {
      comment: '#6C6C70',
      keyword: '#FF375F',
      string: '#34C759',
      number: '#FF9F0A',
      type: '#32ADE6',
      function: '#0A84FF',
      constant: '#BF5AF2',
    },
  }),
  createShellThemePreset({
    ...highContrast,
    name: 'hc-dark',
    displayName: 'High Contrast Dark',
    description: 'Ice-blue selection, yellow focus and bright text on black.',
    mode: 'dark',
    background: '#000000',
    foreground: '#FFFFFF',
    card: '#0D121B',
    muted: '#1B2330',
    mutedForeground: '#D7DFEF',
    primary: '#81D9FF',
    primaryForeground: '#00121E',
    border: '#A3AFC1',
    input: '#788390',
    sidebar: '#090D14',
    navigation: { rail: '#141C27', ink: '#9EE8FF', surface: '#133650' },
    ring: '#FFF477',
    status: { success: '#7BF8AF', warning: '#FFD485', error: '#FF9CAC', info: '#92CCFF', note: '#E0B2FF', tip: '#7DF0EB' },
    terminalBackground: '#000000',
    terminalForeground: '#FFFFFF',
    inlineCode: { foreground: '#FFD68A', background: '#121015' },
    selectionBackground: '#A4E8FF',
    selectionForeground: '#000000',
    semanticTokens: { '--selection-code-bg': '#A4E8FF', '--selection-code-fg': '#000000' },
    chart: ['#69CAFF', '#75F1A0', '#FFAA80', '#FFE274', '#DEACFF'],
    syntax: {
      comment: '#BECBDC', keyword: '#96D8FF', string: '#8CEDAD', number: '#FFA3BA',
      type: '#74E8EE', function: '#E4B8FF', constant: '#FFDD8A',
    },
  }),
] as const satisfies readonly FloeThemePreset[];

export const BUILT_IN_SHELL_THEME_DEFAULTS = {
  light: 'classic-light',
  dark: 'classic-dark',
} as const satisfies FloeShellThemeDefaults;

export function presetSupportsMode(preset: FloeThemePreset, mode: FloeShellThemeMode): boolean {
  const presetMode: FloeThemePresetMode = preset.mode ?? 'both';
  return presetMode === 'both' || presetMode === mode;
}

export function getShellThemePresetsForMode(
  presets: readonly FloeThemePreset[],
  mode: FloeShellThemeMode
): readonly FloeThemePreset[] {
  return presets.filter((preset) => presetSupportsMode(preset, mode));
}

export function assertUniqueThemePresetNames(presets: readonly FloeThemePreset[]): void {
  const names = new Set<string>();
  for (const preset of presets) {
    if (names.has(preset.name)) {
      throw new Error(`Duplicate shell theme preset name: ${preset.name}`);
    }
    names.add(preset.name);
  }
}

export function resolveShellThemePresetName(
  presets: readonly FloeThemePreset[],
  mode: FloeShellThemeMode,
  preferredName?: string,
  defaultName?: string
): string | undefined {
  const compatible = getShellThemePresetsForMode(presets, mode);
  if (preferredName && compatible.some((preset) => preset.name === preferredName)) {
    return preferredName;
  }
  if (defaultName && compatible.some((preset) => preset.name === defaultName)) {
    return defaultName;
  }
  return compatible[0]?.name;
}

export function normalizeShellThemeSelection(
  value: unknown,
  presets: readonly FloeThemePreset[],
  defaults: FloeShellThemeDefaults = {}
): FloeShellThemeSelection {
  const stored =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  const isVersionOne = stored?.version === 1;
  const requestedLight =
    isVersionOne && typeof stored.light === 'string' ? stored.light : undefined;
  const requestedDark = isVersionOne && typeof stored.dark === 'string' ? stored.dark : undefined;

  return {
    version: 1,
    light: resolveShellThemePresetName(presets, 'light', requestedLight, defaults.light),
    dark: resolveShellThemePresetName(presets, 'dark', requestedDark, defaults.dark),
  };
}

assertUniqueThemePresetNames(builtInShellThemePresets);
