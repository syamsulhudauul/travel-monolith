# AGENTS.md — TabiTravel Universal Agent Entrypoint

Welcome. This repository is **TabiTravel**, a Rakuten Travel-class modular monolith engineered for high-concurrency hotel search, inventory locking, idempotent booking, and outbox-driven notifications.

## 1. Read-First / Update-Last Harness Protocol
Before writing any code:
1. Read `docs/harness/STATE.md` (current wave, verified commands, known gaps).
2. Read `docs/harness/CONVENTIONS.md` (strict coding standards).
3. Read `docs/harness/AGENT_PLAYBOOK.md` (branch, verification, and handoff rules).
4. Check `contracts/openapi/travel-api.yaml` and `contracts/events/booking-events.v1.json` for canonical DTOs and events.

Before finishing your session:
1. Run `scripts/verify.sh` (or the layer-specific `make verify-*` target) and record exact results.
2. Update `docs/harness/STATE.md` and append a concise entry to `docs/harness/HANDOFF_LOG.md`.
3. Commit cleanly on your feature/worktree branch.

## 2. Repository Layout
- `backend/` — Java 25 + Spring Boot 3.5 modular monolith (`com.tabitravel`)
- `services/notification-worker/` — Go 1.27 Kafka notification edge worker
- `apps/web/` — Next.js App Router (TypeScript strict, Tailwind CSS) frontend
- `contracts/` — Canonical OpenAPI 3.1 (`openapi/travel-api.yaml`) & Kafka JSON Schema (`events/booking-events.v1.json`)
- `infra/` — Podman/Docker Compose (`compose.yml`), Prometheus, Grafana, Postgres init scripts
- `loadtest/` — k6 load & last-room race scripts + JFR profiling helpers
- `docs/harness/` — Live state, roadmap, conventions, verification gates, handoff log
- `docs/architecture/` — System design & PostgreSQL scaling docs
- `docs/adr/` — Architecture Decision Records (`0001`–`0008`)
- `scripts/` — Cross-layer verification (`verify.sh`)

## 3. Canonical Commands
```sh
# Ensure Java 25 (do NOT compile with JDK 27)
export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"

make verify            # Run all available layer checks (BE, Go, FE)
make verify-be         # Backend: ./mvnw test
make run-be-standalone # Backend on H2 PostgreSQL mode + in-memory cache (no Docker needed)
make up                # Start Postgres, Redis, Redpanda, Prometheus, Grafana, Mailpit
make down              # Stop infra stack
# Full containerized stack (infra + backend + web + notification-worker):
# docker compose -f infra/compose.yml --profile app up --build -d
```

## 4. Non-Negotiable Architectural Rules
1. **Java 25, NO Lombok**: Use pure Java 25 `record`s, sealed interfaces, and explicit constructors/methods. Older Lombok breaks JDK 25 `javac` AST.
2. **No OSIV (`spring.jpa.open-in-view=false`)**: All persistence reads/writes happen inside explicit service boundaries; zero lazy-loading in controllers.
3. **No `float`/`double` for Money**: Always use `Money` (`BigDecimal` + `Currency`) and serialize as `{ "amount": "24500.00", "currency": "JPY" }`.
4. **Atomic Conditional Inventory Writes**: Decrement `room_inventory.available_rooms` with `WHERE available_rooms >= :rooms` (or pessimistic `SELECT ... FOR UPDATE` in ascending `stay_date` order) inside a single DB transaction. Never read-then-write in Java memory.
5. **Out-of-TX Payment Calls**: Never hold a DB connection/transaction open across an external payment gateway call. Transition to `HOLD` / `PAYMENT_PENDING`, release DB connection, call payment, then confirm in a short optimistic-locked TX (`expectedVersion`).
6. **Transactional Outbox + Per-Key Kafka Ordering**: Write `outbox_events` in the same DB transaction as `bookings` state changes; relay to Kafka topic `travel.booking.events.v1` with partition key = `bookingId`.
7. **Auth, Idempotency & RFC 7807**: All `/api/v1/bookings/**` endpoints require authentication via `HttpOnly` cookie (`tabitravel_session`) or `Authorization: Bearer <token>` (issued by `POST /api/v1/auth/register` or `POST /api/v1/auth/login`, with `POST /api/v1/auth/logout` and `GET /api/v1/auth/me`) and enforce caller ownership (`401`/`403`). Mutating booking endpoints require `Idempotency-Key`; errors return RFC 7807 `ProblemDetail` with `errorCode` and `correlationId`. Never use spoofable `X-Caller-Id`. Compose `app` profile requires `TABITRAVEL_TOKEN_SECRET` and `TABITRAVEL_WEBHOOK_SECRET` (min 32 chars; see `infra/.env.example`).
8. **Signed Webhooks**: `POST /api/v1/payments/webhooks` requires `X-Webhook-Timestamp` and `X-Webhook-Signature` (HMAC-SHA256) and deduplicates `providerEventId`.
9. **Portable Flyway SQL**: All migrations in `backend/src/main/resources/db/migration/` must pass on both PostgreSQL 16 and H2 2.x (`MODE=PostgreSQL`).
10. **Module Boundaries**: Wave 2 domain modules communicate via `com.tabitravel.common.port.*` interfaces, enforced by ArchUnit.
11. **Edge Worker & Frontend Hardening**: Go `notification-worker` runs with `APP_ENV=production` and `DEDUP_STORE_MODE=postgres` (`DEDUP_DATABASE_URL`) in Compose `app` profile so horizontally scaled replicas share one transactional Postgres dedup store, using commit-confirmed contiguous per-partition watermarks. Frontend mutating calls never silently fall back to demo mode, `web.Dockerfile` uses strict `pnpm install --frozen-lockfile`, and `NEXT_PUBLIC_API_BASE_URL` must be the root URL (`http://localhost:8080`, without `/api/v1`).
