import { getAuthHeader } from "./auth";
import {
  mockCancelBooking,
  mockConfirmBooking,
  mockCreateHold,
  mockGetBooking,
  mockGetHotelDetail,
  mockGetOpsMetrics,
  mockListBookings,
  mockSearchHotels,
  mockSimulateLastRoomRace,
  mockValidateQuote,
} from "./mock-api";
import type {
  ApiCallMeta,
  BookingDto,
  BookingListResponse,
  CancelBookingRequest,
  CancelBookingResponse,
  ConfirmBookingRequest,
  CreateHoldRequest,
  CurrencyCode,
  HotelDetailResponse,
  OpsMetricsSummaryResponse,
  ProblemDetailError,
  QuoteValidateRequest,
  QuoteValidateResponse,
  SearchHotelsParams,
  SearchHotelsResponse,
  SimulateRaceRequest,
  SimulateRaceResponse,
} from "./types";

const LIVE_FETCH_TIMEOUT_MS = 10000;

export function normalizeApiBaseUrl(raw?: string): string {
  const base = (raw?.trim() || "http://localhost:8080").replace(/\/+$/, "");
  return base.replace(/\/api\/v1$/i, "");
}

export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL,
);

export type ApiMode = "live" | "demo";

type ModeListener = (mode: ApiMode) => void;
let currentMode: ApiMode = "live";
const listeners = new Set<ModeListener>();

export function getApiMode(): ApiMode {
  return currentMode;
}

export function setApiMode(mode: ApiMode): void {
  if (currentMode !== mode) {
    currentMode = mode;
    listeners.forEach((fn) => fn(mode));
  }
}

export function subscribeApiMode(fn: ModeListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export class ApiProblemError extends Error {
  problem: ProblemDetailError;
  constructor(problem: ProblemDetailError) {
    super(problem.detail ?? problem.title ?? `Request failed (${problem.status})`);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

export class IndeterminateMutationError extends Error {
  readonly code = "NETWORK_UNCERTAIN" as const;
  readonly operation: string;
  readonly idempotencyKey?: string;

  constructor(operation: string, idempotencyKey?: string, message?: string) {
    super(
      message ??
        `Network or timeout uncertainty during ${operation}; server outcome is uncertain.`,
    );
    this.name = "IndeterminateMutationError";
    this.operation = operation;
    this.idempotencyKey = idempotencyKey;
  }
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; replayed: boolean }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LIVE_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    const replayed = res.headers.get("X-Idempotency-Replayed") === "true";
    if (!res.ok) {
      let problem: ProblemDetailError = {
        status: res.status,
        title: res.statusText,
      };
      try {
        const parsed = (await res.json()) as Partial<ProblemDetailError>;
        problem = { ...problem, ...parsed, status: res.status };
      } catch {
        // Non-JSON error body
      }
      throw new ApiProblemError(problem);
    }
    const data = (await res.json()) as T;
    setApiMode("live");
    return { data, replayed };
  } finally {
    clearTimeout(timeout);
  }
}

function isNetworkFailure(err: unknown): boolean {
  if (err instanceof ApiProblemError) return false;
  return true;
}

async function withFallback<T>(
  liveCall: () => Promise<{ data: T; replayed: boolean }>,
  demoCall: () => Promise<{ data: T; meta: ApiCallMeta }>,
): Promise<{ data: T; meta: ApiCallMeta }> {
  if (currentMode === "demo") {
    return demoCall();
  }
  try {
    const res = await liveCall();
    return { data: res.data, meta: { replayed: res.replayed, mode: "live" } };
  } catch (err) {
    if (!isNetworkFailure(err)) {
      throw err;
    }
    setApiMode("demo");
    return demoCall();
  }
}

async function withMutationSafety<T>(
  operation: string,
  idempotencyKey: string | undefined,
  liveCall: () => Promise<{ data: T; replayed: boolean }>,
  demoCall: () => Promise<{ data: T; meta: ApiCallMeta }>,
): Promise<{ data: T; meta: ApiCallMeta }> {
  if (currentMode === "demo") {
    return demoCall();
  }
  try {
    const res = await liveCall();
    return { data: res.data, meta: { replayed: res.replayed, mode: "live" } };
  } catch (err) {
    if (err instanceof ApiProblemError) {
      throw err;
    }
    throw new IndeterminateMutationError(
      operation,
      idempotencyKey,
      err instanceof Error ? err.message : undefined,
    );
  }
}

function defaultDateStr(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function searchHotels(
  params: SearchHotelsParams,
): Promise<{ data: SearchHotelsResponse; meta: ApiCallMeta }> {
  const sp = new URLSearchParams();
  if (params.city) sp.set("city", params.city);
  if (params.prefecture) sp.set("prefecture", params.prefecture);
  sp.set("checkIn", params.checkIn ?? defaultDateStr(7));
  sp.set("checkOut", params.checkOut ?? defaultDateStr(9));
  if (params.guests !== undefined) sp.set("guests", String(params.guests));
  if (params.rooms !== undefined) sp.set("rooms", String(params.rooms));
  if (params.minPrice) sp.set("minPrice", params.minPrice);
  if (params.maxPrice) sp.set("maxPrice", params.maxPrice);
  if (params.minRating !== undefined)
    sp.set("minRating", String(params.minRating));
  if (params.amenities && params.amenities.length > 0)
    sp.set("amenities", params.amenities.join(","));
  if (params.cancellationType)
    sp.set("cancellationType", params.cancellationType);
  if (params.currency) sp.set("currency", params.currency);
  if (params.sort) sp.set("sort", params.sort);
  if (params.page !== undefined) sp.set("page", String(params.page));
  if (params.size !== undefined) sp.set("size", String(params.size));

  const qs = sp.toString();
  return withFallback(
    () => fetchJson<SearchHotelsResponse>(`/api/v1/search/hotels${qs ? `?${qs}` : ""}`),
    async () => ({
      data: await mockSearchHotels(params),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function getHotelDetail(
  hotelId: string,
  params: {
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    currency?: CurrencyCode;
  },
): Promise<{ data: HotelDetailResponse; meta: ApiCallMeta }> {
  const sp = new URLSearchParams();
  sp.set("checkIn", params.checkIn ?? defaultDateStr(7));
  sp.set("checkOut", params.checkOut ?? defaultDateStr(9));
  if (params.guests !== undefined) sp.set("guests", String(params.guests));
  if (params.rooms !== undefined) sp.set("rooms", String(params.rooms));
  if (params.currency) sp.set("currency", params.currency);
  const qs = sp.toString();

  return withFallback(
    () =>
      fetchJson<HotelDetailResponse>(
        `/api/v1/hotels/${encodeURIComponent(hotelId)}${qs ? `?${qs}` : ""}`,
      ),
    async () => ({
      data: await mockGetHotelDetail(hotelId, params),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function validateQuote(
  req: QuoteValidateRequest,
): Promise<{ data: QuoteValidateResponse; meta: ApiCallMeta }> {
  return withFallback(
    () =>
      fetchJson<QuoteValidateResponse>("/api/v1/quotes/validate", {
        method: "POST",
        body: JSON.stringify(req),
      }),
    async () => ({
      data: await mockValidateQuote(req),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function createHold(
  req: CreateHoldRequest,
  idempotencyKey: string,
): Promise<{ data: BookingDto; meta: ApiCallMeta }> {
  return withMutationSafety(
    "createHold",
    idempotencyKey,
    () =>
      fetchJson<BookingDto>("/api/v1/bookings/holds", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey,
          ...getAuthHeader(),
        },
        body: JSON.stringify(req),
      }),
    () => mockCreateHold(req, idempotencyKey),
  );
}

export async function confirmBooking(
  bookingId: string,
  req: ConfirmBookingRequest,
  idempotencyKey: string,
): Promise<{ data: BookingDto; meta: ApiCallMeta }> {
  return withMutationSafety(
    "confirmBooking",
    idempotencyKey,
    () =>
      fetchJson<BookingDto>(
        `/api/v1/bookings/${encodeURIComponent(bookingId)}/confirm`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": idempotencyKey,
            ...getAuthHeader(),
          },
          body: JSON.stringify(req),
        },
      ),
    () => mockConfirmBooking(bookingId, req, idempotencyKey),
  );
}

export async function cancelBooking(
  bookingId: string,
  req: CancelBookingRequest,
  idempotencyKey: string,
): Promise<{ data: CancelBookingResponse; meta: ApiCallMeta }> {
  return withMutationSafety(
    "cancelBooking",
    idempotencyKey,
    () =>
      fetchJson<CancelBookingResponse>(
        `/api/v1/bookings/${encodeURIComponent(bookingId)}/cancel`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": idempotencyKey,
            ...getAuthHeader(),
          },
          body: JSON.stringify(req),
        },
      ),
    () => mockCancelBooking(bookingId, req, idempotencyKey),
  );
}

export async function getBooking(
  bookingId: string,
): Promise<{ data: BookingDto; meta: ApiCallMeta }> {
  return withFallback(
    () =>
      fetchJson<BookingDto>(
        `/api/v1/bookings/${encodeURIComponent(bookingId)}`,
        {
          headers: {
            ...getAuthHeader(),
          },
        },
      ),
    async () => ({
      data: await mockGetBooking(bookingId),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function listBookings(
  guestEmail: string,
): Promise<{ data: BookingListResponse; meta: ApiCallMeta }> {
  const qs = guestEmail
    ? `?guestEmail=${encodeURIComponent(guestEmail)}`
    : "";
  return withFallback(
    () =>
      fetchJson<BookingListResponse>(`/api/v1/bookings${qs}`, {
        headers: {
          ...getAuthHeader(),
        },
      }),
    async () => ({
      data: await mockListBookings(guestEmail),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function getOpsMetrics(): Promise<{
  data: OpsMetricsSummaryResponse;
  meta: ApiCallMeta;
}> {
  return withFallback(
    () => fetchJson<OpsMetricsSummaryResponse>("/api/v1/ops/metrics-summary"),
    async () => ({
      data: await mockGetOpsMetrics(),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function simulateLastRoomRace(
  req: SimulateRaceRequest,
): Promise<{ data: SimulateRaceResponse; meta: ApiCallMeta }> {
  return withMutationSafety(
    "simulateLastRoomRace",
    undefined,
    () =>
      fetchJson<SimulateRaceResponse>("/api/v1/ops/simulate-last-room-race", {
        method: "POST",
        body: JSON.stringify(req),
      }),
    async () => ({
      data: await mockSimulateLastRoomRace(req),
      meta: { replayed: false, mode: "demo" },
    }),
  );
}

export async function probeLiveBackend(): Promise<boolean> {
  try {
    await fetchJson<OpsMetricsSummaryResponse>("/api/v1/ops/metrics-summary");
    setApiMode("live");
    return true;
  } catch {
    setApiMode("demo");
    return false;
  }
}
