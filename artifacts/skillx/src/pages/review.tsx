import { useEffect, useState } from "react";
import { Link } from "wouter";
import { PiArrowRightBold, PiCardsDuotone } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { useAuth } from "@/components/app/auth";
import { FlashcardDeck } from "@/components/assistant/flashcards";
import { readDocument } from "@/lib/assistant/documents";
import { appData } from "@/lib/app-data";
import { dueCards, STUDY_CHANGED, studyProgress, type SavedStudy } from "@/lib/assistant/study-progress";

export default function Review() {
  const { session } = useAuth();
  const [studies, setStudies] = useState<SavedStudy[]>([]);
  const [active, setActive] = useState<SavedStudy | null>(null);
  const [source, setSource] = useState<{ label: string; text: string; url?: string } | null>(null);
  const [sourceError, setSourceError] = useState("");
  useEffect(() => () => { if (source?.url) URL.revokeObjectURL(source.url); }, [source?.url]);
  useEffect(() => {
    if (!session) return;
    let mounted = true;
    const refresh = () => { void studyProgress.list(session.user.id).then((rows) => { if (mounted) setStudies(rows.filter((row) => row.deck)); }).catch(() => { /* Storage may be disabled. */ }); };
    refresh(); window.addEventListener(STUDY_CHANGED, refresh);
    return () => { mounted = false; window.removeEventListener(STUDY_CHANGED, refresh); };
  }, [session?.user.id]);
  const due = studies.map((study) => ({ study, cards: dueCards(study) })).filter((item) => item.cards.length);
  const count = due.reduce((sum, item) => sum + item.cards.length, 0);
  const openSource = async (study: SavedStudy, from: number, to: number) => {
    setActive(null); setSourceError("");
    try {
      const row = (await appData.documents(study.workspaceId)).find((document) => document.id === study.documentId);
      if (!row) throw new Error("This file is no longer in its workspace.");
      const file = await appData.download(row);
      const parsed = await readDocument(file);
      const label = `${parsed.unit === "page" ? "Page" : parsed.unit === "slide" ? "Slide" : "Section"} ${from}${to > from ? `–${to}` : ""}`;
      setSource({ label, text: parsed.sections.filter((section) => section.n >= from && section.n <= to).map((section) => section.text).join("\n\n") || "No readable text in this part of the file.", url: parsed.kind === "pdf" ? URL.createObjectURL(file) : undefined });
    } catch (error) { setSourceError(error instanceof Error ? error.message : "Could not open source."); }
  };
  return <AppShell title="Review today" action={<Link href="/app/workspaces" className="sx-ghost">My workspaces</Link>}>
    <section className="app-hero-card"><div><p className="app-eyebrow">A little practice each day</p><h2>{count ? `${count} card${count === 1 ? "" : "s"} ready for review` : "You're caught up for now."}</h2><p>Cards you are still learning come back tomorrow. Cards you know return after a longer break. Progress stays on this device.</p></div><PiCardsDuotone className="hidden text-6xl text-terra sm:block" /></section>
    <section className="app-panel mt-7"><h2>From your files</h2>{due.length ? <div className="mt-5 grid gap-3">{due.map(({ study, cards }) => <div key={study.key} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EAD6BC] bg-cream p-4"><PiCardsDuotone className="text-3xl text-terra" /><div className="min-w-0 flex-1"><strong className="block truncate text-ink">{study.fileName}</strong><span className="text-sm">{cards.length} due · saved in this browser</span></div><button className="sx-btn !py-2" onClick={() => setActive(study)}>Review cards <PiArrowRightBold /></button><Link href={`/app/workspaces/${study.workspaceId}`} className="text-sm font-bold text-terra">Workspace</Link></div>)}</div> : <p className="mt-5 rounded-xl bg-cream p-5">No cards due. Study a file in a workspace to make flashcards, or come back when your next review is ready.</p>}</section>
    {sourceError && <p className="app-error mt-5" role="alert">{sourceError}</p>}{source && <section className="app-panel mt-5"><div className="flex justify-between gap-3"><h2>{source.label} in your file</h2><button className="font-bold text-terra" onClick={() => setSource(null)}>Close</button></div>{source.url && <a href={`${source.url}#page=${Number(source.label.match(/\d+/)?.[0]) || 1}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-bold text-terra underline">Open original PDF page ↗</a>}<p className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap text-sm">{source.text}</p></section>}
    {active?.deck && <FlashcardDeck key={active.key} deck={{ ...active.deck, cards: dueCards(active) }} open onOpenChange={(open) => { if (!open) setActive(null); }} onMark={(cardId, result) => { void studyProgress.mark(active.userId, active.documentId, cardId, result); }} onSource={(from, to) => void openSource(active, from, to)} />}
  </AppShell>;
}
