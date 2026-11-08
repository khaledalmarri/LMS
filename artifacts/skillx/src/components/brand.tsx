import { useEffect, useRef, type ReactNode, type CSSProperties, type PointerEvent } from "react";

export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`;

/** Wordmark: circular Fenn photo + "SkillX" as one word, the X in terracotta. */
export function Logo({ className = "", size = 34, light = false }: { className?: string; size?: number; light?: boolean }) {
  return (
    <span className={`sx-logo inline-flex items-center ${className}`} style={{ height: size, gap: size * 0.26 }} role="img" aria-label="SkillX">
      <img src={asset("favicon.png")} alt="" width={size} height={size} className="sx-logo-icon h-full aspect-square w-auto shrink-0 rounded-full object-cover" draggable={false} />
      <span aria-hidden="true" className="font-display font-black leading-none tracking-[-0.03em]" style={{ fontSize: size * 0.86, color: light ? "#F6EAD7" : "#3A2A1E" }}>
        Skill<span className="text-terra">X</span>
      </span>
    </span>
  );
}

export type Pose =
  | "leaping" | "curious" | "thinking" | "happy" | "lying" | "rolling" | "peeking" | "sleeping" | "sitting" | "icon"
  // legacy aliases kept for admin and older call sites
  | "wave" | "map" | "celebrate" | "sleep";

const ALIAS: Record<string, Exclude<Pose, "wave" | "map" | "celebrate" | "sleep">> = {
  wave: "leaping", map: "curious", celebrate: "happy", sleep: "sleeping",
};
const DIMENSIONS: Record<string, [number, number]> = {
  curious: [800,1182], happy: [800,972], icon: [800,927], leaping: [800,691],
  lying: [800,412], peeking: [800,1190], rolling: [800,659], sitting: [800,1096],
  sleeping: [800,649], thinking: [800,1051],
};
const ALTS: Record<string, string> = {
  leaping: "Fenn the fennec fox leaping across the sand",
  curious: "Fenn the fennec fox looking ahead, curious",
  thinking: "Fenn the fennec fox thinking",
  happy: "Fenn the fennec fox, happy",
  lying: "Fenn the fennec fox lying down, relaxed",
  rolling: "Fenn the fennec fox rolling playfully",
  peeking: "Fenn the fennec fox peeking in",
  sleeping: "Fenn the fennec fox curled up asleep",
  sitting: "Fenn the fennec fox sitting",
  icon: "Fenn the fennec fox",
};

/** Rebuilt cutouts carry 18px transparent padding (at 800px wide) on every side. */
const PAD = 18;
type Ground = "seated" | "long" | "air" | "edge";
const GROUND: Record<string, Ground> = {
  curious: "seated", thinking: "seated", happy: "seated", sitting: "seated", icon: "seated",
  lying: "long", sleeping: "long", rolling: "long", leaping: "air", peeking: "edge",
};

/** Photoreal Fenn grounded by separate contact + ambient multiply layers (no whole-image drop-shadow). */
export function Fenn({
  pose, className = "", imgClassName = "", decorative, shadow = true, eager, alt,
}: { pose: Pose; className?: string; imgClassName?: string; decorative?: boolean; shadow?: boolean; eager?: boolean; alt?: string }) {
  const p = ALIAS[pose] ?? pose;
  const [w, h] = DIMENSIONS[p];
  const vars = { "--fenn-pad-x": `${(PAD / w) * 100}%`, "--fenn-pad-y": `${(PAD / h) * 100}%`, "--fenn-mask": `image-set(url("${asset(`fenn/${p}-small.webp`)}") 1x, url("${asset(`fenn/${p}.webp`)}") 2x)` } as CSSProperties;
  return (
    <span className={`fenn relative ${className}`} data-testid={`img-fenn-${pose}`} data-ground={GROUND[p]} style={vars}>
      {shadow && <span className="fenn-ground" aria-hidden="true"><span className="fenn-ambient" /><span className="fenn-contact" /></span>}
      <picture>
        <source srcSet={`${asset(`fenn/${p}-small.webp?fur=2`)} 400w, ${asset(`fenn/${p}.webp?fur=2`)} ${DIMENSIONS[p][0]}w`} sizes="(max-width: 767px) 240px, 400px" type="image/webp" />
        <img
          src={asset(`fenn/${p}.png?fur=2`)}
          alt={decorative ? "" : alt ?? ALTS[p]}
          width={DIMENSIONS[p][0]} height={DIMENSIONS[p][1]}
          className={`fenn-img relative block h-auto w-full object-contain ${imgClassName}`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          {...(eager ? { fetchPriority: "high" as const } : {})}
        />
      </picture>
      <span className="fenn-wrap" aria-hidden="true" />
    </span>
  );
}

export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "li" | "section" }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { el.classList.add("in"); return; }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const style: CSSProperties = { transitionDelay: `${delay}ms` };
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Tag ref={ref as any} className={`reveal ${className}`} style={style}>
      {children}
    </Tag>
  );
}

/** Card that tilts toward the pointer (fine pointers only) with a soft light reflection. */
export function TiltCard({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const ok = () => typeof window !== "undefined" && window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches;
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || !ok()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(x * 120).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(y * 120).toFixed(1)}%`);
    el.classList.add("is-tilting");
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.classList.remove("is-tilting");
  };
  return (
    <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={`tilt sx-card ${className}`} data-testid={testId}>
      <span className="tilt-glare" aria-hidden="true" />
      {children}
    </div>
  );
}
