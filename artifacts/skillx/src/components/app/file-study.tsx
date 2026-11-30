import { useEffect, useState } from "react";
import { PiCardsDuotone, PiFileTextDuotone, PiSparkleDuotone } from "react-icons/pi";
import { FlashcardDeck } from "@/components/assistant/flashcards";
import { Markdown } from "@/components/assistant/markdown";
import { readDocument } from "@/lib/assistant/documents";
import { dueCards, studyProgress, type SavedStudy } from "@/lib/assistant/study-progress";
import { appData, type DocumentRow } from "@/lib/app-data";

type Tab = "summary" | "cards" | "practice";

export function FileStudy({ doc, saved, userId, onGenerate }: { doc: DocumentRow; saved?: SavedStudy; userId: string; onGenerate: (intent: "summary" | "cards") => void }) {
  const [tab, setTab] = useState<Tab>("summary");
  const [deckOpen, setDeckOpen] = useState(false);
  const [source, setSource] = useState<{ label: string; text: string; url?: string } | null>(null);
  const [sourceBusy, setSourceBusy] = useState(false);
  const [sourceError, setSourceError] = useState("");
  const [quizIndex, setQuizIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const cards = saved?.deck?.cards ?? [];
  const quizCard = cards[quizIndex % cards.length];
  const due = saved ? dueCards(saved).length : 0;
  const tabOrder: Tab[] = ["summary", "cards", "practice"];

  useEffect(() => { setTab(saved?.summary ? "summary" : saved?.deck ? "cards" : "summary"); setSource(null); setQuizIndex(0); setRevealed(false); }, [doc.id]);
  useEffect(() => () => { if (source?.url) URL.revokeObjectURL(source.url); }, [source?.url]);

  const openSource = async (from: number, to = from) => {
    setDeckOpen(false); setSourceBusy(true); setSourceError("");
    try {
      const file = await appData.download(doc);
      const parsed = await readDocument(file);
      const sections = parsed.sections.filter((section) => section.n >= from && section.n <= to);
      const label = `${parsed.unit === "page" ? "Page" : parsed.unit === "slide" ? "Slide" : "Section"} ${from}${to > from ? `–${to}` : ""}`;
      setSource({ label, text: sections.map((section) => section.text).join("\n\n") || "No readable text in this part of the file.", url: parsed.kind === "pdf" ? URL.createObjectURL(file) : undefined });
    } catch (error) { setSourceError(error instanceof Error ? error.message : "Could not open the source."); }
    finally { setSourceBusy(false); }
  };

  const references = [...new Set((saved?.summary?.match(/(?:p(?:age)?\.?|slide|section)\s*\d{1,4}/gi) ?? []).map((match) => Number(match.match(/\d+/)?.[0])))].filter(Boolean).slice(0, 12);

  return <section className="app-panel mt-6" aria-label={`Study ${doc.name}`}>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="app-eyebrow">Your study desk</p><h2 className="break-words">{doc.name}</h2><p className="mt-1 text-sm">Summaries, cards and review progress are saved in this browser on this device.</p></div><span className="rounded-full bg-[#E7F0DF] px-3 py-1.5 text-sm font-bold text-[#54704B]">{due} cards due</span></div>
    <div className="mt-5 flex flex-wrap gap-2 border-b border-[#EAD6BC] pb-3" role="tablist" aria-label="Study options">
      {tabOrder.map((value, index) => <button key={value} id={`study-tab-${value}-${doc.id}`} type="button" role="tab" tabIndex={tab === value ? 0 : -1} aria-controls={`study-panel-${doc.id}`} aria-selected={tab === value} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab === value ? "bg-terra text-white" : "bg-cream text-terra"}`} onClick={() => setTab(value)} onKeyDown={(event) => { const next = event.key === "ArrowRight" ? (index + 1) % tabOrder.length : event.key === "ArrowLeft" ? (index + tabOrder.length - 1) % tabOrder.length : event.key === "Home" ? 0 : event.key === "End" ? tabOrder.length - 1 : -1; if (next < 0) return; event.preventDefault(); setTab(tabOrder[next]); document.getElementById(`study-tab-${tabOrder[next]}-${doc.id}`)?.focus(); }}>{value === "summary" ? "Summary" : value === "cards" ? `Flashcards${cards.length ? ` · ${cards.length}` : ""}` : "Practice"}</button>)}
    </div>
    <div id={`study-panel-${doc.id}`} role="tabpanel" aria-labelledby={`study-tab-${tab}-${doc.id}`}>
    {tab === "summary" && <div className="mt-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-xl font-black text-ink">File summary</h3><button className="sx-ghost !py-2" onClick={() => onGenerate("summary")}><PiSparkleDuotone /> {saved?.summary ? "Make a new summary" : "Summarize with Fenn"}</button></div>{saved?.summary ? <div className="mt-4 space-y-3 leading-relaxed"><Markdown text={saved.summary} /></div> : <p className="mt-4 rounded-xl bg-cream p-5">Ask Fenn to summarize this file. The result will appear here when it is ready.</p>}{references.length > 0 && <div className="mt-5"><p className="text-sm font-bold text-ink">Check the source</p><div className="mt-2 flex flex-wrap gap-2">{references.map((n) => <button key={n} className="sx-ghost !py-1.5 text-sm" onClick={() => void openSource(n)}>Open {saved?.deck?.unit === "slide" ? "slide" : saved?.deck?.unit === "section" ? "section" : "page"} {n}</button>)}</div></div>}</div>}
    {tab === "cards" && <div className="mt-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-xl font-black text-ink">Flashcards</h3><button className="sx-ghost !py-2" onClick={() => onGenerate("cards")}><PiSparkleDuotone /> {cards.length ? "Make new cards" : "Make flashcards"}</button></div>{cards.length ? <><p className="mt-2 text-sm">Flip each card, then choose “Got it” or “Still learning.” Your review dates will be saved.</p><button className="sx-btn mt-4" onClick={() => setDeckOpen(true)}><PiCardsDuotone /> Study {cards.length} cards</button><div className="mt-4 grid gap-2">{cards.slice(0, 6).map((card) => <div key={card.id} className="flex items-center justify-between gap-3 rounded-xl bg-cream px-4 py-3"><span className="min-w-0 truncate font-bold text-ink">{card.front}</span><button className="shrink-0 text-sm font-bold text-terra underline" onClick={() => void openSource(card.from, card.to)}>Source</button></div>)}</div></> : <p className="mt-4 rounded-xl bg-cream p-5">Turn this file into questions and answers you can review later.</p>}</div>}
    {tab === "practice" && <div className="mt-5"><h3 className="font-display text-xl font-black text-ink">Quick practice</h3>{quizCard ? <div className="mt-4 rounded-2xl border border-[#EAD6BC] bg-cream p-5"><p className="text-xs font-extrabold uppercase tracking-wide text-terra">Question {quizIndex + 1} of {Math.min(cards.length, 10)}</p><p className="mt-3 text-xl font-bold text-ink">{quizCard.front}</p>{revealed ? <><p className="mt-4 rounded-xl bg-white p-4">{quizCard.back}</p><div className="mt-4 flex flex-wrap gap-2"><button className="sx-ghost !py-2" onClick={() => void openSource(quizCard.from, quizCard.to)}>Check source</button><button className="sx-btn !py-2" onClick={() => { setQuizIndex((quizIndex + 1) % Math.min(cards.length, 10)); setRevealed(false); }}>Next question</button></div></> : <button className="sx-btn mt-4 !py-2" onClick={() => { setRevealed(true); if (saved) void studyProgress.save(saved, { practiceCount: (saved.practiceCount ?? 0) + 1 }); }}>Show answer</button>}</div> : <p className="mt-4 rounded-xl bg-cream p-5">Make flashcards first, then use them for a quick self quiz.</p>}</div>}
    </div>
    {sourceBusy && <p className="mt-5 text-sm" role="status">Opening source…</p>}{sourceError && <p className="app-error mt-5" role="alert">{sourceError}</p>}{source && <div className="mt-5 rounded-2xl border border-[#EAD6BC] bg-white p-5"><div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-bold text-ink"><PiFileTextDuotone /> {source.label} in your file</h3><button className="text-sm font-bold text-terra" onClick={() => setSource(null)}>Close</button></div>{source.url && <a href={`${source.url}#page=${Number(source.label.match(/\d+/)?.[0]) || 1}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-bold text-terra underline">Open original PDF page ↗</a>}<p className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-sm leading-relaxed">{source.text}</p></div>}
    {saved?.deck && <FlashcardDeck deck={saved.deck} open={deckOpen} onOpenChange={setDeckOpen} onMark={(cardId, result) => { void studyProgress.mark(userId, doc.id, cardId, result); }} onSource={(from, to) => void openSource(from, to)} />}
  </section>;
}
