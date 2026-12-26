import { createUniqueId, Show, splitProps, type JSX } from 'solid-js';

export interface DockIconProps extends JSX.SvgSVGAttributes<SVGSVGElement> {
  size?: number | string;
  /** Keep the artwork and omit the tile for a compact identity slot. */
  compact?: boolean;
}

interface TileProps extends DockIconProps {
  identity: string;
  tint: string;
}

/** A 44-unit satin surface in a 48-unit viewport. Pigment and light follow the
 * nearest theme, including a preview embedded in a differently themed shell. */
function Surface(props: { tint: string }) {
  const id = 'dock-' + createUniqueId();
  const mix = (light: number, dark: number) =>
    `light-dark(color-mix(in srgb, #fcfcfc, ${props.tint} ${light}%), color-mix(in srgb, #2d3037, ${props.tint} ${dark}%))`;
  return (
    <g data-floe-dock-base="">
      <defs>
        <linearGradient id={id + '-base'} x1=".33" y1="0" x2=".65" y2="1">
          <stop stop-color={mix(8, 17)} />
          <stop offset=".5" stop-color={mix(12, 22)} />
          <stop offset="1" stop-color={mix(20, 28)} />
        </linearGradient>
        <linearGradient id={id + '-light'} x1="0" y1="0" x2=".13" y2="1">
          <stop stop-color="light-dark(#ffffff70, #ffffff15)" />
          <stop offset=".49" stop-color="#fff" stop-opacity="0" />
          <stop offset=".92" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="light-dark(#ffffff1b, #ffffff09)" />
        </linearGradient>
        <linearGradient id={id + '-edge'} x1="0" y1="0" x2=".08" y2="1">
          <stop stop-color="light-dark(#fffffff9, #ffffff3d)" />
          <stop offset=".51" stop-color="light-dark(#ffffff42, #ffffff0a)" />
          <stop offset="1" stop-color="light-dark(#241b1911, #06080e38)" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2.4"
        width="44"
        height="44"
        rx="12"
        fill={mix(27, 20)}
        stroke="#101521"
        stroke-opacity=".075"
        stroke-width=".22"
      />
      <rect
        data-floe-dock-surface=""
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill={'url(#' + id + '-base)'}
      />
      <rect x="2" y="2" width="44" height="44" rx="12" fill={'url(#' + id + '-light)'} />
      <rect
        x="2.29"
        y="2.29"
        width="43.42"
        height="43.42"
        rx="11.72"
        stroke={'url(#' + id + '-edge)'}
        stroke-width=".58"
      />
    </g>
  );
}

/** Hosts supply the glyph in the same 48-unit coordinate system. The enclosing
 * action owns its name, focus, selection, motion and external shadow. */
export function DockIconTile(props: TileProps) {
  const [local, svg] = splitProps(props, ['size', 'identity', 'tint', 'compact', 'children']);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={local.size ?? 48}
      height={local.size ?? 48}
      viewBox={local.compact ? '5 5 38 38' : '0 0 48 48'}
      fill="none"
      aria-hidden="true"
      data-floe-dock-icon={local.identity}
      {...svg}
    >
      <Show when={!local.compact}>
        <Surface tint={local.tint} />
      </Show>
      <g
        data-floe-dock-glyph=""
        style={{
          filter: local.compact
            ? undefined
            : 'drop-shadow(0px .75px .72px light-dark(#24212c2e, #0407104a))',
        }}
      >
        {local.children}
      </g>
    </svg>
  );
}
