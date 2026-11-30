import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  PiArrowCounterClockwiseBold, PiArrowsCounterClockwiseBold, PiCaretLeftBold, PiCaretRightBold, PiCardsDuotone,
  PiCheckBold, PiCopyBold, PiShuffleBold, PiXBold,
} from "react-icons/pi";
import { deckAsText, type Deck } from "@/lib/assistant/flashcards";
import { sectionLabel } from "@/lib/assistant/text";

type Mark = "known" | "learning";

function shuffled(ids: number[]) {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const sizeClass = (text: string) => (text.length > 260 ? "fc-text-sm" : text.length > 130 ? "fc-text-md" : "fc-text-lg");

/** Keep keys, drags and drops inside the deck: the Ask Fenn panel behind it listens for them too. */
const contain = (event: DragEvent) => { event.preventDefault(); event.stopPropagation(); };

/**
 * Full-screen study mode for a deck: flip cards (click, Space or Enter), move with
 * the arrow keys or a swipe, sort cards into "Got it" and "Still learning", then
 * review the ones still being learned.
 */
export function FlashcardDeck({ deck, open, onOpenChange, onMark, onSource }: { deck: Deck; open: boolean; onOpenChange: (open: boolean) => void; onMark?: (cardId: number, result: Mark) => void; onSource?: (from: number, to: number) => void }) {
  const cardIds = deck.cards.map((card) => card.id).join(",");
  const allIds = useMemo(() => cardIds.split(",").filter(Boolean).map(Number), [cardIds]);
  const byId = useMemo(() => new Map(deck.cards.map((c) => [c.id, c])), [deck.cards]);
  const [order, setOrder] = useState<number[]>(allIds);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [isShuffled, setIsShuffled] = useState(false);
  const [round, setRound] = useState<"all" | "review">("all");
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const cardRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // A new deck starts fresh.
  useEffect(() => {
    setOrder(allIds); setPos(0); setFlipped(false); setMarks({}); setIsShuffled(false); setRound("all"); setDone(false);
  }, [allIds]);

  const card = byId.get(order[pos]);
  const known = Object.values(marks).filter((m) => m === "known").length;
  const learning = Object.values(marks).filter((m) => m === "learning").length;

  const go = useCallback((next: number) => {
    if (next < 0) return;
    if (next >= order.length) { setDone(true); setAnnouncement("Round finished."); return; }
    setPos(next);
    setFlipped(false);
    setAnnouncement(`Card ${next + 1} of ${order.length}.`);
  }, [order.length]);

  const flip = useCallback(() => {
    setFlipped(!flipped);
    setAnnouncement(flipped ? "Question shown." : "Answer shown.");
  }, [flipped]);

  const mark = useCallback((value: Mark) => {
    if (!card) return;
    setMarks((m) => ({ ...m, [card.id]: value }));
    onMark?.(card.id, value);
    go(pos + 1);
  }, [card, go, pos, onMark]);

  const startRound = useCallback((ids: number[], kind: "all" | "review") => {
    setOrder(isShuffled ? shuffled(ids) : ids);
    setRound(kind);
    setPos(0);
    setFlipped(false);
    setDone(false);
    setAnnouncement(`${kind === "review" ? "Reviewing" : "Studying"} ${ids.length} card${ids.length === 1 ? "" : "s"}.`);
    requestAnimationFrame(() => cardRef.current?.focus());
  }, [isShuffled]);

  const toggleShuffle = () => {
    const next = !isShuffled;
    setIsShuffled(next);
    // Reorder only the cards not yet seen in this round, so progress is kept.
    setOrder((list) => {
      const seen = list.slice(0, pos + 1);
      const rest = list.slice(pos + 1);
      return [...seen, ...(next ? shuffled(rest) : rest.sort((a, b) => a - b))];
    });
    setAnnouncement(next ? "Shuffle on." : "Shuffle off.");
  };

  const restart = () => { setMarks({}); startRound(allIds, "all"); };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(deckAsText(deck));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey || done) return;
    const onControl = (event.target as HTMLElement).closest("button, a, input, textarea, select");
    switch (event.key) {
      case "ArrowRight": event.preventDefault(); go(pos + 1); break;
      case "ArrowLeft": event.preventDefault(); go(pos - 1); break;
      case " ":
      case "Enter":
        if (onControl) return; // buttons handle their own Space/Enter
        event.preventDefault(); flip(); break;
      case "1": if (flipped) { event.preventDefault(); mark("learning"); } break;
      case "2": if (flipped) { event.preventDefault(); mark("known"); } break;
    }
  };

  // Horizontal swipe on the card moves between cards; a tap still flips it.
  const onPointerDown = (event: PointerEvent) => { swipe.current = { x: event.clientX, y: event.clientY, moved: false }; };
  const onPointerUp = (event: PointerEvent) => {
    const start = swipe.current;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      start.moved = true;
      go(dx < 0 ? pos + 1 : pos - 1);
    }
  };
  const onCardClick = () => {
    if (swipe.current?.moved) { swipe.current = null; return; }
    swipe.current = null;
    flip();
  };

  const total = order.length;
  const progress = done ? 1 : total ? pos / total : 0;
  const unit = deck.unit === "page" ? "page" : "slide";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fc-overlay" onDragEnter={contain} onDragOver={contain} onDrop={contain} />
        <Dialog.Content
          className="fc-dialog"
          data-lenis-prevent
          aria-describedby="fc-help"
          onKeyDown={onKeyDown}
          onDragEnter={contain}
          onDragOver={contain}
          onDragLeave={contain}
          onDrop={contain}
          onOpenAutoFocus={(event) => { event.preventDefault(); cardRef.current?.focus(); }}
          data-testid="dialog-flashcards"
        >
          <header className="fc-head">
            <PiCardsDuotone className="h-7 w-7 shrink-0 text-terra" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="m-0 font-display text-lg font-black leading-tight text-ink">Flash cards</Dialog.Title>
              <p className="m-0 truncate text-sm text-body" title={deck.name}>
                {deck.name} · {deck.cards.length} card{deck.cards.length === 1 ? "" : "s"}{deck.complete ? "" : " (partial)"}
              </p>
            </div>
            <button type="button" className={`fc-tool ${isShuffled ? "is-on" : ""}`} onClick={toggleShuffle} aria-pressed={isShuffled} title="Shuffle" data-testid="button-flashcards-shuffle">
              <PiShuffleBold className="h-5 w-5" aria-hidden="true" /><span className="fc-tool-label">Shuffle</span>
            </button>
            <button type="button" className="fc-tool" onClick={() => void copy()} title="Copy cards as tab-separated text for Quizlet or Anki" data-testid="button-flashcards-copy">
              {copied ? <PiCheckBold className="h-5 w-5" aria-hidden="true" /> : <PiCopyBold className="h-5 w-5" aria-hidden="true" />}
              <span className="fc-tool-label">{copied ? "Copied" : "Copy"}</span>
            </button>
            <Dialog.Close className="fenn-icon-btn" aria-label="Close flash cards" title="Close" data-testid="button-flashcards-close">
              <PiXBold className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </header>

          <div className="fc-progress" role="progressbar" aria-label="Progress through this round" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done ? total : pos}>
            <div className="fc-progress-bar" style={{ width: `${Math.max(2, progress * 100)}%` }} />
          </div>
          <div className="fc-stats" aria-hidden={done}>
            <span>{round === "review" ? "Review" : "Card"} <strong className="text-ink">{done ? total : pos + 1}</strong> of {total}</span>
            <span className="fc-stat fc-stat-learning"><span className="fc-dot" aria-hidden="true" />Still learning {learning}</span>
            <span className="fc-stat fc-stat-known"><span className="fc-dot" aria-hidden="true" />Got it {known}</span>
          </div>

          {!done && card ? (
            <div className="fc-body">
              <div className="fc-stage">
                <button
                  ref={cardRef}
                  type="button"
                  className={`fc-card ${flipped ? "is-flipped" : ""}`}
                  onClick={onCardClick}
                  onPointerDown={onPointerDown}
                  onPointerUp={onPointerUp}
                  onPointerCancel={() => { swipe.current = null; }}
                  aria-label={flipped ? `Answer: ${card.back}. Press to show the question.` : `Question: ${card.front}. Press to show the answer.`}
                  data-testid="button-flashcard"
                >
                  <span className="fc-inner">
                    <span className="fc-face fc-front" aria-hidden="true">
                      <span className="fc-kicker">Question</span>
                      <span className={`fc-text ${sizeClass(card.front)}`}>{card.front}</span>
                      <span className="fc-hint"><PiArrowsCounterClockwiseBold aria-hidden="true" /> Tap to reveal the answer</span>
                    </span>
                    <span className="fc-face fc-back" aria-hidden="true">
                      <span className="fc-kicker">Answer</span>
                      <span className={`fc-text ${sizeClass(card.back)}`}>{card.back}</span>
                      <span className="fc-ref">{card.from === card.to ? sectionLabel(deck, card.from) : `${unit === "page" ? "Pages" : "Slides"} ${card.from}–${card.to}`}</span>
                    </span>
                  </span>
                </button>
              </div>

              <div className="fc-actions">
                <button type="button" className="fc-nav" onClick={() => go(pos - 1)} disabled={pos === 0} aria-label="Previous card" title="Previous (←)" data-testid="button-flashcards-prev">
                  <PiCaretLeftBold className="h-5 w-5" aria-hidden="true" />
                </button>
                {flipped ? (
                  <div className="fc-grade">
                    <button type="button" className="fc-btn fc-btn-learning" onClick={() => mark("learning")} data-testid="button-flashcards-learning">
                      Still learning <kbd className="fc-kbd">1</kbd>
                    </button>
                    <button type="button" className="fc-btn fc-btn-known" onClick={() => mark("known")} data-testid="button-flashcards-known">
                      <PiCheckBold aria-hidden="true" /> Got it <kbd className="fc-kbd">2</kbd>
                    </button>
                  </div>
                ) : (
                  <button type="button" className="fc-btn fc-btn-flip" onClick={flip} data-testid="button-flashcards-flip">
                    <PiArrowsCounterClockwiseBold aria-hidden="true" /> Show answer <kbd className="fc-kbd">Space</kbd>
                  </button>
                )}
                <button type="button" className="fc-nav" onClick={() => go(pos + 1)} aria-label={pos === total - 1 ? "Finish round" : "Next card"} title="Next (→)" data-testid="button-flashcards-next">
                  <PiCaretRightBold className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {onSource && flipped && <button type="button" className="mx-auto mt-3 block text-sm font-bold text-terra underline underline-offset-2" onClick={() => onSource(card.from, card.to)}>Open source {card.from === card.to ? sectionLabel(deck, card.from) : `${card.from}–${card.to}`}</button>}
            </div>
          ) : (
            <div className="fc-body fc-done" data-testid="flashcards-finished">
              <p className="m-0 font-display text-2xl font-black text-ink">{learning === 0 && known > 0 ? "Great work!" : "Round complete"}</p>
              <p className="m-0 mt-2 max-w-md text-center">
                You marked <strong className="text-ink">{known}</strong> as “Got it” and <strong className="text-ink">{learning}</strong> as “Still learning”
                {known + learning < deck.cards.length ? `, and ${deck.cards.length - known - learning} without a mark` : ""}.
              </p>
              <div className="fc-score" aria-hidden="true">
                <span className="fc-score-known" style={{ flexGrow: known }} />
                <span className="fc-score-learning" style={{ flexGrow: learning }} />
                <span className="fc-score-none" style={{ flexGrow: Math.max(0, deck.cards.length - known - learning) }} />
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {learning > 0 && (
                  <button type="button" className="sx-btn !py-2.5" onClick={() => startRound(allIds.filter((id) => marks[id] === "learning"), "review")} data-testid="button-flashcards-review">
                    Review {learning} still learning
                  </button>
                )}
                <button type="button" className={learning > 0 ? "sx-ghost !py-2.5" : "sx-btn !py-2.5"} onClick={restart} data-testid="button-flashcards-restart">
                  <PiArrowCounterClockwiseBold aria-hidden="true" /> Start over
                </button>
                <Dialog.Close className="sx-ghost !py-2.5">Done</Dialog.Close>
              </div>
            </div>
          )}

          <p id="fc-help" className="fc-help">
            <span className="fc-help-keys">Space flips · ← → move · 1 still learning · 2 got it.</span> Cards are made by a small on-device model: check them against your file.
          </p>
          <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The chat-log tile for a finished deck: a small stack of cards and an open button. */
export function DeckTile({ deck, onOpen }: { deck: Deck; onOpen: () => void }) {
  const first = deck.cards[0];
  return (
    <div className="fc-tile">
      <div className="fc-tile-stack" aria-hidden="true">
        <span /><span />
        <span className="fc-tile-top">{first?.front}</span>
      </div>
      <button type="button" className="sx-btn mt-3 w-full justify-center !py-2.5" onClick={onOpen} data-testid="button-open-flashcards">
        <PiCardsDuotone className="h-5 w-5" aria-hidden="true" /> Study {deck.cards.length} card{deck.cards.length === 1 ? "" : "s"}
      </button>
    </div>
  );
}
