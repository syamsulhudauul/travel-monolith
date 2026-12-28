# TabiTravel Notification Edge Worker (Go 1.27)

High-concurrency, at-least-once notification edge worker consuming canonical booking lifecycle events from Kafka (`travel.booking.events.v1`) and delivering guest emails via SMTP (Mailpit locally) or deterministic mock providers.

## Architecture (Hexagonal / Ports & Adapters)

- `cmd/worker/main.go`: Composition root, structured JSON `slog` logging, `SIGINT`/`SIGTERM` graceful shutdown (`signal.NotifyContext`), observability HTTP server (`:8090`).
- `internal/domain/`: `BookingEvent`, `BookingPayload`, `NotificationIntent`, schema v1 validation, and booking cancellation suppression rules.
- `internal/consumer/`: `Consumer` & `DLQPublisher` ports with `segmentio/kafka-go` adapters (manual offset commit after durable completion) plus `InMemorySource` for tests/local idle mode.
- `internal/dedup/`: `Store` port with `FileStore` (zero-CGO crash-safe atomic JSON persistence, default), `PostgresStore` (`database/sql` adapter), and `MemoryStore` (tests/dev only) tracking per-`eventId` idempotency and per-`bookingId` cancellation state.
- `internal/provider/`: `NotificationProvider` port with `HTTPProvider` (idempotent `X-Idempotency-Key` + `GET /messages/{id}` reconciliation), `SMTPProvider` (at-least-once only; no protocol-level reconciliation), and `MockProvider`.
- `internal/pipeline/`: Sharded worker pool (`fnv32a(bookingId) % WORKER_PARTITIONS`) with `PartitionWatermarkTracker` guaranteeing strict serial ordering per `bookingId` and contiguous per-partition offset commits (never committing past an incomplete earlier offset).
- `internal/httpserver/`: `/healthz`, `/readyz`, and `/metrics` (Prometheus exposition format).

## Crash-Window & Delivery Matrix

| Scenario | Behavior | Offset Commit | Metric |
| --- | --- | --- | --- |
| Malformed JSON / invalid schema v1 | Wrapped in `DLQEnvelope` preserving raw payload, sent to `travel.booking.events.v1.dlq` | Committed after DLQ publish | `tabitravel_notifications_dlq_total` |
| Duplicate `eventId` already `SENT` | Skipped immediately without calling provider | Committed | `tabitravel_notifications_deduplicated_total` |
| Delayed `BOOKING_CONFIRMED` after `BOOKING_CANCELLED` | Suppressed with warning log (never sends stale confirmation) | Committed | `tabitravel_notifications_suppressed_total` |
| Provider timeout (`ErrUncertainDelivery`) | Calls `Reconcile(eventId)` **before** retrying; if sent (`HTTPProvider` / `MockProvider`), marks `SENT` without double-email. Note: `SMTPProvider` has no protocol-level reconciliation and operates at-least-once on retry. | Committed | `tabitravel_notifications_processed_total{status="sent"}` |
| Transient provider error | Exponential backoff + jitter up to `MAX_RETRIES`, then DLQ | Committed after send or DLQ | `tabitravel_notifications_dlq_total` on exhaustion |
| Permanent failure (`ErrPermanentFailure`) | Immediately routed to DLQ without pointless retries | Committed after DLQ publish | `tabitravel_notifications_dlq_total` |

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `KAFKA_BROKERS` | *(empty)* | Comma-separated Kafka brokers; empty runs idle in-memory mode |
| `KAFKA_TOPIC` | `travel.booking.events.v1` | Main booking events topic |
| `KAFKA_DLQ_TOPIC` | `travel.booking.events.v1.dlq` | Dead-letter queue topic |
| `KAFKA_GROUP_ID` | `tabitravel-notification-worker` | Consumer group ID |
| `HTTP_ADDR` | `:8090` | Health and Prometheus metrics bind address |
| `PROVIDER_MODE` | `mock` | `mock`, `smtp`, or `http` |
| `EMAIL_API_BASE_URL` | *(empty)* | Base URL for `PROVIDER_MODE=http` (e.g. `https://email-api.internal`) |
| `EMAIL_API_TOKEN` | *(empty)* | Optional Bearer token for `PROVIDER_MODE=http` |
| `SMTP_HOST` | `localhost` | SMTP host (e.g. Mailpit) |
| `SMTP_PORT` | `1025` | SMTP port |
| `SMTP_FROM` | `notifications@tabitravel.local` | Sender email address |
| `WORKER_PARTITIONS` | `8` | Number of booking-sharded worker goroutines |
| `MAX_RETRIES` | `3` | Retry count on transient delivery failures |
| `RETRY_BASE_BACKOFF` | `50ms` | Base exponential backoff duration |
| `SHUTDOWN_TIMEOUT` | `10s` | Max wait to drain in-flight messages on shutdown |
| `APP_ENV` | `development` | Runtime environment (`development` or `production`) |
| `DEDUP_STORE_MODE` | `file` | Deduplication store backend (`file`, `postgres`, or `memory`; `memory` is always rejected and `file` requires `ALLOW_SINGLE_NODE_FILE_DEDUP=true` when `APP_ENV=production`) |
| `ALLOW_SINGLE_NODE_FILE_DEDUP` | `false` | Explicitly allows `DEDUP_STORE_MODE=file` in `APP_ENV=production` for single-node deployments |
| `DEDUP_STORE_PATH` | `./data/dedup-state.json` | File path for `DEDUP_STORE_MODE=file` atomic persistence |
| `DEDUP_DATABASE_URL` | *(empty)* | PostgreSQL connection string (required when `DEDUP_STORE_MODE=postgres`, requires a registered `pgx` `database/sql` driver) |

## Local Development & Verification

```sh
go mod tidy
go vet ./...
go test -race -v ./...
go build ./...
```
