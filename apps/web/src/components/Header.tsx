"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, RefreshCw, User, X } from "lucide-react";
import { AuthForm } from "./AuthForm";
import { useAuth } from "./AuthProvider";
import { useCurrency } from "./CurrencyProvider";
import type { CurrencyCode } from "@/lib/types";

const CURRENCIES: CurrencyCode[] = ["JPY", "USD", "IDR"];

export function Header() {
  const pathname = usePathname();
  const { currency, setCurrency, apiMode, probing, retryLiveApi } =
    useCurrency();
  const { user, logout, authModalOpen, openAuthModal, closeAuthModal } =
    useAuth();

  const navItems = [
    { href: "/search", label: "Search" },
    { href: "/bookings", label: "My Bookings" },
    { href: "/ops", label: "Scale Lab" },
    { href: "/architecture", label: "Architecture" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-[#FAF9F7]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-3.5 lg:px-8">
          <div className="flex min-w-0 items-center gap-6 lg:gap-8">
            <Link
              href="/"
              className="group flex shrink-0 items-center gap-2 focus:outline-none sm:gap-2.5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#BF0000] text-white shadow-sm transition-transform group-hover:scale-105 sm:h-9 sm:w-9">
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
              <div className="flex min-w-0 flex-col">
                <span className="text-base font-semibold tracking-tight text-[#171717] sm:text-lg">
                  TabiTravel
                </span>
                <span className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-[#71717A] sm:block">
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
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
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
                  className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors sm:px-2.5 sm:text-xs ${
                    currency === c
                      ? "bg-[#171717] text-white"
                      : "text-[#52525B] hover:text-[#171717]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {user ? (
              <div className="flex items-center gap-1.5 rounded-full border border-[#E5E2DC] bg-white py-1 pl-2 pr-1.5 text-xs sm:pl-2.5">
                <User className="h-3.5 w-3.5 shrink-0 text-[#BF0000]" />
                <span className="hidden max-w-[120px] truncate font-medium text-[#171717] sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={`Signed in as ${user.email}. Click to sign out.`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FAF9F7] px-2 py-0.5 text-[11px] font-semibold text-[#52525B] hover:bg-red-50 hover:text-[#BF0000]"
                >
                  <LogOut className="h-3 w-3" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E2DC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171717] transition-colors hover:border-[#BF0000]/40 hover:text-[#BF0000] sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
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
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                apiMode === "live"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  apiMode === "live" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span className="sm:hidden">
                {apiMode === "live" ? "Live" : "Demo"}
              </span>
              <span className="hidden sm:inline">
                {apiMode === "live" ? "Live API" : "Demo Mode"}
              </span>
              <RefreshCw
                className={`h-3 w-3 shrink-0 ${probing ? "animate-spin" : "opacity-70"}`}
              />
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center justify-between gap-1 overflow-x-auto border-t border-[#E5E2DC] bg-white/80 px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        >
          {navItems.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                  active ? "bg-[#BF0000]/10 text-[#BF0000]" : "text-[#52525B]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Account Sign In or Register"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#171717]">
                TabiTravel Account
              </h2>
              <button
                type="button"
                onClick={closeAuthModal}
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#FAF9F7] hover:text-[#171717]"
                aria-label="Close sign in dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 mb-4 text-xs text-[#52525B]">
              Sign in or create an account to hold rooms and manage bookings.
            </p>

            <AuthForm idPrefix="header-auth" onSuccess={closeAuthModal} />
          </div>
        </div>
      )}
    </>
  );
}
