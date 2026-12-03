import { useId } from "react";

/** Points of a regular pentagon, first corner at `base` degrees. */
function pentagon(cx: number, cy: number, r: number, base: number): string {
  return Array.from({ length: 5 }, (_, index) => {
    const angle = ((base + index * 72) * Math.PI) / 180;
    return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
}

type Palette = { top: string; bottom: string };
const PALETTE: Record<string, Palette> = {
  Football: { top: "#2f8a3e", bottom: "#0d3a1b" },
  Cricket: { top: "#5d8a2a", bottom: "#1c3a10" },
  Badminton: { top: "#1f8a7a", bottom: "#0a3a36" },
  Pickleball: { top: "#2a8a52", bottom: "#0c3a22" },
  Tennis: { top: "#3d8a3a", bottom: "#123a14" },
};

function Football({ id }: { id: string }) {
  const outer = [-54, 18, 90, 162, 234];
  const spokes = [-90, -18, 54, 126, 198];
  return (
    <g>
      <ellipse cx="48" cy="86" rx="22" ry="4.5" fill="#000" opacity=".35" />
      <defs>
        <radialGradient id={`${id}-ball`} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".6" stopColor="#dfe3e8" />
          <stop offset="1" stopColor="#98a1ac" />
        </radialGradient>
        <clipPath id={`${id}-clip`}><circle cx="48" cy="56" r="28" /></clipPath>
      </defs>
      <circle cx="48" cy="56" r="28" fill={`url(#${id}-ball)`} />
      <g clipPath={`url(#${id}-clip)`} stroke="#3a424c" strokeWidth=".9" fill="#1b2026">
        <polygon points={pentagon(48, 56, 9.5, -90)} />
        {spokes.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <line key={deg} x1={48 + 9.5 * Math.cos(rad)} y1={56 + 9.5 * Math.sin(rad)} x2={48 + 21 * Math.cos(rad)} y2={56 + 21 * Math.sin(rad)} fill="none" />
          );
        })}
        {outer.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return <polygon key={deg} points={pentagon(48 + 28 * Math.cos(rad), 56 + 28 * Math.sin(rad), 10, deg + 180)} />;
        })}
      </g>
      <ellipse cx="38" cy="40" rx="9" ry="5" fill="#fff" opacity=".45" transform="rotate(-30 38 40)" />
    </g>
  );
}

function Cricket({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-wood`} x1="0" x2="1">
          <stop offset="0" stopColor="#f0d29c" />
          <stop offset=".55" stopColor="#d9aa63" />
          <stop offset="1" stopColor="#b9853f" />
        </linearGradient>
        <radialGradient id={`${id}-ball`} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#ff5a4f" />
          <stop offset=".6" stopColor="#c4161f" />
          <stop offset="1" stopColor="#6a0710" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="104" rx="26" ry="4" fill="#000" opacity=".3" />
      <g transform="translate(38 54) rotate(28)">
        <rect x="-2.6" y="-42" width="5.2" height="22" rx="2.4" fill="#2c2018" />
        {[-38, -34, -30, -26, -22].map((y) => (
          <line key={y} x1="-2.6" x2="2.6" y1={y} y2={y} stroke="#7a5a3a" strokeWidth=".8" />
        ))}
        <path d="M -3 -20 L -10 -16 Q -11 -14 -11 -10 L -10 30 Q -10 34 -6 34 L 6 34 Q 10 34 10 30 L 11 -10 Q 11 -14 10 -16 L 3 -20 Z" fill={`url(#${id}-wood)`} stroke="#8a5f28" strokeWidth=".8" />
        <line x1="0" x2="0" y1="-18" y2="33" stroke="#b9853f" strokeWidth=".8" opacity=".7" />
        <path d="M -10 28 L 10 28" stroke="#8a5f28" strokeWidth=".8" opacity=".6" />
      </g>
      <circle cx="66" cy="84" r="15" fill={`url(#${id}-ball)`} />
      <path d="M 53 78 C 61 92 73 92 79 80" fill="none" stroke="#f6e3d8" strokeWidth="1.1" strokeDasharray="1.6 1.4" />
      <path d="M 52 83 C 61 97 74 96 80 85" fill="none" stroke="#f6e3d8" strokeWidth="1.1" strokeDasharray="1.6 1.4" />
      <ellipse cx="60" cy="77" rx="5" ry="3" fill="#fff" opacity=".35" transform="rotate(-30 60 77)" />
    </g>
  );
}

function Badminton({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-feather`} x1="0" x2="1">
          <stop offset="0" stopColor="#e9edf1" />
          <stop offset=".5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d5dbe2" />
        </linearGradient>
        <radialGradient id={`${id}-cork`} cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#f6e4bf" />
          <stop offset="1" stopColor="#c99a52" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="100" rx="22" ry="4" fill="#000" opacity=".3" />
      <g transform="translate(50 58) rotate(-22) scale(1.05)">
        <path d="M -5.5 16 L -17 -26 Q 0 -33 17 -26 L 5.5 16 Z" fill={`url(#${id}-feather)`} stroke="#aab3bd" strokeWidth=".6" />
        {[-12, -6, 0, 6, 12].map((x) => (
          <line key={x} x1={x * 0.4} y1="15" x2={x * 1.25} y2="-27" stroke="#b6bfc9" strokeWidth=".6" />
        ))}
        <path d="M -12 -8 Q 0 -4 12 -8" fill="none" stroke="#9aa5b1" strokeWidth="1" />
        <path d="M -9 4 Q 0 8 9 4" fill="none" stroke="#9aa5b1" strokeWidth=".8" />
        <ellipse cx="0" cy="-26.5" rx="17" ry="3.2" fill="none" stroke="#cfd6de" strokeWidth="1.2" />
        <path d="M -6 15 Q 0 25 6 15 Z" fill={`url(#${id}-cork)`} />
        <ellipse cx="0" cy="17" rx="6" ry="2" fill="#e04b3b" />
      </g>
    </g>
  );
}

function Pickleball({ id }: { id: string }) {
  const holes = [[63, 85], [68, 88], [64, 93], [70, 83], [60, 90], [67, 94], [72, 90]];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-paddle`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#32d0bb" />
          <stop offset="1" stopColor="#0f7a74" />
        </linearGradient>
        <radialGradient id={`${id}-ball`} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#f7ff7a" />
          <stop offset=".7" stopColor="#d2e535" />
          <stop offset="1" stopColor="#8fa51a" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="106" rx="26" ry="4" fill="#000" opacity=".3" />
      <g transform="translate(42 50) rotate(-22)">
        <rect x="-4" y="16" width="8" height="18" rx="3" fill="#1a1f24" />
        {[20, 24, 28, 32].map((y) => (
          <line key={y} x1="-4" x2="4" y1={y} y2={y} stroke="#4a525b" strokeWidth=".8" />
        ))}
        <rect x="-18" y="-28" width="36" height="46" rx="15" fill={`url(#${id}-paddle)`} stroke="#0a3f3c" strokeWidth="2" />
        <rect x="-12" y="-22" width="24" height="34" rx="10" fill="none" stroke="#fff" strokeWidth=".8" opacity=".35" />
      </g>
      <circle cx="66" cy="88" r="11" fill={`url(#${id}-ball)`} />
      {holes.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#5d6a10" opacity=".45" />
      ))}
    </g>
  );
}

function Tennis({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-ball`} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#efff6b" />
          <stop offset=".6" stopColor="#c4de2c" />
          <stop offset="1" stopColor="#7c9714" />
        </radialGradient>
        <clipPath id={`${id}-clip`}><circle cx="48" cy="56" r="27" /></clipPath>
      </defs>
      <ellipse cx="48" cy="86" rx="22" ry="4.5" fill="#000" opacity=".35" />
      <circle cx="48" cy="56" r="27" fill={`url(#${id}-ball)`} />
      <g clipPath={`url(#${id}-clip)`} fill="none" stroke="#fff" strokeWidth="2.4" opacity=".92">
        <path d="M 18 40 C 36 50 38 66 26 84" />
        <path d="M 80 30 C 60 42 60 62 74 80" />
      </g>
      <ellipse cx="38" cy="40" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 38 40)" />
    </g>
  );
}

const ART: Record<string, (props: { id: string }) => React.ReactElement> = {
  Football,
  Cricket,
  Badminton,
  Pickleball,
  Tennis,
};

/** Illustrated sport tile: a turf-green field with the sport's equipment. Decorative, so hidden from screen readers. */
export function SportArt({ sport, className = "" }: { sport: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const palette = PALETTE[sport] ?? PALETTE["Football"]!;
  const Art = ART[sport] ?? Football;
  return (
    <svg viewBox="0 0 96 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.top} />
          <stop offset="1" stopColor={palette.bottom} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx=".5" cy=".38" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="96" height="128" fill={`url(#${id}-bg)`} />
      <g fill="#fff" opacity=".07">
        {[0, 2, 4, 6].map((index) => (
          <rect key={index} x={index * 14 - 4} y="0" width="14" height="128" />
        ))}
      </g>
      <rect width="96" height="128" fill={`url(#${id}-glow)`} />
      <Art id={id} />
    </svg>
  );
}
