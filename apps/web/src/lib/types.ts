export type CurrencyCode = "JPY" | "USD" | "IDR";

export type CancellationType =
  | "FREE_UNTIL_CUTOFF"
  | "PARTIAL_REFUND"
  | "NON_REFUNDABLE";

export type BookingStatus =
  | "HOLD"
  | "PAYMENT_PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "EXPIRED";

export type LockStrategy = "CONDITIONAL" | "PESSIMISTIC";

export type PaymentOutcome = "SUCCESS" | "DECLINED" | "TIMEOUT";

export type CacheStatus = "HIT" | "MISS" | "BYPASS";

export interface MoneyDto {
  amount: string;
  currency: CurrencyCode;
}

export interface HotelSearchItem {
  hotelId: string;
  slug: string;
  name: string;
  city: string;
  prefecture: string;
  starRating: number;
  guestRating: number;
  reviewCount: number;
  thumbnailUrl: string;
  amenities: string[];
  lowestNightlyPrice: MoneyDto;
  totalStayPrice: MoneyDto;
  availableRooms: number;
  cancellationType: CancellationType;
  highlights: string[];
}

export interface SearchHotelsResponse {
  items: HotelSearchItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  cacheStatus: CacheStatus;
  searchLatencyMs: number;
}

export interface SearchHotelsParams {
  city?: string;
  prefecture?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
  minPrice?: string;
  maxPrice?: string;
  minRating?: number;
  amenities?: string[];
  cancellationType?: CancellationType | "";
  currency?: CurrencyCode;
  sort?: "RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC" | "RATING_DESC";
  page?: number;
  size?: number;
}

export interface NightlyBreakdownItem {
  date: string;
  price: MoneyDto;
}

export interface RatePlanDto {
  ratePlanId: string;
  name: string;
  boardType: string;
  cancellationType: CancellationType;
  freeCancellationCutoffUtc: string | null;
  freeCancellationCutoffHotelLocal?: string;
  hotelTimezone?: string;
  nightlyBreakdown: NightlyBreakdownItem[];
  subtotal: MoneyDto;
  taxes: MoneyDto;
  total: MoneyDto;
  fxRateApplied: string;
  fxCapturedAt: string;
}

export interface RoomTypeDto {
  roomTypeId: string;
  code: string;
  name: string;
  description: string;
  maxGuests: number;
  bedConfig: string;
  sizeSqm: number;
  availableRooms: number;
  ratePlans: RatePlanDto[];
}

export interface GuestReviewDto {
  reviewId: string;
  guestName: string;
  rating: number;
  title: string;
  comment: string;
  stayedAt: string;
  createdAt: string;
}

export interface HotelDetailResponse {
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
  images: string[];
  amenities: string[];
  roomTypes: RoomTypeDto[];
  recentReviews: GuestReviewDto[];
}

export interface QuoteValidateRequest {
  hotelId: string;
  roomTypeId: string;
  ratePlanId: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  currency: CurrencyCode;
  promoCode?: string;
  expectedTotalAmount?: string;
}

export interface QuoteValidateResponse {
  quoteId: string;
  valid: boolean;
  priceChanged: boolean;
  previousTotal?: MoneyDto;
  currentTotal: MoneyDto;
  discount: MoneyDto;
  promoApplied?: string;
  availabilityOk: boolean;
  freeCancellationCutoffUtc: string | null;
  termsSummary: string;
  expiresAt: string;
}

export interface CreateHoldRequest {
  hotelId: string;
  roomTypeId: string;
  ratePlanId: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  currency: CurrencyCode;
  promoCode?: string;
  expectedTotalAmount: string;
  guestName: string;
  guestEmail: string;
  lockStrategy?: LockStrategy;
}

export interface BookingDto {
  bookingId: string;
  bookingReference: string;
  hotelId: string;
  hotelName: string;
  roomTypeId: string;
  roomTypeName: string;
  ratePlanId: string;
  ratePlanName: string;
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  guestsCount: number;
  status: BookingStatus;
  guestName: string;
  guestEmail: string;
  total: MoneyDto;
  fxRateApplied?: string;
  cancellationType: CancellationType;
  freeCancellationCutoffUtc: string | null;
  holdExpiresAt: string;
  version: number;
  paymentAttemptId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConfirmBookingRequest {
  expectedVersion: number;
  paymentMethodToken: string;
  simulatePaymentOutcome?: PaymentOutcome;
}

export interface CancelBookingRequest {
  reason?: string;
}

export interface CancellationDecisionDto {
  outcome: "REFUND" | "DENIED";
  refundAmount?: MoneyDto;
  penaltyAmount?: MoneyDto;
  reason: string;
  evaluatedAtUtc: string;
}

export interface CancelBookingResponse {
  booking: BookingDto;
  cancellationDecision: CancellationDecisionDto;
}

export interface BookingListResponse {
  items: BookingDto[];
  total: number;
}

export interface OpsMetricsSummaryResponse {
  outboxPendingCount: number;
  outboxFailedCount: number;
  outboxOldestAgeSeconds: number;
  activeHoldsCount: number;
  confirmedBookingsCount: number;
  cacheHits: number;
  cacheMisses: number;
  dbPoolActive: number;
  dbPoolMax: number;
}

export interface SimulateRaceRequest {
  roomTypeId?: string;
  stayDate?: string;
  concurrentRequests: number;
  lockStrategy?: LockStrategy;
}

export interface RaceAttemptOutcome {
  attempt: number;
  status: "SUCCEEDED" | "SOLD_OUT" | "ERROR";
  bookingReference?: string;
  errorCode?: string;
}

export interface SimulateRaceResponse {
  roomTypeId: string;
  stayDate: string;
  lockStrategy: LockStrategy;
  requested: number;
  succeeded: number;
  soldOut: number;
  errors: number;
  oversold: number;
  durationMs: number;
  outcomes: RaceAttemptOutcome[];
}

export interface ProblemDetailError {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  errorCode?: string;
  currentTotal?: MoneyDto;
}

export interface ApiCallMeta {
  replayed: boolean;
  mode: "live" | "demo";
}

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  expiresAt: string;
}

export interface RegisterRequest {
  email: string;
  name: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}
