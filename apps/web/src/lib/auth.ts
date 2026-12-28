import { API_BASE_URL, ApiProblemError, getApiMode } from "./api";
import type {
  AuthUser,
  LoginRequest,
  ProblemDetailError,
  RegisterRequest,
} from "./types";

const AUTH_FETCH_TIMEOUT_MS = 10000;

type AuthListener = (user: AuthUser | null) => void;
const authListeners = new Set<AuthListener>();

let inMemoryUser: AuthUser | null = null;

interface DemoAccountRecord {
  userId: string;
  email: string;
  name: string;
  password: string;
}

function createInitialDemoAccounts(): Map<string, DemoAccountRecord> {
  return new Map<string, DemoAccountRecord>([
    [
      "ari@example.com",
      {
        userId: "usr-demo-ari",
        email: "ari@example.com",
        name: "Ari Pratama",
        password: "TabiDemo2026!",
      },
    ],
    [
      "bima@example.com",
      {
        userId: "usr-demo-bima",
        email: "bima@example.com",
        name: "Bima Santoso",
        password: "TabiDemo2026!",
      },
    ],
  ]);
}

let demoAccounts = createInitialDemoAccounts();

function setInMemoryUser(user: AuthUser | null): void {
  inMemoryUser = user;
  authListeners.forEach((fn) => fn(user));
}

export function subscribeAuthUser(fn: AuthListener): () => void {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

export function resetAuthStateForTests(): void {
  inMemoryUser = null;
  demoAccounts = createInitialDemoAccounts();
  authListeners.forEach((fn) => fn(null));
}

function deterministicSlug(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

async function readProblemDetail(res: Response): Promise<ProblemDetailError> {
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
  return problem;
}

export async function registerAccount(
  req: RegisterRequest,
): Promise<AuthUser> {
  const email = req.email.trim().toLowerCase();
  const name = req.name.trim();
  const password = req.password;

  if (!email) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Email is required.",
      errorCode: "INVALID_EMAIL",
    });
  }
  if (!name) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Full name is required.",
      errorCode: "INVALID_NAME",
    });
  }
  if (password.length < 8) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Password must be at least 8 characters.",
      errorCode: "WEAK_PASSWORD",
    });
  }

  if (getApiMode() === "demo") {
    if (demoAccounts.has(email)) {
      throw new ApiProblemError({
        status: 409,
        title: "Conflict",
        detail: "An account with this email already exists.",
        errorCode: "EMAIL_ALREADY_EXISTS",
      });
    }
    const userId = `usr-demo-${deterministicSlug(email)}`;
    demoAccounts.set(email, { userId, email, name, password });
    const user: AuthUser = {
      userId,
      email,
      name,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    setInMemoryUser(user);
    return user;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
      method: "POST",
      credentials: "include",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, name, password }),
    });

    if (!res.ok) {
      throw new ApiProblemError(await readProblemDetail(res));
    }

    const user = (await res.json()) as AuthUser;
    setInMemoryUser(user);
    return user;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loginAccount(req: LoginRequest): Promise<AuthUser> {
  const email = req.email.trim().toLowerCase();
  const password = req.password;

  if (!email) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Email is required.",
      errorCode: "INVALID_EMAIL",
    });
  }
  if (!password) {
    throw new ApiProblemError({
      status: 400,
      title: "Validation Error",
      detail: "Password is required.",
      errorCode: "INVALID_PASSWORD",
    });
  }

  if (getApiMode() === "demo") {
    const record = demoAccounts.get(email);
    if (!record || record.password !== password) {
      throw new ApiProblemError({
        status: 401,
        title: "Unauthorized",
        detail: "Invalid email or password.",
        errorCode: "INVALID_CREDENTIALS",
      });
    }
    const user: AuthUser = {
      userId: record.userId,
      email: record.email,
      name: record.name,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    setInMemoryUser(user);
    return user;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
      method: "POST",
      credentials: "include",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      throw new ApiProblemError(await readProblemDetail(res));
    }

    const user = (await res.json()) as AuthUser;
    setInMemoryUser(user);
    return user;
  } finally {
    clearTimeout(timeout);
  }
}

export async function logoutAccount(): Promise<void> {
  if (getApiMode() === "demo") {
    setInMemoryUser(null);
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: "POST",
      credentials: "include",
      signal: controller.signal,
    });
  } catch {
    // Best-effort server logout; always clear local state.
  } finally {
    clearTimeout(timeout);
    setInMemoryUser(null);
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (getApiMode() === "demo") {
    return inMemoryUser;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
      method: "GET",
      credentials: "include",
      signal: controller.signal,
    });

    if (res.status === 401) {
      setInMemoryUser(null);
      return null;
    }

    if (!res.ok) {
      setInMemoryUser(null);
      return null;
    }

    const user = (await res.json()) as AuthUser;
    setInMemoryUser(user);
    return user;
  } catch {
    // Treat unreachable backend during hydration as signed out without forcing Demo Mode.
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
