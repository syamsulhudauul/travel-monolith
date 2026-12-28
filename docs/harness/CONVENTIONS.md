# CONVENTIONS.md — TabiTravel Coding & Architecture Conventions

## 1. Java 25 & Spring Boot (Backend)
- **JDK**: Strictly Java 25 (`<java.version>25</java.version>`). Never compile with JDK 27.
- **No Lombok**: Use Java `record`s for DTOs, value objects, and immutable events; sealed interfaces for domain outcomes; explicit constructors and getters for JPA entities.
- **Package Structure**:
  - `com.tabitravel.common.*` — Pure shared kernel (no Spring/JPA dependencies in `money`, `time`, `error` domain types).
  - `com.tabitravel.config.*` — Spring `@Configuration` classes (`ClockConfig`, `CacheConfig`, `ObservabilityConfig`, `SchedulingConfig`).
  - Domain modules (`catalog`, `search`, `pricing`, `review`, `inventory`, `booking`, `payment`, `outbox`, `batch`, `ops`) communicate across boundaries ONLY via `com.tabitravel.common.port.*`.
- **Persistence & Transactions**:
  - `spring.jpa.open-in-view=false` is mandatory.
  - Never use `float` or `double` for money or FX rates; use `BigDecimal` (`NUMERIC(14,2)` for amounts, `NUMERIC(16,6)` for FX).
  - Lock multi-night inventory strictly in ascending `stay_date` order (`Stay.datesInOrder()`) to prevent deadlocks.
  - Never hold a DB transaction open across HTTP calls (payment gateways, webhooks) or Kafka broker publishing; use outbox lease claiming (`locked_until`) and Resilience4j around payment calls.
  - Use Redis `SCAN` instead of `KEYS *` for cache key enumeration/invalidation.
- **Auth & Webhook Security**:
  - Require `HttpOnly` cookie (`tabitravel_session`) or `Authorization: Bearer <token>` on `/api/v1/bookings/**` (via `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, and `GET /api/v1/auth/me`) and enforce ownership; never trust `X-Caller-Id`.
  - Require 32+ char `TABITRAVEL_TOKEN_SECRET` and `TABITRAVEL_WEBHOOK_SECRET` in Compose `app` profile / production (`infra/.env.example`), with `TABITRAVEL_COOKIE_SECURE=false` for local HTTP.
  - Require `X-Webhook-Timestamp` and `X-Webhook-Signature` (HMAC-SHA256) on `POST /api/v1/payments/webhooks` with persistent `providerEventId` deduplication and durable `REFUND_PENDING` reconciliation.
- **Error Handling**:
  - Throw `DomainException(ErrorCode, ...)` for business/validation conflicts.
  - `GlobalExceptionHandler` serializes all errors as RFC 7807 `ProblemDetail` with `errorCode`, `correlationId`, and optional `details`.

## 2. SQL & Flyway Migrations
- Files live in `backend/src/main/resources/db/migration/V{N}__{description}.sql`.
- **Dual-Engine Portability**: Every migration MUST execute cleanly on both PostgreSQL 16 and H2 2.x (`MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE`).
  - Avoid H2-only functions like `DATEADD` and Postgres-only DDL like `CREATE EXTENSION` inside Flyway migrations (put Postgres-only init in `infra/postgres/init/`).
  - Use explicit `VARCHAR(64)` deterministic IDs for seeded catalog entities.

## 3. Go (`services/notification-worker/`)
- Go 1.27+, standard `gofmt` formatting, structured `log/slog` logging, `go test -race ./...` must pass with zero race warnings.
- Idempotent consumer keyed by `eventId` (`UUID`), preserving per-`bookingId` partition ordering, tracking contiguous per-partition offset watermarks, and routing poison pills to `travel.booking.events.v1.dlq`.
- In production (`APP_ENV=production`), Compose `app` profile configures `DEDUP_STORE_MODE=postgres` with `DEDUP_DATABASE_URL` for shared transactional dedup across replicas (with `DEDUP_STORE_MODE=file` optional for single-node local dev).

## 4. Next.js / TypeScript (`apps/web/`)
- TypeScript `strict: true`, no `any`, App Router conventions.
- Money amounts are handled as exact decimal strings matching `MoneyDto` (`{ amount: string, currency: "JPY" | "USD" | "IDR" }`), formatted via `Intl.NumberFormat` at display time only.
- `NEXT_PUBLIC_API_BASE_URL` is the root origin (`http://localhost:8080`, never including `/api/v1`). Mutating booking requests must surface backend errors and never silently fall back to demo mode.

## 5. Git & Commit Hygiene
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- Work only in your assigned branch/worktree; never force-push or merge into `main` without review.
