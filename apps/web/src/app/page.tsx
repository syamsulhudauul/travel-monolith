"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { SearchCard } from "@/components/SearchCard";
import { searchHotels } from "@/lib/api";
import { resolveHotelImage } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import type { HotelSearchItem } from "@/lib/types";

const DESTINATIONS = [
  {
    city: "Tokyo",
    subtitle: "Shinjuku Sky Ryokans",
    image: "/images/tokyo-shinjuku.svg",
  },
  {
    city: "Kyoto",
    subtitle: "Gion Heritage Machiya",
    image: "/images/kyoto-gion.svg",
  },
  {
    city: "Osaka",
    subtitle: "Dotonbori Culinary Stays",
    image: "/images/osaka-namba.svg",
  },
  {
    city: "Hakone",
    subtitle: "Fuji-View Onsen Retreats",
    image: "/images/hakone-onsen.svg",
  },
  {
    city: "Sapporo",
    subtitle: "Odori Birch & Sauna",
    image: "/images/sapporo-odori.svg",
  },
  {
    city: "Naha",
    subtitle: "Okinawa Coral Terraces",
    image: "/images/okinawa-naha.svg",
  },
];

const TRUST_GUARANTEES = [
  {
    icon: Lock,
    title: "Zero Double-Booking",
    desc: "Atomic DB conditional & pessimistic inventory locks prevent overselling even on the final room.",
  },
  {
    icon: RefreshCw,
    title: "Live Checkout Price Revalidation",
    desc: "Every checkout revalidates live quotes before payment and surfaces price drift transparently.",
  },
  {
    icon: Clock,
    title: "Timezone-Aware Free Cancellation",
    desc: "Cutoffs evaluated deterministically in hotel local JST alongside your browser timezone.",
  },
  {
    icon: ShieldCheck,
    title: "Idempotent Safe Retries",
    desc: "Stable UUID v4 Idempotency-Keys ensure retrying a timed-out payment never double-charges.",
  },
];

export default function HomePage() {
  const { currency } = useCurrency();
  const [featured, setFeatured] = useState<HotelSearchItem[]>([]);

  useEffect(() => {
    let active = true;
    searchHotels({ currency, sort: "RATING_DESC", size: 4 })
      .then((res) => {
        if (active) setFeatured(res.data.items);
      })
      .catch(() => {
        // Handled by dual-mode fallback
      });
    return () => {
      active = false;
    };
  }, [currency]);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[#E5E2DC] bg-gradient-to-b from-[#171717] via-[#1E1B4B] to-[#292524] text-white">
        <div className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium tracking-wide text-amber-200 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Curated Omotenashi Stays Across Japan
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Serene ryokans &amp; city sanctuaries,{" "}
              <span className="text-amber-200">guaranteed to the last room.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-300 sm:text-lg">
              Explore handpicked stays from Kyoto&apos;s willow canals to
              Hakone&apos;s volcanic hot springs—backed by real-time inventory
              locks and transparent JST cancellation cutoffs.
            </p>
          </div>
        </div>
      </section>

      {/* Elevated Search Card */}
      <section className="mx-auto -mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <SearchCard />
      </section>

      {/* Trust Strip */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_GUARANTEES.map((g) => {
            const Icon = g.icon;
            return (
              <div
                key={g.title}
                className="rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#BF0000]/10 text-[#BF0000]">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-[#171717]">
                  {g.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                  {g.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171717]">
              Popular Destinations
            </h2>
            <p className="mt-1 text-sm text-[#52525B]">
              Six iconic regions from Hokkaido snow pines to Okinawa coral reefs
            </p>
          </div>
          <Link
            href="/search"
            className="hidden items-center gap-1 text-sm font-semibold text-[#BF0000] hover:underline sm:inline-flex"
          >
            Explore all 8 properties
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map((d) => (
            <Link
              key={d.city}
              href={`/search?city=${encodeURIComponent(d.city)}`}
              className="group relative overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="h-44 overflow-hidden bg-[#F3F1EC]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveHotelImage(d.image)}
                  alt={d.city}
                  width={800}
                  height={500}
                  onError={(event) => {
                    const img = event.currentTarget;
                    if (img.dataset.fallbackApplied === "true") return;
                    img.dataset.fallbackApplied = "true";
                    img.src = resolveHotelImage();
                  }}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex items-center justify-between p-4">
                <div>
                  <h3 className="text-base font-semibold text-[#171717] group-hover:text-[#BF0000]">
                    {d.city}
                  </h3>
                  <p className="text-xs text-[#71717A]">{d.subtitle}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-[#71717A] transition-transform group-hover:translate-x-1 group-hover:text-[#BF0000]" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Stays */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171717]">
              Featured Signature Stays
            </h2>
            <p className="mt-1 text-sm text-[#52525B]">
              Highest guest-rated ryokans &amp; boutique hotels
            </p>
          </div>
          <Link
            href="/ops"
            className="text-xs font-semibold text-[#312E81] hover:underline"
          >
            Test Last-Room Concurrency in Scale Lab →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((hotel) => (
            <Link
              key={hotel.hotelId}
              href={`/hotels/${hotel.hotelId}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="relative h-40 bg-[#F3F1EC]">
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
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-[#BF0000] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    Only {hotel.availableRooms} left!
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="text-[11px] font-medium text-[#71717A]">
                    {hotel.city} · ★ {hotel.guestRating.toFixed(1)}
                  </div>
                  <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-[#171717] group-hover:text-[#BF0000]">
                    {hotel.name}
                  </h3>
                </div>
                <div className="mt-4 border-t border-[#F3F1EC] pt-3">
                  <span className="text-base font-bold text-[#171717]">
                    {formatMoney(hotel.lowestNightlyPrice)}
                  </span>
                  <span className="text-xs text-[#71717A]"> / night</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
