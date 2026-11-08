import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SampleSqlTask } from "./sample-sql-task";

type Level = "beginner" | "excel" | "sql";
type Hours = 2 | 3 | 5;
const levels: { value: Level; label: string }[] = [
  { value: "beginner", label: "I’m a beginner" },
  { value: "excel", label: "I know Excel" },
  { value: "sql", label: "I know basic SQL" },
];
const templates = {
  beginner: {
    tasks: ["Learn spreadsheet rows, columns and simple formulas", "Practice sorting and filtering a small sales sheet", "Calculate total sales and write one observation"],
    resource: "GCFGlobal: Excel basics",
    url: "https://edu.gcfglobal.org/en/excel/",
    first: "Open a blank spreadsheet. Enter Item and Sales as headings, then add Coffee / 20, Tea / 15 and Juice / 25. Use =SUM(B2:B4) to find total sales.",
  },
  excel: {
    tasks: ["Learn SQL basics: SELECT, FROM and LIMIT", "Practice queries with WHERE and ORDER BY", "Use SQL to answer a question about a sample sales dataset"],
    resource: "SQLBolt: interactive SQL lessons",
    url: "https://sqlbolt.com/lesson/select_queries_introduction",
    first: "Write a query that shows the first 10 rows of the sales table: SELECT * FROM sales LIMIT 10; Start by writing it in a note; then practice SELECT in SQLBolt’s browser exercises.",
  },
  sql: {
    tasks: ["Learn SQL aggregates and GROUP BY", "Practice SUM, COUNT and grouped queries", "Compare sales by product and explain your findings"],
    resource: "SQLBolt: queries with aggregates",
    url: "https://sqlbolt.com/lesson/select_queries_with_aggregates",
    first: "Write a query to total sales by product: SELECT product, SUM(amount) FROM sales GROUP BY product; Then practice aggregates in SQLBolt’s browser exercises.",
  },
};
const minutes: Record<Hours, readonly number[]> = {
  2: [45, 45, 30],
  3: [60, 75, 45],
  5: [120, 120, 60],
};
function duration(value: number) {
  return value % 60 === 0 ? `${value / 60} ${value === 60 ? "hour" : "hours"}` : `${value} minutes`;
}

export function SamplePlan() {
  const [level, setLevel] = useState<Level>("beginner");
  const [hours, setHours] = useState<Hours>(2);
  const [taskComplete, setTaskComplete] = useState(false);
  const [result, setResult] = useState<{ level: Level; hours: Hours } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const alignHeading = (element: HTMLHeadingElement | null) => {
    if (!element) return;
    element.focus({ preventScroll: true });
    const top = window.scrollY + element.getBoundingClientRect().top - 96;
    window.dispatchEvent(new CustomEvent("skillx:scroll-immediate", { detail: top }));
    window.scrollTo({ top, behavior: "instant" });
  };
  useEffect(() => {
    ScrollTrigger.refresh();
    alignHeading(heading.current);
  }, []);
  useEffect(() => {
    ScrollTrigger.refresh();
    if (result) alignHeading(resultHeading.current);
  }, [result]);

  return (
    <section id="sample-plan" className="relative z-20 bg-cream px-5 py-12 sm:px-8" aria-labelledby="sample-plan-title">
      <div className="mx-auto max-w-3xl rounded-3xl border border-terra/20 bg-white/40 p-5 shadow-sm sm:p-8">
        <p className="font-display text-sm font-extrabold uppercase tracking-widest text-terra">ENT899 · Sample plan</p>
        <h2 ref={heading} tabIndex={-1} id="sample-plan-title" className="mt-2 scroll-mt-24 text-3xl font-black">Your first week toward Data Analyst</h2>
        <p className="mt-3">A small plan for someone working full time. Choose your goal and study time to see what fits your week.</p>
        <p className="mt-2 text-sm">Template demo only. No email, sign-up or AI required. Your answers stay in this page and are not saved.</p>
        <form className="mt-7 space-y-6" onSubmit={(event) => { event.preventDefault(); setResult({ level, hours }); }}>
          <div>
            <label htmlFor="sample-career" className="mb-3 block font-display text-lg font-extrabold text-ink">What do you want to become?</label>
            <select id="sample-career" className="sx-input w-full" defaultValue="data-analyst">
              <option value="data-analyst">Data Analyst</option>
            </select>
            <p className="mt-2 text-sm">Data Analyst is the available path in this sample.</p>
          </div>
          <fieldset>
            <legend className="mb-3 font-display text-lg font-extrabold text-ink">What do you already know?</legend>
            <div className="flex flex-wrap gap-3">
              {levels.map((option) => (
                <label key={option.value} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 ${level === option.value ? "border-terra bg-peach" : "border-ink/20 bg-cream"}`}>
                  <input type="radio" name="sample-level" value={option.value} checked={level === option.value} onChange={() => { setLevel(option.value); setResult(null); setTaskComplete(false); }} className="accent-[#B4513A]" />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-display text-lg font-extrabold text-ink">How much time can you study each week?</legend>
            <div className="flex flex-wrap gap-3">
              {([2, 3, 5] as const).map((value) => (
                <label key={value} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 ${hours === value ? "border-terra bg-peach" : "border-ink/20 bg-cream"}`}>
                  <input type="radio" name="sample-hours" value={value} checked={hours === value} onChange={() => { setHours(value); setResult(null); setTaskComplete(false); }} className="accent-[#B4513A]" />
                  {value} hours
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="sx-btn">Show my plan</button>
          <button type="button" className="sx-ghost sm:ml-3" onClick={() => {
            setResult(null); setLevel("beginner"); setHours(2); setTaskComplete(false);
            alignHeading(heading.current);
          }}>Reset demo</button>
          <p className="text-sm">Reset clears only this demo’s answers and progress. It does not affect the waitlist.</p>
        </form>
        {result && (
          <div className="mt-8 border-t border-terra/20 pt-6" data-testid="sample-plan-result">
            <h3 ref={resultHeading} tabIndex={-1} className="scroll-mt-24 text-2xl font-black">Week 1 · {result.hours} hours total</h3>
            <p className="mt-2">{levels.find((option) => option.value === result.level)?.label} · Data Analyst · Alongside full-time work</p>
            {taskComplete && <p className="mt-3 font-extrabold text-ink" data-testid="plan-task-complete">First SQL task complete · SQL basics practice completed</p>}
            <ol className="mt-5 space-y-3">
              {templates[result.level].tasks.map((task, index) => (
                <li key={task} data-minutes={minutes[result.hours][index]} className="flex flex-col justify-between gap-2 rounded-xl bg-dune/60 p-4 sm:flex-row">
                  <span><strong>{index + 1}.</strong> {task}</span>
                  <strong className="shrink-0 text-terra">{duration(minutes[result.hours][index])}</strong>
                </li>
              ))}
            </ol>
            {result.level === "excel" ? <SampleSqlTask onComplete={() => setTaskComplete(true)} onBack={() => requestAnimationFrame(() => alignHeading(resultHeading.current))} /> : <div className="mt-5 rounded-xl border border-sage/40 bg-sage/10 p-4">
              <h4 className="font-extrabold">Start right now</h4>
              <p className="mt-2 break-words">{templates[result.level].first}</p>
              {result.level !== "beginner" && <p className="mt-2 text-sm">Example sales columns: product, amount. SQLBolt uses its own practice tables; follow the table names shown in each exercise.</p>}
              <p className="mt-2 text-sm">This first task is included in your study time, not extra homework.</p>
            </div>}
            <a href={templates[result.level].url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block font-bold text-terra underline underline-offset-4">
              {templates[result.level].resource} <span className="text-sm">(opens a new tab)</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
