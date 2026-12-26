import { createUniqueId } from 'solid-js';
import { DockIconTile, type DockIconProps } from './DockIconTile';

export { DockIconTile, type DockIconProps } from './DockIconTile';

export function DockFolder(props: DockIconProps = {}) {
  const id = createUniqueId();
  const flap =
    'M8.25 21.85Q8.25 19.96 10.45 19.96H19.2C21.74 19.96 22.05 17.27 24.65 17.27H37.45Q39.75 17.27 39.75 19.62V32.86Q39.75 36.43 36.18 36.43H11.82Q8.25 36.43 8.25 32.86Z';
  return (
    <DockIconTile {...props} identity="files" tint="#ca850d">
      <defs>
        <linearGradient id={id + '-tab'} x2=".28" y2="1">
          <stop stop-color="#edb445" />
          <stop offset=".5" stop-color="#c18018" />
          <stop offset="1" stop-color="#df9c1b" />
        </linearGradient>
        <linearGradient id={id + '-cover'} x2=".28" y2="1">
          <stop stop-color="#ffdf82" />
          <stop offset=".45" stop-color="#f7c454" />
          <stop offset="1" stop-color="#e7a52b" />
        </linearGradient>
      </defs>
      <path
        d="M8.25 14.28Q8.25 10.96 11.63 10.96H18.19C20.82 10.96 21.22 14.32 23.88 14.32H36.32Q39.75 14.32 39.75 17.76V32.6Q39.75 36.2 36.14 36.2H11.86Q8.25 36.2 8.25 32.6Z"
        fill={'url(#' + id + '-tab)'}
      />
      <path
        d="M8.62 14Q8.68 11.26 11.66 11.26H18.1C20.46 11.26 21.03 14.59 23.88 14.59H36.3"
        stroke="#fff"
        stroke-width=".48"
        opacity=".46"
      />
      <rect x="10.51" y="15.58" width="26.98" height="10" rx="1.6" fill="#fffaf0" />
      <path d={flap} transform="translate(0 .37)" fill="#cc8d22" />
      <path d={flap} fill={'url(#' + id + '-cover)'} />
      <path
        d="M8.58 21.88Q8.58 20.28 10.51 20.28H19.2C21.95 20.28 22.23 17.58 24.65 17.58H37.36Q39.38 17.58 39.44 19.6"
        stroke="#fff"
        stroke-width=".52"
        opacity=".68"
      />
    </DockIconTile>
  );
}

export function DockTerminal(props: DockIconProps = {}) {
  const id = createUniqueId();
  const prompt = 'M12.57 13.1 22.46 23.22 12.57 33.25M25.88 34.58H36.08';
  return (
    <DockIconTile {...props} identity="terminal" tint="#46516a">
      <defs>
        <linearGradient id={id} x2=".28" y2="1">
          <stop stop-color="light-dark(#687486,#f2f6fa)" />
          <stop offset="1" stop-color="light-dark(#424e61,#cfdbeb)" />
        </linearGradient>
      </defs>
      <g stroke-width="3.74" stroke-linecap="round" stroke-linejoin="round">
        <path d={prompt} transform="translate(0 .43)" stroke="light-dark(#303847,#b0bfd1)" />
        <path d={prompt} stroke={'url(#' + id + ')'} />
        <path
          d="M11.25 12.68Q12.14 10.86 13.63 12.12L23.29 22.03M24.61 33.91Q25.02 33.13 25.89 33.13H36.05"
          stroke="#fff"
          stroke-width=".41"
          opacity=".4"
        />
      </g>
    </DockIconTile>
  );
}

export function DockProjects(props: DockIconProps = {}) {
  const id = createUniqueId();
  const flag =
    'M12.75 11.96C18.03 9.18 21.16 10.3 25.47 12.08C29.24 13.69 32.42 13.92 36.43 12.26Q37.93 11.63 37.93 13.31V27.16Q37.93 28.5 36.61 29.02C32.5 30.72 29.03 30.28 25 28.58C20.65 26.75 17.67 26.06 12.75 28.62Z';
  return (
    <DockIconTile {...props} identity="projects" tint="#308464">
      <defs>
        <linearGradient id={id + '-cloth'} x2="1" y2=".12">
          <stop stop-color="#36946f" />
          <stop offset=".28" stop-color="#64bc93" />
          <stop offset=".47" stop-color="#45a881" />
          <stop offset=".73" stop-color="#288563" />
          <stop offset="1" stop-color="#4ea881" />
        </linearGradient>
        <linearGradient id={id + '-light'} x2=".07" y2="1">
          <stop stop-color="#f2ffe6" stop-opacity=".34" />
          <stop offset=".48" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="#104738" stop-opacity=".1" />
        </linearGradient>
        <linearGradient id={id + '-staff'} x2="0" y2="1">
          <stop stop-color="light-dark(#4b7c6c,#cfebe0)" />
          <stop offset="1" stop-color="light-dark(#326151,#99c5b6)" />
        </linearGradient>
      </defs>
      <path d={flag} transform="translate(0 .4)" fill="#297f60" />
      <path d={flag} fill={'url(#' + id + '-cloth)'} />
      <path d={flag} fill={'url(#' + id + '-light)'} />
      <path
        d="M13.04 12.21C18.11 9.53 21.12 10.68 25.32 12.4C29.25 14.07 32.49 14.23 36.55 12.6Q37.61 12.16 37.61 13.39"
        stroke="#fff"
        stroke-width=".51"
        opacity=".64"
      />
      <rect
        x="10.57"
        y="10.69"
        width="2.54"
        height="27.7"
        rx="1.27"
        fill={'url(#' + id + '-staff)'}
      />
      <path d="M11.19 11.92V36.59" stroke="#fff" stroke-width=".4" opacity=".33" />
    </DockIconTile>
  );
}

export function DockAutomation(props: DockIconProps = {}) {
  const id = createUniqueId();
  const color = 'url(#' + id + ')';
  return (
    <DockIconTile {...props} identity="automation" tint="#8260be">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="18" y1="9" x2="29" y2="39">
          <stop stop-color="light-dark(#b09ae8,#c4abf5)" />
          <stop offset=".54" stop-color="light-dark(#9472d5,#ad8ae3)" />
          <stop offset="1" stop-color="light-dark(#7551b5,#9673d5)" />
        </linearGradient>
      </defs>
      <path
        d="M35.38 15.76A14.05 14.05 0 1 0 37.47 28.17"
        stroke={color}
        stroke-width="3.27"
        stroke-linecap="round"
      />
      <path
        d="M30.06 17.81 37.82 19.69Q39.16 20 39.15 18.59L39.06 10.66Q39.05 9.08 37.98 10.17L29.68 16.65Q28.6 17.46 30.06 17.81Z"
        fill={color}
      />
      <path
        d="M11.03 16.13A15.22 15.22 0 0 1 33.06 11.79M33.98 13.96 38.23 10.42"
        stroke="#fff"
        opacity=".42"
        stroke-width=".4"
      />
      <path
        d="M24 15.72V24L29.66 27.1"
        stroke="light-dark(#674b99,#e4d6fa)"
        stroke-width="2.65"
        stroke-linecap="round"
      />
      <circle cx="24" cy="24" r="1.98" fill="light-dark(#7656ad,#e4d6fa)" />
    </DockIconTile>
  );
}

export function DockDocument(props: DockIconProps = {}) {
  const id = createUniqueId();
  const page =
    'M13.55 11.84Q13.55 8.44 16.95 8.44H27.6Q28.85 8.44 29.82 9.41L36.18 15.77Q37.15 16.74 37.15 18V35.31Q37.15 38.71 33.75 38.71H16.95Q13.55 38.71 13.55 35.31Z';
  return (
    <DockIconTile {...props} identity="docs" tint="#387ac1">
      <defs>
        <linearGradient id={id + '-back'} x2=".28" y2="1">
          <stop stop-color="#99bbde" />
          <stop offset="1" stop-color="#517eb5" />
        </linearGradient>
        <linearGradient id={id + '-paper'} x2=".28" y2="1">
          <stop stop-color="#8ab7e6" />
          <stop offset=".53" stop-color="#639cdc" />
          <stop offset="1" stop-color="#4a7fbf" />
        </linearGradient>
        <linearGradient id={id + '-fold'} x2=".77" y2="1">
          <stop stop-color="#ecf6ff" />
          <stop offset="1" stop-color="#b6dafe" />
        </linearGradient>
      </defs>
      <rect
        x="10.8"
        y="10.95"
        width="22.5"
        height="27.15"
        rx="3.25"
        transform="rotate(-8 22 24)"
        fill={'url(#' + id + '-back)'}
      />
      <path d={page} transform="translate(0 .41)" fill="#3a70af" />
      <path d={page} fill={'url(#' + id + '-paper)'} />
      <path
        d="M28.53 8.64Q29.25 8.84 29.85 9.44L36.15 15.74Q36.7 16.29 36.95 17.03H31.6Q28.53 17.03 28.53 13.96Z"
        fill={'url(#' + id + '-fold)'}
      />
      <path
        d="M13.88 11.94Q13.88 8.78 16.97 8.78H27.44"
        stroke="#fff"
        stroke-width=".46"
        opacity=".52"
      />
      <path
        d="M19.13 21.31H31.4M19.13 25.9H31.4M19.13 30.49H26.33"
        stroke="#fcfeff"
        stroke-width="1.68"
        stroke-linecap="round"
        opacity=".94"
      />
    </DockIconTile>
  );
}

export function DockCpu(props: DockIconProps = {}) {
  const id = createUniqueId();
  const pulse =
    'M8.2 27.01H13.04Q13.79 27.01 14.14 26.22L18.6 14.24Q18.97 13.25 19.35 14.24L25.4 31.32Q25.75 32.33 26.18 31.31L30.16 21.52Q30.55 20.62 31.02 21.49L33.56 26.29Q34 27.02 34.93 27.02H39.41';
  return (
    <DockIconTile {...props} identity="monitor" tint="#d35252">
      <defs>
        <linearGradient id={id + '-under'} x2="0" y2="1">
          <stop stop-color="#e9584b" stop-opacity=".54" />
          <stop offset=".62" stop-color="#f46b5f" stop-opacity=".27" />
          <stop offset="1" stop-color="#e96461" stop-opacity="0" />
        </linearGradient>
        <linearGradient id={id + '-wave'} x2=".1" y2="1">
          <stop stop-color="light-dark(#f28370,#ffac94)" />
          <stop offset="1" stop-color="light-dark(#db5048,#ff8177)" />
        </linearGradient>
      </defs>
      <path
        d="M9 15H39M9 21H39M9 27H39M9 33H39"
        stroke="light-dark(#9e393a,#f7a6a6)"
        stroke-width=".41"
        opacity=".135"
      />
      <path d={pulse + 'V38H8.2Z'} fill={'url(#' + id + '-under)'} />
      <path d={pulse} stroke={'url(#' + id + '-wave)'} stroke-width="2.46" stroke-linecap="round" />
      <circle cx="39.12" cy="27.02" r="2.25" fill="light-dark(#df5b52,#ff8d81)" />
      <circle cx="39.12" cy="27.02" r=".92" fill="#ffefe9" />
    </DockIconTile>
  );
}

export function DockContainers(props: DockIconProps = {}) {
  const id = createUniqueId();
  const Cube = (position: { x: number; y: number }) => (
    <g transform={'translate(' + position.x + ' ' + position.y + ')'}>
      <path
        d="M-.86-7.9Q0-8.38.86-7.9L6.49-4.68Q7.42-4.15 7.42-3.1V3.12Q7.42 4.12 6.53 4.63L.94 7.87Q0 8.41-.94 7.87L-6.53 4.63Q-7.42 4.12-7.42 3.12V-3.1Q-7.42-4.15-6.49-4.68Z"
        fill={'url(#' + id + '-left)'}
      />
      <path
        d="M0-.05 7.26-3.88Q7.42-3.57 7.42-3.1V3.12Q7.42 4.12 6.53 4.63L.94 7.87Q.5 8.12 0 8.14Z"
        fill={'url(#' + id + '-right)'}
      />
      <path
        d="M-.86-7.9Q0-8.38.86-7.9L6.49-4.68Q7.03-4.39 7.27-3.86L.82-.25Q0 .22-.82-.25L-7.27-3.86Q-7.03-4.39-6.49-4.68Z"
        fill={'url(#' + id + '-top)'}
      />
      <path
        d="M-6.93-3.86-.75-.4Q0 .02.75-.4L6.93-3.86"
        stroke="#fff"
        stroke-width=".46"
        opacity=".56"
      />
      <path d="M0 .14V7.62" stroke="#fff" stroke-width=".32" opacity=".21" />
    </g>
  );
  return (
    <DockIconTile {...props} identity="containers" tint="#187f9d">
      <defs>
        <linearGradient id={id + '-left'} x2=".28" y2="1">
          <stop stop-color="#51bdd3" />
          <stop offset="1" stop-color="#319cb6" />
        </linearGradient>
        <linearGradient id={id + '-right'} x2=".28" y2="1">
          <stop stop-color="#298ea9" />
          <stop offset="1" stop-color="#1a7695" />
        </linearGradient>
        <linearGradient id={id + '-top'} x2=".28" y2="1">
          <stop stop-color="#a4e7ed" />
          <stop offset="1" stop-color="#79d0df" />
        </linearGradient>
      </defs>
      <Cube x={24} y={16.55} />
      <Cube x={15.7} y={30.85} />
      <Cube x={32.3} y={30.85} />
    </DockIconTile>
  );
}

export function DockGlobe(props: DockIconProps = {}) {
  const id = createUniqueId();
  return (
    <DockIconTile {...props} identity="globe" tint="#587f9f">
      <defs>
        <linearGradient id={id} x1=".12" y1=".05" x2=".68" y2="1">
          <stop stop-color="#a5c3d9" />
          <stop offset=".46" stop-color="#82a9c5" />
          <stop offset="1" stop-color="#5786a8" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24.38" r="14.68" fill="#517b9d" />
      <circle cx="24" cy="24" r="14.68" fill={'url(#' + id + ')'} />
      <path
        d="M9.46 24H38.54M11.49 16.54C18.48 20.06 29.52 20.06 36.51 16.54M11.49 31.46C18.48 27.94 29.52 27.94 36.51 31.46M24 9.42C15.49 9.42 15.49 38.58 24 38.58C32.51 38.58 32.51 9.42 24 9.42Z"
        stroke="#f4fcff"
        stroke-width="1.08"
        opacity=".88"
      />
      <path
        d="M10.29 19.75A14.36 14.36 0 0 1 32.21 12.22"
        stroke="#fff"
        stroke-width=".45"
        opacity=".42"
      />
    </DockIconTile>
  );
}

export const DockLayoutDashboard = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="work" tint="#596fae">
    <rect x="10" y="10" width="12.5" height="12.5" rx="3.2" fill="#718bc1" />
    <rect x="25.5" y="10" width="12.5" height="12.5" rx="3.2" fill="#a1b5de" />
    <rect x="10" y="25.5" width="12.5" height="12.5" rx="3.2" fill="#9aaed2" />
    <rect x="25.5" y="25.5" width="12.5" height="12.5" rx="3.2" fill="#819ccd" />
  </DockIconTile>
);

export const DockLayers = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="layers" tint="#43858c">
    <g stroke="light-dark(#edf9fb, #394a55)" stroke-linejoin="round" stroke-width="1.3">
      <rect x="8" y="25" width="26" height="13" rx="3.5" fill="#4c8992" />
      <rect x="11" y="17.5" width="26" height="13" rx="3.5" fill="#6ea9b0" />
      <rect x="14" y="10" width="26" height="13" rx="3.5" fill="#95c6cb" />
    </g>
  </DockIconTile>
);

export const DockRegion = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="region" tint="#ac6277">
    <g fill="light-dark(#b5617b,#e099aa)">
      <rect
        x="11"
        y="13"
        width="26"
        height="22"
        rx="2.5"
        fill-opacity=".14"
        stroke="light-dark(#aa546e,#edb5c5)"
        stroke-width="1.8"
        stroke-dasharray="4 3"
      />
      <rect x="8" y="10" width="6" height="6" rx="1.5" />
      <rect x="34" y="10" width="6" height="6" rx="1.5" />
      <rect x="8" y="32" width="6" height="6" rx="1.5" />
      <rect x="34" y="32" width="6" height="6" rx="1.5" />
    </g>
  </DockIconTile>
);

export const DockText = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="text" tint="#5d7190">
    <path
      d="M12.5 17v-4h23v4M24 13v22m-5 0h10"
      stroke="light-dark(#516780,#d4e4f2)"
      stroke-width="3.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </DockIconTile>
);

export function DockMessageSquare(props: DockIconProps = {}) {
  const id = createUniqueId();
  return (
    <DockIconTile {...props} identity="sticky-note" tint="#bc8628">
      <defs>
        <linearGradient id={id} x2=".18" y2="1">
          <stop stop-color="#ffeb9c" />
          <stop offset="1" stop-color="#eabc51" />
        </linearGradient>
      </defs>
      <rect x="10" y="13" width="28" height="25" rx="3.5" fill={'url(#' + id + ')'} />
      <path
        d="M15 22h13M15 27h18m-18 5h10"
        stroke="#926526"
        opacity=".55"
        stroke-width="1.9"
        stroke-linecap="round"
      />
      <ellipse cx="24" cy="17" rx="3.6" ry="1.4" fill="#b89020" opacity=".32" />
      <path d="M24 11v6" stroke="#975c41" stroke-width="1.3" />
      <circle cx="24" cy="11" r="4.3" fill="#dd6855" />
      <circle cx="22.8" cy="9.8" r="1.35" fill="#fff" opacity=".4" />
    </DockIconTile>
  );
}

export const DockActivity = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="activity" tint="#ba7660">
    <rect x="8" y="10" width="32" height="8" rx="4" fill="#3b82f6" opacity=".25" />
    <rect x="13" y="13" width="20" height="2" rx="1" fill="var(--foreground)" opacity=".35" />
    <rect x="8" y="21" width="32" height="8" rx="4" fill="#f59e0b" opacity=".25" />
    <rect x="13" y="24" width="14" height="2" rx="1" fill="var(--foreground)" opacity=".3" />
    <rect x="8" y="32" width="32" height="8" rx="4" fill="#ef4444" opacity=".25" />
    <rect x="13" y="35" width="18" height="2" rx="1" fill="var(--foreground)" opacity=".35" />
  </DockIconTile>
);

export const DockFileCode = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="file-code" tint="#466499">
    <g
      fill="none"
      stroke="var(--foreground)"
      stroke-opacity=".75"
      stroke-width="2.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <polyline points="14,11 5,24 14,37" />
      <polyline points="34,11 43,24 34,37" />
    </g>
  </DockIconTile>
);

export const DockSearch = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="search" tint="#557ba6">
    <g
      fill="none"
      stroke="var(--foreground)"
      stroke-opacity=".75"
      stroke-width="3"
      stroke-linecap="round"
    >
      <circle cx="20" cy="20" r="10" />
      <line x1="28" y1="28" x2="37" y2="37" />
    </g>
  </DockIconTile>
);

export const DockSparkles = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="sparkles" tint="#7c6bac">
    <path
      d="M24 8l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"
      fill="var(--foreground)"
      fill-opacity=".15"
      stroke="var(--foreground)"
      stroke-opacity=".7"
      stroke-width="2"
      stroke-linejoin="round"
    />
  </DockIconTile>
);

export const DockBot = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="bot" tint="#386a77">
    <g
      fill="none"
      stroke="var(--foreground)"
      stroke-opacity=".7"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <rect x="11" y="15" width="26" height="18" rx="6" />
      <line x1="24" y1="15" x2="24" y2="8" />
      <circle cx="24" cy="7" r="2.2" fill="var(--foreground)" fill-opacity=".3" stroke="none" />
      <circle cx="18" cy="23" r="2.5" fill="var(--foreground)" fill-opacity=".2" stroke="none" />
      <circle cx="30" cy="23" r="2.5" fill="var(--foreground)" fill-opacity=".2" stroke="none" />
      <circle cx="18" cy="23" r="1" fill="var(--foreground)" fill-opacity=".65" stroke="none" />
      <circle cx="30" cy="23" r="1" fill="var(--foreground)" fill-opacity=".65" stroke="none" />
      <path d="M19 28 Q24 31 29 28" stroke-opacity=".45" />
    </g>
  </DockIconTile>
);

export const DockCode = (props: DockIconProps = {}) => (
  <DockIconTile {...props} identity="code" tint="#5e68a5">
    {/* line 1 — keyword + function */}
    <rect x="8" y="10" width="9" height="3" rx="1.5" fill="#8b3fa8" opacity=".85" />
    <rect x="20" y="10" width="15" height="3" rx="1.5" fill="#2b6cb8" opacity=".8" />
    {/* line 2 — indented string */}
    <rect x="13" y="17" width="18" height="3" rx="1.5" fill="#2d7a4a" opacity=".75" />
    {/* line 3 — deeper indent + number */}
    <rect x="18" y="24" width="6" height="3" rx="1.5" fill="#b07020" opacity=".75" />
    <rect x="26" y="24" width="14" height="3" rx="1.5" fill="var(--foreground)" opacity=".2" />
    {/* line 4 — return keyword */}
    <rect x="8" y="31" width="16" height="3" rx="1.5" fill="#8b3fa8" opacity=".7" />
  </DockIconTile>
);
