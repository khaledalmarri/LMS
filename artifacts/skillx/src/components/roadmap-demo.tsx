import { useMemo, useState } from "react";
import { PiHourglassDuotone, PiFlagDuotone } from "react-icons/pi";

const GOALS: Record<string, { hours: number; steps: string[] }> = {
  "AI Engineer": { hours: 240, steps: ["Python programming", "Mathematics and data", "Machine learning", "Deep learning and LLMs", "Practical projects"] },
  "Data Analyst": { hours: 150, steps: ["Excel fundamentals", "SQL", "Statistics basics", "Dashboards (Power BI or Tableau)", "Portfolio project"] },
  "Cybersecurity Analyst": { hours: 210, steps: ["Networking basics", "Operating systems and Linux", "Security fundamentals", "Threat detection and SOC tools", "Hands-on labs"] },
  "Project Manager": { hours: 120, steps: ["PM fundamentals", "Planning and scheduling", "Agile and Scrum", "Risk and stakeholders", "Certification prep"] },
  "Business Analyst": { hours: 135, steps: ["Business analysis basics", "Requirements and process mapping", "Data and Excel", "Stakeholder communication", "Case project"] },
};
const PTS = [
  [44, 186], [156, 118], [268, 170], [380, 92], [490, 150],
];
const XP = [600, 66];
const path = (() => {
  const all = [...PTS, XP];
  let d = `M${all[0][0]} ${all[0][1]}`;
  for (let i = 1; i < all.length; i++) {
    const [ax, ay] = all[i - 1];
    const [bx, by] = all[i];
    d += ` C ${ax + 56} ${ay}, ${bx - 56} ${by}, ${bx} ${by}`;
  }
  return d;
})();

export function RoadmapDemo() {
  const [goal, setGoal] = useState("Data Analyst");
  const [hours, setHours] = useState(5);
  const g = GOALS[goal];
  const weeks = Math.ceil(g.hours / hours);
  const perStep = useMemo(() => g.steps.map((_, i) => Math.ceil((weeks * (i + 1)) / g.steps.length)), [g, weeks]);
  const pct = ((hours - 2) / 8) * 100;

  return (
    <div className="sx-card relative p-5 sm:p-8" data-testid="demo-roadmap">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-peach px-3 py-1 text-sm font-bold text-terra-dark font-display" data-testid="badge-demo-illustrative">
          Illustrative example
        </span>
        <span className="text-sm">Try it. Nothing is saved.</span>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="sx-label">I want to become</span>
          <select className="sx-input font-display font-bold" value={goal} onChange={(e) => setGoal(e.target.value)} data-testid="select-demo-goal">
            {Object.keys(GOALS).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="sx-label flex justify-between">
            <span>Weekly study time: <span className="text-terra" data-testid="text-demo-hours">{hours} hours</span></span>
          </span>
          <input
            type="range" min={2} max={10} step={1} value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="sx-range mt-4" style={{ ["--p" as string]: `${pct}%` }}
            aria-valuetext={`${hours} hours per week`} data-testid="slider-demo-hours"
          />
          <span className="mt-2 flex justify-between text-xs"><span>2h</span><span>10h</span></span>
        </label>
      </div>

      <div className="mt-6 rounded-2xl bg-cream p-2 sm:p-4">
        <svg key={goal} viewBox="0 0 650 230" className="w-full" role="img" aria-label={`Map from ${g.steps[0]} to ${goal}`}>
          <defs>
            <mask id="draw-mask">
              <rect x="0" y="0" width="650" height="230" fill="#fff" className="mask-grow" />
            </mask>
          </defs>
          <path d={path} stroke="#E9D1B0" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="1 13" />
          <path d={path} stroke="#B4513A" strokeWidth="5.5" fill="none" strokeLinecap="round" strokeDasharray="1 13" mask="url(#draw-mask)" />
          {PTS.map(([x, y], i) => (
            <g key={i} className="pop" style={{ animationDelay: `${250 + i * 260}ms`, transformOrigin: `${x}px ${y}px` }}>
              <circle cx={x} cy={y} r={19} fill="#FFF8EE" stroke="#E3A63A" strokeWidth="4" />
              <text x={x} y={y + 6} textAnchor="middle" fontFamily="Nunito" fontWeight={900} fontSize={17} fill="#3A2A1E">{i + 1}</text>
            </g>
          ))}
          <g className="pop" style={{ animationDelay: "1550ms", transformOrigin: `${XP[0]}px ${XP[1]}px` }}>
            <circle cx={XP[0]} cy={XP[1]} r={30} fill="#F8DFC9" />
            <path d={`M${XP[0] - 14} ${XP[1] - 14} L${XP[0] + 14} ${XP[1] + 14}`} stroke="#B4513A" strokeWidth="9" strokeLinecap="round" />
            <path d={`M${XP[0] + 14} ${XP[1] - 15} L${XP[0] - 14} ${XP[1] + 13}`} stroke="#B4513A" strokeWidth="8" strokeLinecap="round" />
          </g>
        </svg>
      </div>

      <ol className="mt-5 grid gap-2 sm:grid-cols-2">
        {g.steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 rounded-xl bg-cream/70 px-3 py-2" data-testid={`text-demo-milestone-${i}`}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sand/40 font-display text-sm font-black text-ink">{i + 1}</span>
            <span className="flex-1 font-semibold text-ink">{s}</span>
            <span className="text-xs tabular-nums">wk {perStep[i]}</span>
          </li>
        ))}
        <li className="flex items-center gap-3 rounded-xl bg-peach px-3 py-2">
          <PiFlagDuotone className="h-7 w-7 shrink-0 text-terra" />
          <span className="flex-1 font-display font-extrabold text-ink">{goal}</span>
        </li>
      </ol>

      <div className="mt-6 flex items-center gap-4 rounded-2xl border-2 border-dashed border-sand/70 p-4">
        <PiHourglassDuotone className="h-10 w-10 shrink-0 text-terra" />
        <p className="m-0" aria-live="polite">
          At <b className="text-ink">{hours} hours a week</b>, that is roughly{" "}
          <span className="font-display text-2xl font-black text-terra" data-testid="text-demo-weeks">{weeks} weeks</span>.
          <span className="block text-sm">A rough guess for illustration. Real plans adapt to what you already know.</span>
        </p>
      </div>
    </div>
  );
}
