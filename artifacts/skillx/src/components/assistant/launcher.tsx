import { WORKSPACE_STUDY_EVENT, type WorkspaceStudyRequest } from "@/lib/assistant/workspace-study";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { PiChatCircleDotsFill } from "react-icons/pi";
import { asset } from "@/components/brand";
import { ErrorBoundary, type ErrorFallbackProps } from "@/components/error-boundary";

/**
 * The only part of the assistant in the startup bundle: a small button. The
 * panel code loads on hover/focus or first click; the model itself downloads
 * only when the visitor presses Start inside the panel.
 */
const loadPanel = () => import("./panel");

export function AssistantLauncher() {
  const [location] = useLocation();
  const search = useSearch();
  const [studyRequest, setStudyRequest] = useState<WorkspaceStudyRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const receive = (event: Event) => {
      setStudyRequest((event as CustomEvent<WorkspaceStudyRequest>).detail);
      setMounted(true);
      setOpen(true);
    };
    window.addEventListener(WORKSPACE_STUDY_EVENT, receive);
    return () => window.removeEventListener(WORKSPACE_STUDY_EVENT, receive);
  }, []);
  // A new lazy() per attempt, so "Try again" can refetch a chunk that failed to load.
  const AssistantPanel = useMemo(() => lazy(loadPanel), [attempt]);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);

  useEffect(() => {
    if (location.startsWith("/admin") || location.startsWith("/login")) return;
    const params = new URLSearchParams(search);
    if (params.get("ask") !== "fenn") return;
    setMounted(true);
    setOpen(true);
    params.delete("ask");
    const query = params.toString();
    window.history.replaceState(window.history.state, "", `${location}${query ? `?${query}` : ""}${window.location.hash}`);
  }, [location, search]);

  if (location.startsWith("/admin") || location.startsWith("/login")) return null;

  const LoadFailed = ({ resetError }: ErrorFallbackProps) => (
    open ? (
      <div className="fenn-panel-failed" role="alert" data-testid="assistant-load-error">
        <p className="m-0 font-display font-extrabold text-ink">Ask Fenn could not load.</p>
        <p className="m-0 mt-1">Check your connection and try again.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" className="sx-btn !py-2" onClick={() => { setAttempt((n) => n + 1); resetError(); }}>Try again</button>
          <button type="button" className="sx-ghost !py-2" onClick={close}>Close</button>
        </div>
      </div>
    ) : null
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="fenn-launcher"
        hidden={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="fenn-assistant"
        onPointerEnter={() => void loadPanel().catch(() => undefined)}
        onFocus={() => void loadPanel().catch(() => undefined)}
        onClick={() => { setMounted(true); setOpen(true); }}
        data-testid="button-open-assistant"
      >
        <span className="fenn-launcher-avatar">
          <img src={asset("favicon.png")} alt="" width={40} height={40} className="fenn-launcher-face" draggable={false} />
          <span className="fenn-launcher-badge" aria-hidden="true"><PiChatCircleDotsFill /></span>
        </span>
        <span className="fenn-launcher-label">Ask Fenn</span>
        <span className="sr-only">: summarize a PDF or slides, make flash cards, or ask about SkillX</span>
      </button>
      {mounted && (
        <ErrorBoundary FallbackComponent={LoadFailed} resetKey={attempt}>
          <Suspense fallback={null}>
            <AssistantPanel open={open} onClose={close} studyRequest={studyRequest} />
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  );
}
