import { useEffect, useState } from "react";
import { Link } from "wouter";
import { PiArrowRightBold, PiBooksDuotone, PiCardsDuotone, PiFoldersDuotone, PiSparkleDuotone } from "react-icons/pi";
import { AppShell, PrimaryLink } from "@/components/app/shell";
import { useAuth } from "@/components/app/auth";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course, type Workspace } from "@/lib/app-data";
import { dueCards, STUDY_CHANGED, studyProgress } from "@/lib/assistant/study-progress";

export default function Dashboard() {
  const { session } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [due, setDue] = useState(0);
  const load = () => { setState("loading"); Promise.all([appData.courses(), appData.workspaces()]).then(([c, w]) => { setCourses(c); setWorkspaces(w); setState("ready"); }).catch(() => setState("error")); };
  useEffect(load, []);
  useEffect(() => { if (!session) return; let mounted = true; const refresh = () => { void studyProgress.list(session.user.id).then((rows) => { if (mounted) setDue(rows.reduce((total, row) => total + dueCards(row).length, 0)); }).catch(() => {}); }; refresh(); window.addEventListener(STUDY_CHANGED, refresh); return () => { mounted = false; window.removeEventListener(STUDY_CHANGED, refresh); }; }, [session?.user.id]);
  const firstName = session?.user.user_metadata?.full_name?.split(" ")[0] || "there";
  return (
    <AppShell title={`Welcome, ${firstName}`} action={<PrimaryLink href="/app/workspaces?new=1">New workspace</PrimaryLink>}>
      <section className="app-hero-card">
        <div><p className="app-eyebrow">Continue your path</p><h2>Your learning has a home now.</h2><p>Choose a role path, complete its courses in order and use workspaces for projects and files.</p></div>
        <Link href="/app?ask=fenn" className="sx-btn whitespace-nowrap"><PiSparkleDuotone /> Ask Fenn</Link>
      </section>
      {state === "loading" ? <LoadingState label="Preparing your dashboard…" /> : state === "error" ? <ErrorState message="Your learning space could not load. Make sure the Supabase learning tables are installed." retry={load} /> : <>
        <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric icon={<PiBooksDuotone />} label="Paths" value={courses.length} href="/app/paths" />
          <Metric icon={<PiFoldersDuotone />} label="Workspaces" value={workspaces.length} href="/app/workspaces" />
          <Metric icon={<PiCardsDuotone />} label="Review today" value={due} href="/app/review" />
          <Metric icon={<PiSparkleDuotone />} label="Ask Fenn" value="Ready" href="/app?ask=fenn" />
        </section>
        <section className="mt-9 grid gap-7 xl:grid-cols-2">
          <Recent title="My paths" href="/app/paths" empty="Choose a role path to get started." items={courses.slice(0, 3).map((c) => ({ id: c.id, title: c.title, body: c.description || "Ready for courses and workspaces", href: `/app/paths/${c.id}`, color: c.color }))} />
          <Recent title="My workspaces" href="/app/workspaces" empty="Create a workspace for a project or specific topic." items={workspaces.slice(0, 3).map((w) => ({ id: w.id, title: w.title, body: w.description || "Add folders and learning files", href: `/app/workspaces/${w.id}`, color: "#7E9A6E" }))} />
        </section>
      </>}
    </AppShell>
  );
}

function Metric({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: React.ReactNode; href: string }) { return <Link href={href} className="app-metric"><span>{icon}</span><div><strong>{value}</strong><p>{label}</p></div><PiArrowRightBold className="ml-auto" /></Link>; }
function Recent({ title, href, empty, items }: { title: string; href: string; empty: string; items: { id: string; title: string; body: string; href: string; color: string }[] }) { return <div className="app-panel"><div className="flex items-center justify-between"><h2>{title}</h2><Link href={href} className="font-bold text-terra">View all</Link></div>{items.length ? <div className="mt-4 grid gap-3">{items.map((item) => <Link href={item.href} key={item.id} className="app-list-row"><span className="h-11 w-2 rounded-full" style={{ background: item.color }} /><span className="min-w-0"><strong className="block truncate text-ink">{item.title}</strong><span className="block truncate text-sm">{item.body}</span></span><PiArrowRightBold className="ml-auto shrink-0" /></Link>)}</div> : <p className="mt-5 rounded-xl bg-cream/70 p-5">{empty}</p>}</div>; }
