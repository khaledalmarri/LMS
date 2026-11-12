import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { PiArrowRightBold, PiBooksDuotone, PiPlusBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course } from "@/lib/app-data";

const colors = ["#B4513A", "#E3A63A", "#7E9A6E", "#6D7EA8", "#8C6A8D"];
export default function Courses() {
  const [items, setItems] = useState<Course[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [open, setOpen] = useState(new URLSearchParams(location.search).has("new"));
  const load = () => { setLoading(true); setError(""); appData.courses().then(setItems).catch((e) => setError(e instanceof Error ? e.message : "Courses could not load.")).finally(() => setLoading(false)); };
  useEffect(load, []);
  return <AppShell title="Courses" action={<button className="sx-btn !min-h-11 !px-4 !py-2" onClick={() => setOpen(true)}><PiPlusBold /> New course</button>}>
    <p className="max-w-2xl text-lg">Courses are the main subjects you are learning. Each course can contain lessons, workspaces, files and progress.</p>
    {loading ? <LoadingState label="Loading courses…" /> : error ? <ErrorState message={error} retry={load} /> : items.length ? <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((course) => <Link href={`/app/courses/${course.id}`} key={course.id} className="app-content-card group"><span className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: course.color }}><PiBooksDuotone className="h-6 w-6" /></span><h2>{course.title}</h2><p>{course.description || "Organize lessons and workspaces for this subject."}</p><span className="mt-auto flex items-center gap-2 font-bold text-terra">Open course <PiArrowRightBold className="transition-transform group-hover:translate-x-1" /></span></Link>)}</div> : <EmptyState title="Create your first course" body="Start with one subject, such as Artificial Intelligence, Finance or Business Analysis."><button className="sx-btn" onClick={() => setOpen(true)}>Create a course</button></EmptyState>}
    {open && <CourseModal close={() => setOpen(false)} saved={(course) => { setItems((old) => [course, ...old]); setOpen(false); }} />}
  </AppShell>;
}

function CourseModal({ close, saved }: { close: () => void; saved: (course: Course) => void }) {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [color, setColor] = useState(colors[0]); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(""); appData.createCourse({ title: title.trim(), description: description.trim(), color }).then(saved).catch((v) => setError(v instanceof Error ? v.message : "Could not create course.")).finally(() => setBusy(false)); };
  return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card"><button type="button" onClick={close} className="app-close" aria-label="Close"><PiXBold /></button><p className="app-eyebrow">New course</p><h2>Create a subject</h2><label className="app-field">Course name<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Introduction to AI" autoFocus /></label><label className="app-field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What do you want to learn?" rows={3} /></label><fieldset><legend className="font-bold text-ink">Color</legend><div className="mt-2 flex gap-3">{colors.map((c) => <button type="button" key={c} onClick={() => setColor(c)} className={`h-10 w-10 rounded-full ${color === c ? "ring-4 ring-terra/25" : ""}`} style={{ background: c }} aria-label={`Choose ${c}`} />)}</div></fieldset>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Creating…" : "Create course"}</button></form></div>;
}
