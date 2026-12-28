# ROADMAP.md — TabiTravel Phased Roadmap

## Phase 1: Foundation & Contracts (Wave 1)
- [x] Cross-agent harness (`AGENTS.md`, `docs/harness/*`, `docs/architecture/*`, `docs/adr/0001..0006`)
- [x] Canonical OpenAPI 3.1 (`contracts/openapi/travel-api.yaml`) and Kafka event schema (`contracts/events/booking-events.v1.json`)
- [x] Podman/Docker Compose stack (`postgres:16-alpine`, `redis:7-alpine`, `redpanda`, `prometheus`, `grafana`, `mailpit`)
- [x] Java 25 + Spring Boot 3.5.16 base (`pom.xml`, `./mvnw`, `application*.yml`)
- [x] Portable Flyway `V1`–`V5` schema & Japan 8-hotel seed data (PostgreSQL 16 + H2 PostgreSQL mode)
- [x] Pure Java 25 Shared Kernel (`Money`, `FxSnapshot`, `Stay`, `CancellationCutoffResolver`, `SearchCache` singleflight, `GlobalExceptionHandler`, shared `port/*`)
- [ ] Go 1.27 notification edge worker (`services/notification-worker/`) — sibling worker
- [ ] Next.js App Router frontend (`apps/web/`) — sibling worker

## Phase 2: Core Domain Modules & Concurrency Safety (Wave 2)
- [ ] `catalog` & `review`: Hotel/room/rate-plan read models + `CatalogQueryPort` (`@Primary`)
- [ ] `pricing`: Multi-night quote, promo evaluation, FX conversion + `PricingQuotePort` (`@Primary`)
- [ ] `search`: Cache-aside + singleflight hotel search endpoint (`GET /api/v1/search/hotels`)
- [ ] `inventory`: Atomic conditional decrement (`WHERE available_rooms >= :rooms`) & pessimistic `SELECT ... FOR UPDATE` in ascending `stay_date` order
- [ ] `booking` & `payment`: Hold creation, out-of-TX payment call, optimistic confirm (`expectedVersion`), idempotency (`Idempotency-Key`), cancellation policy engine
- [ ] `outbox` & `batch`: Transactional outbox relay to Kafka (`travel.booking.events.v1`) + hold expiration sweeper with `batch_checkpoints`
- [ ] `ops`: Metrics summary + `POST /api/v1/ops/simulate-last-room-race`
- [ ] ArchUnit module boundary enforcement & `ZeroNPlusOneQueryTest` via `SqlQueryCounter`

## Phase 3: End-to-End Verification & Load Testing
- [ ] Full compose stack integration test (BE + Redpanda + Go worker + Mailpit + FE)
- [ ] k6 search throughput & last-room race load tests (`oversold == 0`)
- [ ] JFR CPU/allocation profiling baseline

## Phase 4: Production Scaling Evolution
- [ ] PostgreSQL monthly range partitioning for `room_inventory` and `outbox_events`
- [ ] PgBouncer transaction pooling + read-replica routing for search/catalog
- [ ] Hot-row inventory sharding & multi-region active-active read replicas
