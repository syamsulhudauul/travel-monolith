"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, RotateCcw, SlidersHorizontal, Zap } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { HotelCard } from "@/components/HotelCard";
import { SearchCard } from "@/components/SearchCard";
import { searchHotels } from "@/lib/api";
import type {
  CancellationType,
  SearchHotelsParams,
  SearchHotelsResponse,
} from "@/lib/types";

const AMENITY_OPTIONS = [
  "Onsen",
  "Breakfast",
  "WiFi",
  "Garden",
  "Tea Lounge",
  "Pool",
  "Sauna",
  "Gym",
];

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currency } = useCurrency();

  const initialCity = searchParams.get("city") ?? "";
  const initialCheckIn = searchParams.get("checkIn") ?? "";
  const initialCheckOut = searchParams.get("checkOut") ?? "";
  const initialRooms = Number(searchParams.get("rooms") ?? "1") || 1;
  const initialGuests = Number(searchParams.get("guests") ?? "2") || 2;

  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [rooms, setRooms] = useState(initialRooms);
  const [guests, setGuests] = useState(initialGuests);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState<number>(0);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [cancellationType, setCancellationType] = useState<
    CancellationType | ""
  >("");
  const [sort, setSort] =
    useState<SearchHotelsParams["sort"]>("RECOMMENDED");
  const [page, setPage] = useState(0);

  const [result, setResult] = useState<SearchHotelsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await searchHotels({
        city: city || undefined,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        rooms,
        guests,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        minRating: minRating > 0 ? minRating : undefined,
        amenities,
        cancellationType,
        currency,
        sort,
        page,
        size: 6,
      });
      setResult(res.data);
    } finally {
      setLoading(false);
    }
  }, [
    amenities,
    cancellationType,
    checkIn,
    checkOut,
    city,
    currency,
    guests,
    maxPrice,
    minPrice,
    minRating,
    page,
    rooms,
    sort,
  ]);

  useEffect(() => {
    void runSearch();
  }, [runSearch]);

  const toggleAmenity = (item: string) => {
    setPage(0);
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  };

  const resetFilters = () => {
    setCity("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating(0);
    setAmenities([]);
    setCancellationType("");
    setSort("RECOMMENDED");
    setPage(0);
    router.replace("/search");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <SearchCard
        initialCity={city}
        initialCheckIn={checkIn || undefined}
        initialCheckOut={checkOut || undefined}
        initialRooms={rooms}
        initialGuests={guests}
        onSearchSubmit={(next) => {
          setCity(next.city);
          setCheckIn(next.checkIn);
          setCheckOut(next.checkOut);
          setRooms(next.rooms);
          setGuests(next.guests);
          setPage(0);
        }}
      />

      {/* Performance Header Pill */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E2DC] bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold text-[#171717]">
            {result
              ? `${result.totalElements} ${result.totalElements === 1 ? "stay" : "stays"} found`
              : "Searching stays..."}
            {city ? ` in ${city}` : " across Japan"}
          </h1>
          {result && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                result.cacheStatus === "HIT"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : result.cacheStatus === "MISS"
                    ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                    : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              <Zap className="h-3 w-3" />
              Cache {result.cacheStatus} · {result.searchLatencyMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#71717A]" />
          <label htmlFor="sort-select" className="text-xs font-medium text-[#52525B]">
            Sort:
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SearchHotelsParams["sort"]);
              setPage(0);
            }}
            className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-1.5 text-xs font-semibold text-[#171717] focus:border-[#BF0000] focus:outline-none"
          >
            <option value="RECOMMENDED">Recommended</option>
            <option value="PRICE_ASC">Price: Low to High</option>
            <option value="PRICE_DESC">Price: High to Low</option>
            <option value="RATING_DESC">Guest Rating</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sticky Filter Sidebar */}
        <aside className="lg:col-span-3">
          <div className="sticky top-24 space-y-6 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                <Filter className="h-4 w-4 text-[#BF0000]" />
                Filters
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#BF0000] hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {/* Price Range */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Nightly Price ({currency})
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(0);
                  }}
                  className="w-full rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1.5 text-xs focus:border-[#BF0000] focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(0);
                  }}
                  className="w-full rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-1.5 text-xs focus:border-[#BF0000] focus:outline-none"
                />
              </div>
            </div>

            {/* Min Guest Rating */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Minimum Guest Rating
              </h2>
              <select
                value={minRating}
                onChange={(e) => {
                  setMinRating(Number(e.target.value));
                  setPage(0);
                }}
                className="mt-2 w-full rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-2.5 py-2 text-xs font-medium focus:border-[#BF0000] focus:outline-none"
              >
                <option value={0}>Any rating</option>
                <option value={4.5}>4.5+ Wonderful</option>
                <option value={4.7}>4.7+ Exceptional</option>
                <option value={4.9}>4.9+ Masterpiece</option>
              </select>
            </div>

            {/* Cancellation Policy */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Cancellation Policy
              </h2>
              <div className="mt-2 space-y-2 text-xs text-[#171717]">
                {[
                  { value: "", label: "All Policies" },
                  {
                    value: "FREE_UNTIL_CUTOFF",
                    label: "Free Cancellation (JST)",
                  },
                  { value: "PARTIAL_REFUND", label: "50% Partial Refund" },
                  { value: "NON_REFUNDABLE", label: "Advance Saver" },
                ].map((opt) => (
                  <label key={opt.value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="cancellation"
                      checked={cancellationType === opt.value}
                      onChange={() => {
                        setCancellationType(
                          opt.value as CancellationType | "",
                        );
                        setPage(0);
                      }}
                      className="accent-[#BF0000]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Amenities */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Amenities
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {AMENITY_OPTIONS.map((a) => (
                  <label key={a} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={amenities.includes(a)}
                      onChange={() => toggleAmenity(a)}
                      className="accent-[#BF0000]"
                    />
                    <span>{a}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="space-y-4 lg:col-span-9">
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-52 animate-pulse rounded-2xl border border-[#E5E2DC] bg-white"
                />
              ))}
            </div>
          ) : result && result.items.length > 0 ? (
            <>
              {result.items.map((hotel) => (
                <HotelCard
                  key={hotel.hotelId}
                  hotel={hotel}
                  checkIn={checkIn || undefined}
                  checkOut={checkOut || undefined}
                  rooms={rooms}
                  guests={guests}
                />
              ))}

              {/* Pagination */}
              {result.totalPages > 1 && (
                <div className="flex items-center justify-between rounded-2xl border border-[#E5E2DC] bg-white px-5 py-3">
                  <span className="text-xs text-[#52525B]">
                    Page {result.page + 1} of {result.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={result.page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      className="rounded-lg border border-[#E5E2DC] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={result.page + 1 >= result.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-lg border border-[#E5E2DC] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-[#E5E2DC] bg-white p-12 text-center">
              <h2 className="text-lg font-semibold text-[#171717]">
                No stays match your filters
              </h2>
              <p className="mt-1 text-sm text-[#52525B]">
                Try clearing price caps or selecting a different cancellation
                policy.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-xl bg-[#BF0000] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#990000]"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#71717A]">
          Loading search results...
        </div>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
