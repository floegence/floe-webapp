import { For, Match, Switch, createUniqueId } from 'solid-js';

export function WorkspaceIllustration() {
  const dots = createUniqueId();
  const glaze = createUniqueId();
  return (
    <svg viewBox="0 0 360 202" aria-hidden="true" class="home-blueprint" fill="none">
      <defs>
        <pattern id={dots} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="0.85" fill="var(--floe-line-strong)" />
        </pattern>
        <linearGradient id={glaze} x2="0.85" y2="1">
          <stop stop-color="var(--card)" />
          <stop offset="1" stop-color="var(--sidebar-accent)" />
        </linearGradient>
      </defs>
      <rect width="360" height="202" fill={`url(#${dots})`} />
      <g stroke="var(--floe-accent-line)" stroke-linecap="round">
        <path d="M24 148 285 17M73 190 342 55M78 40l247 124" stroke-dasharray="3 5" />
        <path d="M44 54h10m-5-5v10M282 150h10m-5-5v10M307 42h10m-5-5v10" />
      </g>
      <g transform="matrix(.88 -.44 .88 .44 43 90)" stroke-linejoin="round">
        <rect x="-54" y="54" width="188" height="124" rx="13" fill="var(--ring)" opacity=".15" />
        <rect x="-46" y="46" width="188" height="124" rx="13" fill="var(--ring)" stroke="var(--ring)" />
        <rect x="-40" y="40" width="188" height="124" rx="13" fill={`url(#${glaze})`} stroke="var(--ring)" />
        <rect x="-20" y="20" width="188" height="124" rx="13" fill="var(--card)" stroke="var(--ring)" />
        <rect x="-19" y="21" width="186" height="122" rx="12" fill="var(--floe-state-selected-strong)" />
        <rect width="188" height="124" rx="13" fill="var(--card)" stroke="var(--ring)" stroke-width="1.5" />
        <path d="M0 20h188M43 20v104" stroke="var(--floe-line-strong)" />
        <g fill="var(--ring)">
          <circle cx="13" cy="10" r="2.5" /><circle cx="22" cy="10" r="2.5" opacity=".6" /><circle cx="31" cy="10" r="2.5" opacity=".3" />
          <rect x="10" y="32" width="23" height="6" rx="3" />
          <path d="M12 51h18m-18 12h14m-14 12h17M56 96h50m-50 10h34" stroke="var(--floe-ink-quiet)" stroke-width="4" stroke-linecap="round" opacity=".45" />
          <rect x="54" y="32" width="121" height="52" rx="6" fill={`url(#${glaze})`} />
          <path d="m63 71 15-12 16 6 22-18 17 10 14-9 10 2 9-9" fill="none" stroke="var(--ring)" stroke-width="3" stroke-linecap="round" />
          <rect x="143" y="94" width="32" height="14" rx="5" />
        </g>
      </g>
    </svg>
  );
}

export function WorkflowPreview(props: { id: string }) {
  return (
    <div class="workflow-preview" data-preview={props.id} aria-hidden="true">
      <svg viewBox="0 0 236 96" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <Switch>
          <Match when={props.id === 'overview'}>
            <path d="M16 23h204M16 48h204M16 73h204" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="2 4" />
            <For each={[19, 26, 22, 38, 31, 44, 37, 46, 60, 53, 65, 59]}>
              {(height, index) => <rect x={20 + index() * 17} y={81 - height} width="10" height={height} rx="2.5" fill="currentColor" fill-opacity={index() === 10 ? 1 : 0.24} />}
            </For>
            <path d="M24 61 46 53l15 2 28-17 18 5 18-11 20 2 17-11 23-5 25-7" stroke="currentColor" stroke-width="2" />
            <circle cx="210" cy="11" r="4" fill="var(--card)" stroke="currentColor" stroke-width="2" />
          </Match>
          <Match when={props.id === 'files'}>
            <rect x="31" y="14" width="174" height="100" rx="8" fill="var(--card)" stroke="var(--floe-line-strong)" />
            <path d="M31 33h174M83 33v63" stroke="var(--floe-line)" />
            <circle cx="42" cy="24" r="2.5" fill="currentColor" /><circle cx="50" cy="24" r="2.5" fill="currentColor" opacity=".5" /><circle cx="58" cy="24" r="2.5" fill="currentColor" opacity=".25" />
            <rect x="36" y="55" width="42" height="13" rx="3" fill="currentColor" opacity=".15" />
            <path d="M43 46h23M43 61h27m-27 16h18M96 45h32m-32 31h20m8 0h25" stroke="currentColor" stroke-width="4" />
            <path d="M96 57h80M96 65h62m-62 23h60" stroke="var(--floe-line-strong)" stroke-width="4" />
            <path d="M155 71v10" stroke="currentColor" stroke-width="1.5" />
          </Match>
          <Match when={props.id === 'task'}>
            <path d="M34 48h21c17 0 11-22 28-22h77c17 0 11 22 28 22h14M55 48c17 0 11 22 28 22h77c17 0 11-22 28-22" stroke="currentColor" stroke-width="1.5" opacity=".6" />
            <For each={[[34, 48], [95, 26], [95, 70], [146, 26], [146, 70], [202, 48]]}>
              {([left, top], index) => (
                <g transform={`translate(${left} ${top})`}>
                  <circle r="13" fill="var(--card)" stroke="currentColor" stroke-opacity=".35" />
                  <Switch fallback={<path d="m-5 0 3 3 7-7" stroke="currentColor" stroke-width="2" />}>
                    <Match when={index() === 0}><path d="M-3-5 5 0l-8 5Z" fill="currentColor" /></Match>
                    <Match when={index() === 5}><circle r="6" stroke="currentColor" stroke-width="2" stroke-dasharray="23 15" /></Match>
                  </Switch>
                </g>
              )}
            </For>
          </Match>
        </Switch>
      </svg>
    </div>
  );
}
