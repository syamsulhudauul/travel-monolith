"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, RefreshCw, User, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useCurrency } from "./CurrencyProvider";
import type { CurrencyCode } from "@/lib/types";

const CURRENCIES: CurrencyCode[] = ["JPY", "USD", "IDR"];

export function Header() {
  const pathname = usePathname();
  const { currency, setCurrency, apiMode, probing, retryLiveApi } =
    useCurrency();
  const { session, signingIn, signIn, signOut } = useAuth();

  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [emailInput, setEmailInput] = useState("ari@example.com");
  const [nameInput, setNameInput] = useState("Ari Pratama");
  const [authError, setAuthError] = useState<string | null>(null);

  const navItems = [
    { href: "/search", label: "Search" },
    { href: "/bookings", label: "My Bookings" },
    { href: "/ops", label: "Scale Lab" },
  ];

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      await signIn(emailInput, nameInput);
      setAuthDialogOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign in failed.");
    }
  };

  const handleQuickDemoSignIn = async () => {
    setAuthError(null);
    try {
      await signIn("ari@example.com", "Ari Pratama");
      setAuthDialogOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign in failed.");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-[#FAF9F7]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="group flex items-center gap-2.5 focus:outline-none"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#BF0000] text-white shadow-sm transition-transform group-hover:scale-105">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 7h18" />
                  <path d="M5 11h14" />
                  <path d="M7 7v13" />
                  <path d="M17 7v13" />
                  <path d="M12 7v4" />
                </svg>
              </span>
              <div className="flex flex-col">
                <span className="text-lg font-semibold tracking-tight text-[#171717]">
                  TabiTravel
                </span>
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#71717A]">
                  旅トラベル
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const active = pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-white text-[#BF0000] shadow-xs ring-1 ring-[#E5E2DC]"
                        : "text-[#52525B] hover:bg-white/70 hover:text-[#171717]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="flex items-center rounded-lg border border-[#E5E2DC] bg-white p-0.5 shadow-2xs"
              role="group"
              aria-label="Select currency"
            >
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    currency === c
                      ? "bg-[#171717] text-white"
                      : "text-[#52525B] hover:text-[#171717]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {session ? (
              <div className="flex items-center gap-1.5 rounded-full border border-[#E5E2DC] bg-white py-1 pl-2.5 pr-1.5 text-xs">
                <User className="h-3.5 w-3.5 text-[#BF0000]" />
                <span className="hidden max-w-[120px] truncate font-medium text-[#171717] sm:inline">
                  {session.name}
                </span>
                <button
                  type="button"
                  onClick={signOut}
                  title={`Signed in as ${session.email}. Click to sign out.`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FAF9F7] px-2 py-0.5 text-[11px] font-semibold text-[#52525B] hover:bg-red-50 hover:text-[#BF0000]"
                >
                  <LogOut className="h-3 w-3" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthDialogOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E2DC] bg-white px-3 py-1 text-xs font-semibold text-[#171717] transition-colors hover:border-[#BF0000]/40 hover:text-[#BF0000]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void retryLiveApi()}
              title={
                apiMode === "live"
                  ? "Connected to Spring Boot backend"
                  : "Backend at :8080 is offline — running stateful in-browser Demo Mode. Click to retry Live API."
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                apiMode === "live"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  apiMode === "live" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{apiMode === "live" ? "Live API" : "Demo Mode"}</span>
              <RefreshCw
                className={`h-3 w-3 ${probing ? "animate-spin" : "opacity-70"}`}
              />
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex items-center justify-around border-t border-[#E5E2DC] bg-white/80 px-2 py-2 md:hidden">
          {navItems.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  active ? "bg-[#BF0000]/10 text-[#BF0000]" : "text-[#52525B]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      {authDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Guest Sign In"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#171717]">
                Guest Session Sign In
              </h2>
              <button
                type="button"
                onClick={() => setAuthDialogOpen(false)}
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#FAF9F7] hover:text-[#171717]"
                aria-label="Close sign in dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#52525B]">
              Authenticate with a bearer session token to create holds and view
              bookings.
            </p>

            <form onSubmit={handleSignInSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="header-auth-email"
                  className="block text-xs font-medium text-[#52525B]"
                >
                  Email
                </label>
                <input
                  id="header-auth-email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="header-auth-name"
                  className="block text-xs font-medium text-[#52525B]"
                >
                  Full Name
                </label>
                <input
                  id="header-auth-name"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
                />
              </div>

              {authError && (
                <p role="alert" className="text-xs font-medium text-[#BF0000]">
                  {authError}
                </p>
              )}

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full rounded-xl bg-[#BF0000] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#990000] disabled:opacity-60"
                >
                  {signingIn ? "Signing In..." : "Sign In"}
                </button>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleQuickDemoSignIn()}
                  className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-white disabled:opacity-60"
                >
                  1-Click Demo Guest (ari@example.com)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
