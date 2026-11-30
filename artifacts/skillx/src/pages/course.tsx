import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { PiArrowLeftBold, PiArrowRightBold, PiBooksDuotone, PiCheckCircleDuotone, PiFoldersDuotone, PiPlusBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { useAuth } from "@/components/app/auth";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course as Path, type PathStep, type Workspace } from "@/lib/app-data";
import { learningMaterial, type LearningMaterial } from "@/lib/learning-materials";
import { STUDY_CHANGED, studyProgress, type SavedStudy } from "@/lib/assistant/study-progress";

export default function Course({ params }: { params: { id: string } }) {
  const { session } = useAuth();
  const [path, setPath] = useState<Path>(); const [spaces, setSpaces] = useState<Workspace[]>([]); const [steps, setSteps] = useState<PathStep[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState<Set<string>>(() => new Set());
  const [studies, setStudies] = useState<SavedStudy[]>([]);
  useEffect(() => { if (!session) return; let mounted = true; const refresh = () => { void studyProgress.list(session.user.id).then((rows) => { if (mounted) setStudies(rows); }).catch(() => {}); }; refresh(); window.addEventListener(STUDY_CHANGED, refresh); return () => { mounted = false; window.removeEventListener(STUDY_CHANGED, refresh); }; }, [session?.user.id]);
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
  const pathStudies = studies.filter((item) => spaces.some((space) => space.id === item.workspaceId));
  const studiedFiles = pathStudies.filter((item) => !!item.summary || !!item.deck).length;
  const reviewedCards = pathStudies.reduce((total, item) => total + Object.keys(item.reviews).length, 0);
  const practice = pathStudies.reduce((total, item) => total + (item.practiceCount ?? 0), 0);
  const studyHref = spaces[0] ? `/app/workspaces/${spaces[0].id}` : `/app/workspaces?new=1&course=${params.id}`;
  return <AppShell title={path?.title || "Path"} action={<Link href={`/app/workspaces?new=1&course=${params.id}`} className="sx-btn !min-h-11 !px-4 !py-2"><PiPlusBold /> Workspace</Link>}>
    <Link href="/app/paths" className="mb-5 inline-flex items-center gap-2 font-bold text-terra"><PiArrowLeftBold /> All paths</Link>
    {loading ? <LoadingState label="Opening path…" /> : !path ? <ErrorState message={error || "Path not found."} retry={load} /> : <>
      <section className="app-course-banner" style={{ borderColor: path.color }}><span style={{ background: path.color }}><PiBooksDuotone /></span><div><p className="app-eyebrow">Learning path</p><h2>{path.title}</h2><p>{path.description || "Your personal learning path."}</p></div></section>
      <section className="app-panel mt-7"><p className="app-eyebrow">Put this path into practice</p><h2>Your study plan</h2><p className="mt-2 text-sm">Use files in this path’s workspaces. Study progress is saved in this browser on this device.</p><div className="mt-5 grid gap-3 md:grid-cols-3"><StudyTask title="Study a file" progress={`${studiedFiles} file${studiedFiles === 1 ? "" : "s"} studied`} done={studiedFiles > 0} href={studyHref} action="Open workspace" /><StudyTask title="Review 10 cards" progress={`${Math.min(reviewedCards, 10)} of 10 cards reviewed`} done={reviewedCards >= 10} href="/app/review" action="Review today" /><StudyTask title="Try a quick quiz" progress={`${practice} question${practice === 1 ? "" : "s"} answered`} done={practice > 0} href={studyHref} action="Practice in workspace" /></div></section>
      {error && <p className="app-error mt-5">{error}</p>}
      <section className="app-panel mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="app-eyebrow">Learn in order</p><h2>Courses in this path</h2><p>{done} of {steps.length} completed. Complete each course to unlock the next.</p></div><button onClick={() => setOpen(true)} className="font-bold text-terra"><PiPlusBold className="inline" /> Add course</button></div>
        {steps.length ? <ol className="mt-5 grid gap-3">{steps.map((step, i) => {
          const unlocked = i === 0 || !!steps[i - 1].completed_at;
          const canUndo = i === steps.length - 1 || !steps[i + 1].completed_at;
          const material = learningMaterial(path.exam_name, step.position);
          return <li key={step.id} className="rounded-2xl border border-[#E9D8C8] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-peach font-black text-terra">{step.completed_at ? <PiCheckCircleDuotone className="text-2xl" /> : i + 1}</span><span className="min-w-0 flex-1"><strong className="block text-lg text-ink">{step.title}</strong><span className="text-sm">{step.description || "Study this course, then mark it complete."}</span><span className="block text-xs font-bold text-terra">{step.completed_at ? "Completed" : unlocked ? "Ready to study" : "Locked until the previous course is complete"}</span></span></div>
            {(unlocked || step.completed_at) && <details className="mt-4 rounded-xl bg-cream/60 p-4">
              <summary className="cursor-pointer font-bold text-terra">Open lesson and study materials</summary>
              {material ? <CourseMaterial material={material} /> : <div className="mt-4"><p>Use a workspace to collect notes, files and exercises for this course. You can also ask Fenn to explain a topic.</p><Link href={`/app/workspaces?new=1&course=${path.id}`} className="mt-3 inline-block font-bold text-terra">Create a path workspace <PiArrowRightBold className="inline" /></Link></div>}
              {!step.completed_at && material && <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3 text-sm font-bold text-ink"><input type="checkbox" className="mt-1" checked={reviewed.has(step.id)} onChange={(e) => setReviewed((previous) => { const next = new Set(previous); if (e.target.checked) next.add(step.id); else next.delete(step.id); return next; })} /> I reviewed the official materials and tried the practice task.</label>}
            </details>}
            <div className="mt-4 flex flex-wrap items-center gap-3"><button className="rounded-xl border border-terra px-3 py-2 text-sm font-bold text-terra disabled:cursor-not-allowed disabled:opacity-40" disabled={busy || (step.completed_at ? !canUndo : !unlocked || (!!material && !reviewed.has(step.id)))} onClick={() => complete(step)}>{step.completed_at ? "Undo completion" : "Mark complete"}</button>{unlocked && !step.completed_at && material && !reviewed.has(step.id) && <span className="text-sm">Read and practice first, then tick the box above.</span>}</div>
          </li>;
        })}</ol> : <p className="mt-5">No courses yet. Add the first course to start this path.</p>}
      </section>
      <section className="app-panel mt-7"><p className="app-eyebrow">After the path</p><h2>Certification exam</h2>{path.exam_name && path.exam_url ? <><p className="mt-2">Once you finish the courses, you can visit the official {path.exam_name} page to check eligibility, fees and exam booking. Finishing this path does not award a certification.</p>{steps.length > 0 && done === steps.length ? <a href={path.exam_url} target="_blank" rel="noopener noreferrer" className="sx-btn mt-4">View official {path.exam_name} exam <PiArrowRightBold /></a> : <p className="mt-4 font-bold text-terra">Complete all courses to reach the exam link.</p>}</> : <p className="mt-2">If you have a certification goal, check the official provider's requirements before booking an exam.</p>}</section>
      <section className="app-panel mt-7"><div className="flex items-center justify-between gap-4"><div><p className="app-eyebrow">Projects and topics</p><h2>Path workspaces</h2></div><Link href={`/app/workspaces?new=1&course=${path.id}`} className="font-bold text-terra">Add workspace</Link></div>{spaces.length ? <div className="mt-5 grid gap-3">{spaces.map((space) => <Link href={`/app/workspaces/${space.id}`} key={space.id} className="app-list-row"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E7F0DF] text-[#54704B]"><PiFoldersDuotone /></span><span><strong className="block text-ink">{space.title}</strong><span className="text-sm">{space.description || "Open this workspace"}</span></span><PiArrowRightBold className="ml-auto" /></Link>)}</div> : <p className="mt-5">Create a workspace to organize projects and files for this path.</p>}</section>
    </>}
    {open && path && <AddCourse close={() => setOpen(false)} save={async (title, description) => { const step = await appData.addPathStep(path.id, steps.length + 1, title, description); setSteps((old) => [...old, step]); setOpen(false); }} />}
  </AppShell>;
}

function CourseMaterial({ material }: { material: LearningMaterial }) {
  return <div className="mt-4 space-y-4 text-sm sm:text-base">
    <div><h3 className="font-black text-ink">The lesson</h3><p className="mt-1">{material.overview}</p></div>
    <div><h3 className="font-black text-ink">What to learn</h3><ul className="mt-2 list-disc space-y-1 pl-5">{material.learn.map((point) => <li key={point}>{point}</li>)}</ul></div>
    <div><h3 className="font-black text-ink">Try it yourself</h3><p className="mt-1">{material.practice}</p></div>
    <div><h3 className="font-black text-ink">Verified provider materials</h3><p className="mt-1">Read these resources on the provider's website:</p><ul className="mt-2 space-y-2">{material.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="font-bold text-terra underline underline-offset-2">{source.label} ↗</a></li>)}</ul></div>
  </div>;
}

function StudyTask({ title, progress, done, href, action }: { title: string; progress: string; done: boolean; href: string; action: string }) {
  return <div className="rounded-2xl border border-[#EAD6BC] bg-cream p-4"><span className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-black ${done ? "bg-[#E7F0DF] text-[#54704B]" : "bg-peach text-terra"}`}>{done ? <PiCheckCircleDuotone className="text-xl" /> : "•"}</span><h3 className="mt-3 font-display text-lg font-black text-ink">{title}</h3><p className="mt-1 text-sm">{progress}</p><Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-terra">{action} <PiArrowRightBold /></Link></div>;
}

function AddCourse({ close, save }: { close: () => void; save: (title: string, description: string) => Promise<void> }) {
  const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(""); try { await save(title.trim(), description.trim()); } catch (v) { setError(v instanceof Error ? v.message : "Could not add course."); } finally { setBusy(false); } };
  return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card"><button type="button" onClick={close} className="app-close" aria-label="Close"><PiXBold /></button><p className="app-eyebrow">Next course</p><h2>Add a course</h2><label className="app-field">Course name<input required maxLength={120} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Business analysis foundations" /></label><label className="app-field">What will you learn?<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></label>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Adding…" : "Add course"}</button></form></div>;
}
