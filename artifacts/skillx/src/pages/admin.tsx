import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetWaitlist, getGetWaitlistQueryKey, useDeleteWaitlistEntry } from "@workspace/api-client-react";
import { PiKeyDuotone, PiDownloadSimpleBold, PiArrowClockwiseBold, PiSignOutBold, PiUsersThreeDuotone } from "react-icons/pi";
import { Logo, Fenn } from "@/components/brand";

function Bars({ title, rows, total }: { title: string; rows: { label: string; count: number }[]; total: number }) {
  return (
    <div className="sx-card p-6">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm">No data yet.</p> : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.label || "none"} data-testid={`row-count-${title}-${r.label}`}>
              <div className="flex justify-between text-[15px]"><span className="font-semibold text-ink">{r.label || "Not given"}</span><span className="tabular-nums">{r.count}</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-cream"><div className="h-full rounded-full bg-sand" style={{ width: `${total ? Math.max(3, (r.count / total) * 100) : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Gate({ onKey, error }: { onKey: (k: string) => void; error?: string }) {
  const [v, setV] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); if (v.trim()) onKey(v.trim()); };
  return (
    <div className="grid min-h-[100dvh] place-items-center px-5">
      <form onSubmit={submit} className="sx-card w-full max-w-md p-8 text-center" data-testid="form-admin-key">
        <Logo className="mx-auto h-9 w-auto" />
        <Fenn pose="map" className="mx-auto mt-4 w-28" />
        <h1 className="mt-2 text-2xl font-black">Waitlist admin</h1>
        <p className="mt-1 text-[16px]">Access denied. Enter the admin password to continue.</p>
        <label htmlFor="key" className="sr-only">Admin password</label>
        <div className="relative mt-5">
          <PiKeyDuotone className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-terra" />
          <input id="key" type="password" autoComplete="current-password" className="sx-input pl-10" value={v} onChange={(e) => setV(e.target.value)} data-testid="input-admin-key" />
        </div>
        {error && <p role="alert" className="mt-3 font-semibold text-terra-dark" data-testid="error-admin">{error}</p>}
        <button className="sx-btn mt-5 w-full justify-center" data-testid="button-admin-unlock">Open dashboard</button>
      </form>
    </div>
  );
}

import { Channels } from "@/components/channels";

export default function Admin() {
  const cache = useQueryClient();
  const [key, setKey] = useState("");
  const [gateError, setGateError] = useState<string>();
  const [downloading, setDownloading] = useState(false);
  const [dlError, setDlError] = useState<string>();
  const [search, setSearch] = useState("");
  const remove = useDeleteWaitlistEntry({ request: { headers: { "X-Admin-Key": key } } });

  useEffect(() => {
    document.title = "SkillX | Private waitlist admin";
    document.querySelector('meta[name="robots"]')?.setAttribute("content", "noindex, nofollow");
    const url = new URL(window.location.href);
    const k = url.searchParams.get("key");
    if (k) {
      setKey(k);
      url.searchParams.delete("key");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, []);

  const q = useGetWaitlist({
    request: { headers: { "X-Admin-Key": key } },
    query: { enabled: !!key, queryKey: [...getGetWaitlistQueryKey(), key], retry: false },
  });

  useEffect(() => {
    if (q.error) {
      const st = (q.error as unknown as { status?: number }).status;
      if (st === 401 || st === 403) { setKey(""); setGateError("Access denied. Check your password."); }
    }
  }, [q.error]);

  const download = async () => {
    setDownloading(true); setDlError(undefined);
    try {
      const res = await fetch("/api/admin/export", { headers: { "X-Admin-Key": key }, credentials: "include" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `skillx-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      setDlError("Could not download the CSV. Please try again.");
    } finally { setDownloading(false); }
  };

  if (!key) return <Gate onKey={(k) => { setGateError(undefined); setKey(k); }} error={gateError} />;

  const d = q.data;
  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-dashed border-sand/60 bg-cream/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3"><Logo className="h-8 w-auto" /><span className="rounded-full bg-peach px-3 py-1 font-display text-sm font-bold text-terra-dark">Admin</span></div>
          <div className="flex flex-wrap gap-2">
            <button className="sx-ghost !py-2" onClick={() => q.refetch()} data-testid="button-admin-refresh"><PiArrowClockwiseBold /> Refresh</button>
            <button className="sx-btn !py-2" onClick={download} disabled={downloading || !d} data-testid="button-download-csv"><PiDownloadSimpleBold /> {downloading ? "Preparing..." : "Download CSV"}</button>
            <button className="sx-ghost !py-2" onClick={() => { setKey(""); cache.removeQueries({ queryKey: getGetWaitlistQueryKey() }); }} data-testid="button-admin-lock"><PiSignOutBold /> Lock</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        {d && <Channels adminKey={key} />}
        {dlError && <p role="alert" className="mb-4 rounded-2xl bg-peach px-4 py-3 font-semibold text-terra-dark">{dlError}</p>}
        {q.isLoading && (
          <div className="grid gap-5 md:grid-cols-3" aria-label="Loading">
            {[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-peach" />)}
            <div className="h-72 animate-pulse rounded-2xl bg-peach md:col-span-3" />
          </div>
        )}
        {q.isError && !q.isLoading && (
          <div className="sx-card p-8 text-center">
            <p className="font-semibold text-ink">Could not load the waitlist.</p>
            <button className="sx-btn mt-4" onClick={() => q.refetch()} data-testid="button-admin-retry">Try again</button>
          </div>
        )}
        {d && (
          <>
            <div className="grid gap-5 md:grid-cols-3">
              <div className="sx-card flex flex-col justify-between p-6">
                <PiUsersThreeDuotone className="h-10 w-10 text-terra" />
                <div><p className="font-display text-6xl font-black text-ink" data-testid="text-total">{d.total}</p><p>total sign-ups</p></div>
                <p className="mt-3 font-semibold">{d.today} today (Dubai time)</p>
              </div>
              <Bars title="By career goal" rows={d.byGoal} total={d.total} />
              <Bars title="By study hours" rows={d.byHours} total={d.total} />
              <Bars title="By feature" rows={d.byFeature} total={d.total} />
              <Bars title="By pilot interest" rows={d.byPilot} total={d.total} />
              <Bars title="By device" rows={d.byDevice} total={d.total} />
              <Bars title="By source" rows={d.bySource} total={d.total} />
            </div>
            <div className="sx-card mt-6 overflow-hidden">
              <h2 className="px-6 pt-6 text-lg font-extrabold">All entries</h2>
              <div className="px-6 pt-4"><label htmlFor="search" className="sx-label">Search entries</label><input id="search" type="search" className="sx-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, email, goal, source…" /></div>
              {remove.isError && <p role="alert" className="p-4 text-terra-dark">Could not delete this entry. Please try again.</p>}
              <div className="space-y-3 p-4 md:hidden">
                {d.entries.filter(e => Object.values(e).join(" ").toLowerCase().includes(search.toLowerCase())).map(e => (
                  <details key={e.id} className="rounded-xl border border-sand/60 p-4">
                    <summary className="cursor-pointer break-words font-bold text-ink">{e.fullName}<span className="block break-all text-base font-normal">{e.email}</span></summary>
                    <dl className="mt-4 space-y-2 break-words">
                      {Object.entries({ "Date (Dubai)": new Date(e.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dubai" }),
                        Goal: e.careerGoal === "Other" ? e.otherGoal : e.careerGoal,
                        Phone: e.phone, Situation: e.situation, Hours: e.studyHours, Feature: e.preferredFeature,
                        Pilot: e.pilot, Country: e.country, Note: e.note, Device: e.userAgent, Source: e.source || "Direct",
                      }).map(([label, value]) => <div key={label}><dt className="font-bold">{label}</dt><dd>{value || "Not provided"}</dd></div>)}
                    </dl>
                    <button className="sx-ghost mt-3" disabled={remove.isPending} onClick={() => {
                      if (window.confirm(`Permanently delete the sign-up for ${e.fullName}?`)) remove.mutate({ id: e.id }, { onSuccess: () => q.refetch() });
                    }}>Delete entry</button>
                  </details>
                ))}
              </div>
              {d.entries.length === 0 ? (
                <div className="p-10 text-center"><Fenn pose="sleep" className="mx-auto w-32" /><p className="mt-3">No sign-ups yet. Share the link and Fenn will wake up.</p></div>
              ) : (
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[1100px] text-left text-[14px]">
                    <thead className="bg-cream font-display text-ink">
                      <tr>{["Date (Dubai)", "Name", "Email", "Goal", "Situation", "Hours", "Feature", "Pilot", "Country", "Note", "Phone", "Device", "Source", "Action"].map((h) => <th key={h} className="px-4 py-3 font-extrabold">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {d.entries.filter(e => Object.values(e).join(" ").toLowerCase().includes(search.toLowerCase())).map((e) => (
                        <tr key={e.id} className="border-t border-[#F3E2CB] align-top hover:bg-cream/60" data-testid={`row-entry-${e.id}`}>
                          <td className="whitespace-nowrap px-4 py-3">{new Date(e.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dubai" })}</td>
                          <td className="px-4 py-3 font-semibold text-ink">{e.fullName}</td>
                          <td className="px-4 py-3">{e.email}</td>
                          <td className="px-4 py-3">{e.careerGoal === "Other" && e.otherGoal ? `Other: ${e.otherGoal}` : e.careerGoal}</td>
                          <td className="px-4 py-3">{e.situation}</td>
                          <td className="px-4 py-3">{e.studyHours}</td>
                          <td className="px-4 py-3">{e.preferredFeature}</td>
                          <td className="px-4 py-3">{e.pilot}</td>
                          <td className="px-4 py-3">{e.country}</td>
                          <td className="max-w-[280px] px-4 py-3">{e.note}</td>
                          <td className="px-4 py-3">{e.phone}</td>
                          <td className="px-4 py-3">{e.userAgent}</td>
                          <td className="px-4 py-3">{e.source || "Direct"}</td>
                          <td className="px-4 py-3"><button className="sx-ghost min-h-11" disabled={remove.isPending} onClick={() => {
                            if (window.confirm(`Permanently delete the sign-up for ${e.fullName}?`)) remove.mutate({ id: e.id }, { onSuccess: () => q.refetch() });
                          }}>Delete</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
