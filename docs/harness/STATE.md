# STATE.md — TabiTravel Live Project State

- **Last Updated**: 2026-12-29
- **Current Wave / Phase**: Hardening Round 2 Complete & Codex Re-Review #3 Audited (0 P0 · 5 P1 · 2 P2 logged in `ROADMAP.md`)
- **Active Branch**: `main` (Waves 1–3 + Hardening Rounds 1–2 merged cleanly)
- **Target GitHub Repository**: `https://github.com/syamsulhudauul/travel-monolith`
- **Live Interactive TRD**: `docs/trd-webview/` (`https://syamsulhudauul.github.io/travel-monolith/`) & Next.js `/architecture`
- **Java Toolchain**: OpenJDK 25 (`/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home`)
- **Spring Boot**: `3.5.16`

## Completed Modules & Layers
- **Cross-agent harness & contracts**: `AGENTS.md`, `CLAUDE.md`, `docs/harness/*`, `docs/architecture/*`, `docs/adr/0001`–`0008`, `contracts/openapi/travel-api.yaml`, `contracts/events/booking-events.v1.json`
- **Infra & CI**: `infra/compose.yml` (incl. `app` profile `backend`, `web`, `notification-worker` with shared Postgres dedup & required `TABITRAVEL_TOKEN_SECRET`/`TABITRAVEL_WEBHOOK_SECRET`, and Grafana provisioning/dashboard mounts), `infra/.env.example`, `infra/docker/web.Dockerfile` (strict `--frozen-lockfile`), `infra/prometheus/prometheus.yml`, `infra/postgres/init/*`, `Makefile` (`loadtest-search`, `loadtest-race`, `loadtest-checkout`), `scripts/verify.sh`, `.github/workflows/ci.yml`
- **Backend (`backend/`)**:
  - Foundation & shared kernel (`com.tabitravel.common.*`, `com.tabitravel.config.*`, Flyway `V1`–`V7` portable SQL, PBKDF2 password auth + `HttpOnly` cookie `tabitravel_session`, fail-fast prod secret validator, `V5` SVG seed paths)
  - Wave 2 read modules: `catalog` (`CatalogQueryAdapter` `@Primary`), `search` (`HotelSearchService` + singleflight cache + Redis cursor `SCAN`), `pricing` (`PricingQuoteAdapter` `@Primary`, promo + FX), `review`
  - Wave 2 write/ops modules: `inventory` (conditional + pessimistic locking in ascending `stay_date` order), `booking` (authenticated owner-scoped hold/confirm/cancel/list, idempotency, cancellation), `payment` (out-of-TX confirmation + Resilience4j circuit breaker + HMAC-verified webhook + durable 3-phase `REFUND_PENDING` reconciliation), `outbox` (multi-replica lease claim + non-TX Kafka publish + `FAILED` count & replay endpoint), `batch` (hold expiry sweeper + `batch_checkpoints`), `ops` (gated behind `tabitravel.ops.lab-enabled`)
- **Go Edge Worker (`services/notification-worker/`)**: Go 1.27 Kafka consumer (`travel.booking.events.v1`), commit-confirmed contiguous per-partition offset watermark, non-stranding store error recovery, `pgx/v5/stdlib` shared `PostgresStore` + `FileStore` (prod rejects `memory` and single-node `file` without explicit flag), writable distroless `/data`, idempotent `HTTPProvider` + SMTP boundary docs.
- **Next.js Frontend (`apps/web/`)**: Next.js 15 App Router (TypeScript strict, Tailwind CSS), 8 SVG hotel image resolver + `onError` fallback, register/login/logout/me via `HttpOnly` cookies (`credentials: "include"`, zero tokens in web storage), `IndeterminateMutationError` safe retry, `Outbox Failed` card on `/ops`, interactive `/architecture` view.
- **Interactive TRD & Portfolio Docs**: `docs/trd-webview/` (GitHub Pages at `https://syamsulhudauul.github.io/travel-monolith/`) + upgraded root `README.md`.
- **Codex Blind Review Progression (`#1 -> #2 -> #3`)**: Round-2 audit resolved `10/12` findings (`0 P0s` remaining; `1` partial, `1` open). Remaining `5 P1` and `2 P2` go-live hardening items are logged under **Phase 2 — Production Go-Live Hardening** in `docs/harness/ROADMAP.md` (Option B).

## Verified Commands & Counts
- `./scripts/verify.sh` — **ALL 3 SUITES PASS** (on merged `main`)
  - **Backend (`./mvnw test`)**: `52 tests run, 0 failures, 0 errors, 0 skipped` (incl. `AuthRegistrationAndImpersonationPreventionTest`, `LateCaptureRefundFailureRetryTest`, `OutboxFailedMetricsAndReplayTest`, `BookingSecurityAndOwnershipTest`, `PaymentWebhookSignatureTest`, `OutboxMultiReplicaAndNonTxPublishTest`, `Resilience4jPaymentCircuitBreakerTest`, `SeedImagePathsTest`, `ZeroNPlusOneQueryTest`, `LastRoomConcurrencyTest`, `ModularMonolithArchitectureTest`).
  - **Go Notification Worker (`go vet ./...`, `go test -race -count=1 ./...`, `go build ./...`)**: `6/6 test packages (cmd/worker, config, dedup, domain, pipeline, provider) PASS (0 race warnings)`.
  - **Frontend (`pnpm exec tsc --noEmit && pnpm test && pnpm build`)**: `7 test files, 26 tests passed`; Next.js standalone production build clean.
- **Live Standalone Backend Smoke Test** (`./mvnw spring-boot:run -Dspring-boot.run.profiles=standalone -Dspring-boot.run.arguments=--server.port=18080`):
  - `GET /api/v1/health` -> `200` (`UP`, `standalone`, `database: UP`, `cache: memory`)
  - `GET /api/v1/search/hotels?city=Tokyo&checkIn=2027-02-02&checkOut=2027-02-04&currency=JPY` -> `MISS` then `HIT` (`totalElements: 1`)
  - `GET /api/v1/hotels/htl-tokyo-shinjuku?checkIn=2027-02-01&checkOut=2027-02-03&currency=USD` -> `200` (`409.10 USD`)
  - `POST /api/v1/quotes/validate` (`RAKUTEN10`) -> `200` (`valid: true`, `49000 JPY`, `discount: 4900 JPY`)
  - `POST /api/v1/bookings/holds` -> `201`, exact replay -> `200` + `X-Idempotency-Replayed: true`
  - `POST /api/v1/bookings/{id}/confirm` (`SUCCESS`) -> `200` (`CONFIRMED`, `version: 2`)
  - `POST /api/v1/bookings/{id}/cancel` -> `200` (`CANCELLED`, `outcome: REFUND`, `49000.00 JPY`)
  - `POST /api/v1/ops/simulate-last-room-race` (`concurrentRequests: 10, CONDITIONAL`) -> `succeeded: 1, soldOut: 9, errors: 0, oversold: 0` (`18 ms`)
  - `GET /api/v1/ops/metrics-summary` -> `200`

## Ports & Profiles
- `standalone` profile: port `8080` (default) or `--server.port=18080`; H2 in PostgreSQL mode + in-memory singleflight cache + no-op Kafka publisher.
- Full compose stack (`make up`): Postgres `5432`, Redis `6379`, Redpanda `19092`, Redpanda Console `8081`, Prometheus `9090`, Grafana `3001`, Mailpit SMTP `1025` / UI `8025`.
- Next.js dev server / Compose `web`: `3000` (`NEXT_PUBLIC_API_BASE_URL=http://localhost:8080`).
- Go Notification Worker (`notification-worker` in Compose `app` profile): `8090` (`APP_ENV=production`, `DEDUP_STORE_MODE=postgres`, `DEDUP_DATABASE_URL` pointing to healthy `postgres`).

## Next Recommended Steps (Phase 2 / Phase 3)
1. Run full Compose stack integration (`make up` + `make run-be` + Go worker + `apps/web`) and verify end-to-end Kafka -> Mailpit email delivery.
2. Run k6 search throughput & last-room race load tests (`loadtest/`) and capture JFR baseline.
