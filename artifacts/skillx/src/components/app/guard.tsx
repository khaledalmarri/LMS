import { useEffect, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Fenn } from "@/components/brand";
import { useAuth } from "./auth";

export function AppGuard({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const [, navigate] = useLocation();
  useEffect(() => { if (!loading && !session) navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`, { replace: true }); }, [loading, session, navigate]);
  if (loading || !session) return (
    <main className="grid min-h-[100svh] place-items-center bg-[#FFF8EE] px-5">
      <div className="text-center"><Fenn pose="thinking" className="mx-auto w-28" eager /><p className="mt-4 font-bold text-ink" role="status">Opening your learning space…</p></div>
    </main>
  );
  return children;
}
