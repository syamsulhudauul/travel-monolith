# ADR 0007: Auth, Webhook HMAC, Outbox Leasing, Partition Watermark & Hardening

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
A blind security and reliability review of the Wave 3 TabiTravel baseline identified gaps across authentication, webhook integrity, transactional outbox concurrency, Kafka offset commits, notification deduplication durability, frontend error handling, Redis key scanning, Resilience4j fault tolerance, and Compose/k6/Grafana operational wiring.

## Decisions
1. **Bearer Authentication & Booking Ownership**:
   - Issue signed bearer tokens via `POST /api/v1/auth/session` and resolve caller identity via `GET /api/v1/auth/me`.
   - Require `Authorization: Bearer <token>` on all `/api/v1/bookings/**` endpoints, removing the spoofable `X-Caller-Id` header.
   - Enforce caller ownership on booking reads, confirmations, and cancellations; return RFC 7807 `ProblemDetail` (`401 Unauthorized` / `403 Forbidden`).
2. **Webhook HMAC Verification & Dedup Table**:
   - Require `X-Webhook-Timestamp` and `X-Webhook-Signature` (HMAC-SHA256) on `POST /api/v1/payments/webhooks`, rejecting stale or invalid signatures with `401`.
   - Persist processed `providerEventId` keys in a database webhook deduplication table to guarantee at-most-once reconciliation.
3. **Outbox Lease Claim & Out-of-Transaction Publish**:
   - Claim pending `outbox_events` rows using an atomic DB lease (`locked_until` / `locked_by`) in a short transaction, release the DB connection before Kafka broker I/O, and mark `PUBLISHED` or schedule backoff retry in a second short transaction.
4. **Kafka Contiguous Per-Partition Watermark (Go Worker)**:
   - Track completed offsets per topic-partition in `services/notification-worker/` and advance/commit only the contiguous low-watermark offset so out-of-order async processing cannot skip failed messages.
5. **Durable Dedup Store & Production Guard**:
   - Support `DEDUP_STORE_MODE=file` (`DEDUP_STORE_PATH=/data/dedup-state.json` mounted on `worker_data:/data` in Compose) and enforce `APP_ENV=production` validation so production deployments cannot silently run with an ephemeral in-memory dedup store.
6. **No Silent Demo Fallback on Mutating Frontend Calls**:
   - Mutating booking calls (`holds`, `confirm`, `cancel`) in `apps/web/` must surface real backend errors rather than silently falling back to mock/demo data.
7. **Redis `SCAN` Instead of `KEYS`**:
   - Replace blocking `KEYS *` calls with cursor-based `SCAN` for cache key enumeration/invalidation.
8. **Resilience4j Wiring**:
   - Wire Resilience4j circuit breakers, timeouts, and retries on external payment gateway calls outside DB transaction boundaries.
9. **SVG & Seed Alignment**:
   - Align seeded catalog hotel image/SVG assets with canonical seeded hotel IDs and Compose `NEXT_PUBLIC_API_BASE_URL` root (`http://localhost:8080`, without duplicate `/api/v1`).

## Consequences
- **Positive**: Eliminates caller spoofing, unsigned webhook replay, outbox double-publishing under multi-instance relays, Kafka offset-commit gaps, and Docker Compose URL/build/dashboard misconfigurations.
- **Negative**: Mutating booking requests require a valid bearer session token (`POST /api/v1/auth/session`) and signed webhooks require `X-Webhook-Timestamp` + `X-Webhook-Signature`.
