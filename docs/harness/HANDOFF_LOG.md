# HANDOFF_LOG.md — Chronological Session Handoff Log

> Every coding agent appends a concise entry here before ending its session.

## Session 1 — Wave 1 Foundation, Harness, Contracts, Infra & Java 25 Base (2026-12-28)
- **Branch**: `syamsul.huda/w1-foundation-harness`
- **Scope**: Universal agent harness (`AGENTS.md`, `CLAUDE.md`, `docs/harness/*`), architecture docs & ADRs (`0001`–`0006`), OpenAPI 3.1 & Kafka v1 contracts, Compose + Prometheus + Postgres init infra, `Makefile`, `scripts/verify.sh`, `.github/workflows/ci.yml`, Java 25 + Spring Boot 3.5.16 backend foundation, Flyway `V1`–`V5` migrations, and unit/integration tests.
- **Key Decisions**:
  - Pure Java 25 without Lombok; `@ConditionalOnMissingBean` fallback ports in `com.tabitravel.common.port.fallback` so Wave 1 boots standalone and Wave 2 modules can override with `@Primary`.
  - `InMemorySearchCache` implements `ConcurrentHashMap<String, CompletableFuture<?>>` singleflight miss coalescing + +/-15% TTL jitter.
  - Flyway `V5__seed_japan_hotels.sql` uses a portable recursive CTE with `CURRENT_DATE + n` (verified on H2 `MODE=PostgreSQL` and compatible with PostgreSQL 16 `date + integer`).
- **Next**: Merge Wave 1 branches and implement Wave 2 backend domain modules.

## Session 2 — Wave 3 End-to-End Integration, Contract Audit & Verification (2026-12-28)
- **Branch**: `syamsul.huda/w6-integration-verify`
- **Scope**: Cross-stack contract audit (OpenAPI 3.1 <-> Java controllers/DTOs <-> Next.js `types.ts`/`api.ts`/`mock-api.ts`/UI pages; Kafka v1 schema <-> Java `OutboxWriter` <-> Go `domain/event.go`), Spring `@Primary` bean conflict resolution in Wave 2 tests, full `./scripts/verify.sh` verification, live `standalone` backend smoke tests on port `18080`, and harness finalization.
- **Key Fixes**:
  - Removed duplicate `@Primary` `StubPortsConfig` test beans in `IdempotencyTest`, `LastRoomConcurrencyTest`, `OpsLabTest`, and `PaymentTimeoutAndReconciliationTest` so they wire cleanly against the real `CatalogQueryAdapter` and `PricingQuoteAdapter` (`@Primary`), and updated `LastRoomConcurrencyTest` 3-night `expectedTotalAmount` to `"105600.00"`.
  - Aligned `apps/web/src/lib/types.ts`, `api.ts`, `mock-api.ts`, `mock-api.test.ts`, and UI pages (`page.tsx`, `HotelCard.tsx`, `hotels/[id]/page.tsx`, `checkout/[bookingId]/page.tsx`, `bookings/page.tsx`, `bookings/[id]/page.tsx`, `ops/page.tsx`) with `contracts/openapi/travel-api.yaml` (`lowestNightlyPrice`, `totalStayPrice`, `availableRooms`, `highlights`, `images: string[]`, `boardType`, `total`, `nightlyBreakdown[].price`, `guestName`, `roomsCount`, `guestsCount`, `fxRateApplied`, `oversold: number`, and default `checkIn`/`checkOut` query params).
- **Verified Results**:
  - `./scripts/verify.sh`: Backend `42/42` pass, Go worker `8/8` (`-race`) + `go vet` + `go build` pass, Frontend `tsc --noEmit` + `4/4` files (`9/9` tests) + `next build` pass.
  - Live `standalone` smoke test (`18080`): all 9 endpoints verified (`health`, `search` MISS->HIT, `hotel detail` USD, `quotes/validate`, `holds` 201 + replay 200 `X-Idempotency-Replayed: true`, `confirm`, `cancel`, `simulate-last-room-race` `succeeded: 1, soldOut: 9, oversold: 0`, `ops/metrics-summary`).
- **Next**: Merge `syamsul.huda/w6-integration-verify` into `main` and run Phase 3 full Compose + k6 load tests.

## Session 3 — Hardening Worker H4: Infra, Dockerfiles, Makefile, OpenAPI Contract, ADR 0007 & Harness (2026-12-28)
- **Branch**: `syamsul.huda/h4-infra-contracts-harness`
- **Scope**: Fixed Compose `NEXT_PUBLIC_API_BASE_URL` root URL (`http://localhost:8080`), Compose `app` profile Docker builds + added `notification-worker` (`worker_data:/data`, `APP_ENV=production`, `DEDUP_STORE_MODE=file`), `web.Dockerfile` build-arg/env wiring, Grafana provisioning & dashboard mounts (`options.path: /var/lib/grafana/dashboards`), `Makefile` k6 targets (`loadtest-search`, `loadtest-race`, `loadtest-checkout`), OpenAPI 3.1 bearer auth + HMAC webhook contract, `ADR 0007`, and harness docs (`AGENTS.md`, `CONVENTIONS.md`, `VERIFICATION.md`, `ROADMAP.md`, `STATE.md`).
- **Next**: Merge hardening worker branches (`h1`–`h4`) and run full Compose `app` profile + k6 verification.

## Session 4 — Hardening Wave H1–H4 Merge, Full Verification & Live Restart (2026-12-28)
- **Merged Branches**: `h4-infra-contracts-harness` (`116d4a8`), `h2-go-hardening` (`4819aa0`), `h3-fe-hardening` (`b43c540`), `h1-be-hardening` (`a35eb2e`); aligned `notification-worker` Compose build context (`../services/notification-worker`, `Dockerfile`).
- **Fixes Applied**: All 8 hotel image URLs aligned to `/images/*.svg` (backend `V5` seed + FE resolver + `onError` fallback) and all 1 P0 + 7 P1 + 4 P2 Codex blind review findings addressed (Bearer HMAC auth & ownership, webhook HMAC + `webhook_events` dedup, outbox lease multi-replica + non-TX publish, Go contiguous per-partition watermark + durable `FileStore`/`PostgresStore` dedup, Compose API root URL & Dockerfiles, Grafana mounts, `Makefile` k6 paths, Redis `SCAN`, Resilience4j circuit breakers, FE `IndeterminateMutationError` safe retry).
- **Verified Results (`./scripts/verify.sh` on merged `main`)**: Backend `48/48` pass (Java 25), Go worker `4/4` packages (`-race`, 13 tests) pass, Frontend `tsc` + `6` files (`21` tests) + `next build` pass.
- **Next**: Optional Codex re-review, then full Compose `app` profile + Kafka -> Mailpit E2E and k6 load test baseline.

## Session 5 — Hardening Round 2 Worker R4: Infra, Compose Secrets, Shared Postgres Dedup, Strict Lockfile, OpenAPI, ADR 0008 & Harness (2026-12-28)
- **Branch**: `syamsul.huda/r4-infra-contracts-harness2`
- **Scope**: Created `infra/.env.example`, enforced required `TABITRAVEL_TOKEN_SECRET` / `TABITRAVEL_WEBHOOK_SECRET` and `TABITRAVEL_COOKIE_SECURE` in `infra/compose.yml`, switched `notification-worker` in Compose `app` profile to `DEDUP_STORE_MODE=postgres` (`DEDUP_DATABASE_URL`, `depends_on.postgres`), removed `|| pnpm install` fallback in `infra/docker/web.Dockerfile`, updated `contracts/openapi/travel-api.yaml` (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `cookieAuth` + `bearerAuth`, `outboxFailedCount`, `/ops/outbox/replay-failed`), created `docs/adr/0008-password-auth-httponly-cookies-durable-refund-and-pgx-dedup.md`, and updated `AGENTS.md` + `docs/harness/{CONVENTIONS,VERIFICATION,ROADMAP,STATE}.md`.
- **Next**: Merge R1–R4 Hardening Round 2 branches and run full `./scripts/verify.sh` + Compose `app` profile verification.

## Session 6 — Hardening Round 2 Merge (R1–R4), Full Verification & Live Restart (2026-12-28)
- **Merged Branches**: `r4-infra-contracts-harness2` (`b56d80e`), `r2-go-hardening2` (`418e20d`), `r3-fe-hardening2` (`9e7b0f6`), `r1-be-hardening2` (`dd20767`).
- **Fixes Applied**: Removed `/api/v1/auth/session`, implemented PBKDF2 password auth (`/register`, `/login`, `/logout`, `/me`) with random server `usr-<uuid>` IDs and `HttpOnly` `tabitravel_session` cookie (zero web storage tokens), fail-fast prod secret validator, durable 3-phase `REFUND_PENDING` webhook reconciliation state machine, `outboxFailedCount` metric + `/ops/outbox/replay-failed`, commit-confirmed Go watermark + non-stranding store error recovery + `pgx/v5/stdlib` registration + writable distroless `/data` + `HTTPProvider` + SMTP boundary docs, Compose required secrets + shared Postgres dedup, and strict `--frozen-lockfile` in `web.Dockerfile`.
- **Verified Results (`./scripts/verify.sh` on merged `main`)**: Backend `52/52` pass (Java 25, Flyway `V1`–`V7`, ArchUnit), Go worker `6/6` packages (`-race`) pass, Frontend `tsc` + `7` files (`26` tests) + `next build` pass.
- **Next**: Full Compose `app` profile + Kafka -> Mailpit E2E and k6 load test baseline.


## Session 7 — Option B Phase 2 Roadmap, Portfolio README & Harness Update (2026-12-29)
- **Branch**: `syamsul.huda/t3-roadmap-readme`
- **Scope**: Upgraded root `README.md` for `https://github.com/syamsulhudauul/travel-monolith` (live Interactive TRD GitHub Pages badge, `/architecture` & `/ops` links, architecture summary table, Mermaid system flow, verified `./scripts/verify.sh` counts, Codex `#1 -> #2 -> #3` scorecard, quickstart & demo credentials, repo map, ADRs `0001`–`0008`, and harness links), logged Codex Re-Review #3 findings (`0 P0 · 5 P1 · 2 P2`) in `docs/harness/ROADMAP.md` per Option B, marked `docs/trd-webview/` & Next.js `/architecture` showcase milestones, and updated `docs/harness/STATE.md`.
- **Next**: Merge showcase/docs branches (`t1`–`t3`) and execute Phase 2 production go-live hardening items (`P1-1`–`P1-5`, `P2-1`–`P2-2`) or Compose E2E + k6 load tests.
