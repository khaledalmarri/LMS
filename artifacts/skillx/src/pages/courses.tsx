import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { PiArrowRightBold, PiBooksDuotone, PiPlusBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course } from "@/lib/app-data";

const templates = [
  {
    title: "Business Analyst", color: "#B4513A",
    description: "Understand business needs, map processes and write clear requirements.",
    exam_name: "IIBA ECBA", exam_url: "https://www.iiba.org/business-analysis-certifications/ecba/",
    steps: [
      ["Business analysis foundations", "Learn the role, key terms and how analysts solve problems."],
      ["Stakeholders and discovery", "Practice interviews, questions and gathering information."],
      ["Requirements and process maps", "Write requirements and map how work happens."],
      ["Solutions and ECBA preparation", "Evaluate solutions and review the official exam topics."],
    ],
  },
  {
    title: "Data Analyst", color: "#6D7EA8",
    description: "Prepare data, find insights and explain them with useful reports.",
    exam_name: "Microsoft PL-300", exam_url: "https://learn.microsoft.com/en-us/credentials/certifications/power-bi-data-analyst-associate/",
    steps: [
      ["Data and spreadsheet basics", "Clean tables and answer simple data questions."],
      ["Prepare data with Power Query", "Connect, transform and check your data."],
      ["Model data and use DAX", "Build relationships and calculations in Power BI."],
      ["Visualize and prepare for PL-300", "Create reports and review the current exam guide."],
    ],
  },
  {
    title: "Project Coordinator", color: "#7E9A6E",
    description: "Plan work, track delivery and support a project team.",
    exam_name: "PMI CAPM", exam_url: "https://www.pmi.org/certifications/certified-associate-capm/",
    steps: [
      ["Project management foundations", "Understand projects, roles and project life cycles."],
      ["Scope, schedules and budgets", "Set milestones and track the work."],
      ["Agile, risks and communication", "Work with teams and respond to project changes."],
      ["CAPM exam preparation", "Review PMI topics and check exam eligibility requirements."],
    ],
  },
  {
    title: "AI Foundations", color: "#8C6A8D",
    description: "Understand AI, work with data and evaluate a small learning project.",
    exam_name: null, exam_url: null,
    steps: [
      ["AI and data basics", "Compare rules and learned patterns. Identify a task, inputs and expected outputs."],
      ["Python and data preparation", "Practice variables, functions and cleaning a small table."],
      ["Models and evaluation", "Separate training from test data and compare a model with a simple baseline."],
      ["Build and explain a project", "Document a small model's results, limitations and responsible use."],
    ],
  },
  {
    title: "Web Developer", color: "#397E88",
    description: "Build an accessible website and turn it into an interactive project.",
    exam_name: null, exam_url: null,
    steps: [
      ["HTML and accessibility", "Build a semantic page with headings, links, forms and keyboard access."],
      ["CSS and responsive layouts", "Make the page readable on phones and desktops."],
      ["JavaScript interactions", "Handle events, validate a form and display helpful errors."],
      ["Test and publish a project", "Check keyboard navigation, broken links and loading behavior before sharing."],
    ],
  },
  {
    title: "Cybersecurity Foundations", color: "#687E51",
    description: "Learn defensive security habits and protect a small practice environment.",
    exam_name: null, exam_url: null,
    steps: [
      ["Systems and networks", "Understand devices, accounts, network connections and trust boundaries."],
      ["Identity and safe configuration", "Practice least privilege, multifactor authentication and secure defaults."],
      ["Threat awareness and monitoring", "Recognize phishing and review example security logs in a practice lab."],
      ["Incident response and recovery", "Create a response checklist and test restoring a practice backup."],
    ],
  },
  {
    title: "Exam Revision", color: "#B48744",
    description: "Turn your own course files into a focused revision routine.",
    exam_name: null, exam_url: null,
    steps: [
      ["Map the syllabus", "List the topics, deadlines and the hours available this week."],
      ["Summarize your materials", "Upload notes to a workspace and ask Fenn for a source-linked summary."],
      ["Practice active recall", "Make flashcards and review the cards marked Still learning."],
      ["Review gaps and rehearse", "Try practice questions, check answers against the original notes and revisit weak topics."],
    ],
  },
] as const;

export default function Courses() {
  const [items, setItems] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(new URLSearchParams(location.search).has("new"));
  const [busy, setBusy] = useState("");
  const load = () => {
    setLoading(true); setError("");
    appData.courses().then(setItems).catch((e) => setError(e instanceof Error ? e.message : "Paths could not load.")).finally(() => setLoading(false));
  };
  useEffect(load, []);
  const addTemplate = async (template: typeof templates[number]) => {
    setBusy(template.title); setError("");
    try {
      const path = await appData.createCourse({ title: template.title, description: template.description, color: template.color, exam_name: template.exam_name, exam_url: template.exam_url });
      await Promise.all(template.steps.map(([title, description], i) => appData.addPathStep(path.id, i + 1, title, description)));
      setItems((current) => [path, ...current]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add this path.");
      // If the path was saved before a course failed, show it so the user can recover.
      appData.courses().then(setItems).catch(() => {});
    } finally { setBusy(""); }
  };
  return <AppShell title="Paths" action={<button className="sx-btn !min-h-11 !px-4 !py-2" onClick={() => setOpen(true)}><PiPlusBold /> Create a path</button>}>
    <p className="max-w-2xl text-lg">Choose a role to work toward. Follow the courses in order. Some paths prepare you to explore an external certification; others focus on projects or your own study materials.</p>
    {error && <p className="app-error mt-5">{error}</p>}
    {loading ? <LoadingState label="Loading paths…" /> : <>
      <section className="mt-8"><h2 className="text-2xl font-black text-ink">My paths</h2>
        {items.length ? <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((path) => <Link href={`/app/paths/${path.id}`} key={path.id} className="app-content-card group"><span className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: path.color }}><PiBooksDuotone className="h-6 w-6" /></span><h3>{path.title}</h3><p>{path.description || "Your personal learning path."}</p><span className="mt-auto flex items-center gap-2 font-bold text-terra">Open path <PiArrowRightBold className="transition-transform group-hover:translate-x-1" /></span></Link>)}</div> : <p className="mt-3">Your paths will appear here when you choose one below.</p>}
      </section>
      <section className="mt-10"><h2 className="text-2xl font-black text-ink">Explore role paths</h2><p className="mt-2">You can follow more than one path.</p>
        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{templates.map((template) => <div key={template.title} className="app-content-card"><span className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: template.color }}><PiBooksDuotone className="h-6 w-6" /></span><h3>{template.title}</h3><p>{template.description}</p><p className="text-sm">{template.steps.length} courses in order · {template.exam_name ? `External exam: ${template.exam_name}` : "Practice and project path"}</p><button className="sx-btn mt-auto justify-center" disabled={!!busy || items.some((p) => p.title === template.title && p.exam_name === template.exam_name)} onClick={() => addTemplate(template)}>{busy === template.title ? "Adding…" : items.some((p) => p.title === template.title && p.exam_name === template.exam_name) ? "Added to my paths" : "Add this path"}</button></div>)}</div>
      </section>
      <button className="mt-8 inline-flex items-center gap-2 font-bold text-terra" onClick={() => setOpen(true)}><PiPlusBold /> Create your own extra path</button>
    </>}
    {open && <PathModal close={() => setOpen(false)} saved={(path) => { setItems((old) => [path, ...old]); setOpen(false); }} />}
  </AppShell>;
}

function PathModal({ close, saved }: { close: () => void; saved: (path: Course) => void }) {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [examName, setExamName] = useState(""); const [examUrl, setExamUrl] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    appData.createCourse({ title: title.trim(), description: description.trim(), color: "#8C6A8D", exam_name: examName.trim() || null, exam_url: examUrl.trim() || null })
      .then(saved).catch((v) => setError(v instanceof Error ? v.message : "Could not create path.")).finally(() => setBusy(false));
  };
  return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card"><button type="button" onClick={close} className="app-close" aria-label="Close"><PiXBold /></button><p className="app-eyebrow">Extra path</p><h2>Create your own path</h2><label className="app-field">Role or topic<input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Finance Analyst" autoFocus /></label><label className="app-field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What will you learn?" rows={2} /></label><label className="app-field">Certification exam (optional)<input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="Name of an official exam" /></label><label className="app-field">Official exam link (optional)<input type="url" value={examUrl} onChange={(e) => setExamUrl(e.target.value)} placeholder="https://..." /></label><p className="text-sm">You can add courses to this path after creating it. Exams are run by their certification providers.</p>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Creating…" : "Create path"}</button></form></div>;
}
