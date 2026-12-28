# ADR 0003: Transactional Outbox & Per-Key Kafka Notifications

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Publishing to Kafka directly inside a booking service method risks dual-write inconsistency: the DB transaction may commit while Kafka fails (lost notification), or Kafka may succeed before a DB rollback (phantom confirmation email).

## Decision
1. Persist domain events into `outbox_events` (`status = 'PENDING'`) in the **same** PostgreSQL transaction as the `bookings` state change.
2. A scheduled Outbox Relay polls `outbox_events` (`idx_outbox_pending`), publishes to Kafka topic `travel.booking.events.v1` using `partition_key = bookingId`, and marks rows `PUBLISHED` (or increments `retry_count` with backoff).
3. The Go notification worker consumes with at-least-once semantics, deduplicates by `eventId`, and routes unprocessable messages to `travel.booking.events.v1.dlq`.

## Consequences
- **Positive**: Guaranteed at-least-once delivery without 2PC/XA; strict per-booking ordering (`CONFIRMED` never overtakes `CANCELLED` for the same `bookingId`).
- **Negative**: Small relay polling latency (sub-second to a few seconds) and requirement for consumer-side idempotency on `eventId`.
