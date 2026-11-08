import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { installJoinAnchor } from "@/lib/join-anchor";

const WaitlistForm = lazy(() => import("./waitlist-form").then(m => ({ default: m.WaitlistForm })));

function RestoreJoinAnchor() {
  useEffect(() => {
    window.dispatchEvent(new Event("skillx:join-loaded"));
  }, []);
  return null;
}

class FormLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <div className="sx-card p-6" role="alert">
        <p>The registration form couldn't load. Please reload to try again.</p>
        <button className="sx-btn mt-4" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
    return this.props.children;
  }
}

/** Fetch separately from the main bundle, but never gate the form on scrolling.
 * Once mounted it stays mounted, so scrolling never discards entered details. */
export function DeferredWaitlist({ onFirstFocus }: { onFirstFocus: () => void }) {
  // Start fetching the split chunk on mount. The primary conversion form must
  // not depend on an observer or a competing anchor-click handler to appear.
  useEffect(() => installJoinAnchor(), []);
  const loading = <div className="sx-card p-6" role="status">Loading registration form…</div>;
  return <div className="min-h-[540px]">
    <FormLoadBoundary>
      <Suspense fallback={loading}><WaitlistForm onFirstFocus={onFirstFocus} /><RestoreJoinAnchor /></Suspense>
    </FormLoadBoundary>
  </div>;
}
