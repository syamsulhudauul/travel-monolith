import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblemError, getApiMode, setApiMode } from "../api";
import {
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  resetAuthStateForTests,
} from "../auth";

describe("HttpOnly cookie auth client", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiMode("live");
    resetAuthStateForTests();
    window.sessionStorage?.clear();
    window.localStorage?.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetAuthStateForTests();
    setApiMode("live");
    window.sessionStorage?.clear();
    window.localStorage?.clear();
    vi.restoreAllMocks();
  });

  it("registerAccount posts to /api/v1/auth/register with credentials: include and stores zero web storage tokens", async () => {
    const expectedUser = {
      userId: "usr-1",
      email: "hana@example.com",
      name: "Hana Sato",
      expiresAt: "2027-01-01T00:00:00Z",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(expectedUser), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const user = await registerAccount({
      email: "hana@example.com",
      name: "Hana Sato",
      password: "Password123!",
    });

    expect(user).toEqual(expectedUser);
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage?.length ?? 0).toBe(0);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/auth\/register$/);
    expect(url).not.toContain("/api/v1/auth/session");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
  });

  it("loginAccount posts to /api/v1/auth/login with credentials: include and stores zero web storage tokens", async () => {
    const expectedUser = {
      userId: "usr-ari",
      email: "ari@example.com",
      name: "Ari Pratama",
      expiresAt: "2027-01-01T00:00:00Z",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(expectedUser), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const user = await loginAccount({
      email: "ari@example.com",
      password: "TabiDemo2026!",
    });

    expect(user).toEqual(expectedUser);
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage?.length ?? 0).toBe(0);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/auth\/login$/);
    expect(url).not.toContain("/api/v1/auth/session");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
  });

  it("logoutAccount posts to /api/v1/auth/logout with credentials: include", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await logoutAccount();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/auth\/logout$/);
    expect(url).not.toContain("/api/v1/auth/session");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
  });

  it("fetchCurrentUser calls /api/v1/auth/me with credentials: include and treats 401 as signed out without forcing demo mode", async () => {
    const expectedUser = {
      userId: "usr-ari",
      email: "ari@example.com",
      name: "Ari Pratama",
      expiresAt: "2027-01-01T00:00:00Z",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(expectedUser), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const first = await fetchCurrentUser();
    expect(first).toEqual(expectedUser);

    const second = await fetchCurrentUser();
    expect(second).toBeNull();
    expect(getApiMode()).toBe("live");

    for (const call of fetchMock.mock.calls) {
      const [url, init] = call as [string, RequestInit];
      expect(url).toMatch(/\/api\/v1\/auth\/me$/);
      expect(url).not.toContain("/api/v1/auth/session");
      expect(init.method).toBe("GET");
      expect(init.credentials).toBe("include");
    }
  });

  it("surfaces 409 conflict on duplicate registration and 401 on invalid login", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 409,
            title: "Conflict",
            detail: "Email already registered.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 401,
            title: "Unauthorized",
            detail: "Invalid credentials.",
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      registerAccount({
        email: "ari@example.com",
        name: "Ari",
        password: "Password123!",
      }),
    ).rejects.toMatchObject({
      name: "ApiProblemError",
      problem: expect.objectContaining({ status: 409 }),
    });

    await expect(
      loginAccount({
        email: "ari@example.com",
        password: "wrong-password",
      }),
    ).rejects.toBeInstanceOf(ApiProblemError);
  });
});
