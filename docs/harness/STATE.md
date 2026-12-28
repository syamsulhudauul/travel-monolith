# STATE.md — TabiTravel Live Project State

- **Last Updated**: 2026-12-28
- **Current Wave / Phase**: Wave 1 — Foundation, Cross-Agent Harness, Contracts, Infra & Java 25 Base
- **Active Branch**: `syamsul.huda/w1-foundation-harness`
- **Java Toolchain**: OpenJDK 25 (`/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home`)
- **Spring Boot**: `3.5.16`

## Completed Modules & Layers
- Cross-agent harness (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `docs/harness/*`)
- Architecture docs (`docs/architecture/SYSTEM_DESIGN.md`, `POSTGRES_SCALING.md`) and ADRs (`0001`–`0006`)
- Canonical contracts (`contracts/openapi/travel-api.yaml`, `contracts/events/booking-events.v1.json`)
- Infra & CI (`infra/compose.yml`, `infra/prometheus/prometheus.yml`, `infra/postgres/init/*`, `Makefile`, `scripts/verify.sh`, `.github/workflows/ci.yml`)
- Backend foundation (`backend/pom.xml`, `./mvnw`, `application*.yml`, Flyway `V1`–`V5`, `com.tabitravel.common.*`, `com.tabitravel.config.*`)
- Foundation tests (`MoneyTest`, `StayAndDstCutoffTest`, `InMemorySearchCacheTest`, `TestQueryCounterConfig`, `TravelMonolithApplicationTests`)

## Verified Commands
- `cd backend && JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home PATH="$JAVA_HOME/bin:$PATH" ./mvnw test`
- `bash -n scripts/verify.sh`

## Known Gaps (Pending Wave 2 / Sibling Workers)
- Wave 2 backend domain modules (`catalog`, `search`, `pricing`, `review`, `inventory`, `booking`, `payment`, `outbox`, `batch`, `ops`) are not yet implemented; `com.tabitravel.common.port.fallback` provides lightweight `@ConditionalOnMissingBean` defaults so the foundation boots and tests cleanly.
- `services/notification-worker/` (Go 1.27 edge worker) is owned by sibling Wave 1 worker `w2-go-edge-ops`.
- `apps/web/` (Next.js frontend) is owned by sibling Wave 1 worker `w3-fe-web`.

## Next Recommended Step
1. Merge Wave 1 branches (`w1-foundation-harness`, `w2-go-edge-ops`, `w3-fe-web`) into `main`.
2. Dispatch Wave 2 backend domain workers implementing `CatalogQueryPort`, `PricingQuotePort`, `inventory`, `booking`, `payment`, `outbox`, `batch`, and `ops`, overriding the fallback port beans with `@Primary` implementations.
