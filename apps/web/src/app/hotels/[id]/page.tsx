"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Globe,
  MapPin,
  RotateCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useCurrency } from "@/components/CurrencyProvider";
import {
  ApiProblemError,
  IndeterminateMutationError,
  createHold,
  getHotelDetail,
} from "@/lib/api";
import { getOrCreateIdempotencyKey } from "@/lib/idempotency";
import { resolveHotelImage } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import type { HotelDetailResponse, RatePlanDto, RoomTypeDto } from "@/lib/types";

function formatDualTimezone(utcIso: string, hotelTimezone: string) {
  const date = new Date(utcIso);
  const hotelLocal = new Intl.DateTimeFormat("en-US", {
    timeZone: hotelTimezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);

  const guestTz =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const guestLocal = new Intl.DateTimeFormat("en-US", {
    timeZone: guestTz,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);

  return { hotelLocal, guestLocal, guestTz };
}

function defaultDate(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}

function HotelDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { currency } = useCurrency();
  const { user, openAuthModal } = useAuth();

  const hotelId = params.id;
  const checkIn = searchParams.get("checkIn") ?? defaultDate(7);
  const checkOut = searchParams.get("checkOut") ?? defaultDate(9);
  const rooms = Number(searchParams.get("rooms") ?? "1") || 1;
  const guests = Number(searchParams.get("guests") ?? "2") || 2;

  const [hotel, setHotel] = useState<HotelDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [guestName, setGuestName] = useState(() => user?.name ?? "");
  const [guestEmail, setGuestEmail] = useState(() => user?.email ?? "");
  const [holdingPlanId, setHoldingPlanId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uncertainHold, setUncertainHold] = useState<{
    room: RoomTypeDto;
    plan: RatePlanDto;
    idempotencyKey: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setGuestName((prev) => prev || user.name);
      setGuestEmail((prev) => prev || user.email);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getHotelDetail(hotelId, { checkIn, checkOut, rooms, guests, currency })
      .then((res) => {
        if (active) setHotel(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [checkIn, checkOut, currency, guests, hotelId, rooms]);

  const primaryImage = useMemo(
    () => resolveHotelImage(hotel?.images[0], hotel?.hotelId),
    [hotel],
  );

  const handleHoldRoom = async (
    room: RoomTypeDto,
    plan: RatePlanDto,
    retryIdempotencyKey?: string,
  ) => {
    if (!hotel) return;
    if (!user) {
      setErrorMsg(
        "Please sign in or register an account before holding a room.",
      );
      openAuthModal();
      return;
    }
    const resolvedGuestName = guestName.trim() || user.name;
    const resolvedGuestEmail = guestEmail.trim() || user.email;
    setErrorMsg(null);
    setUncertainHold(null);
    const intentId = `hold:${hotel.hotelId}:${room.roomTypeId}:${plan.ratePlanId}:${checkIn}:${checkOut}`;
    const idempotencyKey =
      retryIdempotencyKey ?? getOrCreateIdempotencyKey(intentId);
    setHoldingPlanId(`${room.roomTypeId}:${plan.ratePlanId}`);
    try {
      const res = await createHold(
        {
          hotelId: hotel.hotelId,
          roomTypeId: room.roomTypeId,
          ratePlanId: plan.ratePlanId,
          checkIn,
          checkOut,
          rooms,
          guests,
          currency,
          expectedTotalAmount: plan.total.amount,
          guestName: resolvedGuestName,
          guestEmail: resolvedGuestEmail,
          lockStrategy: "CONDITIONAL",
        },
        idempotencyKey,
      );
      router.push(`/checkout/${res.data.bookingId}`);
    } catch (err) {
      if (err instanceof IndeterminateMutationError) {
        setUncertainHold({
          room,
          plan,
          idempotencyKey: err.idempotencyKey ?? idempotencyKey,
        });
      } else if (err instanceof ApiProblemError) {
        setErrorMsg(
          err.problem.detail ??
            `Unable to hold room (${err.problem.errorCode ?? err.problem.status})`,
        );
      } else {
        setErrorMsg("Unexpected error creating room hold.");
      }
    } finally {
      setHoldingPlanId(null);
    }
  };

  if (loading || !hotel) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-80 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Gallery Banner */}
      <div className="overflow-hidden rounded-3xl border border-[#E5E2DC] bg-white shadow-sm">
        <div className="relative h-64 w-full bg-[#171717] sm:h-80">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={primaryImage}
            alt={hotel.name}
            width={800}
            height={500}
            onError={(event) => {
              const img = event.currentTarget;
              if (img.dataset.fallbackApplied === "true") return;
              img.dataset.fallbackApplied = "true";
              img.src = resolveHotelImage(undefined, hotel.hotelId);
            }}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-200">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {hotel.city}, {hotel.prefecture}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-white">
                  <Globe className="h-3 w-3" />
                  {hotel.timezone}
                </span>
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-4xl">
                {hotel.name}
              </h1>
              <p className="mt-1 text-xs text-stone-200">{hotel.address}</p>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-white/95 px-3.5 py-2 text-[#171717] shadow-sm">
              <Star className="h-4 w-4 fill-[#BF0000] text-[#BF0000]" />
              <span className="text-base font-bold">
                {hotel.guestRating.toFixed(1)}
              </span>
              <span className="text-xs text-[#52525B]">
                ({hotel.reviewCount} reviews)
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#52525B]">
              About This Property
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#171717]">
              {hotel.description}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {hotel.amenities.map((a) => (
                <span
                  key={a}
                  className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-1 text-xs font-medium text-[#171717]"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E2DC] bg-[#FAF9F7] p-4 lg:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
              Guest Details for Hold
            </h3>
            <div className="mt-3 space-y-2.5">
              <div>
                <label
                  htmlFor="hold-guest-name"
                  className="block text-[11px] font-medium text-[#52525B]"
                >
                  Primary Guest Name
                </label>
                <input
                  id="hold-guest-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-sm focus:border-[#BF0000] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="hold-guest-email"
                  className="block text-[11px] font-medium text-[#52525B]"
                >
                  Confirmation Email
                </label>
                <input
                  id="hold-guest-email"
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-sm focus:border-[#BF0000] focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-[#71717A]">
                Stay: {checkIn} → {checkOut} · {rooms} room · {guests} guests
              </p>
              {!user && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <p className="font-medium">
                    Sign in or register required to lock a room hold.
                  </p>
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="mt-1.5 font-semibold text-[#BF0000] underline hover:text-[#990000]"
                  >
                    Sign In / Register now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {uncertainHold && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Network uncertainty — server hold outcome is unknown.
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Your request timed out or lost connection before a response
                arrived. Retry safely with the preserved Idempotency-Key (
                <span className="font-mono">
                  {uncertainHold.idempotencyKey}
                </span>
                ) so you will not be double-booked.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={holdingPlanId !== null}
            onClick={() =>
              void handleHoldRoom(
                uncertainHold.room,
                uncertainHold.plan,
                uncertainHold.idempotencyKey,
              )
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Safe Retry (Same Idempotency-Key)
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#BF0000]"
        >
          {errorMsg}
        </div>
      )}

      {/* Room Types & Rate Plans */}
      <section className="mt-8 space-y-6">
        <h2 className="text-xl font-bold tracking-tight text-[#171717]">
          Available Rooms &amp; Rate Plans
        </h2>

        {hotel.roomTypes.map((room) => (
          <div
            key={room.roomTypeId}
            className="overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F3F1EC] bg-[#FAF9F7] px-6 py-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg font-semibold text-[#171717]">
                    {room.name}
                  </h3>
                  {room.availableRooms <= 2 && (
                    <span className="rounded-full bg-[#BF0000] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Only {room.availableRooms} room left!
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#52525B]">
                  {room.bedConfig} · {room.sizeSqm} m² · Max {room.maxGuests}{" "}
                  guests
                </p>
              </div>
              <span className="font-mono text-xs text-[#71717A]">
                {room.roomTypeId}
              </span>
            </div>

            <div className="divide-y divide-[#F3F1EC]">
              {room.ratePlans.map((plan) => {
                const planKey = `${room.roomTypeId}:${plan.ratePlanId}`;
                const isExpanded = expandedPlan === planKey;
                const dualTz = plan.freeCancellationCutoffUtc
                  ? formatDualTimezone(
                      plan.freeCancellationCutoffUtc,
                      hotel.timezone,
                    )
                  : null;

                return (
                  <div key={plan.ratePlanId} className="p-6">
                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-semibold text-[#171717]">
                            {plan.name}
                          </h4>
                          <span className="rounded-md bg-[#312E81]/10 px-2 py-0.5 text-[11px] font-semibold text-[#312E81]">
                            {plan.boardType}
                          </span>
                        </div>
                        <p className="text-xs text-[#52525B]">
                          {plan.cancellationType === "FREE_UNTIL_CUTOFF"
                            ? "Free cancellation before hotel local cutoff."
                            : plan.cancellationType === "PARTIAL_REFUND"
                              ? "Partial refund policy applies."
                              : "Non-refundable rate."}
                        </p>

                        {dualTz ? (
                          <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] text-emerald-900">
                            <CalendarClock className="h-3.5 w-3.5 text-emerald-700" />
                            <span>
                              <strong>Hotel JST:</strong> {dualTz.hotelLocal}
                            </span>
                            <span className="text-emerald-400">|</span>
                            <span>
                              <strong>Your TZ ({dualTz.guestTz}):</strong>{" "}
                              {dualTz.guestLocal}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Non-refundable upon confirmation
                          </div>
                        )}

                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPlan(isExpanded ? null : planKey)
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#312E81] hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                Hide nightly breakdown &amp; FX
                                <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                Show nightly breakdown &amp; FX
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-5 lg:justify-end">
                        <div className="text-right">
                          <div className="text-xs text-[#71717A]">
                            Subtotal {formatMoney(plan.subtotal)} + tax {formatMoney(plan.taxes)}
                          </div>
                          <div className="text-2xl font-bold tracking-tight text-[#171717]">
                            {formatMoney(plan.total)}
                          </div>
                          <div className="text-[11px] text-[#71717A]">
                            Total incl. taxes
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={holdingPlanId !== null}
                          onClick={() => void handleHoldRoom(room, plan)}
                          className="rounded-xl bg-[#BF0000] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#990000] disabled:opacity-50"
                        >
                          {holdingPlanId === planKey
                            ? "Locking Room..."
                            : "Hold Room for 10 min"}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {plan.nightlyBreakdown.map((night) => (
                            <div
                              key={night.date}
                              className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-[#52525B]">
                                {night.date}
                              </span>
                              <span className="font-semibold text-[#171717]">
                                {formatMoney(night.price)}
                              </span>
                            </div>
                          ))}
                        </div>
                        {plan.fxRateApplied && (
                          <p className="mt-3 text-[11px] text-[#71717A]">
                            FX Rate Applied: {plan.fxRateApplied} (captured {new Date(plan.fxCapturedAt).toLocaleString()})
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Recent Guest Reviews */}
      <section className="mt-10 rounded-2xl border border-[#E5E2DC] bg-white p-6">
        <h2 className="text-lg font-bold text-[#171717]">
          Recent Guest Reviews
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {hotel.recentReviews.map((rev) => (
            <div
              key={rev.reviewId}
              className="rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#171717]">
                  {rev.guestName}
                </span>
                <span className="rounded-md bg-[#312E81]/10 px-2 py-0.5 text-xs font-semibold text-[#312E81]">
                  ★ {rev.rating.toFixed(1)}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-[#171717]">
                {rev.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                {rev.comment}
              </p>
              <p className="mt-2 text-[11px] text-[#71717A]">
                Stayed {rev.stayedAt}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function HotelDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#71717A]">
          Loading property details...
        </div>
      }
    >
      <HotelDetailContent />
    </Suspense>
  );
}
