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
  - Never hold a DB transaction open across HTTP calls (payment gateways, webhooks).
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
- Idempotent consumer keyed by `eventId` (`UUID`), preserving per-`bookingId` partition ordering, routing poison pills to `travel.booking.events.v1.dlq`.

## 4. Next.js / TypeScript (`apps/web/`)
- TypeScript `strict: true`, no `any`, App Router conventions.
- Money amounts are handled as exact decimal strings matching `MoneyDto` (`{ amount: string, currency: "JPY" | "USD" | "IDR" }`), formatted via `Intl.NumberFormat` at display time only.

## 5. Git & Commit Hygiene
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- Work only in your assigned branch/worktree; never force-push or merge into `main` without review.
