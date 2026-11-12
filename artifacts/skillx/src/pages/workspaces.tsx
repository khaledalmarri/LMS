import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { PiArrowRightBold, PiFoldersDuotone, PiPlusBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course, type Workspace } from "@/lib/app-data";

export default function Workspaces() {
  const [, navigate] = useLocation(); const params = new URLSearchParams(location.search); const [open, setOpen] = useState(params.has("new")); const [items, setItems] = useState<Workspace[]>([]); const [courses, setCourses] = useState<Course[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = () => { setLoading(true); Promise.all([appData.workspaces(), appData.courses()]).then(([w, c]) => { setItems(w); setCourses(c); }).catch((e) => setError(e instanceof Error ? e.message : "Workspaces could not load.")).finally(() => setLoading(false)); };
  useEffect(load, []);
  return <AppShell title="Workspaces" action={<button className="sx-btn !min-h-11 !px-4 !py-2" onClick={() => setOpen(true)}><PiPlusBold /> New workspace</button>}>
    <p className="max-w-2xl text-lg">A workspace is for one project or focused topic. Add folders and files without mixing everything together.</p>
    {loading ? <LoadingState label="Loading workspaces…" /> : error ? <ErrorState message={error} retry={load} /> : items.length ? <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((space) => { const course = courses.find((c) => c.id === space.course_id); return <Link href={`/app/workspaces/${space.id}`} key={space.id} className="app-content-card group"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#E7F0DF] text-[#54704B]"><PiFoldersDuotone className="h-6 w-6" /></span>{course && <span className="app-badge">{course.title}</span>}<h2>{space.title}</h2><p>{space.description || "A focused space for files, topics and projects."}</p><span className="mt-auto flex items-center gap-2 font-bold text-terra">Open workspace <PiArrowRightBold className="transition-transform group-hover:translate-x-1" /></span></Link>; })}</div> : <EmptyState title="Create your first workspace" body="Use a workspace for a project, assignment or specific topic."><button className="sx-btn" onClick={() => setOpen(true)}>Create workspace</button></EmptyState>}
    {open && <WorkspaceModal courses={courses} initialCourse={params.get("course")} close={() => setOpen(false)} saved={(space) => navigate(`/app/workspaces/${space.id}`)} />}
  </AppShell>;
}

function WorkspaceModal({ courses, initialCourse, close, saved }: { courses: Course[]; initialCourse: string | null; close: () => void; saved: (space: Workspace) => void }) {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [courseId, setCourseId] = useState(initialCourse || ""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); setBusy(true); appData.createWorkspace({ title: title.trim(), description: description.trim(), course_id: courseId || null }).then(saved).catch((v) => setError(v instanceof Error ? v.message : "Could not create workspace.")).finally(() => setBusy(false)); };
  return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card"><button type="button" onClick={close} className="app-close" aria-label="Close"><PiXBold /></button><p className="app-eyebrow">New workspace</p><h2>Create a focused space</h2><label className="app-field">Workspace name<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. AI Final Project" autoFocus /></label><label className="app-field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What will you work on here?" rows={3} /></label><label className="app-field">Course (optional)<select value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">No course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button></form></div>;
}
