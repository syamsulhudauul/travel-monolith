"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, MapPin, Search, Users } from "lucide-react";

const CITIES = [
  "",
  "Tokyo",
  "Kyoto",
  "Osaka",
  "Hakone",
  "Sapporo",
  "Naha",
  "Kanazawa",
  "Fukuoka",
];

export interface SearchCardProps {
  initialCity?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialRooms?: number;
  initialGuests?: number;
  onSearchSubmit?: (params: {
    city: string;
    checkIn: string;
    checkOut: string;
    rooms: number;
    guests: number;
  }) => void;
}

function defaultDateOffset(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export function SearchCard({
  initialCity = "",
  initialCheckIn = defaultDateOffset(7),
  initialCheckOut = defaultDateOffset(9),
  initialRooms = 1,
  initialGuests = 2,
  onSearchSubmit,
}: SearchCardProps) {
  const router = useRouter();
  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [rooms, setRooms] = useState(initialRooms);
  const [guests, setGuests] = useState(initialGuests);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkIn && checkOut && checkOut <= checkIn) {
      setError("Check-out date must be after check-in date.");
      return;
    }
    setError(null);

    if (onSearchSubmit) {
      onSearchSubmit({ city, checkIn, checkOut, rooms, guests });
      return;
    }

    const sp = new URLSearchParams();
    if (city) sp.set("city", city);
    if (checkIn) sp.set("checkIn", checkIn);
    if (checkOut) sp.set("checkOut", checkOut);
    sp.set("rooms", String(rooms));
    sp.set("guests", String(guests));
    router.push(`/search?${sp.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-lg shadow-stone-900/5 sm:p-6"
      aria-label="Search Japanese stays"
    >
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-end">
        <div className="md:col-span-3">
          <label
            htmlFor="search-city"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#BF0000]" />
            Destination
          </label>
          <select
            id="search-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium text-[#171717] transition-colors focus:border-[#BF0000] focus:bg-white focus:outline-none"
          >
            <option value="">All Japan Destinations</option>
            {CITIES.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-checkin"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#BF0000]" />
            Check-in
          </label>
          <input
            id="search-checkin"
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium text-[#171717] focus:border-[#BF0000] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-checkout"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#BF0000]" />
            Check-out
          </label>
          <input
            id="search-checkout"
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium text-[#171717] focus:border-[#BF0000] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 md:col-span-3">
          <div>
            <label
              htmlFor="search-rooms"
              className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
            >
              Rooms
            </label>
            <select
              id="search-rooms"
              value={rooms}
              onChange={(e) => setRooms(Number(e.target.value))}
              className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2.5 text-sm font-medium text-[#171717] focus:border-[#BF0000] focus:bg-white focus:outline-none"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "Room" : "Rooms"}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="search-guests"
              className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#52525B]"
            >
              <Users className="h-3.5 w-3.5 text-[#BF0000]" />
              Guests
            </label>
            <select
              id="search-guests"
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2.5 text-sm font-medium text-[#171717] focus:border-[#BF0000] focus:bg-white focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "Guest" : "Guests"}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-[#BF0000]">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-col items-stretch justify-between gap-3 border-t border-[#F3F1EC] pt-4 sm:flex-row sm:items-center">
        <p className="text-xs text-[#71717A]">
          Real-time inventory across 8 signature Japanese ryokans &amp; city
          hotels
        </p>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#BF0000] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#990000] focus:outline-none focus:ring-2 focus:ring-[#BF0000] focus:ring-offset-2"
        >
          <Search className="h-4 w-4" />
          Search Stays
        </button>
      </div>
    </form>
  );
}
