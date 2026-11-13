import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { PiArrowLeftBold, PiArrowRightBold, PiBooksDuotone, PiCheckCircleDuotone, PiFoldersDuotone, PiPlusBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course as Path, type PathStep, type Workspace } from "@/lib/app-data";

export default function Course({ params }: { params: { id: string } }) {
  const [path, setPath] = useState<Path>(); const [spaces, setSpaces] = useState<Workspace[]>([]); const [steps, setSteps] = useState<PathStep[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const load = () => {
    setLoading(true); setError("");
    Promise.all([appData.course(params.id), appData.workspaces(params.id), appData.pathSteps(params.id)])
      .then(([p, w, s]) => { if (!p) throw new Error("Path not found."); setPath(p); setSpaces(w); setSteps(s); })
      .catch((e) => setError(e instanceof Error ? e.message : "Path could not load.")).finally(() => setLoading(false));
  };
  useEffect(load, [params.id]);
  const complete = async (step: PathStep) => {
    setBusy(true); setError("");
    try {
      await appData.completePathStep(step.id, !step.completed_at);
      setSteps((old) => old.map((s) => s.id === step.id ? { ...s, completed_at: step.completed_at ? null : new Date().toISOString() } : s));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update your progress."); }
    finally { setBusy(false); }
  };
  const done = steps.filter((step) => !!step.completed_at).length;
  return <AppShell title={path?.title || "Path"} action={<Link href={`/app/workspaces?new=1&course=${params.id}`} className="sx-btn !min-h-11 !px-4 !py-2"><PiPlusBold /> Workspace</Link>}>
    <Link href="/app/paths" className="mb-5 inline-flex items-center gap-2 font-bold text-terra"><PiArrowLeftBold /> All paths</Link>
    {loading ? <LoadingState label="Opening path…" /> : !path ? <ErrorState message={error || "Path not found."} retry={load} /> : <>
      <section className="app-course-banner" style={{ borderColor: path.color }}><span style={{ background: path.color }}><PiBooksDuotone /></span><div><p className="app-eyebrow">Learning path</p><h2>{path.title}</h2><p>{path.description || "Your personal learning path."}</p></div></section>
      {error && <p className="app-error mt-5">{error}</p>}
      <section className="app-panel mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="app-eyebrow">Learn in order</p><h2>Courses in this path</h2><p>{done} of {steps.length} completed. Complete each course to unlock the next.</p></div><button onClick={() => setOpen(true)} className="font-bold text-terra"><PiPlusBold className="inline" /> Add course</button></div>
        {steps.length ? <ol className="mt-5 grid gap-3">{steps.map((step, i) => {
          const unlocked = i === 0 || !!steps[i - 1].completed_at;
          const canUndo = i === steps.length - 1 || !steps[i + 1].completed_at;
          return <li key={step.id} className="app-list-row flex-wrap gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-peach font-black text-terra">{step.completed_at ? <PiCheckCircleDuotone className="text-2xl" /> : i + 1}</span><span className="min-w-0 flex-1"><strong className="block text-ink">{step.title}</strong><span className="text-sm">{step.description || "Study this course, then mark it complete."}</span><span className="block text-xs font-bold text-terra">{step.completed_at ? "Completed" : unlocked ? "Ready to study" : "Locked until the previous course is complete"}</span></span><button className="rounded-xl border border-terra px-3 py-2 text-sm font-bold text-terra disabled:cursor-not-allowed disabled:opacity-40" disabled={busy || (step.completed_at ? !canUndo : !unlocked)} onClick={() => complete(step)}>{step.completed_at ? "Undo completion" : "Mark complete"}</button></li>;
        })}</ol> : <p className="mt-5">No courses yet. Add the first course to start this path.</p>}
      </section>
      <section className="app-panel mt-7"><p className="app-eyebrow">After the path</p><h2>Certification exam</h2>{path.exam_name && path.exam_url ? <><p className="mt-2">Once you finish the courses, you can visit the official {path.exam_name} page to check eligibility, fees and exam booking. Finishing this path does not award a certification.</p>{steps.length > 0 && done === steps.length ? <a href={path.exam_url} target="_blank" rel="noopener noreferrer" className="sx-btn mt-4">View official {path.exam_name} exam <PiArrowRightBold /></a> : <p className="mt-4 font-bold text-terra">Complete all courses to reach the exam link.</p>}</> : <p className="mt-2">If you have a certification goal, check the official provider's requirements before booking an exam.</p>}</section>
      <section className="app-panel mt-7"><div className="flex items-center justify-between gap-4"><div><p className="app-eyebrow">Projects and topics</p><h2>Path workspaces</h2></div><Link href={`/app/workspaces?new=1&course=${path.id}`} className="font-bold text-terra">Add workspace</Link></div>{spaces.length ? <div className="mt-5 grid gap-3">{spaces.map((space) => <Link href={`/app/workspaces/${space.id}`} key={space.id} className="app-list-row"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E7F0DF] text-[#54704B]"><PiFoldersDuotone /></span><span><strong className="block text-ink">{space.title}</strong><span className="text-sm">{space.description || "Open this workspace"}</span></span><PiArrowRightBold className="ml-auto" /></Link>)}</div> : <p className="mt-5">Create a workspace to organize projects and files for this path.</p>}</section>
    </>}
    {open && path && <AddCourse close={() => setOpen(false)} save={async (title, description) => { const step = await appData.addPathStep(path.id, steps.length + 1, title, description); setSteps((old) => [...old, step]); setOpen(false); }} />}
  </AppShell>;
}

function AddCourse({ close, save }: { close: () => void; save: (title: string, description: string) => Promise<void> }) {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(""); try { await save(title.trim(), description.trim()); } catch (v) { setError(v instanceof Error ? v.message : "Could not add course."); } finally { setBusy(false); } };
  return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card"><button type="button" onClick={close} className="app-close" aria-label="Close"><PiXBold /></button><p className="app-eyebrow">Next course</p><h2>Add a course</h2><label className="app-field">Course name<input required maxLength={120} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Business analysis foundations" /></label><label className="app-field">What will you learn?<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></label>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Adding…" : "Add course"}</button></form></div>;
}
