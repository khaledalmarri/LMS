import type { CSSProperties } from "react";

/** Layered SVG + CSS desert scenery. Only transforms/opacity are animated elsewhere. */

const DUNES = [
  { d: "M0 150 C 180 96 340 92 520 122 S 860 176 1040 132 S 1320 82 1440 112 L1440 400 L0 400Z", top: "#FBE4CF", bot: "#F6D6B8" },
  { d: "M0 190 C 160 150 300 158 470 182 S 770 140 970 166 S 1260 214 1440 172 L1440 400 L0 400Z", top: "#F7D3B0", bot: "#F0C298" },
  { d: "M0 232 C 220 190 400 202 610 224 S 990 182 1170 208 S 1380 236 1440 222 L1440 400 L0 400Z", top: "#F1C095", bot: "#E8AE7C" },
  { d: "M0 276 C 200 246 430 254 640 270 S 1010 236 1210 252 S 1400 270 1440 264 L1440 400 L0 400Z", top: "#EBAF7C", bot: "#DF9C66" },
  { d: "M0 330 C 260 290 540 300 820 318 S 1240 284 1440 300 L1440 400 L0 400Z", top: "#E4A26C", bot: "#D58D58" },
];

export function DuneLayers() {
  return (
    <>
      {DUNES.map((l, i) => (
        <div key={i} data-dune={i} className="dune-layer" style={{ zIndex: i + 1 }} aria-hidden="true">
          <svg viewBox="0 0 1440 400" preserveAspectRatio="none" className="h-full w-full">
            <defs>
              <linearGradient id={`dg${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={l.top} />
                <stop offset=".55" stopColor={l.bot} />
              </linearGradient>
            </defs>
            <path d={l.d} fill={`url(#dg${i})`} />
          </svg>
        </div>
      ))}
    </>
  );
}

export function Sun({ className = "" }: { className?: string }) {
  return (
    <div className={`sun ${className}`} aria-hidden="true">
      <div className="sun-halo" />
      <div className="sun-disc" />
    </div>
  );
}

const STAR_SEEDS = Array.from({ length: 54 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  return { x: (a - Math.floor(a)) * 100, y: (b - Math.floor(b)) * 62, s: 1 + ((i * 7) % 5) * 0.45, d: (i % 9) * 0.6, g: i % 3 };
});

export function Stars({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((g) => (
        <div key={g} data-star-group={g} className="absolute inset-0">
          {STAR_SEEDS.filter((s) => s.g === g).map((s, i) => (
            <span key={i} className="star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s * 2, height: s.s * 2, animationDelay: `${s.d}s` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Moon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="moonglow"><stop offset="0" stopColor="#F8E3B8" stopOpacity=".35" /><stop offset="1" stopColor="#F8E3B8" stopOpacity="0" /></radialGradient>
        <mask id="crescent"><rect width="100" height="100" fill="#fff" /><circle cx="60" cy="42" r="23" fill="#000" /></mask>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#moonglow)" />
      <circle cx="50" cy="50" r="24" fill="#F7E6C4" mask="url(#crescent)" />
    </svg>
  );
}

/** Small desert plants for the foreground layer. */
export function Plant({ kind, className = "", style }: { kind: 0 | 1 | 2; className?: string; style?: CSSProperties }) {
  if (kind === 0)
    return (
      <svg viewBox="0 0 80 110" className={className} style={style} aria-hidden="true">
        <path d="M40 108 V30 Q40 14 50 14 Q58 14 58 28 V60" stroke="#8A7A4C" strokeWidth="14" fill="none" strokeLinecap="round" />
        <path d="M40 74 Q22 74 22 56 V44" stroke="#7D6F43" strokeWidth="12" fill="none" strokeLinecap="round" />
      </svg>
    );
  if (kind === 1)
    return (
      <svg viewBox="0 0 120 70" className={className} style={style} aria-hidden="true">
        {[-60, -35, -12, 10, 32, 58].map((a, i) => (
          <path key={i} d={`M60 68 Q${60 + a * 0.4} 40 ${60 + a} ${14 + Math.abs(a) * 0.5}`} stroke={i % 2 ? "#A08E5B" : "#8E7D4C"} strokeWidth="4" fill="none" strokeLinecap="round" />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 90 50" className={className} style={style} aria-hidden="true">
      <ellipse cx="45" cy="34" rx="40" ry="16" fill="#9E8A5E" />
      <ellipse cx="32" cy="28" rx="20" ry="12" fill="#B09B6A" />
    </svg>
  );
}

export function Rock({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 200 90" className={className} style={style} aria-hidden="true">
      <path d="M0 90 L18 46 L50 30 L74 8 L112 14 L140 40 L176 52 L200 90Z" fill="#D9A47B" />
      <path d="M74 8 L112 14 L140 40 L96 44Z" fill="#E5B68F" />
    </svg>
  );
}

/** Fixed sky stack. Each layer fades in as its time of day begins. */
export function SkyStack() {
  return (
    <div className="sky-stack" aria-hidden="true">
      <div className="sky sky-dawn" data-sky="dawn" />
      <div className="sky sky-morning" data-sky="morning" />
      <div className="sky sky-noon" data-sky="noon" />
      <div className="sky sky-afternoon" data-sky="afternoon" />
      <div className="sky sky-dusk" data-sky="dusk" />
      <div className="sky sky-night" data-sky="night">
        <Stars />
        <Moon className="absolute right-[9%] top-[12%] w-24 sm:w-32" />
      </div>
      <div className="grain" />
    </div>
  );
}
