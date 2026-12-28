"use client";

import Link from "next/link";
import { MapPin, ShieldCheck, Star } from "lucide-react";
import { resolveHotelImage } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import type { HotelSearchItem } from "@/lib/types";

export function HotelCard({
  hotel,
  checkIn,
  checkOut,
  rooms,
  guests,
}: {
  hotel: HotelSearchItem;
  checkIn?: string;
  checkOut?: string;
  rooms?: number;
  guests?: number;
}) {
  const sp = new URLSearchParams();
  if (checkIn) sp.set("checkIn", checkIn);
  if (checkOut) sp.set("checkOut", checkOut);
  if (rooms) sp.set("rooms", String(rooms));
  if (guests) sp.set("guests", String(guests));
  const qs = sp.toString();

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md sm:flex-row">
      <div className="relative h-52 w-full shrink-0 overflow-hidden bg-[#F3F1EC] sm:h-auto sm:w-64">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolveHotelImage(hotel.thumbnailUrl, hotel.hotelId)}
          alt={hotel.name}
          width={800}
          height={500}
          onError={(event) => {
            const img = event.currentTarget;
            if (img.dataset.fallbackApplied === "true") return;
            img.dataset.fallbackApplied = "true";
            img.src = resolveHotelImage(undefined, hotel.hotelId);
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {hotel.availableRooms <= 2 && (
          <span className="absolute left-3 top-3 rounded-full bg-[#BF0000] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
            {`Only ${hotel.availableRooms} left!`}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                <MapPin className="h-3.5 w-3.5 text-[#BF0000]" />
                <span>
                  {hotel.city}, {hotel.prefecture}
                </span>
                <span>·</span>
                <span>{"★".repeat(hotel.starRating)}</span>
              </div>
              <h3 className="mt-1 text-lg font-semibold text-[#171717] group-hover:text-[#BF0000]">
                <Link href={`/hotels/${hotel.hotelId}${qs ? `?${qs}` : ""}`}>
                  {hotel.name}
                </Link>
              </h3>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg bg-[#312E81]/10 px-2.5 py-1 text-xs font-semibold text-[#312E81]">
              <Star className="h-3.5 w-3.5 fill-current" />
              <span>{hotel.guestRating.toFixed(1)}</span>
              <span className="font-normal text-[#52525B]">
                ({hotel.reviewCount})
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {hotel.amenities.slice(0, 5).map((a) => (
              <span
                key={a}
                className="rounded-md border border-[#E5E2DC] bg-[#FAF9F7] px-2 py-0.5 text-[11px] font-medium text-[#52525B]"
              >
                {a}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-[#F3F1EC] pt-4">
          <div className="flex items-center gap-1.5 text-xs font-medium">
            {hotel.cancellationType === "FREE_UNTIL_CUTOFF" ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                Free cancellation before JST cutoff
              </span>
            ) : hotel.cancellationType === "PARTIAL_REFUND" ? (
              <span className="text-amber-700">50% partial refund policy</span>
            ) : (
              <span className="text-[#71717A]">Advance Saver · Non-refundable</span>
            )}
          </div>

          <div className="flex items-end gap-4">
            <div className="text-right">
              <div className="text-xs text-[#71717A]">
                {formatMoney(hotel.lowestNightlyPrice)} / night
              </div>
              <div className="text-xl font-bold tracking-tight text-[#171717]">
                {formatMoney(hotel.totalStayPrice)}
              </div>
              <div className="text-[11px] text-[#71717A]">Total stay</div>
            </div>
            <Link
              href={`/hotels/${hotel.hotelId}${qs ? `?${qs}` : ""}`}
              className="rounded-xl bg-[#BF0000] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#990000]"
            >
              View Rooms
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
