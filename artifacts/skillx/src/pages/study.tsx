import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useCreateStudy, useRecordStudyActivity, type StudyGuide } from "@workspace/api-client-react";
import { PiArrowLeftBold, PiUploadSimpleDuotone, PiFileTextDuotone, PiDownloadSimpleBold, PiWarningDuotone, PiBookOpenDuotone, PiLockKeyDuotone } from "react-icons/pi";
import { Logo, Fenn } from "@/components/brand";
import { StudyQuiz } from "@/components/study-quiz";
import { extractPdf, PdfError, MAX_PAGES, type ExtractedPage } from "@/lib/pdf-extract";
import { SAMPLE_GUIDE, SAMPLE_PAGES, SAMPLE_PDF_URL, SAMPLE_TITLE } from "@/lib/sample-lesson";

type Mode = "own" | "sample";

function apiMessage(err: unknown): string {
  const status = (err as { status?: number })?.status;
  if (status === 503) return "AI study guides are not switched on yet, so we cannot explain your PDF right now. Your text was not stored. Try the prepared sample below, or come back later.";
  if (status === 429) return "The study usage limit has been reached. Try again in an hour; the shared daily budget resets the next day.";
  if (status === 400 || status === 422) return "The server could not accept this text. Check the PDF is within the limits and try again.";
  if (status && status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "We could not reach SkillX. Check your connection and try again.";
}

export default function Study() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [fileLabel, setFileLabel] = useState<string>("");
  const [pages, setPages] = useState<ExtractedPage[] | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [guide, setGuide] = useState<StudyGuide | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [activityError, setActivityError] = useState(false);
  const generation = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const create = useCreateStudy();
  const activity = useRecordStudyActivity();
  const createRef = useRef(create.mutateAsync);
  createRef.current = create.mutateAsync;
  const activityRef = useRef(activity.mutate);
  activityRef.current = activity.mutate;

  useEffect(() => {
    document.title = "Study a PDF | SkillX";
    return () => { generation.current++; };
  }, []);

  const logActivity = (event: "study_started" | "exam_completed", score?: number) => {
    activityRef.current(
      { data: { id: crypto.randomUUID(), event, ...(score !== undefined ? { score } : {}) } },
      { onError: () => setActivityError(true), onSuccess: () => setActivityError(false) },
    );
  };

  const clearAll = () => {
    generation.current++;
    setMode(null); setFileLabel(""); setPages(null); setFileError(null); setConsent(false);
    setGuide(null); setApiError(null); setActivePage(1); setExtracting(false);
    setActivityError(false);
    create.reset();
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    clearAll();
    const gen = generation.current;
    setMode("own"); setFileLabel(file.name); setExtracting(true);
    try {
      const result = await extractPdf(file);
      if (gen !== generation.current) return;
      setPages(result);
    } catch (e) {
      if (gen !== generation.current) return;
      setFileError(e instanceof PdfError ? e.message : "We could not read this PDF. Try another file.");
    } finally {
      if (gen === generation.current) setExtracting(false);
    }
  };

  const generate = async () => {
    if (!pages || !consent) return;
    const gen = generation.current;
    setApiError(null);
    try {
      const g = await createRef.current({ data: { pages: pages.map((p) => ({ page: p.page, text: p.text })), consent: true } });
      if (gen !== generation.current) return;
      setGuide(g);
      requestAnimationFrame(() => document.getElementById("guide-title")?.focus());
    } catch (e) {
      if (gen !== generation.current) return;
      setApiError(apiMessage(e));
    }
  };

  const startSample = () => {
    clearAll();
    setMode("sample"); setFileLabel(SAMPLE_TITLE); setPages(SAMPLE_PAGES); setGuide(SAMPLE_GUIDE);
    logActivity("study_started");
    requestAnimationFrame(() => document.getElementById("guide-title")?.focus());
  };

  const gotoPage = (p: number) => {
    setActivePage(p);
    const el = document.getElementById("page-viewer");
    el?.scrollIntoView({ block: "start" });
    el?.focus();
  };

  const current = pages?.find((p) => p.page === activePage) ?? pages?.[0];
  const generating = create.isPending;

  return (
    <div className="study-page min-h-[100dvh]">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link href="/" aria-label="SkillX home" className="topbar-logo" data-testid="link-study-home"><Logo size={32} /></Link>
        <Link href="/" className="sx-ghost !py-2" data-testid="link-back-home"><PiArrowLeftBold aria-hidden="true" /> Back home</Link>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <section className="grid items-end gap-6 md:grid-cols-[1.4fr_.6fr]">
          <div>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-terra">Study a PDF</p>
            <h1 className="mt-2 text-[2.1rem] font-black leading-tight sm:text-5xl">Turn your notes into a short lesson and a 5-question exam.</h1>
            <p className="mt-4 max-w-xl text-lg">Any subject. No account needed. Your PDF is read here in your browser and is never uploaded.</p>
          </div>
          <div className="mx-auto hidden w-[min(60vw,220px)] md:block"><Fenn pose="thinking" /></div>
        </section>

        {/* STEP 1: choose */}
        <section aria-labelledby="choose-title" className="sx-card mt-8 p-5 sm:p-8">
          <h2 id="choose-title" className="text-2xl font-extrabold">1. Choose a PDF</h2>
          <p className="mt-1">Text-based PDFs only, up to 10 MB and {MAX_PAGES} pages.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <label className="sx-btn cursor-pointer focus-within:outline focus-within:outline-3 focus-within:outline-amber" data-testid="button-choose-pdf">
              <PiUploadSimpleDuotone className="h-5 w-5" aria-hidden="true" />
              {mode === "own" && fileLabel ? "Choose a different PDF" : "Choose a PDF"}
              <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} data-testid="input-pdf" />
            </label>
            <button type="button" onClick={startSample} className="sx-ghost" data-testid="button-try-sample"><PiBookOpenDuotone className="h-5 w-5" aria-hidden="true" /> Try prepared sample</button>
            {mode && <button type="button" onClick={clearAll} className="sx-ghost" data-testid="button-reset">Start over</button>}
          </div>

          <div aria-live="polite">
            {extracting && (
              <div className="mt-5 space-y-2" role="status" data-testid="status-extracting">
                <span className="sr-only">Reading your PDF</span>
                <div className="skel h-4 w-2/3" /><div className="skel h-4 w-1/2" /><div className="skel h-4 w-3/5" />
              </div>
            )}
            {fileError && (
              <div className="mt-5 flex gap-3 rounded-2xl bg-[#FBE7DA] p-4 text-ink" role="alert" data-testid="text-file-error">
                <PiWarningDuotone className="h-6 w-6 shrink-0 text-terra" aria-hidden="true" />
                <div><p className="m-0 font-display font-extrabold">{fileLabel ? `Could not use "${fileLabel}"` : "Could not use this file"}</p><p className="m-0 mt-1">{fileError}</p></div>
              </div>
            )}
            {pages && mode === "own" && !extracting && (
              <p className="mt-5 flex items-center gap-2 font-semibold text-ink" data-testid="text-file-ready">
                <PiFileTextDuotone className="h-6 w-6 text-terra" aria-hidden="true" />
                {fileLabel}: {pages.length} page{pages.length > 1 ? "s" : ""}, {pages.reduce((n, p) => n + p.text.length, 0).toLocaleString()} characters read.
              </p>
            )}
          </div>

          {mode === "sample" && (
            <div className="mt-5 rounded-2xl bg-dune/70 p-4" data-testid="banner-sample">
              <p className="m-0 font-display font-extrabold text-ink">Prepared sample: written by the SkillX team, not generated by AI.</p>
              <p className="m-0 mt-1">It shows how a study guide looks. No lesson text is sent to AI. We record only basic study activity and exam scores when storage is connected. <a href={SAMPLE_PDF_URL} download className="inline-flex items-center gap-1 font-bold text-terra-dark underline underline-offset-4" data-testid="link-download-sample"><PiDownloadSimpleBold aria-hidden="true" /> Download the sample PDF</a> to try it yourself.</p>
            </div>
          )}
        </section>

        {/* STEP 2: consent + generate */}
        {mode === "own" && pages && !guide && (
          <section aria-labelledby="send-title" className="sx-card mt-6 p-5 sm:p-8">
            <h2 id="send-title" className="text-2xl font-extrabold">2. Explain and create exam</h2>
            <div className="mt-4 flex gap-3 rounded-2xl bg-cream p-4">
              <PiLockKeyDuotone className="h-6 w-6 shrink-0 text-terra" aria-hidden="true" />
              <p className="m-0">Your PDF file stays on this device. Only the extracted text, with page numbers, is sent to SkillX and then to OpenAI to write your guide. SkillX does not save PDF contents in its database. OpenAI processes the text under its API data policies. Please do not upload confidential or sensitive personal information. We record only basic study activity and exam scores.</p>
            </div>
            <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3 font-semibold text-ink">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#B4513A]" data-testid="checkbox-consent" />
              <span>I agree to send the extracted text of this PDF to OpenAI to create my study guide.</span>
            </label>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={generate} disabled={!consent || generating} className="sx-btn" data-testid="button-generate">
                {generating ? "Writing your guide..." : "Explain and create exam"}
              </button>
              {!consent && <p className="m-0 text-base">Tick the box to continue.</p>}
            </div>
            {generating && <div className="mt-5 space-y-2" role="status"><span className="sr-only">Creating your study guide</span><div className="skel h-5 w-3/4" /><div className="skel h-4 w-full" /><div className="skel h-4 w-5/6" /></div>}
            {apiError && (
              <div className="mt-5 flex gap-3 rounded-2xl bg-[#FBE7DA] p-4 text-ink" role="alert" data-testid="text-api-error">
                <PiWarningDuotone className="h-6 w-6 shrink-0 text-terra" aria-hidden="true" />
                <div>
                  <p className="m-0">{apiError}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={generate} disabled={generating || !consent} className="sx-ghost !py-2" data-testid="button-retry-generate">Try again</button>
                    <button type="button" onClick={startSample} className="sx-ghost !py-2" data-testid="button-error-sample">Try prepared sample</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* GUIDE + VIEWER */}
        {guide && pages && (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
            <div className="space-y-6">
              <section aria-labelledby="guide-title" className="sx-card p-5 sm:p-8" data-testid="section-guide">
                {mode === "sample" && <span className="rounded-full bg-amber px-3 py-1 font-display text-sm font-extrabold text-ink" data-testid="badge-prepared">Prepared content</span>}
                <h2 id="guide-title" tabIndex={-1} className="mt-3 text-2xl font-extrabold">Explanation</h2>
                <p className="mt-2 whitespace-pre-line" data-testid="text-explanation">{guide.explanation}</p>
                <h3 className="mt-6 text-xl font-extrabold">Key points</h3>
                <ul className="mt-3 space-y-2">
                  {guide.keyPoints.map((k, i) => (
                    <li key={i} className="flex flex-wrap items-baseline gap-x-2 rounded-xl bg-cream px-4 py-3" data-testid={`text-keypoint-${i}`}>
                      <span className="flex-1">{k.text}</span>
                      <button type="button" onClick={() => gotoPage(k.page)} className="font-display text-sm font-extrabold text-terra-dark underline underline-offset-4" data-testid={`button-keypoint-page-${i}`}>p. {k.page}</button>
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="exam-title">
                <h2 id="exam-title" className="text-2xl font-extrabold">Exam</h2>
                <p className="mt-1">Answer all five, then submit to see your score and explanations.</p>
                <div className="mt-4">
                  <StudyQuiz key={`${generation.current}`} questions={guide.questions} onPage={gotoPage} onComplete={(s) => logActivity("exam_completed", s)} />
                </div>
              </section>
            </div>
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <section id="page-viewer" tabIndex={-1} aria-labelledby="viewer-title" className="sx-card p-5" data-testid="section-page-viewer">
                <h2 id="viewer-title" className="text-xl font-extrabold">Source text</h2>
                <p className="mt-1 text-base">{fileLabel}. Shown from memory on this device.</p>
                <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Pages">
                  {pages.map((p) => (
                    <button key={p.page} type="button" role="tab" aria-selected={current?.page === p.page} onClick={() => setActivePage(p.page)} className="sx-chip min-h-11 min-w-11" data-on={current?.page === p.page} data-testid={`tab-page-${p.page}`}>{p.page}</button>
                  ))}
                </div>
                {current && (
                  <div role="tabpanel" aria-label={`Page ${current.page}`} className="mt-3 max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-cream p-4 text-base" data-testid="text-page-content">
                    {current.text}
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}

        {activityError && <p className="mt-6 text-sm text-body/80" role="status" data-testid="text-activity-error">Progress could not be recorded right now. Your study session is not affected.</p>}
      </main>
    </div>
  );
}
