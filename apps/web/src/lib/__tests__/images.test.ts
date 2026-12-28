import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOTEL_IMAGE_FALLBACK, resolveHotelImage } from "../images";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const EXPECTED_HOTELS: Array<{ hotelId: string; slug: string }> = [
  { hotelId: "htl-tokyo-shinjuku", slug: "tokyo-shinjuku" },
  { hotelId: "htl-kyoto-gion", slug: "kyoto-gion" },
  { hotelId: "htl-osaka-namba", slug: "osaka-namba" },
  { hotelId: "htl-hakone-onsen", slug: "hakone-onsen" },
  { hotelId: "htl-sapporo-odori", slug: "sapporo-odori" },
  { hotelId: "htl-okinawa-naha", slug: "okinawa-naha" },
  { hotelId: "htl-kanazawa-kenroku", slug: "kanazawa-kenroku" },
  { hotelId: "htl-fukuoka-hakata", slug: "fukuoka-hakata" },
];

describe("resolveHotelImage", () => {
  it.each(EXPECTED_HOTELS)(
    "resolves $hotelId and legacy /images/hotels/$slug.jpg to an existing valid SVG",
    ({ hotelId, slug }) => {
      const expectedPath = `/images/${slug}.svg`;
      expect(resolveHotelImage(undefined, hotelId)).toBe(expectedPath);
      expect(resolveHotelImage(null, hotelId)).toBe(expectedPath);
      expect(resolveHotelImage(`/images/hotels/${slug}.jpg`, hotelId)).toBe(
        expectedPath,
      );
      expect(resolveHotelImage(`/images/hotels/${slug}.jpg`)).toBe(
        expectedPath,
      );

      const diskPath = path.join(PUBLIC_DIR, expectedPath);
      expect(fs.existsSync(diskPath)).toBe(true);
      const svg = fs.readFileSync(diskPath, "utf8");
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toMatch(/viewBox="[^"]+"/);
      expect(svg.trim().endsWith("</svg>")).toBe(true);
    },
  );

  it("keeps valid /images/*.svg paths and falls back cleanly for unknown inputs", () => {
    expect(resolveHotelImage("/images/kyoto-gion.svg")).toBe(
      "/images/kyoto-gion.svg",
    );
    expect(resolveHotelImage("https://broken.example.com/x.png")).toBe(
      HOTEL_IMAGE_FALLBACK,
    );
    expect(resolveHotelImage(undefined, "unknown-hotel")).toBe(
      HOTEL_IMAGE_FALLBACK,
    );
  });
});
