export const HOTEL_IMAGE_FALLBACK = "/images/tokyo-shinjuku.svg";

const HOTEL_IMAGE_BY_ID: Record<string, string> = {
  "htl-tokyo-shinjuku": "/images/tokyo-shinjuku.svg",
  "htl-kyoto-gion": "/images/kyoto-gion.svg",
  "htl-osaka-namba": "/images/osaka-namba.svg",
  "htl-hakone-onsen": "/images/hakone-onsen.svg",
  "htl-sapporo-odori": "/images/sapporo-odori.svg",
  "htl-okinawa-naha": "/images/okinawa-naha.svg",
  "htl-kanazawa-kenroku": "/images/kanazawa-kenroku.svg",
  "htl-fukuoka-hakata": "/images/fukuoka-hakata.svg",
};

const LEGACY_IMAGE_RE =
  /^\/images\/hotels\/([a-z0-9-]+)\.(?:jpg|jpeg|png|webp)(?:[?#].*)?$/i;

export function resolveHotelImage(
  rawUrl?: string | null,
  hotelId?: string,
): string {
  const mappedById = hotelId ? HOTEL_IMAGE_BY_ID[hotelId] : undefined;
  const trimmed = rawUrl?.trim();

  if (!trimmed) {
    return mappedById ?? HOTEL_IMAGE_FALLBACK;
  }

  const legacyMatch = trimmed.match(LEGACY_IMAGE_RE);
  if (legacyMatch) {
    if (mappedById) {
      return mappedById;
    }
    return `/images/${legacyMatch[1]}.svg`;
  }

  if (trimmed.startsWith("/images/") && trimmed.endsWith(".svg")) {
    return trimmed;
  }

  return mappedById ?? HOTEL_IMAGE_FALLBACK;
}
