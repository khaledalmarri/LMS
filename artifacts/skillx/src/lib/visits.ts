const storageKey = "skillx-visitor";
let identity: { visitorId: string; source: string } | undefined;
let visit: Promise<void> | undefined;
const eventId = crypto.randomUUID();

export function visitor() {
  if (identity) return identity;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && /^[0-9a-f-]{36}$/.test(saved.visitorId) && /^[a-z0-9_-]{1,100}$/.test(saved.source)) identity = saved;
  } catch { /* Storage may be disabled; retain a tab-local anonymous identity. */ }
  if (!identity) {
    const source = new URLSearchParams(location.search).get("utm_source")?.trim().toLowerCase();
    identity = { visitorId: crypto.randomUUID(), source: source && /^[a-z0-9_-]{1,100}$/.test(source) ? source : "direct" };
    try { localStorage.setItem(storageKey, JSON.stringify(identity)); } catch { /* tab-local fallback */ }
  }
  return identity!;
}

export function recordLandingVisit() {
  if (location.pathname.replace(/\/$/, "") !== import.meta.env.BASE_URL.replace(/\/$/, "")) return Promise.resolve();
  if (!visit) visit = fetch("/api/visits", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ id: eventId, ...visitor(), device: /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent) ? "mobile" : "desktop" }),
  }).then(r => { if (!r.ok) throw new Error("Could not record visit"); }).catch(error => { visit = undefined; throw error; });
  return visit;
}
