import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { currentSession, signIn as supabaseSignIn, signOut as supabaseSignOut, signUp as supabaseSignUp, type SkillXSession } from "@/lib/supabase";

type AuthValue = {
  session: SkillXSession | null;
  loading: boolean;
  signIn: typeof supabaseSignIn;
  signUp: typeof supabaseSignUp;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SkillXSession | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(() => currentSession().then(setSession).finally(() => setLoading(false)), []);

  useEffect(() => {
    void refresh();
    window.addEventListener("skillx-auth", refresh);
    return () => window.removeEventListener("skillx-auth", refresh);
  }, [refresh]);

  const value = useMemo<AuthValue>(() => ({
    session,
    loading,
    signIn: async (email, password) => { const next = await supabaseSignIn(email, password); setSession(next); return next; },
    signUp: async (email, password, fullName) => { const result = await supabaseSignUp(email, password, fullName); setSession(result.session); return result; },
    signOut: async () => { await supabaseSignOut(); setSession(null); },
  }), [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
