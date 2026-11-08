import { useGetChannels } from "@workspace/api-client-react";
import { useState } from "react";

export function Channels({ adminKey }: { adminKey: string }) {
  const q = useGetChannels({ request: { headers: { "X-Admin-Key": adminKey } },
    query: { queryKey: ["channels", adminKey], refetchInterval: 30000, retry: false } });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/admin/channels/export", { headers: { "X-Admin-Key": adminKey } });
      if (!r.ok) throw new Error();
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = url; a.download = "skillx-channels.csv"; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError("Could not download channels. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="sx-card mb-6 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-black">Channels</h2>
      <div className="flex flex-wrap gap-2">
        <button className="sx-ghost" onClick={() => q.refetch()}>Refresh channels</button>
        <button className="sx-btn" disabled={busy || !q.data} onClick={download}>Download channels CSV</button>
      </div>
    </div>
    <p className="mt-3 text-sm">First-visit channel. Unique visitors are counted per browser, not across devices. Sign-ups before tracking began are excluded.</p>
    {q.isLoading && <p role="status">Loading channels…</p>}
    {(q.isError || error) && <p role="alert">{error || "Could not load channels. Try Refresh channels."}</p>}
    {q.data && <div className="mt-4 overflow-x-auto"><table className="w-full text-left">
      <thead><tr>{["Channel", "Unique visitors", "Sign-ups", "Sign-up rate"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
      <tbody>{q.data.map(r => <tr key={r.source} className="border-t border-sand"><td className="p-3">{r.source}</td><td className="p-3">{r.visitors}</td><td className="p-3">{r.signups}</td><td className="p-3">{r.rate.toFixed(2)}%</td></tr>)}</tbody>
    </table></div>}
  </section>;
}
