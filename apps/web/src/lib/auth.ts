import { API_BASE_URL, ApiProblemError, getApiMode } from "./api";
import type { AuthSession, ProblemDetailError } from "./types";

export const AUTH_SESSION_STORAGE_KEY = "tabitravel_auth_session";

type AuthListener = (session: AuthSession | null) => void;
const authListeners = new Set<AuthListener>();

function notifyAuthListeners(session: AuthSession | null): void {
  authListeners.forEach((fn) => fn(session));
}

export function subscribeAuthSession(fn: AuthListener): () => void {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function getStoredSession(): AuthSession | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      !parsed ||
      typeof parsed.token !== "string" ||
      !parsed.token ||
      typeof parsed.email !== "string" ||
      !parsed.email
    ) {
      return null;
    }
    if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
      storage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed as AuthSession;
  } catch {
    return null;
  }
}

export function storeSession(session: AuthSession): void {
  const storage = getStorage();
  if (storage) {
    storage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  notifyAuthListeners(session);
}

export function clearSession(): void {
  const storage = getStorage();
  if (storage) {
    storage.removeItem(AUTH_SESSION_STORAGE_KEY);
  }
  notifyAuthListeners(null);
}

export function getAuthHeader(): Record<string, string> {
  const session = getStoredSession();
  if (!session?.token) return {};
  return { Authorization: `Bearer ${session.token}` };
}

function deterministicSlug(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export async function createSession(
  email: string,
  name = "TabiTravel Guest",
): Promise<AuthSession> {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim() || "TabiTravel Guest";

  if (!trimmedEmail) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Email is required to start a session.",
      errorCode: "INVALID_EMAIL",
    });
  }

  if (getApiMode() === "demo") {
    const slug = deterministicSlug(trimmedEmail);
    const demoSession: AuthSession = {
      token: `demo-jwt-${slug}`,
      userId: `usr-demo-${slug}`,
      email: trimmedEmail,
      name: trimmedName,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    storeSession(demoSession);
    return demoSession;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/session`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: trimmedEmail,
        name: trimmedName,
      }),
    });

    if (!res.ok) {
      let problem: ProblemDetailError = {
        status: res.status,
        title: res.statusText,
      };
      try {
        const parsed = (await res.json()) as Partial<ProblemDetailError>;
        problem = { ...problem, ...parsed, status: res.status };
      } catch {
        // Non-JSON error body
      }
      throw new ApiProblemError(problem);
    }

    const session = (await res.json()) as AuthSession;
    storeSession(session);
    return session;
  } finally {
    clearTimeout(timeout);
  }
}
