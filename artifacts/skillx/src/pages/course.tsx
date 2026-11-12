import { useEffect, useState } from "react";
import { Link } from "wouter";
import { PiArrowLeftBold, PiArrowRightBold, PiBooksDuotone, PiFoldersDuotone, PiPlusBold, PiSparkleDuotone } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type Course as CourseType, type Workspace } from "@/lib/app-data";

export default function Course({ params }: { params: { id: string } }) {
  const [course, setCourse] = useState<CourseType>(); const [spaces, setSpaces] = useState<Workspace[]>([]); const [error, setError] = useState("");
  useEffect(() => { Promise.all([appData.course(params.id), appData.workspaces(params.id)]).then(([c, w]) => { if (!c) throw new Error("Course not found."); setCourse(c); setSpaces(w); }).catch((e) => setError(e instanceof Error ? e.message : "Course could not load.")); }, [params.id]);
  return <AppShell title={course?.title || "Course"} action={<Link href={`/app/workspaces?new=1&course=${params.id}`} className="sx-btn !min-h-11 !px-4 !py-2"><PiPlusBold /> Workspace</Link>}>
    <Link href="/app/courses" className="mb-5 inline-flex items-center gap-2 font-bold text-terra"><PiArrowLeftBold /> All courses</Link>
    {error ? <ErrorState message={error} /> : !course ? <LoadingState label="Opening course…" /> : <>
      <section className="app-course-banner" style={{ borderColor: course.color }}><span style={{ background: course.color }}><PiBooksDuotone /></span><div><p className="app-eyebrow">Course</p><h2>{course.title}</h2><p>{course.description || "Your organized learning path."}</p></div></section>
      <section className="mt-7 grid gap-5 md:grid-cols-3">
        <Feature icon={<PiFoldersDuotone />} title={`${spaces.length} workspaces`} body="Projects and focused topic folders linked to this course." />
        <Feature icon={<PiSparkleDuotone />} title="Ask Fenn" body="Explain course files, create flash cards and quiz your knowledge." />
        <Feature icon={<PiBooksDuotone />} title="Lessons coming next" body="Build structured lesson plans and track your progress." />
      </section>
      <section className="app-panel mt-8"><div className="flex items-center justify-between gap-4"><div><p className="app-eyebrow">Projects and topics</p><h2>Course workspaces</h2></div><Link href={`/app/workspaces?new=1&course=${course.id}`} className="font-bold text-terra">Add workspace</Link></div>{spaces.length ? <div className="mt-5 grid gap-3">{spaces.map((space) => <Link href={`/app/workspaces/${space.id}`} key={space.id} className="app-list-row"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E7F0DF] text-[#54704B]"><PiFoldersDuotone /></span><span><strong className="block text-ink">{space.title}</strong><span className="text-sm">{space.description || "Open this learning workspace"}</span></span><PiArrowRightBold className="ml-auto" /></Link>)}</div> : <div className="mt-6 rounded-2xl bg-cream/60 p-6 text-center"><p>This course has no workspace yet.</p><Link href={`/app/workspaces?new=1&course=${course.id}`} className="sx-btn mt-3">Create its first workspace</Link></div>}</section>
    </>}
  </AppShell>;
}
function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) { return <div className="app-content-card !min-h-0"><span className="grid h-11 w-11 place-items-center rounded-xl bg-peach text-terra">{icon}</span><h3 className="text-xl font-black text-ink">{title}</h3><p>{body}</p></div>; }
