import { studyWorkspaceFile } from "@/lib/assistant/workspace-study";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { PiArrowLeftBold, PiFilePdfDuotone, PiFolderDuotone, PiFoldersDuotone, PiPaperclipBold, PiPlusBold, PiSparkleDuotone, PiTrashBold, PiXBold } from "react-icons/pi";
import { AppShell } from "@/components/app/shell";
import { FileStudy } from "@/components/app/file-study";
import { useAuth } from "@/components/app/auth";
import { ErrorState, LoadingState } from "@/components/app/states";
import { appData, type DocumentRow, type Folder, type Workspace as WorkspaceType } from "@/lib/app-data";
import { STUDY_CHANGED, studyProgress, type SavedStudy } from "@/lib/assistant/study-progress";

export default function Workspace({ params }: { params: { id: string } }) {
  const { session } = useAuth(); const input = useRef<HTMLInputElement>(null); const [space, setSpace] = useState<WorkspaceType>(); const [folders, setFolders] = useState<Folder[]>([]); const [docs, setDocs] = useState<DocumentRow[]>([]); const [selected, setSelected] = useState<string | null>(null); const [folderOpen, setFolderOpen] = useState(false); const [uploading, setUploading] = useState(false); const [error, setError] = useState("");
  const [studying, setStudying] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<string | null>(null);
  const studyRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (activeDoc) requestAnimationFrame(() => studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }, [activeDoc]);
  const [saved, setSaved] = useState<Record<string, SavedStudy>>({});
  useEffect(() => {
    if (!session?.user.id) return;
    let mounted = true;
    const refresh = () => { void studyProgress.list(session.user.id).then((rows) => { if (mounted) setSaved(Object.fromEntries(rows.map((row) => [row.documentId, row]))); }).catch(() => { /* Private browsing may block storage. */ }); };
    refresh(); window.addEventListener(STUDY_CHANGED, refresh);
    return () => { mounted = false; window.removeEventListener(STUDY_CHANGED, refresh); };
  }, [session?.user.id]);
  const remove = async (doc: DocumentRow) => {
    if (!window.confirm(`Permanently delete this copy of “${doc.name}” (${formatBytes(doc.size_bytes)}, uploaded ${formatUploadTime(doc.created_at)})? This cannot be undone.`)) return;
    setDeleting(doc.id); setError("");
    try {
      await appData.deleteDocument(doc);
      if (session) await studyProgress.remove(session.user.id, doc.id).catch(() => setError("File deleted, but this browser could not remove its saved study data. Clear SkillX site data in your browser to remove it."));
      setDocs((old) => old.filter((item) => item.id !== doc.id));
      if (activeDoc === doc.id) setActiveDoc(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete this file."); }
    finally { setDeleting(null); }
  };
  const study = async (doc: DocumentRow, intent: "summary" | "cards") => {
    setStudying(doc.id); setError("");
    try { studyWorkspaceFile(await appData.download(doc), intent, { userId: session!.user.id, workspaceId: params.id, documentId: doc.id }); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not open this file."); }
    finally { setStudying(null); }
  };
  const load = () => Promise.all([appData.workspace(params.id), appData.folders(params.id), appData.documents(params.id)]).then(([w, f, d]) => { if (!w) throw new Error("Workspace not found."); setSpace(w); setFolders(f); setDocs(d); }).catch((e) => setError(e instanceof Error ? e.message : "Workspace could not load."));
  useEffect(() => { void load(); }, [params.id]);
  const upload = async (file?: File) => { if (!file || !session) return; if (!/\.(pdf|pptx|docx|txt|md)$/i.test(file.name)) { setError("Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file. Save older .doc or .ppt files in the newer format first."); return; } if (!file.size || file.size > 52428800) { setError("Choose a non-empty file up to 50 MB."); return; } const possibleDuplicate = docs.find((doc) => doc.name === file.name && doc.size_bytes === file.size && doc.folder_id === selected);
    if (possibleDuplicate && !window.confirm(`A file named “${file.name}” with the same size is already in this folder (uploaded ${formatUploadTime(possibleDuplicate.created_at)}). Upload another copy anyway?`)) {
      if (input.current) input.current.value = "";
      return;
    }
    setUploading(true); setError(""); try { const row = await appData.upload(session.user, params.id, selected, file); setDocs((old) => [row, ...old]); setActiveDoc(row.id); } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); } finally { setUploading(false); if (input.current) input.current.value = ""; } };
  return <AppShell title={space?.title || "Workspace"} action={<button className="sx-btn !min-h-11 !px-4 !py-2" disabled={uploading} onClick={() => input.current?.click()}><PiPaperclipBold />{uploading ? "Uploading…" : "Add file"}</button>}>
    <input ref={input} type="file" hidden accept=".pdf,.docx,.pptx,.txt,.md" onChange={(e) => void upload(e.target.files?.[0])} />
    <Link href="/app/workspaces" className="mb-5 inline-flex items-center gap-2 font-bold text-terra"><PiArrowLeftBold /> All workspaces</Link>
    <p className="mb-5 text-sm text-ink">Your files are stored privately in your cloud workspace. Fenn studies them on your device. Summaries, flashcards and review progress are saved in this browser on this device.</p>
    {error && !space ? <ErrorState message={error} retry={() => void load()} /> : !space ? <LoadingState label="Opening workspace…" /> : <>
      <section className="app-workspace-head"><span><PiFoldersDuotone /></span><div><p className="app-eyebrow">Workspace</p><h2>{space.title}</h2><p>{space.description || "Organize this topic into folders and learning files."}</p></div><Link href={`/app/workspaces/${params.id}?ask=fenn`} className="sx-ghost ml-auto"><PiSparkleDuotone /> Ask Fenn</Link></section>
      {error && <p className="app-error mt-5" role="alert">{error}</p>}
      <div className="mt-7 grid gap-7 xl:grid-cols-[300px_1fr]">
        <aside className="app-panel self-start"><div className="flex items-center justify-between"><h2 className="!text-xl">Folders</h2><button className="app-icon-button" onClick={() => setFolderOpen(true)} aria-label="New folder"><PiPlusBold /></button></div><button onClick={() => setSelected(null)} className={`app-folder-row ${selected === null ? "is-active" : ""}`}><PiFoldersDuotone /> All files <span>{docs.length}</span></button>{folders.map((folder) => <button key={folder.id} onClick={() => setSelected(folder.id)} className={`app-folder-row ${selected === folder.id ? "is-active" : ""}`}><PiFolderDuotone /> <span className="truncate">{folder.name}</span><span>{docs.filter((d) => d.folder_id === folder.id).length}</span></button>)}</aside>
        <div><section className="app-panel"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="app-eyebrow">Files</p><h2>{selected ? folders.find((f) => f.id === selected)?.name : "All workspace files"}</h2></div><button className="sx-ghost" onClick={() => input.current?.click()}><PiPaperclipBold /> Upload</button></div><div className="mt-5 grid gap-3">{docs.filter((d) => !selected || d.folder_id === selected).map((doc) => <div key={doc.id} className={`app-file-row flex-wrap ${activeDoc === doc.id ? "!border-terra !bg-white" : ""}`}><span><PiFilePdfDuotone /></span><div className="min-w-0 flex-1"><strong className="block truncate text-ink">{doc.name}</strong><small>{formatBytes(doc.size_bytes)} · {formatUploadTime(doc.created_at)}{saved[doc.id]?.deck ? ` · ${saved[doc.id].deck!.cards.length} cards saved` : ""}</small></div><div className="ml-auto flex flex-wrap gap-2"><button type="button" className="sx-btn !min-h-10 !px-4 !py-2" onClick={() => { setActiveDoc(doc.id); if (activeDoc === doc.id) studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }} aria-label={`Study ${doc.name}`}>Study</button><button type="button" className="sx-ghost !min-h-10 !px-3 !py-2" disabled={!!studying || !!deleting} onClick={() => void remove(doc)} aria-label={`Delete ${doc.name}`}><PiTrashBold aria-hidden="true" /> {deleting === doc.id ? "Deleting…" : "Delete"}</button></div></div>)}{!docs.filter((d) => !selected || d.folder_id === selected).length && <div className="rounded-2xl border-2 border-dashed border-[#DFC5A5] p-10 text-center"><PiPaperclipBold className="mx-auto h-8 w-8 text-terra" /><h3 className="mt-3 text-xl font-black text-ink">Add learning material</h3><p>Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file, then choose Study.</p><button className="sx-btn mt-3" onClick={() => input.current?.click()}>Choose a file</button></div>}</div></section><div ref={studyRef} className="scroll-mt-28">{activeDoc && docs.find((doc) => doc.id === activeDoc) && session && <FileStudy key={activeDoc} doc={docs.find((doc) => doc.id === activeDoc)!} saved={saved[activeDoc]} userId={session.user.id} onGenerate={(intent) => void study(docs.find((doc) => doc.id === activeDoc)!, intent)} />}</div>{studying && <p className="mt-3 text-sm" role="status">Opening file in Fenn…</p>}</div>
      </div>
      {folderOpen && <FolderModal workspaceId={params.id} close={() => setFolderOpen(false)} saved={(folder) => { setFolders((old) => [...old, folder]); setSelected(folder.id); setFolderOpen(false); }} />}
    </>}
  </AppShell>;
}
const formatUploadTime = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const formatBytes = (n: number) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
function FolderModal({ workspaceId, close, saved }: { workspaceId: string; close: () => void; saved: (folder: Folder) => void }) { const [name, setName] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const submit = (e: FormEvent) => { e.preventDefault(); setBusy(true); appData.createFolder(workspaceId, name.trim()).then(saved).catch((v) => setError(v instanceof Error ? v.message : "Could not create folder.")).finally(() => setBusy(false)); }; return <div className="app-modal"><button className="absolute inset-0 bg-ink/30" onClick={close} aria-label="Close" /><form onSubmit={submit} className="app-modal-card !max-w-md"><button type="button" className="app-close" onClick={close}><PiXBold /></button><p className="app-eyebrow">New folder</p><h2>Organize a topic</h2><label className="app-field">Folder name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neural Networks" autoFocus /></label>{error && <p className="app-error">{error}</p>}<button className="sx-btn w-full justify-center" disabled={busy}>{busy ? "Creating…" : "Create folder"}</button></form></div>; }
