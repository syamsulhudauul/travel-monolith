import { resolveHotelImage } from "./images";
import {
  compareMoneyAmounts,
  convertFromJpyString,
  getFxSnapshotLabel,
} from "./money";
import type {
  ApiCallMeta,
  BookingDto,
  BookingListResponse,
  CancelBookingRequest,
  CancelBookingResponse,
  CancellationType,
  ConfirmBookingRequest,
  CreateHoldRequest,
  CurrencyCode,
  HotelDetailResponse,
  HotelSearchItem,
  LockStrategy,
  MoneyDto,
  OpsMetricsSummaryResponse,
  ProblemDetailError,
  QuoteValidateRequest,
  QuoteValidateResponse,
  RaceAttemptOutcome,
  SearchHotelsParams,
  SearchHotelsResponse,
  SimulateRaceRequest,
  SimulateRaceResponse,
} from "./types";

interface SeedHotel {
  hotelId: string;
  slug: string;
  name: string;
  description: string;
  city: string;
  prefecture: string;
  address: string;
  timezone: string;
  starRating: number;
  guestRating: number;
  reviewCount: number;
  imageUrl: string;
  amenities: string[];
  baseNightlyJpy: number;
  roomsRemaining: number;
  badgeText?: string;
  cancellationType: CancellationType;
  lastRoomTypeId: string;
  lastRoomName: string;
}

const SEED_HOTELS: SeedHotel[] = [
  {
    hotelId: "htl-tokyo-shinjuku",
    slug: "shinjuku-granbell-sky-ryokan",
    name: "Shinjuku Granbell Sky Ryokan",
    description:
      "Elevated contemporary ryokan overlooking Shinjuku's neon skyline and Meiji Jingu's cedar canopy. Features hinoki soaking tubs, artisanal kaiseki breakfast, and direct access to Shinjuku Station.",
    city: "Tokyo",
    prefecture: "Tokyo",
    address: "2-14-5 Kabukicho, Shinjuku-ku, Tokyo 160-0021",
    timezone: "Asia/Tokyo",
    starRating: 5,
    guestRating: 4.9,
    reviewCount: 1284,
    imageUrl: "/images/tokyo-shinjuku.svg",
    amenities: ["Onsen", "WiFi", "Breakfast", "Concierge", "Airport Shuttle"],
    baseNightlyJpy: 34000,
    roomsRemaining: 1,
    badgeText: "Only 1 room left!",
    cancellationType: "FREE_UNTIL_CUTOFF",
    lastRoomTypeId: "rt-lab-last-room",
    lastRoomName: "Skyline Hinoki Corner Suite",
  },
  {
    hotelId: "htl-kyoto-gion",
    slug: "gion-shirakawa-machiya-inn",
    name: "Gion Shirakawa Machiya Inn",
    description:
      "Restored 19th-century cedar townhouse tucked beside the willow-lined Shirakawa Canal. Quiet tatami suites, private moss garden views, and morning matcha ceremony.",
    city: "Kyoto",
    prefecture: "Kyoto",
    address: "68 Motoyoshicho, Higashiyama-ku, Kyoto 605-0087",
    timezone: "Asia/Tokyo",
    starRating: 5,
    guestRating: 4.9,
    reviewCount: 942,
    imageUrl: "/images/kyoto-gion.svg",
    amenities: ["Garden", "Tea Lounge", "WiFi", "Breakfast", "Yukata"],
    baseNightlyJpy: 42000,
    roomsRemaining: 2,
    badgeText: "Only 2 rooms left!",
    cancellationType: "FREE_UNTIL_CUTOFF",
    lastRoomTypeId: "rt-kyoto-machiya-suite",
    lastRoomName: "Shirakawa Garden Tatami Suite",
  },
  {
    hotelId: "htl-osaka-namba",
    slug: "namba-dotonbori-atelier-hotel",
    name: "Namba Dotonbori Atelier Hotel",
    description:
      "Crisp minimalist design steps from Dotonbori Canal and Kuromon Market. Soundproofed timber-accented rooms built for late-night culinary explorers.",
    city: "Osaka",
    prefecture: "Osaka",
    address: "1-7-12 Namba, Chuo-ku, Osaka 542-0076",
    timezone: "Asia/Tokyo",
    starRating: 4,
    guestRating: 4.7,
    reviewCount: 1610,
    imageUrl: "/images/osaka-namba.svg",
    amenities: ["WiFi", "Laundry", "Late Check-out", "Gym"],
    baseNightlyJpy: 21500,
    roomsRemaining: 6,
    cancellationType: "FREE_UNTIL_CUTOFF",
    lastRoomTypeId: "rt-osaka-canal-twin",
    lastRoomName: "Dotonbori Canal Deluxe Twin",
  },
  {
    hotelId: "htl-hakone-onsen",
    slug: "hakone-gora-kadan-sanctuary",
    name: "Hakone Gora Onsen Sanctuary",
    description:
      "Mountain hot-spring retreat fed by mineral-rich Owakudani volcanic waters. Open-air rotenburo baths framed by maple trees and distant Mt. Fuji silhouettes.",
    city: "Hakone",
    prefecture: "Kanagawa",
    address: "1300 Gora, Hakone-machi, Ashigarashimo-gun, Kanagawa 250-0408",
    timezone: "Asia/Tokyo",
    starRating: 5,
    guestRating: 4.9,
    reviewCount: 785,
    imageUrl: "/images/hakone-onsen.svg",
    amenities: ["Onsen", "Kaiseki", "Garden", "Spa", "WiFi"],
    baseNightlyJpy: 56000,
    roomsRemaining: 1,
    badgeText: "Only 1 room left!",
    cancellationType: "PARTIAL_REFUND",
    lastRoomTypeId: "rt-hakone-rotenburo",
    lastRoomName: "Private Rotenburo Mountain Villa",
  },
  {
    hotelId: "htl-sapporo-odori",
    slug: "sapporo-odori-nordic-house",
    name: "Sapporo Odori Nordic House",
    description:
      "Warm Hokkaido birch interiors overlooking Odori Park. Features a cedar sauna, Hokkaido dairy & seafood breakfast buffet, and ski-gear storage.",
    city: "Sapporo",
    prefecture: "Hokkaido",
    address: "4-2 Odorinishi, Chuo-ku, Sapporo, Hokkaido 060-0042",
    timezone: "Asia/Tokyo",
    starRating: 4,
    guestRating: 4.6,
    reviewCount: 643,
    imageUrl: "/images/sapporo-odori.svg",
    amenities: ["Sauna", "Breakfast", "WiFi", "Ski Storage"],
    baseNightlyJpy: 19800,
    roomsRemaining: 5,
    cancellationType: "FREE_UNTIL_CUTOFF",
    lastRoomTypeId: "rt-sapporo-park-king",
    lastRoomName: "Odori Park Birch King",
  },
  {
    hotelId: "htl-okinawa-naha",
    slug: "okinawa-naha-coral-terrace",
    name: "Okinawa Naha Coral Terrace",
    description:
      "Breezy Ryukyu limestone resort overlooking the East China Sea. Infinity saltwater pool, Awamori terrace bar, and 15 minutes from Naha Airport.",
    city: "Naha",
    prefecture: "Okinawa",
    address: "3-2-10 Tsuji, Naha, Okinawa 900-0037",
    timezone: "Asia/Tokyo",
    starRating: 5,
    guestRating: 4.8,
    reviewCount: 812,
    imageUrl: "/images/okinawa-naha.svg",
    amenities: ["Pool", "Ocean View", "Breakfast", "Spa", "WiFi"],
    baseNightlyJpy: 29500,
    roomsRemaining: 4,
    cancellationType: "FREE_UNTIL_CUTOFF",
    lastRoomTypeId: "rt-okinawa-coral-suite",
    lastRoomName: "Coral Horizon Terrace Suite",
  },
  {
    hotelId: "htl-kanazawa-kenroku",
    slug: "kanazawa-kenroku-craft-hotel",
    name: "Kanazawa Kenroku Craft Hotel",
    description:
      "Celebrates Ishikawa Kutani ceramics and gold-leaf craftsmanship just steps from Kenrokuen Garden and the Higashi Chaya geisha district.",
    city: "Kanazawa",
    prefecture: "Ishikawa",
    address: "1-9-18 Kenrokumachi, Kanazawa, Ishikawa 920-0936",
    timezone: "Asia/Tokyo",
    starRating: 4,
    guestRating: 4.8,
    reviewCount: 519,
    imageUrl: "/images/kanazawa-kenroku.svg",
    amenities: ["Garden", "Tea Lounge", "WiFi", "Breakfast"],
    baseNightlyJpy: 24000,
    roomsRemaining: 3,
    cancellationType: "PARTIAL_REFUND",
    lastRoomTypeId: "rt-kanazawa-craft-twin",
    lastRoomName: "Kenrokuen Artisan Twin",
  },
  {
    hotelId: "htl-fukuoka-hakata",
    slug: "fukuoka-hakata-riverfront-inn",
    name: "Fukuoka Hakata Riverfront Inn",
    description:
      "Calm riverside sanctuary along the Naka River, walking distance to Nakasu yatai stalls and Hakata Station Shinkansen gates.",
    city: "Fukuoka",
    prefecture: "Fukuoka",
    address: "2-6-30 Sumiyoshi, Hakata-ku, Fukuoka 812-0018",
    timezone: "Asia/Tokyo",
    starRating: 4,
    guestRating: 4.5,
    reviewCount: 734,
    imageUrl: "/images/fukuoka-hakata.svg",
    amenities: ["WiFi", "Breakfast", "Laundry", "Gym"],
    baseNightlyJpy: 16500,
    roomsRemaining: 8,
    cancellationType: "NON_REFUNDABLE",
    lastRoomTypeId: "rt-fukuoka-river-double",
    lastRoomName: "Naka River Standard Double",
  },
];

const PROMO_DISCOUNTS: Record<string, number> = {
  RAKUTEN10: 0.1,
  SAKURA15: 0.15,
  EARLYBIRD20: 0.2,
};

function computeNights(checkIn?: string, checkOut?: string): number {
  if (!checkIn || !checkOut) return 2;
  const start = Date.parse(checkIn);
  const end = Date.parse(checkOut);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 2;
  return Math.max(1, Math.min(30, Math.round((end - start) / 86400000)));
}

function buildNightlyBreakdown(
  baseNightlyJpy: number,
  checkIn: string,
  nights: number,
  rooms: number,
  currency: CurrencyCode,
) {
  const start = Number.isNaN(Date.parse(checkIn))
    ? new Date(Date.now() + 7 * 86400000)
    : new Date(checkIn);
  return Array.from({ length: nights }, (_, idx) => {
    const d = new Date(start.getTime() + idx * 86400000);
    const dateStr = d.toISOString().slice(0, 10);
    return {
      date: dateStr,
      price: convertFromJpyString(String(baseNightlyJpy * rooms), currency),
    };
  });
}

function buildCutoffUtc(checkIn: string): string {
  const parsed = Date.parse(checkIn);
  const base = Number.isNaN(parsed)
    ? new Date(Date.now() + 7 * 86400000)
    : new Date(parsed);
  // 18:00 JST on day before check-in => 09:00 UTC on day before check-in
  const cutoff = new Date(base.getTime() - 86400000);
  cutoff.setUTCHours(9, 0, 0, 0);
  return cutoff.toISOString();
}

export class MockApiProblemError extends Error {
  problem: ProblemDetailError;
  constructor(problem: ProblemDetailError) {
    super(problem.detail ?? problem.title ?? `HTTP ${problem.status}`);
    this.name = "MockApiProblemError";
    this.problem = problem;
  }
}

interface IdempotencyRecord {
  payloadSignature: string;
  response: unknown;
}

class MockApiStore {
  bookings = new Map<string, BookingDto>();
  idempotency = new Map<string, IdempotencyRecord>();
  searchCacheHits = 142;
  searchCacheMisses = 19;
  seenSearchKeys = new Set<string>();
  confirmedCount = 38;
  activeHoldsCount = 4;
  outboxPendingCount = 0;

  constructor() {
    this.seedInitialBooking();
  }

  private seedInitialBooking() {
    const now = new Date();
    const checkIn = new Date(now.getTime() + 14 * 86400000)
      .toISOString()
      .slice(0, 10);
    const checkOut = new Date(now.getTime() + 16 * 86400000)
      .toISOString()
      .slice(0, 10);
    const seeded: BookingDto = {
      bookingId: "bkg-demo-kyoto-001",
      bookingReference: "TB-KYT-88412",
      hotelId: "htl-kyoto-gion",
      hotelName: "Gion Shirakawa Machiya Inn",
      roomTypeId: "rt-kyoto-machiya-suite",
      roomTypeName: "Shirakawa Garden Tatami Suite",
      ratePlanId: "rp-free-breakfast",
      ratePlanName: "Flexible Rate + Kaiseki Breakfast",
      checkIn,
      checkOut,
      roomsCount: 1,
      guestsCount: 2,
      status: "CONFIRMED",
      guestName: "Kenji Takahashi",
      guestEmail: "guest@tabitravel.jp",
      total: { amount: "75600", currency: "JPY" },
      fxRateApplied: "1.000000",
      cancellationType: "FREE_UNTIL_CUTOFF",
      freeCancellationCutoffUtc: buildCutoffUtc(checkIn),
      holdExpiresAt: new Date(now.getTime() + 600000).toISOString(),
      version: 2,
      paymentAttemptId: "pay-demo-9910",
      createdAt: new Date(now.getTime() - 3600000).toISOString(),
      updatedAt: new Date(now.getTime() - 3500000).toISOString(),
    };
    this.bookings.set(seeded.bookingId, seeded);
  }
}

const store = new MockApiStore();

export function resetMockStoreForTests(): void {
  store.bookings.clear();
  store.idempotency.clear();
  store.seenSearchKeys.clear();
}

export async function mockSearchHotels(
  params: SearchHotelsParams,
): Promise<SearchHotelsResponse> {
  const currency: CurrencyCode = params.currency ?? "JPY";
  const nights = computeNights(params.checkIn, params.checkOut);
  const rooms = params.rooms ?? 1;
  const cacheKey = JSON.stringify(params);
  const isHit = store.seenSearchKeys.has(cacheKey);
  if (isHit) {
    store.searchCacheHits += 1;
  } else {
    store.seenSearchKeys.add(cacheKey);
    store.searchCacheMisses += 1;
  }

  let filtered = SEED_HOTELS.filter((h) => {
    if (params.city) {
      const q = params.city.trim().toLowerCase();
      const match =
        h.city.toLowerCase().includes(q) ||
        h.prefecture.toLowerCase().includes(q) ||
        h.name.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (params.prefecture) {
      if (h.prefecture.toLowerCase() !== params.prefecture.toLowerCase()) {
        return false;
      }
    }
    if (params.minRating && h.guestRating < params.minRating) return false;
    if (
      params.cancellationType &&
      h.cancellationType !== params.cancellationType
    ) {
      return false;
    }
    if (params.amenities && params.amenities.length > 0) {
      const lower = h.amenities.map((a) => a.toLowerCase());
      for (const reqAmenity of params.amenities) {
        if (!lower.includes(reqAmenity.toLowerCase())) return false;
      }
    }
    const nightly = convertFromJpyString(String(h.baseNightlyJpy), currency);
    if (
      params.minPrice &&
      compareMoneyAmounts(nightly.amount, params.minPrice) < 0
    ) {
      return false;
    }
    if (
      params.maxPrice &&
      compareMoneyAmounts(nightly.amount, params.maxPrice) > 0
    ) {
      return false;
    }
    return true;
  });

  const sort = params.sort ?? "RECOMMENDED";
  filtered = [...filtered].sort((a, b) => {
    if (sort === "PRICE_ASC") return a.baseNightlyJpy - b.baseNightlyJpy;
    if (sort === "PRICE_DESC") return b.baseNightlyJpy - a.baseNightlyJpy;
    if (sort === "RATING_DESC") return b.guestRating - a.guestRating;
    return b.guestRating * b.reviewCount - a.guestRating * a.reviewCount;
  });

  const page = Math.max(0, params.page ?? 0);
  const size = Math.max(1, params.size ?? 8);
  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const slice = filtered.slice(page * size, page * size + size);

  const items: HotelSearchItem[] = slice.map((h) => ({
    hotelId: h.hotelId,
    slug: h.slug,
    name: h.name,
    city: h.city,
    prefecture: h.prefecture,
    starRating: h.starRating,
    guestRating: h.guestRating,
    reviewCount: h.reviewCount,
    thumbnailUrl: resolveHotelImage(h.imageUrl, h.hotelId),
    amenities: h.amenities,
    lowestNightlyPrice: convertFromJpyString(String(h.baseNightlyJpy), currency),
    totalStayPrice: convertFromJpyString(
      String(h.baseNightlyJpy * nights * rooms),
      currency,
    ),
    availableRooms: h.roomsRemaining,
    cancellationType: h.cancellationType,
    highlights: h.badgeText ? [h.badgeText] : [],
  }));

  return {
    items,
    page,
    size,
    totalElements,
    totalPages,
    cacheStatus: isHit ? "HIT" : "MISS",
    searchLatencyMs: isHit ? 4 : 28,
  };
}

export async function mockGetHotelDetail(
  hotelId: string,
  params: {
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    currency?: CurrencyCode;
  },
): Promise<HotelDetailResponse> {
  const hotel =
    SEED_HOTELS.find((h) => h.hotelId === hotelId || h.slug === hotelId) ??
    SEED_HOTELS[0];
  const currency: CurrencyCode = params.currency ?? "JPY";
  const checkIn =
    params.checkIn ??
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const nights = computeNights(params.checkIn, params.checkOut);
  const rooms = params.rooms ?? 1;
  const cutoffUtc = buildCutoffUtc(checkIn);

  const flexTotalJpy = hotel.baseNightlyJpy * nights * rooms;
  const partialTotalJpy = Math.round(hotel.baseNightlyJpy * 0.9) * nights * rooms;
  const nonRefTotalJpy = Math.round(hotel.baseNightlyJpy * 0.82) * nights * rooms;

  return {
    hotelId: hotel.hotelId,
    slug: hotel.slug,
    name: hotel.name,
    description: hotel.description,
    city: hotel.city,
    prefecture: hotel.prefecture,
    address: hotel.address,
    timezone: hotel.timezone,
    starRating: hotel.starRating,
    guestRating: hotel.guestRating,
    reviewCount: hotel.reviewCount,
    images: [resolveHotelImage(hotel.imageUrl, hotel.hotelId)],
    amenities: hotel.amenities,
    roomTypes: [
      {
        roomTypeId: hotel.lastRoomTypeId,
        code: hotel.lastRoomTypeId.toUpperCase(),
        name: hotel.lastRoomName,
        description:
          "Signature architectural suite with hinoki soaking tub, shoji screens, and curated local tea service.",
        maxGuests: 3,
        bedConfig: "1 King or 2 Japanese Futon",
        sizeSqm: 44,
        availableRooms: hotel.roomsRemaining,
        ratePlans: [
          {
            ratePlanId: "rp-free-breakfast",
            name: "Flexible Rate + Artisanal Breakfast",
            boardType: "BREAKFAST",
            cancellationType: "FREE_UNTIL_CUTOFF",
            freeCancellationCutoffUtc: cutoffUtc,
            hotelTimezone: hotel.timezone,
            nightlyBreakdown: buildNightlyBreakdown(
              hotel.baseNightlyJpy,
              checkIn,
              nights,
              rooms,
              currency,
            ),
            subtotal: convertFromJpyString(String(flexTotalJpy), currency),
            taxes: convertFromJpyString(String(Math.round(flexTotalJpy * 0.1)), currency),
            total: convertFromJpyString(String(flexTotalJpy), currency),
            fxRateApplied: currency === "JPY" ? "1.000000" : getFxSnapshotLabel(currency),
            fxCapturedAt: new Date().toISOString(),
          },
          {
            ratePlanId: "rp-partial-room-only",
            name: "Standard Room Only (50% Refund)",
            boardType: "ROOM_ONLY",
            cancellationType: "PARTIAL_REFUND",
            freeCancellationCutoffUtc: cutoffUtc,
            hotelTimezone: hotel.timezone,
            nightlyBreakdown: buildNightlyBreakdown(
              Math.round(hotel.baseNightlyJpy * 0.9),
              checkIn,
              nights,
              rooms,
              currency,
            ),
            subtotal: convertFromJpyString(String(partialTotalJpy), currency),
            taxes: convertFromJpyString(String(Math.round(partialTotalJpy * 0.1)), currency),
            total: convertFromJpyString(String(partialTotalJpy), currency),
            fxRateApplied: currency === "JPY" ? "1.000000" : getFxSnapshotLabel(currency),
            fxCapturedAt: new Date().toISOString(),
          },
          {
            ratePlanId: "rp-non-refundable",
            name: "Advance Saver (Non-Refundable)",
            boardType: "ROOM_ONLY",
            cancellationType: "NON_REFUNDABLE",
            freeCancellationCutoffUtc: null,
            hotelTimezone: hotel.timezone,
            nightlyBreakdown: buildNightlyBreakdown(
              Math.round(hotel.baseNightlyJpy * 0.82),
              checkIn,
              nights,
              rooms,
              currency,
            ),
            subtotal: convertFromJpyString(String(nonRefTotalJpy), currency),
            taxes: convertFromJpyString(String(Math.round(nonRefTotalJpy * 0.1)), currency),
            total: convertFromJpyString(String(nonRefTotalJpy), currency),
            fxRateApplied: currency === "JPY" ? "1.000000" : getFxSnapshotLabel(currency),
            fxCapturedAt: new Date().toISOString(),
          },
        ],
      },
      {
        roomTypeId: `${hotel.lastRoomTypeId}-superior`,
        code: `${hotel.lastRoomTypeId.toUpperCase()}-SUP`,
        name: "Superior Japanese-Western Twin",
        description:
          "Balanced modern comfort with tatami seating nook, rain shower, and high-speed fiber Wi-Fi.",
        maxGuests: 2,
        bedConfig: "2 Semi-Double Beds",
        sizeSqm: 32,
        availableRooms: 4,
        ratePlans: [
          {
            ratePlanId: "rp-free-room-only",
            name: "Flexible Room Only",
            boardType: "ROOM_ONLY",
            cancellationType: "FREE_UNTIL_CUTOFF",
            freeCancellationCutoffUtc: cutoffUtc,
            hotelTimezone: hotel.timezone,
            nightlyBreakdown: buildNightlyBreakdown(
              Math.round(hotel.baseNightlyJpy * 0.78),
              checkIn,
              nights,
              rooms,
              currency,
            ),
            subtotal: convertFromJpyString(
              String(Math.round(hotel.baseNightlyJpy * 0.78) * nights * rooms),
              currency,
            ),
            taxes: convertFromJpyString(
              String(Math.round(hotel.baseNightlyJpy * 0.78 * 0.1) * nights * rooms),
              currency,
            ),
            total: convertFromJpyString(
              String(Math.round(hotel.baseNightlyJpy * 0.78) * nights * rooms),
              currency,
            ),
            fxRateApplied: currency === "JPY" ? "1.000000" : getFxSnapshotLabel(currency),
            fxCapturedAt: new Date().toISOString(),
          },
        ],
      },
    ],
    recentReviews: [
      {
        reviewId: "rev-1",
        guestName: "Aiko M.",
        rating: 5.0,
        title: "Impeccable omotenashi and serene interiors",
        comment:
          "The hinoki bath smelled wonderful after walking all day, and the breakfast tray felt like a Michelin ryokan.",
        stayedAt: "2026-11-18",
        createdAt: "2026-11-20T09:00:00Z",
      },
      {
        reviewId: "rev-2",
        guestName: "Daniel R.",
        rating: 4.8,
        title: "Quiet oasis right by transit",
        comment:
          "Transparent cancellation terms in both JST and my local time gave us total peace of mind.",
        stayedAt: "2026-12-03",
        createdAt: "2026-12-05T11:30:00Z",
      },
    ],
  };
}

function computeRatePlanJpy(
  hotel: SeedHotel,
  roomTypeId: string,
  ratePlanId: string,
): number {
  let multiplier = 1;
  if (roomTypeId.endsWith("-superior")) multiplier *= 0.78;
  if (ratePlanId === "rp-partial-room-only") multiplier *= 0.9;
  if (ratePlanId === "rp-non-refundable") multiplier *= 0.82;
  return Math.round(hotel.baseNightlyJpy * multiplier);
}

export async function mockValidateQuote(
  req: QuoteValidateRequest,
): Promise<QuoteValidateResponse> {
  const hotel =
    SEED_HOTELS.find((h) => h.hotelId === req.hotelId) ?? SEED_HOTELS[0];
  const nights = computeNights(req.checkIn, req.checkOut);
  const nightlyJpy = computeRatePlanJpy(hotel, req.roomTypeId, req.ratePlanId);
  const subtotalJpy = nightlyJpy * nights * req.rooms;
  const code = req.promoCode?.trim().toUpperCase() ?? "";
  const discountRate = PROMO_DISCOUNTS[code] ?? 0;
  const discountJpy = Math.round(subtotalJpy * discountRate);
  const finalJpy = subtotalJpy - discountJpy;

  const currentTotal = convertFromJpyString(String(finalJpy), req.currency);
  const discount = convertFromJpyString(String(discountJpy), req.currency);
  const previousTotal: MoneyDto | undefined = req.expectedTotalAmount
    ? { amount: req.expectedTotalAmount, currency: req.currency }
    : undefined;
  const priceChanged =
    previousTotal !== undefined &&
    compareMoneyAmounts(previousTotal.amount, currentTotal.amount) !== 0;

  return {
    quoteId: `q-${hotel.hotelId}-${Date.now()}`,
    valid: true,
    priceChanged,
    previousTotal,
    currentTotal,
    discount,
    promoApplied: discountRate > 0 ? code : undefined,
    availabilityOk: true,
    freeCancellationCutoffUtc:
      req.ratePlanId === "rp-non-refundable"
        ? null
        : buildCutoffUtc(req.checkIn),
    termsSummary:
      req.ratePlanId === "rp-non-refundable"
        ? "Non-refundable advance saver rate."
        : "Free cancellation until 18:00 JST 1 day before check-in.",
    expiresAt: new Date(Date.now() + 10 * 60000).toISOString(),
  };
}

export async function mockCreateHold(
  req: CreateHoldRequest,
  idempotencyKey: string,
): Promise<{ data: BookingDto; meta: ApiCallMeta }> {
  const sig = JSON.stringify(req);
  const existingIdem = store.idempotency.get(`hold:${idempotencyKey}`);
  if (existingIdem) {
    if (existingIdem.payloadSignature !== sig) {
      throw new MockApiProblemError({
        status: 409,
        title: "Idempotency Conflict",
        detail: "Idempotency-Key was reused with a different hold payload.",
        errorCode: "IDEMPOTENCY_CONFLICT",
      });
    }
    return {
      data: existingIdem.response as BookingDto,
      meta: { replayed: true, mode: "demo" },
    };
  }

  const quote = await mockValidateQuote({
    hotelId: req.hotelId,
    roomTypeId: req.roomTypeId,
    ratePlanId: req.ratePlanId,
    checkIn: req.checkIn,
    checkOut: req.checkOut,
    rooms: req.rooms,
    guests: req.guests,
    currency: req.currency,
    promoCode: req.promoCode,
    expectedTotalAmount: req.expectedTotalAmount,
  });

  if (quote.priceChanged) {
    throw new MockApiProblemError({
      status: 409,
      title: "Price Changed",
      detail: "Live inventory price changed since your search.",
      errorCode: "PRICE_CHANGED",
      currentTotal: quote.currentTotal,
    });
  }

  const hotel =
    SEED_HOTELS.find((h) => h.hotelId === req.hotelId) ?? SEED_HOTELS[0];
  const now = new Date();
  const bookingId = `bkg-${Math.random().toString(36).slice(2, 10)}`;
  const bookingRef = `TB-${hotel.city.slice(0, 3).toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`;
  const subtotalJpy =
    computeRatePlanJpy(hotel, req.roomTypeId, req.ratePlanId) *
    computeNights(req.checkIn, req.checkOut) *
    req.rooms;

  const cancellationType: CancellationType =
    req.ratePlanId === "rp-non-refundable"
      ? "NON_REFUNDABLE"
      : req.ratePlanId === "rp-partial-room-only"
        ? "PARTIAL_REFUND"
        : "FREE_UNTIL_CUTOFF";

  const booking: BookingDto = {
    bookingId,
    bookingReference: bookingRef,
    hotelId: hotel.hotelId,
    hotelName: hotel.name,
    roomTypeId: req.roomTypeId,
    roomTypeName: req.roomTypeId.endsWith("-superior")
      ? "Superior Japanese-Western Twin"
      : hotel.lastRoomName,
    ratePlanId: req.ratePlanId,
    ratePlanName:
      req.ratePlanId === "rp-non-refundable"
        ? "Advance Saver (Non-Refundable)"
        : req.ratePlanId === "rp-partial-room-only"
          ? "Standard Room Only (50% Refund)"
          : "Flexible Rate + Artisanal Breakfast",
    checkIn: req.checkIn,
    checkOut: req.checkOut,
    roomsCount: req.rooms,
    guestsCount: req.guests,
    status: "HOLD",
    guestName: req.guestName,
    guestEmail: req.guestEmail,
    total: quote.currentTotal,
    fxRateApplied: req.currency === "JPY" ? "1.000000" : getFxSnapshotLabel(req.currency),
    cancellationType,
    freeCancellationCutoffUtc: quote.freeCancellationCutoffUtc,
    holdExpiresAt: new Date(now.getTime() + 10 * 60000).toISOString(),
    version: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  store.bookings.set(bookingId, booking);
  store.activeHoldsCount += 1;
  store.idempotency.set(`hold:${idempotencyKey}`, {
    payloadSignature: sig,
    response: booking,
  });

  return { data: booking, meta: { replayed: false, mode: "demo" } };
}

export async function mockConfirmBooking(
  bookingId: string,
  req: ConfirmBookingRequest,
  idempotencyKey: string,
): Promise<{ data: BookingDto; meta: ApiCallMeta }> {
  const sig = JSON.stringify({ bookingId, ...req });
  const idemKey = `confirm:${bookingId}:${idempotencyKey}`;
  const existing = store.idempotency.get(idemKey);
  if (existing) {
    if (existing.payloadSignature !== sig) {
      throw new MockApiProblemError({
        status: 409,
        title: "Idempotency Conflict",
        detail: "Idempotency-Key reused with different confirmation payload.",
        errorCode: "IDEMPOTENCY_CONFLICT",
      });
    }
    return {
      data: existing.response as BookingDto,
      meta: { replayed: true, mode: "demo" },
    };
  }

  const booking = store.bookings.get(bookingId);
  if (!booking) {
    throw new MockApiProblemError({
      status: 404,
      title: "Booking Not Found",
      detail: `Booking ${bookingId} was not found.`,
    });
  }
  if (booking.version !== req.expectedVersion) {
    throw new MockApiProblemError({
      status: 409,
      title: "Optimistic Lock Conflict",
      detail: `Expected version ${req.expectedVersion}, actual ${booking.version}.`,
      errorCode: "VERSION_CONFLICT",
    });
  }
  if (Date.now() > Date.parse(booking.holdExpiresAt)) {
    throw new MockApiProblemError({
      status: 409,
      title: "Hold Expired",
      detail: "Your 10-minute room hold has expired.",
      errorCode: "HOLD_EXPIRED",
    });
  }

  const outcome = req.simulatePaymentOutcome ?? "SUCCESS";
  if (outcome === "DECLINED") {
    throw new MockApiProblemError({
      status: 402,
      title: "Payment Declined",
      detail: "Card issuer declined the authorization request.",
      errorCode: "PAYMENT_DECLINED",
    });
  }

  const updated: BookingDto = {
    ...booking,
    status: outcome === "TIMEOUT" ? "PAYMENT_PENDING" : "CONFIRMED",
    version: booking.version + 1,
    paymentAttemptId: `pay-${idempotencyKey.slice(0, 8)}`,
    updatedAt: new Date().toISOString(),
  };
  store.bookings.set(bookingId, updated);
  if (updated.status === "CONFIRMED") {
    store.confirmedCount += 1;
    store.activeHoldsCount = Math.max(0, store.activeHoldsCount - 1);
  }
  store.idempotency.set(idemKey, {
    payloadSignature: sig,
    response: updated,
  });

  return { data: updated, meta: { replayed: false, mode: "demo" } };
}

export async function mockCancelBooking(
  bookingId: string,
  req: CancelBookingRequest,
  idempotencyKey: string,
): Promise<{ data: CancelBookingResponse; meta: ApiCallMeta }> {
  const sig = JSON.stringify({ bookingId, ...req });
  const idemKey = `cancel:${bookingId}:${idempotencyKey}`;
  const existing = store.idempotency.get(idemKey);
  if (existing) {
    if (existing.payloadSignature !== sig) {
      throw new MockApiProblemError({
        status: 409,
        title: "Idempotency Conflict",
        detail: "Idempotency-Key conflict on cancel.",
        errorCode: "IDEMPOTENCY_CONFLICT",
      });
    }
    return {
      data: existing.response as CancelBookingResponse,
      meta: { replayed: true, mode: "demo" },
    };
  }

  const booking = store.bookings.get(bookingId);
  if (!booking) {
    throw new MockApiProblemError({
      status: 404,
      title: "Booking Not Found",
      detail: `Booking ${bookingId} not found.`,
    });
  }

  const nowIso = new Date().toISOString();
  const isFree =
    booking.cancellationType === "FREE_UNTIL_CUTOFF" &&
    booking.freeCancellationCutoffUtc !== null &&
    Date.now() < Date.parse(booking.freeCancellationCutoffUtc);

  let decision: CancelBookingResponse["cancellationDecision"];
  if (booking.cancellationType === "NON_REFUNDABLE") {
    decision = {
      outcome: "DENIED",
      penaltyAmount: booking.total,
      reason: "Non-refundable Advance Saver rate is ineligible for refund.",
      evaluatedAtUtc: nowIso,
    };
  } else if (isFree) {
    decision = {
      outcome: "REFUND",
      refundAmount: booking.total,
      reason: "Cancelled before hotel local JST free-cancellation cutoff.",
      evaluatedAtUtc: nowIso,
    };
  } else {
    const half = Math.round(Number(booking.total.amount) * 0.5);
    decision = {
      outcome: "REFUND",
      refundAmount: {
        amount: String(half),
        currency: booking.total.currency,
      },
      penaltyAmount: {
        amount: String(Number(booking.total.amount) - half),
        currency: booking.total.currency,
      },
      reason: "Partial 50% refund applied under rate plan policy.",
      evaluatedAtUtc: nowIso,
    };
  }

  const updated: BookingDto = {
    ...booking,
    status: "CANCELLED",
    version: booking.version + 1,
    updatedAt: nowIso,
  };
  store.bookings.set(bookingId, updated);
  const res: CancelBookingResponse = {
    booking: updated,
    cancellationDecision: decision,
  };
  store.idempotency.set(idemKey, { payloadSignature: sig, response: res });
  return { data: res, meta: { replayed: false, mode: "demo" } };
}

export async function mockGetBooking(bookingId: string): Promise<BookingDto> {
  const b = store.bookings.get(bookingId);
  if (!b) {
    throw new MockApiProblemError({
      status: 404,
      title: "Booking Not Found",
      detail: `Booking ${bookingId} not found.`,
    });
  }
  return b;
}

export async function mockListBookings(
  guestEmail: string,
): Promise<BookingListResponse> {
  const normalized = guestEmail.trim().toLowerCase();
  const items = Array.from(store.bookings.values())
    .filter((b) =>
      normalized ? b.guestEmail.toLowerCase().includes(normalized) : true,
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { items, total: items.length };
}

export async function mockGetOpsMetrics(): Promise<OpsMetricsSummaryResponse> {
  return {
    outboxPendingCount: store.outboxPendingCount,
    outboxFailedCount: 0,
    outboxOldestAgeSeconds: store.outboxPendingCount > 0 ? 1.4 : 0,
    activeHoldsCount: store.activeHoldsCount,
    confirmedBookingsCount: store.confirmedCount,
    cacheHits: store.searchCacheHits,
    cacheMisses: store.searchCacheMisses,
    dbPoolActive: 3,
    dbPoolMax: 20,
  };
}

export async function mockSimulateLastRoomRace(
  req: SimulateRaceRequest,
): Promise<SimulateRaceResponse> {
  const count = Math.max(2, Math.min(50, req.concurrentRequests));
  const strategy: LockStrategy = req.lockStrategy ?? "CONDITIONAL";
  const roomTypeId = req.roomTypeId ?? "rt-lab-last-room";
  const stayDate =
    req.stayDate ??
    new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);

  const winnerIndex = Math.floor(Math.random() * count);
  const outcomes: RaceAttemptOutcome[] = Array.from({ length: count }, (_, i) =>
    i === winnerIndex
      ? {
          attempt: i + 1,
          status: "SUCCEEDED",
          bookingReference: `TB-LAB-${1000 + i}`,
        }
      : {
          attempt: i + 1,
          status: "SOLD_OUT",
          errorCode: "SOLD_OUT",
        },
  );

  return {
    roomTypeId,
    stayDate,
    lockStrategy: strategy,
    requested: count,
    succeeded: 1,
    soldOut: count - 1,
    errors: 0,
    oversold: 0,
    durationMs: strategy === "PESSIMISTIC" ? 42 + count * 3 : 18 + count * 2,
    outcomes,
  };
}

/**
 * Helper to update a booking's total in demo mode so users can test Price-Drift Revalidation.
 */
export function mockUpdateBookingTotalForPriceDrift(
  bookingId: string,
  newAmount: string,
): void {
  const b = store.bookings.get(bookingId);
  if (!b) return;
  store.bookings.set(bookingId, {
    ...b,
    total: { ...b.total, amount: newAmount },
  });
}
