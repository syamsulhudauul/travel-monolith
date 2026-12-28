# ADR 0005: Search Cache Singleflight & Checkout Revalidation

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Hotel search queries are read-heavy and expensive to compute across 90-day inventory windows, but cached search results can go stale when the last room is booked or a promotion expires.

## Decision
1. Cache search responses in `SearchCache` (`InMemorySearchCache` for standalone, `RedisSearchCache` for distributed mode) with TTL + **+/-15% jitter**.
2. Coalesce concurrent cache misses using **singleflight** (`ConcurrentHashMap<String, CompletableFuture<?>>`) so only one backend query executes per hot cache key.
3. Always revalidate live price and availability from PostgreSQL primary on `POST /api/v1/quotes/validate` and `POST /api/v1/bookings/holds`, returning `409 Conflict` (`PRICE_CHANGED` or `SOLD_OUT`) if stale.

## Consequences
- **Positive**: Protects PostgreSQL from thundering-herd cache stampedes while guaranteeing 100% accurate pricing and availability at checkout.
- **Negative**: Rare UX edge case where a price/availability change between search and checkout surfaces a `PRICE_CHANGED` / `SOLD_OUT` prompt.
