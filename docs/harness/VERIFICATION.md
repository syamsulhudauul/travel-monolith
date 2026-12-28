# VERIFICATION.md — Acceptance Gates & Exact Commands

Run all available checks with:
```sh
./scripts/verify.sh
# or
make verify
```

## 1. Backend (Java 25 + Spring Boot 3.5.16)
```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
cd backend && java -version && ./mvnw test
```
**Acceptance Gate**:
- `java -version` reports OpenJDK 25.
- `./mvnw test` exits `0` with all tests passing (0 failures, 0 errors, 0 skipped).
- Flyway `V1`–`V5` migrate cleanly on H2 `MODE=PostgreSQL` and seed 8 hotels + `rt-lab-last-room`.
- `GET /api/v1/health` returns HTTP `200`.

## 2. Go Notification Worker (`services/notification-worker/`)
```sh
cd services/notification-worker && go test -race ./... && go build ./...
```
**Acceptance Gate**: Zero data races, clean build.

## 3. Frontend (`apps/web/`)
```sh
cd apps/web && pnpm exec tsc --noEmit && pnpm test && pnpm build
```
**Acceptance Gate**: Strict TypeScript check, unit tests, and production Next.js build all pass.

## 4. Shell, YAML & Infra Syntax
```sh
bash -n scripts/verify.sh
```
- Validate `infra/compose.yml`, `contracts/openapi/travel-api.yaml`, and all YAML files under `infra/` (`infra/grafana/provisioning/**/*.yml`, `infra/prometheus/prometheus.yml`) as valid YAML.
- Verify Compose `app` profile paths (`infra/docker/backend.Dockerfile`, `infra/docker/web.Dockerfile`, `services/notification-worker/Dockerfile`), required secrets (`TABITRAVEL_TOKEN_SECRET`, `TABITRAVEL_WEBHOOK_SECRET`, `infra/.env.example`), `notification-worker` shared Postgres dedup (`DEDUP_STORE_MODE=postgres`, `DEDUP_DATABASE_URL`, healthy `postgres` dependency), Grafana provisioning mounts, and `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080` (no `/api/v1`).
- Verify `infra/docker/web.Dockerfile` enforces `pnpm install --frozen-lockfile` with no `|| pnpm install` fallback.
- Verify `contracts/openapi/travel-api.yaml` defines `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `cookieAuth` + `bearerAuth` on booking routes, `outboxFailedCount`, and `/ops/outbox/replay-failed` (no `/auth/session`).

## 5. Load & Concurrency Gates (Phase 3)
- `make test-race`: `POST /api/v1/ops/simulate-last-room-race` with `concurrentRequests=10` yields `succeeded=1`, `soldOut=9`, `oversold=0`.
- `make loadtest-search` (`loadtest/k6/search-hot-key.js`), `make loadtest-race` (`loadtest/k6/last-room-race.js`), `make loadtest-checkout` (`loadtest/k6/checkout-mix.js`).
