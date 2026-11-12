import { PiWarningDuotone } from "react-icons/pi";
import { Fenn } from "@/components/brand";

export function LoadingState({ label = "Loading…" }: { label?: string }) { return <div className="app-state"><span className="fenn-dots" aria-hidden="true"><span /><span /><span /></span><p role="status">{label}</p></div>; }
export function ErrorState({ message, retry }: { message: string; retry?: () => void }) { return <div className="app-state text-center"><PiWarningDuotone className="mx-auto h-8 w-8 text-terra" /><p>{message}</p>{retry && <button className="sx-ghost" onClick={retry}>Try again</button>}</div>; }
export function EmptyState({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) { return <div className="app-empty"><Fenn pose="curious" className="mx-auto w-28" /><h2>{title}</h2><p>{body}</p>{children}</div>; }
