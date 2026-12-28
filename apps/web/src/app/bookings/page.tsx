"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, LogIn, Mail, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ApiProblemError, listBookings } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { BookingDto } from "@/lib/types";

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  HOLD: "bg-amber-50 text-amber-700 ring-amber-200",
  PAYMENT_PENDING: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  CANCELLED: "bg-stone-100 text-stone-600 ring-stone-200",
  EXPIRED: "bg-red-50 text-red-700 ring-red-200",
};

export default function BookingsPage() {
  const { session, signingIn, signIn, signOut } = useAuth();
  const [guestEmail, setGuestEmail] = useState(
    () => session?.email ?? "ari@example.com",
  );
  const [signInName, setSignInName] = useState("Ari Pratama");
  const [signInEmail, setSignInEmail] = useState("ari@example.com");
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBookings = useCallback(
    async (email: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listBookings(email);
        setBookings(res.data.items);
      } catch (err) {
        setBookings([]);
        if (err instanceof ApiProblemError) {
          if (err.problem.status === 401) {
            signOut();
            setErrorMsg("Your session expired. Please sign in again.");
          } else if (err.problem.status === 403) {
            setErrorMsg(
              "Access denied: you can only view bookings for your signed-in account.",
            );
          } else {
            setErrorMsg(
              err.problem.detail ??
                `Unable to load bookings (${err.problem.status}).`,
            );
          }
        } else {
          setErrorMsg("Unable to load bookings.");
        }
      } finally {
        setLoading(false);
      }
    },
    [signOut],
  );

  useEffect(() => {
    if (!session) {
      setBookings([]);
      return;
    }
    setGuestEmail(session.email);
    void loadBookings(session.email);
  }, [session, loadBookings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    void loadBookings(guestEmail);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await signIn(signInEmail, signInName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign in failed.");
    }
  };

  const handleQuickDemoSignIn = async () => {
    setErrorMsg(null);
    try {
      await signIn("ari@example.com", "Ari Pratama");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign in failed.");
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#BF0000]/10 text-[#BF0000]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#171717]">
            Sign in to view My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Reservations are protected by bearer session authentication. Sign in
            with your guest email or use the 1-click demo guest account.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#BF0000]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSignIn} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="bookings-auth-email"
                className="block text-xs font-medium text-[#52525B]"
              >
                Guest Email
              </label>
              <input
                id="bookings-auth-email"
                type="email"
                required
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="bookings-auth-name"
                className="block text-xs font-medium text-[#52525B]"
              >
                Guest Name
              </label>
              <input
                id="bookings-auth-name"
                type="text"
                required
                value={signInName}
                onChange={(e) => setSignInName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                disabled={signingIn}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#BF0000] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#990000] disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {signingIn ? "Signing In..." : "Sign In"}
              </button>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleQuickDemoSignIn()}
                className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-4 py-2.5 text-xs font-semibold text-[#171717] hover:bg-white disabled:opacity-60"
              >
                1-Click Guest Login (ari@example.com)
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Signed in as{" "}
            <span className="font-semibold text-[#171717]">{session.email}</span>
            . Look up reservations, inspect JST cancellation cutoffs, or manage
            holds.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="email"
            value={guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
            placeholder="Enter guest email (e.g. ari@example.com)"
            className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] py-2.5 pl-10 pr-4 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#BF0000] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#990000]"
        >
          <Search className="h-4 w-4" />
          Find Bookings
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#BF0000]"
        >
          {errorMsg}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-10 text-center">
            <p className="text-sm text-[#52525B]">
              No bookings found for{" "}
              <span className="font-semibold">{guestEmail || "this query"}</span>.
            </p>
            <Link
              href="/search"
              className="mt-4 inline-block rounded-xl bg-[#BF0000] px-5 py-2 text-xs font-semibold text-white"
            >
              Explore Japanese Stays
            </Link>
          </div>
        ) : (
          bookings.map((b) => (
            <Link
              key={b.bookingId}
              href={`/bookings/${b.bookingId}`}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs transition-all hover:border-[#BF0000]/40 hover:shadow-md sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#71717A]">
                    {b.bookingReference}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                      STATUS_BADGE[b.status] ?? STATUS_BADGE.HOLD
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-[#171717]">
                  {b.hotelName}
                </h2>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {b.roomTypeName} · {b.checkIn} → {b.checkOut}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="text-right">
                  <div className="text-lg font-bold text-[#171717]">
                    {formatMoney(b.total)}
                  </div>
                  <div className="text-[11px] text-[#71717A]">
                    v{b.version} · {b.roomsCount} room(s)
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#71717A]" />
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
