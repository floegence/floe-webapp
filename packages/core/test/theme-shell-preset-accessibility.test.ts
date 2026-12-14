import { describe, expect, it } from 'vitest';
import { builtInShellThemePresets } from '../src/styles/themes';
import { oklab } from '../src/styles/themes/progressTokens';

type Rgb = readonly [number, number, number];

function parseHex(value: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(value);
  if (!match) throw new Error(`Unsupported shell theme color: ${value}`);
  return [0, 2, 4].map((offset) =>
    Number.parseInt(match[1].slice(offset, offset + 2), 16)
  ) as unknown as Rgb;
}

function channelToLinear(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

function contrastRatio(first: string, second: string): number {
  const luminance = ([red, green, blue]: Rgb) =>
    0.2126 * channelToLinear(red) +
    0.7152 * channelToLinear(green) +
    0.0722 * channelToLinear(blue);
  const firstLuminance = luminance(parseHex(first));
  const secondLuminance = luminance(parseHex(second));
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('shell theme accessibility', () => {
  it.each(['light', 'dark'] as const)('provides a complete high contrast %s workspace', mode => {
    const preset = builtInShellThemePresets.find(item => item.name === `hc-${mode}`)!;
    expect(preset.mode).toBe(mode);
    expect(preset.features).toContain('high-contrast');
    const tokens = preset.semanticTokens!;
    for (const surface of ['--background', '--card', '--sidebar', '--muted', '--activity-bar'] as const) {
      for (const ink of ['--foreground', '--muted-foreground', '--primary', '--ring', '--info', '--success', '--warning', '--error'] as const) {
        expect(contrastRatio(tokens[ink]!, tokens[surface]!), `${ink} on ${surface}`).toBeGreaterThanOrEqual(7);
      }
      for (const edge of ['--border', '--input'] as const) {
        expect(contrastRatio(tokens[edge]!, tokens[surface]!), `${edge} on ${surface}`).toBeGreaterThanOrEqual(3);
      }
    }
    for (const [ink, fill] of [
      ['--primary-foreground', '--primary'], ['--selection-fg', '--selection-bg'],
      ['--selection-code-fg', '--selection-code-bg'], ['--selection-on-primary-fg', '--selection-on-primary-bg'],
      ['--terminal-foreground', '--terminal-background'], ['--sidebar-accent-foreground', '--sidebar-accent'],
    ] as const) expect(contrastRatio(tokens[ink]!, tokens[fill]!), ink).toBeGreaterThanOrEqual(7);
    for (const rule of preset.monaco![mode]!.rules) {
      expect(contrastRatio(rule.foreground, tokens['--background']!), rule.token).toBeGreaterThanOrEqual(7);
    }
    expect(contrastRatio(tokens['--ring']!, tokens['--input']!)).toBeGreaterThanOrEqual(3);
    expect(tokens['--floe-window-shadow']).toBe('none');
  });

  it.each(builtInShellThemePresets)('$name separates location, action and focus on their own surfaces', preset => {
    const tokens = preset.semanticTokens!;
    expect(tokens['--activity-bar']).not.toEqual(tokens['--sidebar']);
    expect(tokens['--ring']).not.toEqual(tokens['--primary']);
    expect(contrastRatio(tokens['--sidebar-accent-foreground']!, tokens['--sidebar-accent']!)).toBeGreaterThanOrEqual(4.5);
    for (const ink of ['--activity-bar-foreground-active', '--activity-bar-foreground'] as const) {
      expect(contrastRatio(tokens[ink]!, tokens['--activity-bar']!), ink).toBeGreaterThanOrEqual(3);
    }
    for (const surface of ['--background', '--card', '--sidebar'] as const) {
      expect(contrastRatio(tokens['--ring']!, tokens[surface]!), surface).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(builtInShellThemePresets)('$name keeps every pair of chart series distinguishable', preset => {
    const colors = preset.preview!.colors;
    const tokens = preset.semanticTokens!;
    for (const [index, color] of colors.entries()) {
      for (const surface of ['--background', '--card'] as const) {
        const monitor = preset.mode === 'dark' && [1, 3, 4].includes(index);
        expect(contrastRatio(color, tokens[surface]!), `${color} on ${surface}`).toBeGreaterThanOrEqual(monitor ? 4.5 : 3);
      }
      const channels = oklab(parseHex(color));
      for (const other of colors.slice(0, index)) {
        const previous = oklab(parseHex(other));
        const distance = Math.hypot(...channels.map((value, channel) => value - previous[channel]));
        expect(distance, `${color} and ${other}`).toBeGreaterThanOrEqual(0.08);
      }
    }
  });

  it('keeps Porcelain Dark achromatic with strong reading contrast and distinct surface levels', () => {
    const tokens = builtInShellThemePresets.find((preset) => preset.name === 'porcelain-dark')!.semanticTokens!;
    for (const role of ['--background', '--card', '--sidebar', '--muted', '--primary', '--foreground', '--muted-foreground']) {
      const rgb = parseHex(tokens[role]!);
      expect(Math.max(...rgb) - Math.min(...rgb), role).toBeLessThanOrEqual(6);
    }
    expect(Math.max(...parseHex(tokens['--background']!))).toBeLessThanOrEqual(16);
    expect(contrastRatio(tokens['--foreground']!, tokens['--background']!)).toBeGreaterThanOrEqual(15);
    expect(contrastRatio(tokens['--foreground']!, tokens['--card']!)).toBeGreaterThanOrEqual(12);
    expect(contrastRatio(tokens['--muted-foreground']!, tokens['--card']!)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(tokens['--card']!, tokens['--background']!)).toBeGreaterThanOrEqual(1.1);
  });

  it('keeps idle Porcelain Dark fields quiet and reveals a strong boundary on focus', () => {
    const tokens = builtInShellThemePresets.find((preset) => preset.name === 'porcelain-dark')!.semanticTokens!;
    for (const surface of ['--background', '--card']) {
      expect(contrastRatio(tokens['--input']!, tokens[surface]!), `idle:${surface}`).toBeLessThan(2);
      expect(contrastRatio(tokens['--input']!, tokens[surface]!), `idle:${surface}`).toBeGreaterThanOrEqual(1.25);
      expect(contrastRatio(tokens['--ring']!, tokens[surface]!), `focus:${surface}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps auxiliary copy readable on cards, navigation and selected choice faces', () => {
    for (const preset of builtInShellThemePresets) {
      const tokens = preset.semanticTokens!;
      for (const surface of ['--card', '--sidebar', '--muted', '--accent'] as const) {
        expect(
          contrastRatio(tokens['--muted-foreground']!, tokens[surface]!),
          `${preset.name}:auxiliary-copy:${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps primary action labels readable after the shared hover color mix', () => {
    for (const preset of builtInShellThemePresets) {
      const tokens = preset.semanticTokens!;
      const foreground = tokens['--primary-foreground']!;
      const fill = parseHex(tokens['--primary']!);
      const ink = parseHex(foreground);
      const hover = '#' + fill.map((value, index) =>
        Math.round(value * 0.92 + ink[index] * 0.08).toString(16).padStart(2, '0')
      ).join('');
      expect(contrastRatio(foreground, hover), preset.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps text, controls, statuses, selections, and charts readable in every preset', () => {
    for (const preset of builtInShellThemePresets) {
      const mode = preset.mode === 'dark' ? 'dark' : 'light';
      const monacoTheme = preset.monaco?.[mode];
      if (!monacoTheme) throw new Error(`Missing Monaco theme for ${preset.name}`);
      expect(
        contrastRatio(
          monacoTheme.colors['editor.foreground'],
          monacoTheme.colors['editor.background']
        ),
        `${preset.name}:editor-foreground`
      ).toBeGreaterThanOrEqual(4.5);
      for (const rule of monacoTheme.rules) {
        expect(
          contrastRatio(rule.foreground, monacoTheme.colors['editor.background']),
          `${preset.name}:monaco:${rule.token}`
        ).toBeGreaterThanOrEqual(3);
      }

      if (preset.inheritsBaseTokens) continue;
      const tokens = preset.tokens?.[mode];
      if (!tokens) throw new Error(`Missing ${mode} tokens for ${preset.name}`);
      const color = (name: `--${string}`) => {
        const value = tokens[name];
        if (!value) throw new Error(`${preset.name} is missing ${name}`);
        return value;
      };

      expect(
        contrastRatio(color('--foreground'), color('--background')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color('--card-foreground'), color('--card')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color('--muted-foreground'), color('--background')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color('--primary-foreground'), color('--primary')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color(preset.name === 'porcelain-dark' ? '--ring' : '--input'), color('--background')),
        preset.name
      ).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(color(preset.name === 'porcelain-dark' ? '--ring' : '--input'), color('--card')), preset.name).toBeGreaterThanOrEqual(
        3
      );
      expect(
        contrastRatio(color('--terminal-foreground'), color('--terminal-background')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color('--selection-fg'), color('--selection-bg')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(color('--selection-on-primary-bg'), color('--primary')),
        preset.name
      ).toBeGreaterThanOrEqual(3);
      expect(
        contrastRatio(color('--selection-on-primary-fg'), color('--selection-on-primary-bg')),
        preset.name
      ).toBeGreaterThanOrEqual(4.5);

      for (const status of ['success', 'warning', 'error', 'info'] as const) {
        expect(
          contrastRatio(color(`--${status}`), color(`--${status}-foreground`)),
          `${preset.name}:${status}`
        ).toBeGreaterThanOrEqual(4.5);
      }

      for (const index of [1, 2, 3, 4, 5] as const) {
        expect(
          contrastRatio(color(`--chart-${index}`), color('--background')),
          `${preset.name}:chart-${index}`
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
