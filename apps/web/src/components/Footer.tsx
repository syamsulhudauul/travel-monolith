import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#E5E2DC] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#BF0000]" />
            <span className="text-sm font-semibold tracking-tight text-[#171717]">
              TabiTravel Japan Hospitality Marketplace
            </span>
          </div>
          <p className="mt-1 text-xs text-[#71717A]">
            Engineered with atomic inventory locks, live quote revalidation, and
            idempotent payment retries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#52525B]">
          <Link href="/search" className="hover:text-[#BF0000]">
            Explore Stays
          </Link>
          <Link href="/bookings" className="hover:text-[#BF0000]">
            Manage Bookings
          </Link>
          <Link href="/ops" className="hover:text-[#BF0000]">
            Concurrency &amp; Scale Lab
          </Link>
        </div>
      </div>
    </footer>
  );
}
