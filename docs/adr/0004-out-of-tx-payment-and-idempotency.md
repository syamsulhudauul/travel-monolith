# ADR 0004: Out-of-Transaction Payment Calls & Idempotency

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
External payment gateway calls take 100ms–5s+ and can time out. Holding a PostgreSQL transaction and row locks open across an HTTP call exhausts the HikariCP pool and blocks concurrent travelers.

## Decision
1. Never call payment gateways inside a `@Transactional` boundary.
2. Confirm flow:
   - Short TX: Validate `HOLD` & `expectedVersion`, transition booking to `PAYMENT_PENDING`, release DB connection.
   - HTTP call: Charge payment provider.
   - Short TX: Record `payment_attempts`, transition booking to `CONFIRMED` (or handle timeout/decline), and insert `outbox_events`.
3. Require `Idempotency-Key` on `holds`, `confirm`, and `cancel`, backed by `idempotency_records` (`UNIQUE(caller_id, operation, idempotency_key)`) with `request_hash` verification (`409 IDEMPOTENCY_CONFLICT` on payload mismatch, `X-Idempotency-Replayed: true` on safe replay).

## Consequences
- **Positive**: DB connection pool stays healthy under slow payment gateways; safe client retries on mobile/flaky networks.
- **Negative**: Introduces `PAYMENT_PENDING` intermediate state reconciled via `POST /api/v1/payments/webhooks` or background reconciliation.
