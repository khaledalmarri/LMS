import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PiBrainDuotone, PiBriefcaseDuotone, PiChartBarDuotone, PiCheckCircleFill, PiCurrencyDollarDuotone } from "react-icons/pi";

type Goal = "data" | "ai" | "finance" | "business";
type Level = "new" | "some" | "deeper";
type Hours = 2 | 3 | 5;

const levels: { value: Level; label: string }[] = [
  { value: "new", label: "I’m new to it" },
  { value: "some", label: "I know the basics" },
  { value: "deeper", label: "I want to go deeper" },
];

const paths = {
  data: {
    title: "Data Analyst",
    description: "Use spreadsheets and SQL to find and explain insights.",
    icon: PiChartBarDuotone,
    tasks: {
      new: ["Learn rows, columns and simple formulas", "Sort and filter a small sales sheet", "Calculate total sales and explain one finding"],
      some: ["Learn SELECT, FROM and LIMIT", "Practice WHERE and ORDER BY", "Answer one question using a sample sales table"],
      deeper: ["Learn SUM, COUNT and GROUP BY", "Compare totals across groups", "Write a short insight from your query results"],
    },
    question: "Which formula adds cells B2 to B4?",
    choices: ["=ADD(B2-B4)", "=SUM(B2:B4)", "=TOTAL(B2,B4)"],
    answer: 1,
    feedback: "SUM adds the values in the range from B2 through B4.",
    resource: "GCFGlobal spreadsheet lessons",
    url: "https://edu.gcfglobal.org/en/excel/",
  },
  ai: {
    title: "AI Engineer",
    description: "Understand models, data and how AI systems are built.",
    icon: PiBrainDuotone,
    tasks: {
      new: ["Learn the difference between AI and machine learning", "Match classification and prediction to examples", "Explain one AI use in your own words"],
      some: ["Compare supervised and unsupervised learning", "Practice identifying common model tasks", "Check your understanding with five questions"],
      deeper: ["Compare model training and inference", "Study one real AI system and its limits", "Evaluate its risks and benefits"],
    },
    question: "Grouping similar customers without known labels is called what?",
    choices: ["Classification", "Clustering", "Regression"],
    answer: 1,
    feedback: "Clustering finds natural groups when the correct labels are not already provided.",
    resource: "Google machine learning introduction",
    url: "https://developers.google.com/machine-learning/intro-to-ml",
  },
  finance: {
    title: "Financial Analyst",
    description: "Use financial statements and numbers to support decisions.",
    icon: PiCurrencyDollarDuotone,
    tasks: {
      new: ["Learn income, expenses and profit", "Build a simple monthly budget", "Calculate savings and explain one improvement"],
      some: ["Read a basic income statement", "Compare revenue, costs and profit margin", "Use the numbers to recommend one action"],
      deeper: ["Compare cash flow and profit", "Review ratios across two periods", "Write a short financial decision note"],
    },
    question: "Revenue is AED 12,000 and expenses are AED 8,000. What is the profit?",
    choices: ["AED 4,000", "AED 8,000", "AED 20,000"],
    answer: 0,
    feedback: "Profit is revenue minus expenses, so AED 12,000 − AED 8,000 = AED 4,000.",
    resource: "Khan Academy financial literacy",
    url: "https://www.khanacademy.org/college-careers-more/financial-literacy",
  },
  business: {
    title: "Business Analyst",
    description: "Study business needs, processes and practical solutions.",
    icon: PiBriefcaseDuotone,
    tasks: {
      new: ["Learn stakeholders, needs and requirements", "Map the steps in one simple business process", "Write one clear requirement for an improvement"],
      some: ["Compare the current and desired process", "Turn stakeholder needs into user stories", "Choose one measure of success"],
      deeper: ["Analyze a process using evidence", "Compare solution options and trade-offs", "Present one recommendation with requirements"],
    },
    question: "What should a Business Analyst do first to understand a slow approval process?",
    choices: ["Map the current steps and speak with stakeholders", "Choose software without research", "Remove every approval immediately"],
    answer: 0,
    feedback: "A Business Analyst first understands the current process and the people involved before suggesting a solution.",
    resource: "OpenStax Principles of Management",
    url: "https://openstax.org/details/books/principles-management",
  },
} as const;

const minutes: Record<Hours, readonly number[]> = {
  2: [40, 50, 30],
  3: [60, 75, 45],
  5: [100, 120, 80],
};

function duration(value: number) {
  return value % 60 === 0 ? `${value / 60} ${value === 60 ? "hour" : "hours"}` : `${value} min`;
}

export function SamplePlan() {
  const [goal, setGoal] = useState<Goal>("data");
  const [level, setLevel] = useState<Level>("new");
  const [hours, setHours] = useState<Hours>(2);
  const [result, setResult] = useState<{ goal: Goal; level: Level; hours: Hours } | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const alignHeading = (element: HTMLHeadingElement | null) => {
    if (!element) return;
    element.focus({ preventScroll: true });
    const top = window.scrollY + element.getBoundingClientRect().top - 96;
    window.dispatchEvent(new CustomEvent("skillx:scroll-immediate", { detail: top }));
    window.scrollTo({ top, behavior: "instant" });
  };
  const clearResult = () => {
    setResult(null);
    setChoice(null);
    setChecked(false);
  };

  useEffect(() => {
    ScrollTrigger.refresh();
    alignHeading(heading.current);
  }, []);
  useEffect(() => {
    ScrollTrigger.refresh();
    if (result) alignHeading(resultHeading.current);
  }, [result]);

  const selected = result ? paths[result.goal] : paths[goal];
  const isCorrect = checked && choice === selected.answer;

  return (
    <section id="sample-plan" className="relative z-20 bg-cream px-5 py-12 sm:px-8" aria-labelledby="sample-plan-title">
      <div className="mx-auto max-w-5xl rounded-[2rem] border border-terra/20 bg-white/55 p-5 shadow-lg shadow-terra/5 backdrop-blur-sm sm:p-9">
        <p className="font-display text-sm font-extrabold uppercase tracking-widest text-terra">Interactive sample</p>
        <h2 ref={heading} tabIndex={-1} id="sample-plan-title" className="mt-2 scroll-mt-24 text-3xl font-black sm:text-4xl">Build a study week that fits your life</h2>
        <p className="mt-3 max-w-3xl text-lg">Choose what you want to learn, your starting point and your available time. You will get a simple three-session plan and a quick practice activity.</p>
        <p className="mt-2 text-sm">No account needed. This demo stays in your browser and is not saved.</p>

        <form className="mt-8 space-y-8" onSubmit={(event) => { event.preventDefault(); setChoice(null); setChecked(false); setResult({ goal, level, hours }); }}>
          <fieldset>
            <legend className="mb-4 font-display text-xl font-extrabold text-ink">1. Which role do you want to explore?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.entries(paths) as [Goal, typeof paths[Goal]][]).map(([value, path]) => {
                const Icon = path.icon;
                const active = goal === value;
                return (
                  <label key={value} className={`flex min-h-28 cursor-pointer gap-4 rounded-2xl border-2 p-4 transition ${active ? "border-terra bg-peach shadow-sm" : "border-ink/10 bg-cream hover:border-terra/50"}`}>
                    <input className="sr-only" type="radio" name="sample-goal" value={value} checked={active} onChange={() => { setGoal(value); clearResult(); }} />
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${active ? "bg-terra text-cream" : "bg-dune text-terra"}`}><Icon className="h-7 w-7" aria-hidden="true" /></span>
                    <span><strong className="block text-lg text-ink">{path.title}</strong><span className="mt-1 block text-sm">{path.description}</span></span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-7 md:grid-cols-2">
            <fieldset>
              <legend className="mb-3 font-display text-xl font-extrabold text-ink">2. Where are you starting?</legend>
              <div className="grid gap-2">
                {levels.map((option) => (
                  <label key={option.value} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${level === option.value ? "border-terra bg-peach" : "border-ink/15 bg-cream"}`}>
                    <input type="radio" name="sample-level" value={option.value} checked={level === option.value} onChange={() => { setLevel(option.value); clearResult(); }} className="accent-[#B4513A]" />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-3 font-display text-xl font-extrabold text-ink">3. Time available each week</legend>
              <div className="grid grid-cols-3 gap-2">
                {([2, 3, 5] as const).map((value) => (
                  <label key={value} className={`grid min-h-20 cursor-pointer place-items-center rounded-xl border text-center ${hours === value ? "border-terra bg-peach" : "border-ink/15 bg-cream"}`}>
                    <input className="sr-only" type="radio" name="sample-hours" value={value} checked={hours === value} onChange={() => { setHours(value); clearResult(); }} />
                    <span><strong className="block text-xl text-ink">{value}</strong><span className="text-sm">hours</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="sx-btn">Create my sample week</button>
            <button type="button" className="sx-ghost" onClick={() => { setGoal("data"); setLevel("new"); setHours(2); clearResult(); alignHeading(heading.current); }}>Reset</button>
          </div>
        </form>

        {result && (
          <div className="mt-10 border-t border-terra/20 pt-8" data-testid="sample-plan-result">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-sm font-extrabold uppercase tracking-widest text-terra">Your sample week</p>
                <h3 ref={resultHeading} tabIndex={-1} className="mt-1 scroll-mt-24 text-3xl font-black">{selected.title} · {result.hours} hours</h3>
                <p className="mt-2">{levels.find((item) => item.value === result.level)?.label} · Three focused sessions</p>
              </div>
              <span className="rounded-full bg-sage/20 px-4 py-2 font-display font-bold text-ink">0 of 3 sessions</span>
            </div>

            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {selected.tasks[result.level].map((task, index) => (
                <li key={task} className="relative rounded-2xl border border-terra/15 bg-dune/45 p-5">
                  <span className="font-display text-xs font-extrabold uppercase tracking-widest text-terra">Session {index + 1} · {duration(minutes[result.hours][index])}</span>
                  <h4 className="mt-3 font-extrabold text-ink">{["Learn", "Practice", "Check yourself"][index]}</h4>
                  <p className="mt-2">{task}</p>
                </li>
              ))}
            </ol>

            <div className="mt-7 rounded-2xl border border-sage/40 bg-sage/10 p-5 sm:p-6">
              <p className="font-display text-sm font-extrabold uppercase tracking-widest text-terra">Two-minute training</p>
              <h4 className="mt-2 text-xl font-black">Try one question now</h4>
              <p className="mt-2 font-semibold text-ink">{selected.question}</p>
              <div className="mt-4 grid gap-2">
                {selected.choices.map((answer, index) => (
                  <label key={answer} className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-cream px-4 py-3 ${choice === index ? "border-terra" : "border-ink/15"}`}>
                    <input type="radio" name="training-answer" checked={choice === index} onChange={() => { setChoice(index); setChecked(false); }} className="accent-[#B4513A]" />
                    {answer}
                  </label>
                ))}
              </div>
              <button type="button" disabled={choice === null} className="sx-btn mt-4 disabled:cursor-not-allowed disabled:opacity-50" onClick={() => setChecked(true)}>Check my answer</button>
              {checked && (
                <div role="status" className={`mt-4 rounded-xl p-4 ${isCorrect ? "bg-sage/25" : "bg-peach"}`}>
                  <p className="flex items-center gap-2 font-extrabold text-ink">{isCorrect && <PiCheckCircleFill className="h-5 w-5 text-terra" aria-hidden="true" />}{isCorrect ? "Correct — good start!" : "Not quite — try once more."}</p>
                  <p className="mt-1">{selected.feedback}</p>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream p-4">
              <p><strong>Optional free resource:</strong> {selected.resource}</p>
              <a href={selected.url} target="_blank" rel="noopener noreferrer" className="font-bold text-terra underline underline-offset-4">Open resource <span className="sr-only">in a new tab</span></a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
