import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { PiBooksDuotone, PiCardsDuotone, PiFoldersDuotone, PiGearDuotone, PiHouseDuotone, PiListBold, PiPlusBold, PiSignOutBold, PiXBold } from "react-icons/pi";
import { Logo } from "@/components/brand";
import { useAuth } from "./auth";

const links = [
  { href: "/app", label: "Home", icon: PiHouseDuotone },
  { href: "/app/paths", label: "Paths", icon: PiBooksDuotone },
  { href: "/app/workspaces", label: "Workspaces", icon: PiFoldersDuotone },
  { href: "/app/review", label: "Review today", icon: PiCardsDuotone },
  { href: "/app/settings", label: "Settings", icon: PiGearDuotone },
];

export function AppShell({ children, title, action }: { children: ReactNode; title: string; action?: ReactNode }) {
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const { session, signOut } = useAuth();
  const display = session?.user.user_metadata?.full_name || session?.user.email.split("@")[0] || "Learner";
  const nav = (
    <>
      <Link href="/" className="block px-1"><Logo size={42} /></Link>
      <nav className="mt-9 grid gap-2" aria-label="Application">
        {links.map(({ href, label, icon: Icon }) => {
          const active = href === "/app" ? location === href : location.startsWith(href);
          return <Link key={href} href={href} onClick={() => setOpen(false)} className={`app-nav-link ${active ? "is-active" : ""}`}><Icon aria-hidden="true" />{label}</Link>;
        })}
      </nav>
      <div className="mt-auto rounded-2xl bg-white/70 p-4">
        <p className="m-0 truncate font-bold text-ink">{display}</p>
        <p className="m-0 truncate text-sm text-body/75">{session?.user.email}</p>
        <button className="mt-3 flex min-h-10 items-center gap-2 text-sm font-bold text-terra" onClick={() => void signOut().then(() => navigate("/"))}><PiSignOutBold /> Sign out</button>
      </div>
    </>
  );
  return (
    <div className="min-h-[100svh] bg-[#FFF8EE] text-body">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#E9D3B5] bg-[#F7E8D3] p-6 lg:flex">{nav}</aside>
      {open && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Close menu" className="absolute inset-0 bg-ink/25" onClick={() => setOpen(false)} /><aside className="relative flex h-full w-[min(82vw,290px)] flex-col bg-[#F7E8D3] p-6 shadow-2xl"><button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white" onClick={() => setOpen(false)} aria-label="Close menu"><PiXBold /></button>{nav}</aside></div>}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-20 items-center gap-4 border-b border-[#E9D3B5] bg-[#FFF8EE]/95 px-5 backdrop-blur md:px-8">
          <button className="grid h-11 w-11 place-items-center rounded-xl border border-[#E5C9A7] bg-white lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><PiListBold /></button>
          <div><p className="m-0 text-xs font-extrabold uppercase tracking-[0.14em] text-terra">My SkillX</p><h1 className="m-0 font-display text-2xl font-black text-ink md:text-3xl">{title}</h1></div>
          <div className="ml-auto">{action}</div>
        </header>
        <main className="mx-auto w-full max-w-[1320px] p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="sx-btn !min-h-11 !px-4 !py-2"><PiPlusBold aria-hidden="true" />{children}</Link>;
}
