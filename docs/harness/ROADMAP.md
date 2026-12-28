# ROADMAP.md — TabiTravel Phased Roadmap

## Phase 1: Foundation & Contracts (Wave 1)
- [x] Cross-agent harness (`AGENTS.md`, `docs/harness/*`, `docs/architecture/*`, `docs/adr/0001..0006`)
- [x] Canonical OpenAPI 3.1 (`contracts/openapi/travel-api.yaml`) and Kafka event schema (`contracts/events/booking-events.v1.json`)
- [x] Podman/Docker Compose stack (`postgres:16-alpine`, `redis:7-alpine`, `redpanda`, `prometheus`, `grafana`, `mailpit`)
- [x] Java 25 + Spring Boot 3.5.16 base (`pom.xml`, `./mvnw`, `application*.yml`)
- [x] Portable Flyway `V1`–`V5` schema & Japan 8-hotel seed data (PostgreSQL 16 + H2 PostgreSQL mode)
- [x] Pure Java 25 Shared Kernel (`Money`, `FxSnapshot`, `Stay`, `CancellationCutoffResolver`, `SearchCache` singleflight, `GlobalExceptionHandler`, shared `port/*`)
- [x] Go 1.27 notification edge worker (`services/notification-worker/`) — sibling worker
- [x] Next.js App Router frontend (`apps/web/`) — sibling worker

## Phase 2: Core Domain Modules & Concurrency Safety (Wave 2)
- [x] `catalog` & `review`: Hotel/room/rate-plan read models + `CatalogQueryPort` (`@Primary`)
- [x] `pricing`: Multi-night quote, promo evaluation, FX conversion + `PricingQuotePort` (`@Primary`)
- [x] `search`: Cache-aside + singleflight hotel search endpoint (`GET /api/v1/search/hotels`)
- [x] `inventory`: Atomic conditional decrement (`WHERE available_rooms >= :rooms`) & pessimistic `SELECT ... FOR UPDATE` in ascending `stay_date` order
- [x] `booking` & `payment`: Hold creation, out-of-TX payment call, optimistic confirm (`expectedVersion`), idempotency (`Idempotency-Key`), cancellation policy engine
- [x] `outbox` & `batch`: Transactional outbox relay to Kafka (`travel.booking.events.v1`) + hold expiration sweeper with `batch_checkpoints`
- [x] `ops`: Metrics summary + `POST /api/v1/ops/simulate-last-room-race`
- [x] ArchUnit module boundary enforcement & `ZeroNPlusOneQueryTest` via `SqlQueryCounter`

## Phase 3: End-to-End Verification, Hardening & Load Testing
- [x] Security, reliability & infra hardening (ADR 0007): OpenAPI bearer auth & HMAC webhook contract, Compose `app` profile (`backend`, `web`, `notification-worker`), Grafana provisioning mounts, and `Makefile` k6 targets (`loadtest-search`, `loadtest-race`, `loadtest-checkout`)
- [x] Hardening Round 2 (ADR 0008): PBKDF2 password auth + `HttpOnly` cookie sessions (`cookieAuth`), fail-fast Compose secrets (`infra/.env.example`), `REFUND_PENDING` durable reconciliation, outbox `FAILED` metrics & replay, shared Postgres `pgx` dedup in Compose `app` profile, strict `web.Dockerfile` frozen lockfile
- [ ] Full compose stack integration test (BE + Redpanda + Go worker + Mailpit + FE)
- [ ] k6 search throughput & last-room race load tests (`oversold == 0`)
- [ ] JFR CPU/allocation profiling baseline

## Phase 4: Production Scaling Evolution
- [ ] PostgreSQL monthly range partitioning for `room_inventory` and `outbox_events`
- [ ] PgBouncer transaction pooling + read-replica routing for search/catalog
- [ ] Hot-row inventory sharding & multi-region active-active read replicas
