/** One navigation owner: keep the heading below the live header while layout settles. */
export function installJoinAnchor() {
  let active = false;
  let pending = false;
  let frame = 0;
  let deadline = 0;
  let stableFrames = 0;
  let previous = -1;
  const cancel = () => { active = false; pending = false; cancelAnimationFrame(frame); };
  const align = () => {
    if (!active) return;
    const heading = document.querySelector<HTMLElement>("[data-join-heading]");
    const header = document.querySelector<HTMLElement>("[data-topbar]");
    if (heading) {
      const top = window.scrollY + heading.getBoundingClientRect().top -
        (header?.getBoundingClientRect().height ?? 72) - 12;
      window.dispatchEvent(new CustomEvent("skillx:scroll-immediate", { detail: top }));
      window.scrollTo({ top, behavior: "instant" });
      stableFrames = Math.abs(top - previous) < 1 ? stableFrames + 1 : 0;
      previous = top;
    }
    // Bounded correction, never fight a visitor who starts scrolling or typing.
    if (performance.now() < deadline || stableFrames < 5) frame = requestAnimationFrame(align);
    else active = false;
  };
  const start = () => {
    cancel();
    active = true;
    pending = true;
    stableFrames = 0;
    deadline = performance.now() + 1800;
    window.dispatchEvent(new Event("skillx:join-request"));
    frame = requestAnimationFrame(align);
  };
  const click = (event: MouseEvent) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element) || !event.target.closest('a[href="#join"]')) return;
    event.preventDefault();
    // Stop Lenis's separate anchor handler; normal button handlers already ran.
    event.stopPropagation();
    history.pushState(null, "", "#join");
    start();
  };
  const hash = () => { if (location.hash === "#join") start(); else cancel(); };
  const loaded = () => { if (pending) start(); };
  document.addEventListener("click", click);
  window.addEventListener("hashchange", hash);
  window.addEventListener("skillx:join-loaded", loaded);
  window.addEventListener("skillx:layout-refreshed", loaded);
  window.addEventListener("load", loaded);
  document.fonts.ready.then(loaded);
  window.addEventListener("wheel", cancel, { passive: true });
  window.addEventListener("touchstart", cancel, { passive: true });
  window.addEventListener("keydown", cancel);
  hash();
  return () => {
    cancel();
    document.removeEventListener("click", click);
    window.removeEventListener("hashchange", hash);
    window.removeEventListener("skillx:join-loaded", loaded);
    window.removeEventListener("skillx:layout-refreshed", loaded);
    window.removeEventListener("load", loaded);
    window.removeEventListener("wheel", cancel);
    window.removeEventListener("touchstart", cancel);
    window.removeEventListener("keydown", cancel);
  };
}
