# ADR 0008: Password Auth, HttpOnly Cookies, Durable Refund & pgx Dedup

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Hardening Round 2 addresses remaining security, durability, and multi-replica operational gaps identified after ADR 0007: email-only session minting without password verification, client-accessible bearer tokens, default fallback secrets in Compose, non-durable reconciliation refunds on late payment webhooks, missing visibility/replay for `FAILED` outbox events, Kafka offset watermark edge cases in the Go notification worker, local file-based dedup preventing horizontal worker scaling, and non-deterministic `pnpm install` fallback in the web Dockerfile.

## Decisions
1. **PBKDF2 Password Auth, Random Server User IDs & `HttpOnly` Cookie Sessions**:
   - Replace `POST /api/v1/auth/session` with `POST /api/v1/auth/register` (`201`, `409`), `POST /api/v1/auth/login` (`200`, `401`), `POST /api/v1/auth/logout` (`204`), and `GET /api/v1/auth/me` (`200`, `401`).
   - Hash user passwords with PBKDF2-HMAC-SHA256 and assign random server-generated `callerId` values rather than deriving IDs from client-supplied emails.
   - Issue `HttpOnly`, `SameSite=Lax` session cookies (`tabitravel_session`, with `Secure` controlled by `TABITRAVEL_COOKIE_SECURE`) while continuing to accept `Authorization: Bearer <token>` for API/load-test clients.
2. **Fail-Fast Production Secrets**:
   - Require `TABITRAVEL_TOKEN_SECRET` and `TABITRAVEL_WEBHOOK_SECRET` (minimum 32 characters) in `infra/compose.yml` (`${VAR:?...}`) and document safe local placeholders in `infra/.env.example` with `TABITRAVEL_COOKIE_SECURE=false` for local HTTP.
3. **Durable `REFUND_PENDING` Webhook Refund State Machine**:
   - When a late or reconciled `CAPTURED` payment webhook arrives for an already `EXPIRED` or `CANCELLED` booking, transition/record `REFUND_PENDING` durably in the database and drive asynchronous refund execution plus `PAYMENT_RECONCILIATION_REFUNDED` outbox emission rather than relying on an ephemeral in-request refund call.
4. **Outbox `FAILED` Metrics & Replay Endpoint**:
   - Expose `outboxFailedCount` on `GET /api/v1/ops/metrics-summary` (`OpsMetricsSummary`) and add `POST /api/v1/ops/outbox/replay-failed` returning `{ replayedCount }` so operators can inspect and requeue exhausted outbox events.
5. **Commit-Confirmed Watermark & Non-Stranding Store Errors (Go Worker)**:
   - Advance and persist the contiguous per-partition Kafka watermark only after offset commit confirmation, and ensure transient dedup store errors do not strand partition watermarks or silently mark unpersisted events as processed.
6. **Shared `pgx` Postgres Dedup in Compose `app` Profile**:
   - Switch `notification-worker` in `infra/compose.yml` from `DEDUP_STORE_MODE=file` to `DEDUP_STORE_MODE=postgres` (`DEDUP_DATABASE_URL`) with `depends_on.postgres` (`service_healthy`), removing the local `/data` volume mount so horizontally scaled worker replicas share one transactional Postgres dedup store.
7. **Strict Frozen Lockfile in `web.Dockerfile`**:
   - Remove the `|| pnpm install` fallback in `infra/docker/web.Dockerfile` so `pnpm install --frozen-lockfile` fails deterministically on lockfile drift.
8. **SMTP At-Least-Once Delivery Boundary & `HTTPProvider`**:
   - Acknowledge SMTP delivery as an at-least-once boundary (external SMTP servers lack transactional dedup) and support `HTTPProvider` for HTTP-based notification delivery.

## Consequences
- **Positive**: Eliminates passwordless account takeover, mitigates XSS token exfiltration via `HttpOnly` cookies, prevents accidental startup with weak/default secrets, makes late-webhook refunds and outbox failures observable and recoverable, enables safe horizontal scaling of `notification-worker`, and guarantees deterministic frontend container builds.
- **Negative**: Starting the Compose `app` profile requires `TABITRAVEL_TOKEN_SECRET` and `TABITRAVEL_WEBHOOK_SECRET` (minimum 32 chars) to be set in the environment or `infra/.env`, and `notification-worker` depends on healthy PostgreSQL in `app` profile.
