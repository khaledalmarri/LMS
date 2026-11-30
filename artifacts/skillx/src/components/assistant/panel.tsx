import type { WorkspaceStudyRequest } from "@/lib/assistant/workspace-study";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import {
  PiArrowCounterClockwiseBold, PiCardsBold, PiCheckBold, PiCopyBold, PiFilePdfDuotone, PiLockKeyDuotone, PiPaperclipBold,
  PiPaperPlaneRightFill, PiPresentationChartDuotone, PiStopFill, PiUploadSimpleBold, PiWarningDuotone, PiXBold,
} from "react-icons/pi";
import { asset } from "@/components/brand";
import { Markdown } from "./markdown";
import { DeckTile, FlashcardDeck } from "./flashcards";
import { isCardsRequest, makeFlashcards, type CardsProgress, type Deck, type Flashcard } from "@/lib/assistant/flashcards";
import { ACCEPT, DocError, describeDoc, fileKind, readDocument, type StudyDoc } from "@/lib/assistant/documents";
import {
  AbortedError, EngineError, MODELS, detectGpu, friendlyError, isModelCached, llm, modelIdFor,
  type GpuSupport, type LoadProgress, type ModelChoice,
} from "@/lib/assistant/llm";
import { summarize, type SummaryProgress } from "@/lib/assistant/summarize";
import { CHAT_BUDGET, buildChat, referencedSections, type Turn } from "@/lib/assistant/chat";
import { rangeLabel } from "@/lib/assistant/text";
import { studyProgress } from "@/lib/assistant/study-progress";

type Msg = {
  id: number;
  role: "user" | "assistant";
  text: string;
  kind?: "file" | "summary" | "cards" | "notice" | "error";
  file?: { name: string; kind: StudyDoc["kind"]; meta?: string };
  /** Flash cards made in this reply. */
  deck?: Deck;
  /** Muted line above the reply, e.g. pages that were skipped. */
  note?: string;
  status?: string;
  progress?: number;
  streaming?: boolean;
  stopped?: boolean;
};

type EngineView =
  | { phase: "checking" | "unsupported" | "idle" | "ready" }
  | { phase: "loading"; progress: LoadProgress }
  | { phase: "error"; error: EngineError };

const STARTERS = ["What is SkillX?", "How can you help me study my notes?", "Is SkillX free?"];
const FOLLOW_UPS = [
  { label: "Explain it simply", prompt: "Explain the main idea of the document simply, as if I am new to the topic." },
  { label: "Quiz me", prompt: "Quiz me with 3 short questions about the document. Put the answers at the very end." },
  { label: "Key terms", prompt: "List the key terms from the document, each with a one-line definition." },
];

function defaultChoice(): ModelChoice {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  return (memory !== undefined && memory <= 4) || coarse ? "lite" : "standard";
}

const isSummaryRequest = (text: string) => /\b(summar(y|ies|ise|ize)|tl;?dr|overview|recap)\b/i.test(text);

function docNote(doc: StudyDoc): string | undefined {
  const unit = doc.unit;
  const parts: string[] = [];
  if (doc.stoppedAt) parts.push(`This file is long, so I read up to ${unit} ${doc.stoppedAt} of ${doc.total}.`);
  if (doc.empty.length) {
    const list = doc.empty.length > 6 ? `${doc.empty.slice(0, 6).join(", ")} and ${doc.empty.length - 6} more` : doc.empty.join(", ");
    parts.push(`${unit === "page" ? "Pages" : unit === "slide" ? "Slides" : "Sections"} with no text were skipped: ${list}.`);
  }
  return parts.join(" ") || undefined;
}

function progressPatch(progress: SummaryProgress): Partial<Msg> {
  if (progress.step === "reading") {
    return { status: `Reading ${progress.label} (part ${progress.done + 1} of ${progress.total})…`, progress: progress.done / (progress.total + 1) };
  }
  if (progress.step === "combining") return { status: "Combining my notes…" };
  return { status: "Writing your summary…", progress: undefined };
}

function cardsPatch(progress: CardsProgress): Partial<Msg> {
  const part = progress.total > 1 ? ` (part ${progress.done + 1} of ${progress.total})` : "";
  const sofar = progress.cards ? ` ${progress.cards} so far.` : "";
  return { status: `Making cards from ${progress.label}${part}…${sofar}`, progress: progress.total > 1 ? progress.done / progress.total : undefined };
}

/** What to do with a file once it has been read. */
type Intent = "summary" | "cards";

function engineMessage(error: EngineError): string {
  switch (error.kind) {
    case "memory": return "Your device ran out of graphics memory. Close other tabs and try again, or choose the Lite model.";
    case "network": return "The download was interrupted. Check your connection and try again; finished parts are kept.";
    case "storage": return "Your browser is out of storage space for the model. Free up some disk space, or choose the Lite model.";
    case "unsupported": return "This browser can't run the on-device model. Try the latest Chrome or Edge on a computer.";
    case "context": return "That was too long for me to read at once. Try a shorter question.";
    default: return "Something went wrong while running the model. Please try again.";
  }
}

export default function AssistantPanel({ open, onClose, studyRequest }: { open: boolean; onClose: () => void; studyRequest?: WorkspaceStudyRequest | null }) {
  const [gpu, setGpu] = useState<GpuSupport | null>(null);
  const [choice, setChoice] = useState<ModelChoice>(defaultChoice);
  const [cached, setCached] = useState<Record<ModelChoice, boolean>>({ standard: false, lite: false });
  const [engine, setEngine] = useState<EngineView>({ phase: llm.ready ? "ready" : "checking" });
  const [messages, setMessages] = useState<Msg[]>([]);
  const [doc, setDoc] = useState<StudyDoc | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [busy, setBusy] = useState<false | "reading" | "thinking">(false);
  const [input, setInput] = useState("");
  const [dragging, setDragging] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  /** Latest deck for the attached file, and the deck open in study mode. */
  const [deck, setDeck] = useState<Deck | null>(null);
  const [viewing, setViewing] = useState<Deck | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingDoc = useRef<{ doc: StudyDoc; intent: Intent } | null>(null);
  const intentRef = useRef<Intent>("summary");
  const nextId = useRef(1);
  const stickToBottom = useRef(true);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const consumedRequest = useRef<string | null>(null);
  const studyMeta = useRef<Pick<WorkspaceStudyRequest, "userId" | "workspaceId" | "documentId"> & { fileName: string } | null>(null);
  const ready = engine.phase === "ready";

  // Browser support and previously downloaded models.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const support = await detectGpu();
      if (!alive) return;
      setGpu(support);
      if (!support.ok) { if (!llm.ready) setEngine({ phase: "unsupported" }); return; }
      const [standard, lite] = await Promise.all([
        isModelCached(modelIdFor("standard", support.f16)),
        isModelCached(modelIdFor("lite", support.f16)),
      ]);
      if (!alive) return;
      setCached({ standard, lite });
      if (lite && !standard) setChoice("lite");
      else if (standard) setChoice("standard");
      setEngine((current) => (current.phase === "checking" ? { phase: "idle" } : current));
    })();
    return () => { alive = false; };
  }, []);

  // Focus the most useful control on open (Escape closes; see onPanelKeyDown).
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      (ready ? inputRef.current : startRef.current ?? cancelRef.current ?? closeRef.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
    // Only when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // When the setup card changes (browser check done, download started or failed), the focused
  // button may disappear. Move focus to the control that replaced it instead of losing it.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active !== panelRef.current && active !== closeRef.current) return;
      const target = engine.phase === "loading" ? cancelRef.current : engine.phase === "ready" ? inputRef.current : startRef.current;
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine.phase]);

  // Keep the newest message in view unless the visitor scrolled up to read.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages, engine]);

  const add = useCallback((message: Omit<Msg, "id">) => {
    const id = nextId.current++;
    setMessages((list) => [...list, { ...message, id }]);
    stickToBottom.current = true;
    return id;
  }, []);
  const update = useCallback((id: number, patch: Partial<Msg> | ((message: Msg) => Partial<Msg>)) => {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...(typeof patch === "function" ? patch(m) : patch) } : m)));
  }, []);

  /** Batch streamed tokens into one render per frame. */
  const streamInto = useCallback((id: number) => {
    let buffer = "";
    let frame = 0;
    const flush = () => {
      frame = 0;
      if (!buffer) return;
      const chunk = buffer;
      buffer = "";
      update(id, (m) => ({ text: m.text + chunk, status: undefined }));
    };
    return {
      push(text: string) { buffer += text; if (!frame) frame = requestAnimationFrame(flush); },
      end() { if (frame) cancelAnimationFrame(frame); flush(); },
    };
  }, [update]);

  /** The GPU can drop the model (for example when memory runs out); let the visitor restart it. */
  const handleEngineFailure = useCallback((error: EngineError) => {
    if (error.kind !== "memory" && !/not running/i.test(error.message)) return;
    llm.terminate();
    setEngine({ phase: "error", error });
  }, []);

  const runSummary = useCallback(async (target: StudyDoc, replyId?: number) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy("thinking");
    setAnnouncement(`Summarizing ${target.name}.`);
    const id = replyId ?? add({ role: "assistant", text: "" });
    update(id, { kind: "summary", text: "", status: "Reading your file…", progress: 0, streaming: true, note: docNote(target) });
    const stream = streamInto(id);
    try {
      const result = await summarize(target, {
        generate: (msgs, options) => llm.generate(msgs, options),
        signal: controller.signal,
        onProgress: (progress) => update(id, progressPatch(progress)),
        onDelta: stream.push,
      });
      stream.end();
      setSummary(result);
      if (result && studyMeta.current?.fileName === target.name) void studyProgress.save(studyMeta.current, { summary: result }).catch(() => setAnnouncement("Summary ready, but this browser could not save it."));
      update(id, { text: result || "I couldn't write a summary for this file.", status: undefined, progress: undefined, streaming: false });
      setAnnouncement(`Summary of ${target.name} is ready.`);
    } catch (error) {
      stream.end();
      if (error instanceof AbortedError || controller.signal.aborted) {
        update(id, (m) => ({ status: undefined, progress: undefined, streaming: false, stopped: true, text: m.text || "Stopped. Ask me to summarize it again any time." }));
        setAnnouncement("Stopped.");
      } else {
        const engineError = error instanceof EngineError ? error : friendlyError("Error", String(error));
        update(id, { kind: "error", status: undefined, progress: undefined, streaming: false, text: engineMessage(engineError) });
        setAnnouncement("Fenn could not finish the summary.");
        handleEngineFailure(engineError);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }, [add, update, streamInto, handleEngineFailure]);

  const openDeck = useCallback((target: Deck) => {
    setViewing(target);
    setDeckOpen(true);
  }, []);

  const runCards = useCallback(async (target: StudyDoc, replyId?: number) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy("thinking");
    setAnnouncement(`Making flash cards from ${target.name}.`);
    const id = replyId ?? add({ role: "assistant", text: "" });
    update(id, { kind: "cards", text: "", deck: undefined, status: "Reading your file…", progress: 0, streaming: true, note: docNote(target) });
    let made: Flashcard[] = [];
    const keep = (cards: Flashcard[], complete: boolean): Deck => {
      const next: Deck = { name: target.name, unit: target.unit, cards, complete };
      setDeck(next);
      return next;
    };
    const plural = (n: number) => `${n} flash card${n === 1 ? "" : "s"}`;
    try {
      const cards = await makeFlashcards(target, {
        generate: (msgs, options) => llm.generate(msgs, options),
        signal: controller.signal,
        onProgress: (progress) => update(id, cardsPatch(progress)),
        onCards: (cards) => { made = cards; },
      });
      if (!cards.length) {
        update(id, { kind: "error", status: undefined, progress: undefined, streaming: false, text: "I couldn't make flash cards from this file. Please try again; the Standard model usually does better." });
        setAnnouncement("Fenn could not make flash cards.");
        return;
      }
      const next = keep(cards, true);
      if (studyMeta.current?.fileName === target.name) void studyProgress.save(studyMeta.current, { deck: next, reviews: {} }).catch(() => setAnnouncement("Cards ready, but this browser could not save them."));
      update(id, {
        deck: next, status: undefined, progress: undefined, streaming: false,
        text: `I made **${plural(cards.length)}** from **${target.name}**. Flip each card, then mark it *Got it* or *Still learning*.`,
      });
      setAnnouncement(`${plural(cards.length)} ready to study.`);
    } catch (error) {
      if (error instanceof AbortedError || controller.signal.aborted) {
        const next = made.length ? keep(made, false) : undefined;
        update(id, {
          deck: next, status: undefined, progress: undefined, streaming: false, stopped: true,
          text: next ? `Stopped. Here are the **${plural(made.length)}** I made before you stopped.` : "Stopped. Ask me for flash cards again any time.",
        });
        setAnnouncement("Stopped.");
      } else {
        const engineError = error instanceof EngineError ? error : friendlyError("Error", String(error));
        update(id, { kind: "error", status: undefined, progress: undefined, streaming: false, text: engineMessage(engineError) });
        setAnnouncement("Fenn could not finish the flash cards.");
        handleEngineFailure(engineError);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }, [add, update, handleEngineFailure]);

  const start = useCallback(async (which: ModelChoice) => {
    if (!gpu?.ok || engine.phase === "loading") return;
    setChoice(which);
    setEngine({ phase: "loading", progress: { progress: 0, phase: "start", detail: "Starting up" } });
    setAnnouncement("Starting Fenn.");
    try {
      await llm.load(modelIdFor(which, gpu.f16), (progress) => setEngine({ phase: "loading", progress }));
      setEngine({ phase: "ready" });
      setCached((c) => ({ ...c, [which]: true }));
      setAnnouncement("Fenn is ready.");
      requestAnimationFrame(() => inputRef.current?.focus());
      const waiting = pendingDoc.current;
      pendingDoc.current = null;
      if (waiting) void (waiting.intent === "cards" ? runCards : runSummary)(waiting.doc);
    } catch (error) {
      if (error instanceof AbortedError) return; // cancelled
      const engineError = error instanceof EngineError ? error : friendlyError("Error", String(error));
      setEngine({ phase: "error", error: engineError });
      setAnnouncement(engineMessage(engineError));
    }
  }, [gpu, engine.phase, runSummary, runCards]);

  const cancelLoad = () => {
    llm.terminate();
    setEngine({ phase: "idle" });
    setAnnouncement("Download cancelled.");
  };

  const onFile = useCallback(async (file: File | undefined, fromWorkspace = false) => {
    if (!file || busy || engine.phase === "unsupported") return;
    if (!fromWorkspace) studyMeta.current = null;
    if (fileRef.current) fileRef.current.value = "";
    const intent = intentRef.current;
    intentRef.current = "summary";
    const kind = fileKind(file);
    setBusy("reading");
    const fileMsg = add({ role: "user", kind: "file", text: "", file: { name: file.name, kind: kind === "docx" || kind === "text" || kind === "pptx" ? kind : "pdf" } });
    const replyId = add({ role: "assistant", text: "", streaming: true, status: kind === "pptx" ? "Reading your slides…" : "Reading your file…" });
    try {
      const result = await readDocument(file);
      update(fileMsg, (m) => ({ file: { ...m.file!, meta: describeDoc(result) } }));
      setDoc(result);
      setSummary(null);
      setDeck(null);
      pendingDoc.current = null;
      if (llm.ready) {
        setBusy(false);
        await (intent === "cards" ? runCards : runSummary)(result, replyId);
      } else {
        pendingDoc.current = { doc: result, intent };
        const action = intent === "cards" ? "make flash cards from it" : "summarize it";
        const next = engine.phase === "loading" ? `I'll ${action} as soon as I'm ready.` : `Start Fenn above and I'll ${action}.`;
        update(replyId, { kind: "notice", streaming: false, status: undefined, note: docNote(result), text: `I've read **${result.name}** (${describeDoc(result)}). ${next}` });
        setBusy(false);
      }
    } catch (error) {
      update(replyId, { kind: "error", streaming: false, status: undefined, text: error instanceof DocError ? error.message : "I couldn't read that file. Try another one." });
      setBusy(false);
    }
  }, [busy, engine.phase, add, update, runSummary, runCards]);

  useEffect(() => {
    if (!studyRequest || consumedRequest.current === studyRequest.id || busy || engine.phase === "checking" || engine.phase === "loading") return;
    consumedRequest.current = studyRequest.id;
    if (engine.phase === "unsupported") {
      add({ role: "assistant", kind: "error", text: "Your file is saved in the workspace, but this browser cannot run Fenn. Try a supported WebGPU browser on a compatible computer." });
      return;
    }
    intentRef.current = studyRequest.intent;
    studyMeta.current = { userId: studyRequest.userId, workspaceId: studyRequest.workspaceId, documentId: studyRequest.documentId, fileName: studyRequest.file.name };
    void onFile(studyRequest.file, true);
  }, [studyRequest, busy, engine.phase, onFile, add]);

  const ask = useCallback(async (raw: string) => {
    const question = raw.trim();
    if (!question || busy || !llm.ready) return;
    setInput("");
    const history: Turn[] = messagesRef.current
      .filter((m) => !m.kind && !m.stopped && m.text && !m.streaming)
      .map((m) => ({ role: m.role, content: m.text }));
    add({ role: "user", text: question });
    if (doc && isCardsRequest(question)) {
      await runCards(doc);
      return;
    }
    if (doc && !summary && isSummaryRequest(question) && !referencedSections(question, doc).length) {
      await runSummary(doc);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy("thinking");
    const id = add({ role: "assistant", text: "", streaming: true, status: doc ? "Looking through your file…" : "Thinking…" });
    const stream = streamInto(id);
    const options = { maxTokens: CHAT_BUDGET.output, temperature: 0.4, onDelta: stream.push };
    try {
      let result;
      try {
        result = await llm.generate(buildChat({ question, history, doc, summary }), options);
      } catch (error) {
        if (!(error instanceof EngineError && error.kind === "context") || controller.signal.aborted) throw error;
        result = await llm.generate(buildChat({ question, history, doc, summary, shrink: 0.5 }), options);
      }
      stream.end();
      if (controller.signal.aborted) throw new AbortedError();
      update(id, { text: result.text.trim() || "I'm not sure how to answer that.", streaming: false, status: undefined });
      setAnnouncement(`Fenn: ${result.text.trim()}`);
    } catch (error) {
      stream.end();
      if (error instanceof AbortedError || controller.signal.aborted) {
        update(id, (m) => ({ streaming: false, status: undefined, stopped: true, text: m.text || "Stopped." }));
      } else {
        const engineError = error instanceof EngineError ? error : friendlyError("Error", String(error));
        update(id, { kind: "error", streaming: false, status: undefined, text: engineMessage(engineError) });
        handleEngineFailure(engineError);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }, [busy, doc, summary, add, update, streamInto, runSummary, runCards, handleEngineFailure]);

  const stop = () => {
    abortRef.current?.abort();
    llm.interrupt();
  };

  const newChat = () => {
    studyMeta.current = null;
    stop();
    setMessages([]);
    setDoc(null);
    setSummary(null);
    setDeck(null);
    setDeckOpen(false);
    pendingDoc.current = null;
    setInput("");
    setAnnouncement("Started a new chat.");
    requestAnimationFrame(() => (ready ? inputRef.current : panelRef.current)?.focus());
  };

  const removeDoc = () => {
    studyMeta.current = null;
    setDoc(null);
    setSummary(null);
    setDeck(null);
    pendingDoc.current = null;
    setAnnouncement("File removed from the chat.");
  };

  const copy = async (message: Msg) => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(message.id);
      setTimeout(() => setCopied((c) => (c === message.id ? null : c)), 1600);
    } catch { /* clipboard blocked; nothing to do */ }
  };

  const submit = (event: FormEvent) => { event.preventDefault(); void ask(input); };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void ask(input); }
  };
  const onPanelKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") { event.stopPropagation(); onClose(); }
  };
  const onDrag = (event: DragEvent<HTMLElement>) => {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    if (event.type === "dragover" || event.type === "dragenter") setDragging(true);
    else if (event.type === "dragleave" && !panelRef.current?.contains(event.relatedTarget as Node)) setDragging(false);
  };
  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    intentRef.current = "summary";
    void onFile(event.dataTransfer.files?.[0]);
  };

  // Auto-grow the composer up to five lines.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const hasChat = messages.some((m) => m.role === "user");
  const lastSummaryDone = summary && !busy && messages[messages.length - 1]?.kind === "summary";
  const canAttach = !busy && engine.phase !== "unsupported" && engine.phase !== "checking";
  const pickFile = (intent: Intent) => {
    intentRef.current = intent;
    fileRef.current?.click();
  };

  return (
    <aside
      ref={panelRef}
      id="fenn-assistant"
      role="dialog"
      aria-modal="false"
      aria-labelledby="fenn-assistant-title"
      hidden={!open}
      tabIndex={-1}
      className="fenn-panel"
      data-lenis-prevent
      onKeyDown={onPanelKeyDown}
      onDragEnter={onDrag}
      onDragOver={onDrag}
      onDragLeave={onDrag}
      onDrop={onDrop}
      data-testid="panel-assistant"
    >
      <header className="flex items-center gap-3 border-b border-[#EAD3B4] px-4 py-3">
        <img src={asset("favicon.png")} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover shadow-[0_0_0_2px_#F6EAD7,0_4px_10px_-4px_rgba(120,60,30,.5)]" draggable={false} />
        <div className="min-w-0 flex-1">
          <h2 id="fenn-assistant-title" className="m-0 text-lg font-black leading-tight">Ask Fenn</h2>
          <p className="m-0 flex items-center gap-1 text-sm text-body"><PiLockKeyDuotone className="h-4 w-4 shrink-0 text-terra" aria-hidden="true" /> Private: runs on this device</p>
        </div>
        <button type="button" onClick={newChat} className="fenn-icon-btn" aria-label="Start a new chat" title="New chat" disabled={!messages.length} data-testid="button-assistant-new-chat">
          <PiArrowCounterClockwiseBold className="h-5 w-5" aria-hidden="true" />
        </button>
        <button ref={closeRef} type="button" onClick={onClose} className="fenn-icon-btn" aria-label="Close Ask Fenn" title="Close" data-testid="button-close-assistant">
          <PiXBold className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div
        ref={listRef}
        className="fenn-log"
        role="log"
        aria-live="off"
        aria-label="Conversation with Fenn"
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        {!ready && <SetupCard engine={engine} gpu={gpu} choice={choice} setChoice={setChoice} cached={cached} onStart={start} onCancel={cancelLoad} startRef={startRef} cancelRef={cancelRef} />}

        {ready && !hasChat && (
          <div className="fenn-msg fenn-msg-bot" data-testid="text-assistant-welcome">
            <p className="m-0">Hi, I'm Fenn! Attach a <strong className="text-ink">PDF, Word (.docx), PowerPoint or text file</strong> with the paperclip and I'll summarize it or turn it into flash cards, or ask me anything about SkillX.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" className="sx-chip !px-3 !py-1.5 text-[15px]" onClick={() => void ask(s)} disabled={!!busy}>{s}</button>
              ))}
              <button type="button" className="sx-chip !px-3 !py-1.5 text-[15px]" onClick={() => pickFile("summary")} disabled={!canAttach}>Summarize a file</button>
              <button type="button" className="sx-chip !px-3 !py-1.5 text-[15px]" onClick={() => pickFile("cards")} disabled={!canAttach} data-testid="button-assistant-cards-from-file">Make flash cards</button>
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`fenn-msg ${m.role === "user" ? "fenn-msg-user" : "fenn-msg-bot"} ${m.kind === "error" ? "fenn-msg-error" : ""}`} data-testid={`msg-${m.role}`}>
            {m.kind === "file" && m.file ? (
              <span className="flex items-center gap-2">
                {m.file.kind === "pptx" ? <PiPresentationChartDuotone className="h-6 w-6 shrink-0" aria-hidden="true" /> : <PiFilePdfDuotone className="h-6 w-6 shrink-0" aria-hidden="true" />}
                <span className="min-w-0">
                  <span className="block truncate font-bold">{m.file.name}</span>
                  {m.file.meta && <span className="block text-sm opacity-90">{m.file.meta}</span>}
                </span>
              </span>
            ) : (
              <>
                {m.kind === "error" && <PiWarningDuotone className="float-left me-2 mt-0.5 h-5 w-5 text-terra" aria-hidden="true" />}
                {m.note && <p className="fenn-note">{m.note}</p>}
                {m.text && (m.role === "assistant" ? <div className="fenn-md"><Markdown text={m.text} /></div> : <p className="m-0 whitespace-pre-wrap">{m.text}</p>)}
                {m.status && (
                  <div className="fenn-status" role="status">
                    <span className="fenn-dots" aria-hidden="true"><span /><span /><span /></span>
                    <span>{m.status}</span>
                  </div>
                )}
                {m.progress !== undefined && (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-dune" role="progressbar" aria-label="Summary progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.progress * 100)}>
                    <div className="h-full rounded-full bg-gradient-to-r from-amber to-terra transition-[width] duration-500" style={{ width: `${Math.max(4, m.progress * 100)}%` }} />
                  </div>
                )}
                {m.deck && !m.streaming && <DeckTile deck={m.deck} onOpen={() => openDeck(m.deck!)} />}
                {m.role === "assistant" && !m.streaming && m.text && m.kind !== "error" && m.kind !== "notice" && m.kind !== "cards" && (
                  <div className="mt-1 flex items-center gap-3">
                    <button type="button" className="fenn-mini-btn" onClick={() => void copy(m)} aria-label={copied === m.id ? "Copied" : "Copy reply"}>
                      {copied === m.id ? <PiCheckBold aria-hidden="true" /> : <PiCopyBold aria-hidden="true" />} {copied === m.id ? "Copied" : "Copy"}
                    </button>
                    {m.stopped && <span className="text-sm text-body/80">Stopped</span>}
                  </div>
                )}
              </>
            )}
          </div>
        ))}

        {lastSummaryDone && (
          <div className="flex flex-wrap gap-2 ps-1" data-testid="assistant-follow-ups">
            {doc && (
              <button type="button" className="sx-chip !px-3 !py-1.5 text-[15px]" onClick={() => void runCards(doc)} data-testid="button-assistant-follow-up-cards">Flash cards</button>
            )}
            {FOLLOW_UPS.map((f) => (
              <button key={f.label} type="button" className="sx-chip !px-3 !py-1.5 text-[15px]" onClick={() => void ask(f.prompt)}>{f.label}</button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-[#EAD3B4] px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-2.5">
        {doc && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-dune/60 px-3 py-1.5 text-sm text-ink" data-testid="assistant-doc-chip">
            {doc.kind === "pptx" ? <PiPresentationChartDuotone className="h-5 w-5 shrink-0 text-terra" aria-hidden="true" /> : <PiFilePdfDuotone className="h-5 w-5 shrink-0 text-terra" aria-hidden="true" />}
            <span className="min-w-0 flex-1 truncate"><span className="font-bold">{doc.name}</span> · {doc.stoppedAt ? `${rangeLabel(doc, doc.sections[0].n, doc.stoppedAt)} read` : describeDoc(doc)}</span>
            <button
              type="button"
              onClick={() => (deck ? openDeck(deck) : void runCards(doc))}
              className="fenn-cards-btn"
              disabled={!!busy || (!deck && !ready)}
              aria-label={deck ? `Open ${deck.cards.length} flash cards` : `Make flash cards from ${doc.name}`}
              title={deck ? "Open flash cards" : ready ? "Make flash cards" : "Start Fenn to make flash cards"}
              data-testid="button-assistant-doc-cards"
            >
              <PiCardsBold className="h-4 w-4" aria-hidden="true" /> Cards
            </button>
            <button type="button" onClick={removeDoc} className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-cream" aria-label={`Remove ${doc.name} from the chat`} disabled={!!busy}>
              <PiXBold className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <button type="button" className="fenn-icon-btn mb-0.5" onClick={() => pickFile("summary")} disabled={!canAttach} aria-label="Attach a PDF, Word (.docx), PowerPoint or text file" title="Attach a PDF, Word (.docx), PowerPoint or text file" data-testid="button-assistant-attach">
            <PiPaperclipBold className="h-5 w-5" aria-hidden="true" />
          </button>
          <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void onFile(e.target.files?.[0])} data-testid="input-assistant-file" />
          <label htmlFor="fenn-input" className="sr-only">Message Fenn</label>
          <textarea
            id="fenn-input"
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={!ready}
            maxLength={2000}
            placeholder={ready ? (doc ? `Ask about ${doc.unit === "slide" ? "these slides" : "this file"}…` : "Ask Fenn anything…") : engine.phase === "unsupported" ? "Not available in this browser" : "Start Fenn to chat"}
            className="fenn-input"
            data-testid="input-assistant-message"
          />
          {busy === "thinking" ? (
            <button type="button" onClick={stop} className="fenn-send" aria-label="Stop" title="Stop" data-testid="button-assistant-stop">
              <PiStopFill className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="fenn-send" disabled={!ready || !input.trim() || !!busy} aria-label="Send" title="Send" data-testid="button-assistant-send">
              <PiPaperPlaneRightFill className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="m-0 mt-1.5 text-center text-[13px] leading-snug text-body/80">Fenn can make mistakes. Check important points against your file.</p>
      </form>

      {dragging && (
        <div className="fenn-drop" aria-hidden="true">
          <PiUploadSimpleBold className="h-10 w-10" />
          <p className="m-0 font-display text-lg font-extrabold">Drop a PDF, Word (.docx), PowerPoint or text file</p>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      {viewing && <FlashcardDeck deck={viewing} open={deckOpen} onOpenChange={setDeckOpen} onMark={studyMeta.current ? (cardId, result) => { void studyProgress.mark(studyMeta.current!.userId, studyMeta.current!.documentId, cardId, result); } : undefined} onSource={doc ? (from, to) => { setDeckOpen(false); const excerpt = doc.sections.filter((section) => section.n >= from && section.n <= to).map((section) => section.text).join("\n\n"); add({ role: "assistant", kind: "notice", text: `**Source ${doc.unit} ${from}${to > from ? `–${to}` : ""} in ${doc.name}**\n\n${excerpt.slice(0, 3000) || "No readable text in this part of the file."}` }); } : undefined} />}
    </aside>
  );
}

function SetupCard({ engine, gpu, choice, setChoice, cached, onStart, onCancel, startRef, cancelRef }: {
  engine: EngineView;
  gpu: GpuSupport | null;
  choice: ModelChoice;
  setChoice: (choice: ModelChoice) => void;
  cached: Record<ModelChoice, boolean>;
  onStart: (choice: ModelChoice) => void;
  onCancel: () => void;
  startRef: RefObject<HTMLButtonElement | null>;
  cancelRef: RefObject<HTMLButtonElement | null>;
}) {
  if (engine.phase === "checking") {
    return (
      <div className="fenn-setup" role="status" data-testid="assistant-checking">
        <span className="sr-only">Checking your browser</span>
        <div className="skel h-4 w-2/3" /><div className="skel mt-2 h-4 w-1/2" />
      </div>
    );
  }

  if (engine.phase === "unsupported") {
    return (
      <div className="fenn-setup" data-testid="assistant-unsupported">
        <p className="m-0 font-display text-lg font-extrabold text-ink">This browser can't run Fenn yet</p>
        <p className="m-0 mt-2">Fenn runs a small AI model on your own device using WebGPU, which this browser doesn't offer. Try the latest Chrome or Edge on a computer, or Safari on a recent Mac.</p>
      </div>
    );
  }

  if (engine.phase === "loading") {
    const { progress } = engine;
    const percent = Math.round(progress.progress * 100);
    return (
      <div className="fenn-setup" data-testid="assistant-loading">
        <p className="m-0 font-display text-lg font-extrabold text-ink">Getting Fenn ready…</p>
        <p className="m-0 mt-1 text-[15px]" role="status">{progress.detail}{progress.phase !== "start" ? ` · ${percent}%` : ""}</p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-dune" role="progressbar" aria-label={progress.detail} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-gradient-to-r from-amber to-terra transition-[width] duration-300" style={{ width: `${Math.max(3, percent)}%` }} />
        </div>
        <p className="m-0 mt-3 text-[15px]">{progress.phase === "download" ? "This happens once. Your browser keeps the model for next time, and you can keep browsing while it downloads." : "Almost there."}</p>
        <button ref={cancelRef} type="button" onClick={onCancel} className="sx-ghost mt-2 !px-0 !py-2" data-testid="button-assistant-cancel">Cancel</button>
      </div>
    );
  }

  const error = engine.phase === "error" ? engine.error : null;
  return (
    <div className="fenn-setup" data-testid="assistant-setup">
      <p className="m-0 font-display text-lg font-extrabold text-ink">Hi, I'm Fenn!</p>
      <p className="m-0 mt-1">I can summarize a <strong className="text-ink">PDF, Word (.docx), PowerPoint or text file</strong> you attach, turn it into flash cards, answer questions about it, and tell you about SkillX.</p>
      <p className="m-0 mt-3 flex gap-2 rounded-xl bg-cream px-3 py-2 text-[15px]">
        <PiLockKeyDuotone className="mt-0.5 h-5 w-5 shrink-0 text-terra" aria-hidden="true" />
        <span>Fenn runs in your browser. Chat attachments and messages stay on this device. Files saved to a workspace are stored in your private cloud workspace.</span>
      </p>

      {error && (
        <div className="mt-3 flex gap-2 rounded-xl bg-[#FBE7DA] px-3 py-2 text-[15px] text-ink" role="alert" data-testid="assistant-engine-error">
          <PiWarningDuotone className="mt-0.5 h-5 w-5 shrink-0 text-terra" aria-hidden="true" />
          <span>{engineMessage(error)}</span>
        </div>
      )}

      <fieldset className="mt-4">
        <legend className="sx-label !mb-2">Choose a model</legend>
        <div className="grid gap-2">
          {(Object.keys(MODELS) as ModelChoice[]).map((key) => (
            <label key={key} className={`fenn-model ${choice === key ? "is-on" : ""}`}>
              <input type="radio" name="fenn-model" value={key} checked={choice === key} onChange={() => setChoice(key)} />
              <span className="min-w-0">
                <span className="block font-display font-extrabold text-ink">{MODELS[key].label} <span className="font-sans text-sm font-semibold text-body">· {MODELS[key].name}</span></span>
                <span className="block text-sm">{cached[key] ? "Already on this device" : `${MODELS[key].size} download`} · {MODELS[key].note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <button ref={startRef} type="button" className="sx-btn mt-4 w-full justify-center" onClick={() => onStart(choice)} disabled={!gpu?.ok} data-testid="button-assistant-start">
        {error ? "Try again" : cached[choice] ? "Start Fenn" : `Download and start (${MODELS[choice].size.replace("about ", "")})`}
      </button>
      <p className="m-0 mt-2 text-center text-[13px] text-body/80">The model ({MODELS[choice].name}) comes from Hugging Face the first time. Works best in up-to-date Chrome or Edge on a computer.</p>
    </div>
  );
}
