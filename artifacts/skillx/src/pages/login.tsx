import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { PiArrowRightBold, PiCheckCircleDuotone, PiLockKeyDuotone } from "react-icons/pi";
import { Fenn, Logo } from "@/components/brand";
import { useAuth } from "@/components/app/auth";

export default function Login() {
  const { session, loading, signIn, signUp } = useAuth();
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const next = new URLSearchParams(window.location.search).get("next") || "/app";
  useEffect(() => { if (!loading && session) navigate(next, { replace: true }); }, [loading, session, navigate, next]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signin") { await signIn(email.trim(), password); navigate(next); }
      else {
        const result = await signUp(email.trim(), password, name.trim());
        if (result.needsConfirmation) setNotice("Check your email to confirm your account, then come back and sign in.");
        else navigate(next);
      }
    } catch (value) { setError(value instanceof Error ? value.message : "Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <main className="grid min-h-[100svh] bg-[#FFF8EE] lg:grid-cols-[1fr_1.05fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#F7DFC9] via-[#F3C995] to-[#EBA76D] p-12 lg:flex lg:flex-col">
        <Link href="/"><Logo size={46} /></Link>
        <div className="relative z-10 my-auto max-w-xl">
          <p className="font-extrabold uppercase tracking-[0.14em] text-terra">Your learning space</p>
          <h1 className="font-display text-5xl font-black leading-[1.05] text-ink">Turn every subject into a clear path forward.</h1>
          <ul className="mt-8 grid gap-4 text-lg text-ink">
            {["Follow paths with courses in order", "Build projects in focused workspaces", "Keep your files, flash cards and progress together"].map((item) => <li key={item} className="flex items-center gap-3"><PiCheckCircleDuotone className="h-6 w-6 text-terra" />{item}</li>)}
          </ul>
        </div>
        <Fenn pose="sitting" className="absolute bottom-0 right-5 w-52" decorative />
      </section>
      <section className="flex items-center justify-center px-5 py-10 md:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-9 inline-flex lg:hidden"><Logo size={40} /></Link>
          <p className="m-0 font-bold text-terra">Welcome to SkillX</p>
          <h2 className="mt-2 font-display text-4xl font-black text-ink">{mode === "signin" ? "Continue learning" : "Create your account"}</h2>
          <p className="mt-2">{mode === "signin" ? "Sign in to open your paths and workspaces." : "Start organizing everything you want to learn."}</p>
          <div className="mt-7 grid grid-cols-2 rounded-2xl bg-[#F3E2CA] p-1" role="tablist">
            <button className={`rounded-xl px-4 py-3 font-bold ${mode === "signin" ? "bg-white text-ink shadow-sm" : ""}`} onClick={() => { setMode("signin"); setError(""); }} role="tab" aria-selected={mode === "signin"}>Sign in</button>
            <button className={`rounded-xl px-4 py-3 font-bold ${mode === "signup" ? "bg-white text-ink shadow-sm" : ""}`} onClick={() => { setMode("signup"); setError(""); }} role="tab" aria-selected={mode === "signup"}>Create account</button>
          </div>
          <form className="mt-6 grid gap-4" onSubmit={submit}>
            {mode === "signup" && <label className="app-field">Full name<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" /></label>}
            <label className="app-field">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
            <label className="app-field">Password<input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder="At least 8 characters" /></label>
            {error && <div className="rounded-xl bg-[#FBE7DA] px-4 py-3 text-sm font-bold text-[#843B2B]" role="alert">{error}</div>}
            {notice && <div className="rounded-xl bg-[#E7F0DF] px-4 py-3 text-sm font-bold text-[#46623C]" role="status">{notice}</div>}
            <button className="sx-btn mt-1 w-full justify-center" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}<PiArrowRightBold /></button>
          </form>
          <p className="mt-6 flex items-start gap-2 text-sm text-body/75"><PiLockKeyDuotone className="mt-0.5 h-5 w-5 shrink-0" />Your account data is protected by Supabase authentication and private access policies.</p>
        </div>
      </section>
    </main>
  );
}
