"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  RotateCw,
  Tag,
  Terminal,
} from "lucide-react";
import {
  ApiProblemError,
  IndeterminateMutationError,
  confirmBooking,
  getBooking,
  validateQuote,
} from "@/lib/api";
import {
  getOrCreateIdempotencyKey,
  rotateIdempotencyKey,
} from "@/lib/idempotency";
import { formatMoney } from "@/lib/money";
import type {
  BookingDto,
  MoneyDto,
  PaymentOutcome,
  QuoteValidateResponse,
} from "@/lib/types";

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00";
  const totalSec = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function CheckoutPage() {
  const params = useParams<{ bookingId: string }>();
  const router = useRouter();
  const bookingId = params.bookingId;

  const [booking, setBooking] = useState<BookingDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [msRemaining, setMsRemaining] = useState<number>(600000);

  const [promoCode, setPromoCode] = useState("");
  const [quote, setQuote] = useState<QuoteValidateResponse | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);

  const [priceDriftModal, setPriceDriftModal] = useState<{
    previous: MoneyDto;
    current: MoneyDto;
  } | null>(null);

  const [paymentToken, setPaymentToken] = useState("tok_visa_4242_jpy");
  const [simulateOutcome, setSimulateOutcome] =
    useState<PaymentOutcome>("SUCCESS");
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [uncertainKey, setUncertainKey] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastReplayed, setLastReplayed] = useState(false);

  const intentId = `confirm:${bookingId}`;
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    getOrCreateIdempotencyKey(intentId),
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    getBooking(bookingId)
      .then((res) => {
        if (active) {
          setBooking(res.data);
          setMsRemaining(
            Math.max(0, Date.parse(res.data.holdExpiresAt) - Date.now()),
          );
        }
      })
      .catch((err) => {
        if (active) {
          setErrorBanner(
            err instanceof Error ? err.message : "Booking could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  useEffect(() => {
    if (!booking) return;
    const timer = setInterval(() => {
      setMsRemaining(
        Math.max(0, Date.parse(booking.holdExpiresAt) - Date.now()),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [booking]);

  const displayedTotal = useMemo(() => {
    if (quote) return quote.currentTotal;
    return booking?.total ?? null;
  }, [booking, quote]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setValidatingPromo(true);
    setPromoMsg(null);
    try {
      const res = await validateQuote({
        hotelId: booking.hotelId,
        roomTypeId: booking.roomTypeId,
        ratePlanId: booking.ratePlanId,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        rooms: booking.roomsCount,
        guests: booking.guestsCount,
        currency: booking.total.currency,
        promoCode: promoCode.trim(),
        expectedTotalAmount: booking.total.amount,
      });
      setQuote(res.data);
      if (res.data.promoApplied) {
        setPromoMsg(`Promo ${res.data.promoApplied} applied!`);
      } else if (promoCode.trim()) {
        setPromoMsg(
          "Promo code not recognized. Try RAKUTEN10, SAKURA15, or EARLYBIRD20.",
        );
      }
      if (res.data.priceChanged && res.data.previousTotal) {
        setPriceDriftModal({
          previous: res.data.previousTotal,
          current: res.data.currentTotal,
        });
      }
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleConfirmPayment = async (
    isRetry = false,
    explicitKey?: string,
  ) => {
    if (!booking) return;
    setErrorBanner(null);
    setUncertainKey(null);
    setSubmitting(true);

    const keyToUse =
      explicitKey ??
      (isRetry ? idempotencyKey : getOrCreateIdempotencyKey(intentId));
    setIdempotencyKey(keyToUse);

    try {
      const res = await confirmBooking(
        booking.bookingId,
        {
          expectedVersion: booking.version,
          paymentMethodToken: paymentToken,
          simulatePaymentOutcome: simulateOutcome,
        },
        keyToUse,
      );
      setBooking(res.data);
      setLastReplayed(res.meta.replayed);

      if (res.data.status === "CONFIRMED") {
        router.push(`/bookings/${res.data.bookingId}`);
      } else if (res.data.status === "PAYMENT_PENDING") {
        setErrorBanner(
          "Payment gateway timed out (PAYMENT_PENDING). Click Retry Payment to safely replay with the exact same Idempotency-Key.",
        );
      }
    } catch (err) {
      if (err instanceof IndeterminateMutationError) {
        setUncertainKey(err.idempotencyKey ?? keyToUse);
      } else if (err instanceof ApiProblemError) {
        if (err.problem.errorCode === "PRICE_CHANGED" && err.problem.currentTotal) {
          setPriceDriftModal({
            previous: booking.total,
            current: err.problem.currentTotal,
          });
        } else {
          setErrorBanner(
            err.problem.detail ??
              `Confirmation failed (${err.problem.errorCode ?? err.problem.status})`,
          );
        }
      } else {
        setErrorBanner("Network error while confirming booking.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-[#171717]">
          Booking Hold Not Found
        </h1>
        <p className="mt-2 text-sm text-[#52525B]">
          {errorBanner ?? "Start a new search to lock a room."}
        </p>
        <Link
          href="/search"
          className="mt-6 inline-block rounded-xl bg-[#BF0000] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Search
        </Link>
      </div>
    );
  }

  const isExpired = msRemaining <= 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hold Countdown Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${
          isExpired
            ? "border-red-200 bg-red-50 text-red-900"
            : "border-amber-200 bg-amber-50/80 text-amber-950"
        }`}
      >
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-[#BF0000]" />
          <div>
            <div className="text-sm font-semibold">
              {isExpired
                ? "10-Minute Room Hold Expired"
                : "Room Inventory Locked for Your Checkout"}
            </div>
            <div className="text-xs opacity-80">
              Booking Ref: <span className="font-mono">{booking.bookingReference}</span>{" "}
              · Status: <span className="font-semibold">{booking.status}</span>
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-white px-4 py-2 font-mono text-xl font-bold text-[#BF0000] shadow-2xs">
          {formatCountdown(msRemaining)}
        </div>
      </div>

      {uncertainKey && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Payment confirmation outcome is uncertain.
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                The connection timed out or dropped before the server replied.
                Use Safe Retry with the preserved Idempotency-Key (
                <span className="font-mono">{uncertainKey}</span>) to avoid
                double-charging.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirmPayment(true, uncertainKey)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Safe Retry (Same Idempotency-Key)
          </button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="mt-5 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#BF0000]" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleConfirmPayment(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#BF0000] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#990000]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Retry Payment
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Payment & Simulator */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-2xs">
            <h1 className="text-lg font-bold text-[#171717]">
              Guest &amp; Payment Confirmation
            </h1>
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-[#FAF9F7] p-4 text-xs">
              <div>
                <span className="text-[#71717A]">Guest Name</span>
                <div className="font-semibold text-[#171717]">
                  {booking.guestName}
                </div>
              </div>
              <div>
                <span className="text-[#71717A]">Email</span>
                <div className="font-semibold text-[#171717]">
                  {booking.guestEmail}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="payment-token"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                >
                  <CreditCard className="h-3.5 w-3.5 text-[#BF0000]" />
                  Card Payment Token (Mock)
                </label>
                <input
                  id="payment-token"
                  type="text"
                  value={paymentToken}
                  onChange={(e) => setPaymentToken(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 font-mono text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="outcome-sim"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#52525B]"
                >
                  Payment Gateway Outcome Simulator
                </label>
                <select
                  id="outcome-sim"
                  value={simulateOutcome}
                  onChange={(e) =>
                    setSimulateOutcome(e.target.value as PaymentOutcome)
                  }
                  className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium focus:border-[#BF0000] focus:outline-none"
                >
                  <option value="SUCCESS">SUCCESS — Authorize &amp; Confirm</option>
                  <option value="DECLINED">
                    DECLINED — Simulate 402 Card Decline
                  </option>
                  <option value="TIMEOUT">
                    TIMEOUT — Simulate PAYMENT_PENDING + Idempotent Retry
                  </option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting || isExpired}
                  onClick={() => void handleConfirmPayment(false)}
                  className="flex-1 rounded-xl bg-[#BF0000] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#990000] disabled:opacity-50"
                >
                  {submitting ? "Processing Payment..." : "Confirm & Pay Now"}
                </button>
                <button
                  type="button"
                  onClick={() => setIdempotencyKey(rotateIdempotencyKey(intentId))}
                  className="rounded-xl border border-[#E5E2DC] px-4 py-3 text-xs font-semibold text-[#52525B] hover:bg-[#FAF9F7]"
                >
                  New Intent Key
                </button>
              </div>
            </div>
          </div>

          {/* Developer Trace Drawer */}
          <div className="overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white">
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-[#171717] hover:bg-[#FAF9F7]"
            >
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#312E81]" />
                Developer Trace Drawer (Idempotency &amp; Optimistic Lock)
              </span>
              {drawerOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {drawerOpen && (
              <div className="space-y-2 border-t border-[#F3F1EC] bg-[#171717] p-4 font-mono text-xs text-stone-200">
                <div>
                  <span className="text-stone-400">Idempotency-Key: </span>
                  <span className="text-amber-300">{idempotencyKey}</span>
                </div>
                <div>
                  <span className="text-stone-400">expectedVersion: </span>
                  <span>{booking.version}</span>
                </div>
                <div>
                  <span className="text-stone-400">paymentAttemptId: </span>
                  <span>{booking.paymentAttemptId ?? "(none yet)"}</span>
                </div>
                <div>
                  <span className="text-stone-400">
                    X-Idempotency-Replayed:{" "}
                  </span>
                  <span
                    className={
                      lastReplayed ? "text-emerald-400" : "text-stone-300"
                    }
                  >
                    {String(lastReplayed)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Itemized Summary & Promo Validator */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-2xs">
            <h2 className="text-base font-bold text-[#171717]">
              {booking.hotelName}
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A]">
              {booking.roomTypeName} · {booking.ratePlanName}
            </p>
            <div className="mt-3 rounded-xl bg-[#FAF9F7] px-3.5 py-2.5 text-xs text-[#52525B]">
              {booking.checkIn} → {booking.checkOut} · {booking.roomsCount} room ·{" "}
              {booking.guestsCount} guests
            </div>

            <form onSubmit={handleApplyPromo} className="mt-5">
              <label
                htmlFor="promo-input"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
              >
                <Tag className="h-3.5 w-3.5 text-[#BF0000]" />
                Promo Code
              </label>
              <div className="flex gap-2">
                <input
                  id="promo-input"
                  type="text"
                  placeholder="RAKUTEN10 / SAKURA15 / EARLYBIRD20"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="flex-1 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-xs font-medium uppercase focus:border-[#BF0000] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={validatingPromo}
                  className="rounded-xl bg-[#171717] px-4 py-2 text-xs font-semibold text-white hover:bg-[#312E81]"
                >
                  {validatingPromo ? "..." : "Validate"}
                </button>
              </div>
              {promoMsg && (
                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {promoMsg}
                </p>
              )}
            </form>

            <div className="mt-5 space-y-2 border-t border-[#F3F1EC] pt-4 text-sm">
              <div className="flex justify-between text-[#52525B]">
                <span>Booking Total</span>
                <span>{formatMoney(booking.total)}</span>
              </div>
              {quote && Number(quote.discount.amount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo Discount ({quote.promoApplied})</span>
                  <span>-{formatMoney(quote.discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#F3F1EC] pt-3 text-lg font-bold text-[#171717]">
                <span>Total Due</span>
                <span>
                  {displayedTotal ? formatMoney(displayedTotal) : "—"}
                </span>
              </div>
              {booking.fxRateApplied && (
                <p className="text-[11px] text-[#71717A]">
                  FX Rate Applied: {booking.fxRateApplied}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Price-Drift Revalidation Modal */}
      {priceDriftModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live price revalidation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[#BF0000]">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-lg font-bold text-[#171717]">
                Live Quote Revalidated
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#52525B]">
              The live quote total differs from your initial hold snapshot.
              Please review and accept the updated amount before confirming.
            </p>
            <div className="mt-4 space-y-2 rounded-xl bg-[#FAF9F7] p-4 text-sm">
              <div className="flex justify-between text-[#71717A]">
                <span>Previous Total</span>
                <span className="line-through">
                  {formatMoney(priceDriftModal.previous)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#171717]">
                <span>Updated Live Quote</span>
                <span className="text-[#BF0000]">
                  {formatMoney(priceDriftModal.current)}
                </span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPriceDriftModal(null)}
                className="rounded-xl bg-[#BF0000] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#990000]"
              >
                Accept Updated Quote
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
