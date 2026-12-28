"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { ApiProblemError, cancelBooking, getBooking } from "@/lib/api";
import { getOrCreateIdempotencyKey } from "@/lib/idempotency";
import { formatMoney } from "@/lib/money";
import type { BookingDto, CancellationDecisionDto } from "@/lib/types";

const TIMELINE_STEPS = ["HOLD", "PAYMENT_PENDING", "CONFIRMED", "CANCELLED"];

export default function BookingDetailPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params.id;

  const [booking, setBooking] = useState<BookingDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("Change of travel plans");
  const [cancelling, setCancelling] = useState(false);
  const [decision, setDecision] = useState<CancellationDecisionDto | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getBooking(bookingId)
      .then((res) => {
        if (active) setBooking(res.data);
      })
      .catch((err) => {
        if (active)
          setErrorMsg(
            err instanceof Error ? err.message : "Unable to load booking.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  const handleConfirmCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    setErrorMsg(null);
    const key = getOrCreateIdempotencyKey(`cancel:${booking.bookingId}`);
    try {
      const res = await cancelBooking(
        booking.bookingId,
        { reason: cancelReason },
        key,
      );
      setBooking(res.data.booking);
      setDecision(res.data.cancellationDecision);
      setCancelModalOpen(false);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setErrorMsg(err.problem.detail ?? "Cancellation failed.");
      } else {
        setErrorMsg("Network error cancelling booking.");
      }
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-72 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-[#52525B]">
          {errorMsg ?? "Booking not found."}
        </p>
        <Link
          href="/bookings"
          className="mt-4 inline-block rounded-xl bg-[#BF0000] px-5 py-2 text-xs font-semibold text-white"
        >
          Back to My Bookings
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/bookings"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525B] hover:text-[#BF0000]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Bookings
      </Link>

      <div className="mt-4 rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold text-[#71717A]">
              {booking.bookingReference} · Version {booking.version}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-[#171717]">
              {booking.hotelName}
            </h1>
            <p className="mt-0.5 text-xs text-[#52525B]">
              {booking.roomTypeName} · {booking.ratePlanName}
            </p>
          </div>
          <span className="rounded-full bg-[#312E81]/10 px-3.5 py-1 text-xs font-bold text-[#312E81]">
            {booking.status}
          </span>
        </div>

        {/* Status Timeline */}
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TIMELINE_STEPS.map((step) => {
            const active = booking.status === step;
            return (
              <div
                key={step}
                className={`rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                  active
                    ? "border-[#BF0000] bg-[#BF0000]/10 text-[#BF0000]"
                    : "border-[#E5E2DC] bg-[#FAF9F7] text-[#71717A]"
                }`}
              >
                {step}
              </div>
            );
          })}
        </div>

        {/* Money & FX Snapshot */}
        <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-[#FAF9F7] p-4 sm:grid-cols-3">
          <div>
            <div className="text-[11px] text-[#71717A]">Stay Dates</div>
            <div className="text-sm font-semibold text-[#171717]">
              {booking.checkIn} → {booking.checkOut}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">Total Snapshot</div>
            <div className="text-sm font-bold text-[#171717]">
              {formatMoney(booking.total)}
            </div>
            {booking.fxRateApplied && (
              <div className="text-[11px] text-[#71717A]">
                FX Rate: {booking.fxRateApplied}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">
              Cancellation Policy (Asia/Tokyo)
            </div>
            <div className="text-xs font-semibold text-[#171717]">
              {booking.cancellationType}
            </div>
          </div>
        </div>

        {decision && (
          <div
            className={`mt-5 rounded-xl border p-4 ${
              decision.outcome === "REFUND"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              {decision.outcome === "REFUND" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              ) : (
                <XCircle className="h-4 w-4 text-[#BF0000]" />
              )}
              Cancellation Decision: {decision.outcome}
            </div>
            <p className="mt-1 text-xs">{decision.reason}</p>
            {decision.refundAmount && (
              <p className="mt-1 text-xs font-semibold">
                Refund Amount: {formatMoney(decision.refundAmount)}
              </p>
            )}
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="mt-4 text-xs font-semibold text-[#BF0000]">
            {errorMsg}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F1EC] pt-5">
          {booking.status === "HOLD" || booking.status === "PAYMENT_PENDING" ? (
            <Link
              href={`/checkout/${booking.bookingId}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#BF0000] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#990000]"
            >
              <Clock className="h-4 w-4" />
              Resume Checkout
            </Link>
          ) : (
            <span className="text-xs text-[#71717A]">
              Updated {new Date(booking.updatedAt).toLocaleString()}
            </span>
          )}

          {booking.status !== "CANCELLED" && booking.status !== "EXPIRED" && (
            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#BF0000] hover:bg-red-50"
            >
              <ShieldAlert className="h-4 w-4" />
              Cancel Booking
            </button>
          )}
        </div>
      </div>

      {/* Cancel Modal */}
      {cancelModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cancel booking confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#171717]">
              Confirm Booking Cancellation
            </h2>
            <p className="mt-1 text-xs text-[#52525B]">
              Policy will be evaluated in hotel local timezone (Asia/Tokyo).
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="mt-4 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-3 text-xs focus:border-[#BF0000] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="rounded-xl border border-[#E5E2DC] px-4 py-2 text-xs font-semibold text-[#52525B]"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleConfirmCancel()}
                className="rounded-xl bg-[#BF0000] px-4 py-2 text-xs font-semibold text-white hover:bg-[#990000]"
              >
                {cancelling ? "Evaluating..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
