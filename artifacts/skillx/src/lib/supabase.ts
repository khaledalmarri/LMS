export type SkillXUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string };
};

export type SkillXSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: SkillXUser;
};

type PublicConfig = { supabaseUrl: string; supabasePublishableKey: string };

const SESSION_KEY = "skillx.auth.session";
let configPromise: Promise<PublicConfig> | null = null;

export class SupabaseError extends Error {
  constructor(message: string, readonly status = 500) { super(message); }
}

function errorMessage(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const parts = value.map(errorMessage).filter((part): part is string => Boolean(part));
    return parts.length ? parts.join(" ") : null;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["message", "msg", "error_description", "error", "reason", "hint"]) {
      const found = errorMessage(record[key]);
      if (found) return found;
    }
  }
  return null;
}

async function config(): Promise<PublicConfig> {
  configPromise ??= fetch("/api/public-config", { headers: { Accept: "application/json" } }).then(async (response) => {
    const body = await response.json().catch(() => ({})) as Partial<PublicConfig> & { error?: string };
    if (!response.ok || !body.supabaseUrl || !body.supabasePublishableKey) {
      throw new SupabaseError(errorMessage(body.error) || "Sign-in is not configured yet.", response.status);
    }
    return { supabaseUrl: body.supabaseUrl, supabasePublishableKey: body.supabasePublishableKey };
  });
  return configPromise;
}

function readStored(): SkillXSession | null {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) as SkillXSession : null;
  } catch { return null; }
}

function store(session: SkillXSession | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event("skillx-auth"));
}

function normalizeSession(body: Record<string, unknown>): SkillXSession {
  const expiresIn = Number(body.expires_in ?? 3600);
  return {
    access_token: String(body.access_token),
    refresh_token: String(body.refresh_token),
    expires_at: Math.floor(Date.now() / 1000) + expiresIn - 30,
    user: body.user as SkillXUser,
  };
}

async function authRequest(path: string, body?: unknown, token?: string) {
  const { supabaseUrl, supabasePublishableKey } = await config();
  const response = await fetch(`${supabaseUrl}/auth/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${token || supabasePublishableKey}`,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = errorMessage(result) || "Please check your details and try again.";
    throw new SupabaseError(message, response.status);
  }
  return result;
}

export async function signIn(email: string, password: string) {
  const body = await authRequest("token?grant_type=password", { email, password });
  const session = normalizeSession(body);
  store(session);
  return session;
}

export async function signUp(email: string, password: string, fullName: string) {
  const body = await authRequest("signup", { email, password, data: { full_name: fullName } });
  if (body.access_token) {
    const session = normalizeSession(body);
    store(session);
    return { session, needsConfirmation: false };
  }
  return { session: null, needsConfirmation: true };
}

export async function currentSession(): Promise<SkillXSession | null> {
  let session = readStored();
  if (!session) return null;
  if (session.expires_at > Math.floor(Date.now() / 1000)) return session;
  try {
    const body = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    session = normalizeSession(body);
    store(session);
    return session;
  } catch {
    store(null);
    return null;
  }
}

export async function signOut() {
  const session = readStored();
  if (session) await authRequest("logout", {}, session.access_token).catch(() => undefined);
  store(null);
}

export async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = await currentSession();
  if (!session) throw new SupabaseError("Please sign in again.", 401);
  const { supabaseUrl, supabasePublishableKey } = await config();
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string; hint?: string };
    throw new SupabaseError(body.message || body.hint || "Could not save your changes.", response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function uploadWorkspaceFile(path: string, file: File) {
  const session = await currentSession();
  if (!session) throw new SupabaseError("Please sign in again.", 401);
  const { supabaseUrl, supabasePublishableKey } = await config();
  const response = await fetch(`${supabaseUrl}/storage/v1/object/learning-files/${path}`, {
    method: "POST",
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "false",
    },
    body: file,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new SupabaseError(body.message || body.error || "The file could not be uploaded.", response.status);
  }
  return path;
}

/** Fetch a private object with the current user's token; never create a public URL. */
export async function downloadWorkspaceFile(path: string, name: string, mimeType: string): Promise<File> {
  const session = await currentSession();
  if (!session) throw new SupabaseError("Please sign in again.", 401);
  if (!path.startsWith(`${session.user.id}/`)) throw new SupabaseError("This file does not belong to your workspace.", 403);
  const { supabaseUrl, supabasePublishableKey } = await config();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${supabaseUrl}/storage/v1/object/authenticated/learning-files/${encodedPath}`, {
    headers: { apikey: supabasePublishableKey, Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) throw new SupabaseError("Could not open this workspace file. Check your connection and sign-in, then try again.", response.status);
  if (Number(response.headers.get("content-length")) > 52428800) throw new SupabaseError("Files must be 50 MB or smaller.");
  const blob = await response.blob();
  if (blob.size > 52428800) throw new SupabaseError("Files must be 50 MB or smaller.");
  return new File([blob], name, { type: mimeType || blob.type });
}

export async function deleteWorkspaceFile(path: string): Promise<void> {
  const session = await currentSession();
  if (!session) throw new SupabaseError("Please sign in again.", 401);
  if (!path.startsWith(`${session.user.id}/`)) throw new SupabaseError("This file does not belong to your workspace.", 403);
  const { supabaseUrl, supabasePublishableKey } = await config();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${supabaseUrl}/storage/v1/object/learning-files/${encodedPath}`, {
    method: "DELETE",
    headers: { apikey: supabasePublishableKey, Authorization: `Bearer ${session.access_token}` },
  });
  // A missing object may be left by an interrupted prior attempt. The database
  // row can still be removed when the user retries.
  if (!response.ok && response.status !== 404) {
    throw new SupabaseError("Could not delete the stored file. Please try again.", response.status);
  }
}
