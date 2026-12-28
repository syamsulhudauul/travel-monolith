# TabiTravel

[![Live Interactive TRD](https://img.shields.io/badge/Live_Interactive_TRD-GitHub_Pages-0f766e?style=for-the-badge)](https://syamsulhudauul.github.io/travel-monolith/)
[![Java 25](https://img.shields.io/badge/Java-25-orange?style=for-the-badge&logo=openjdk)](backend/pom.xml)
[![Spring Boot 3.5.16](https://img.shields.io/badge/Spring_Boot-3.5.16-6db33f?style=for-the-badge&logo=springboot)](backend/pom.xml)
[![Go 1.27](https://img.shields.io/badge/Go-1.27_Edge_Worker-00add8?style=for-the-badge&logo=go)](services/notification-worker/go.mod)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-111827?style=for-the-badge&logo=nextdotjs)](apps/web/package.json)

**TabiTravel** is a Rakuten Travel-class modular monolith engineered for high-concurrency hotel search, atomic inventory locking, out-of-transaction payment orchestration, idempotent booking, and transactional outbox-driven notifications.

> **Explore the Architecture Live:**
> - **Interactive TRD & Simulators (GitHub Pages):** **[https://syamsulhudauul.github.io/travel-monolith/](https://syamsulhudauul.github.io/travel-monolith/)** — *Clickable System Topology, ER Diagram, Animated Request/Event Flows & In-Browser Concurrency Simulators*
> - **Local App Architecture View:** `http://localhost:3000/architecture`
> - **Local Concurrency & Ops Scale Lab:** `http://localhost:3000/ops`

---

## Architecture Summary

| Layer | Stack & Runtime | Core Responsibilities |
|---|---|---|
| **Modular Monolith (`backend/`)** | Java 25, Spring Boot 3.5.16, Flyway (`V1`–`V7`), Resilience4j, ArchUnit | Catalog, singleflight hotel search, multi-night pricing/FX, conditional/pessimistic inventory locking, booking state machine, `Idempotency-Key`, PBKDF2 + `HttpOnly` cookie auth, HMAC webhooks, transactional outbox relay |
| **Notification Edge Worker (`services/notification-worker/`)** | Go 1.27, `pgx/v5/stdlib`, Redpanda/Kafka consumer | Consumes `travel.booking.events.v1` partitioned by `bookingId`, commit-confirmed contiguous per-partition watermarks, shared Postgres dedup store, DLQ routing (`travel.booking.events.v1.dlq`), `HTTPProvider` & SMTP |
| **Web Frontend (`apps/web/`)** | Next.js 15 App Router, TypeScript strict, Tailwind CSS | Hotel search, property detail & rate plans, checkout with `Idempotency-Key` & safe `IndeterminateMutationError` retry, `HttpOnly` cookie auth, `/architecture` & `/ops` Scale Lab |
| **Infrastructure (`infra/`)** | Docker / Podman Compose (`compose.yml`), PostgreSQL 16, Redis 7, Redpanda, Prometheus, Grafana, Mailpit | Full local & `app`-profile stack with provisioned Grafana dashboards, Prometheus scraping, and fail-fast secret validation (`infra/.env.example`) |
| **Load & Profiling (`loadtest/`)** | k6 (`search-hot-key.js`, `last-room-race.js`, `checkout-mix.js`) + JFR | Search cache stampede validation, last-room zero-oversell race testing (`oversold == 0`), mixed checkout load |

---

## High-Level System Flow

```mermaid
flowchart LR
    U[Browser / Client] -->|Search & Catalog| FE[Next.js 15 App Router]
    FE -->|REST + HttpOnly Cookie / Bearer| API[Spring Boot 3.5.16 Monolith]

    subgraph Read Path
        API -->|Cache-Aside + Singleflight| REDIS[(Redis 7 / In-Memory)]
        REDIS -->|Miss| PG[(PostgreSQL 16 / H2)]
    end

    subgraph Write & Payment Path
        API -->|1. Atomic Conditional / FOR UPDATE| PG
        API -->|2. Out-of-TX Charge| PAY[Payment Gateway + Resilience4j]
        API -->|3. Optimistic Confirm + Outbox Row| PG
        PAY -->|Signed HMAC Webhook| API
    end

    subgraph Async Notification Path
        API -->|Lease Claim + Non-TX Relay| KAFKA[Redpanda / Kafka<br/>travel.booking.events.v1]
        KAFKA -->|Partitioned by bookingId| GO[Go 1.27 Edge Worker]
        GO -->|Shared Dedup| PG
        GO -->|Email / Webhook| SINK[HTTPProvider / Mailpit SMTP]
        GO -->|Poison Pills| DLQ[travel.booking.events.v1.dlq]
    end
```

---

## Verified Quality & Codex Blind Review Progression

### Automated Verification Gate (`./scripts/verify.sh`)

| Suite | Command | Verified Result |
|---|---|---|
| **Backend (Java 25)** | `make verify-be` (`./mvnw test`) | **52 / 52 tests passing** (0 failures, 0 errors, 0 skipped — incl. ArchUnit boundaries, `ZeroNPlusOneQueryTest`, `LastRoomConcurrencyTest`, `BookingSecurityAndOwnershipTest`, `PaymentWebhookSignatureTest`, `LateCaptureRefundFailureRetryTest`, `OutboxFailedMetricsAndReplayTest`) |
| **Go Notification Worker** | `make verify-go` (`go test -race ./... && go build ./...`) | **6 / 6 packages passing** with `-race` (`cmd/worker`, `config`, `dedup`, `domain`, `pipeline`, `provider`, 0 race warnings) |
| **Next.js Frontend** | `make verify-fe` (`tsc --noEmit && pnpm test && pnpm build`) | **7 test files / 26 tests passing**, strict TypeScript clean, standalone production `next build` clean |

### Codex Blind Production Review Scorecard (`#1 → #2 → #3`)

| Layer | Review #1 | Review #2 | Review #3 | Current Standing |
|---|---:|---:|---:|---|
| Java backend correctness & concurrency | 5 / 10 | 7 / 10 | 6 / 10 | `0 P0s` remaining; `10 / 12` Round-2 findings resolved |
| Backend security & operability | 2 / 10 | 3 / 10 | 3 / 10 | PBKDF2 + `HttpOnly` cookie auth shipped; CSRF & rate limits tracked in Phase 2 |
| Go notification worker | 3 / 10 | 4 / 10 | 4 / 10 | Commit-before-retire & `pgx` store shipped; leased PG claim tracked in Phase 2 |
| Next.js & contract parity | 2 / 10 | 7 / 10 | 7 / 10 | Zero web-storage tokens, frozen lockfile, `/ops` outbox failed card |
| Infra, CI, & harness | 3 / 10 | 6 / 10 | 5 / 10 | Required secrets enforced; prod DB creds & SMTP separation tracked in Phase 2 |

> **Transparent Production Readiness:** Review #3 confirmed **0 P0s** and resolved **10 of 12** Round-2 findings (1 partial, 1 open). The remaining **5 P1** and **2 P2** go-live hardening items are tracked with exact file/line targets in [docs/harness/ROADMAP.md](docs/harness/ROADMAP.md#phase-2--production-go-live-hardening-codex-re-review-3-backlog-0-p0--5-p1--2-p2).

---

## Quickstart

### 1. Run Full Verification (No Docker Required)
```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"

make verify
```

### 2. Run Standalone Local Stack (H2 PostgreSQL Mode + In-Memory Cache)
```sh
# Terminal 1: Backend (port 8080)
make run-be-standalone

# Terminal 2: Next.js Frontend (port 3000)
make run-fe
```

**Standalone / Test Demo Account** *(seeded only in `standalone` and `test` profiles)*:
- **Email:** `ari@example.com`
- **Password:** `TabiDemo2026!`

### 3. Run with Full Compose Infrastructure
```sh
# Start PostgreSQL 16, Redis 7, Redpanda, Prometheus, Grafana, Mailpit
make up

# Run backend against Compose infra, plus Go notification worker & Next.js frontend
make run-be
make run-go
make run-fe

# Stop infra when done
make down
```

### 4. Run k6 Load & Concurrency Tests
```sh
make test-race          # Quick 10-way last-room race check via curl
make loadtest-search    # k6 hot-key search stampede test
make loadtest-race      # k6 last-room race test (asserts oversold == 0)
make loadtest-checkout  # k6 mixed checkout load test
```

---

## Repository Map, ADRs & Cross-Agent Harness

```text
travel-monolith/
├── backend/                     # Java 25 + Spring Boot 3.5.16 modular monolith
├── services/notification-worker/# Go 1.27 Kafka consumer & notification edge worker
├── apps/web/                    # Next.js 15 App Router frontend (/search, /ops, /architecture)
├── contracts/                   # Canonical OpenAPI 3.1 & Kafka booking-events.v1.json
├── infra/                       # Compose stack, Dockerfiles, Prometheus, Grafana, .env.example
├── loadtest/                    # k6 load scripts & JFR profiling helpers
├── docs/
│   ├── adr/                     # Architecture Decision Records (0001–0008)
│   ├── architecture/            # SYSTEM_DESIGN.md & POSTGRES_SCALING.md
│   ├── harness/                 # STATE.md, ROADMAP.md, CONVENTIONS.md, VERIFICATION.md, HANDOFF_LOG.md
│   └── trd-webview/             # Interactive TRD WebView deployed to GitHub Pages
├── AGENTS.md                    # Universal AI agent entrypoint & architectural invariants
└── CLAUDE.md                    # Claude Code quick workflow pointer
```

### Architecture Decision Records (ADRs)
- [0001 — Modular Monolith with Go Edge](docs/adr/0001-modular-monolith-with-go-edge.md)
- [0002 — Conditional Update Inventory Locking](docs/adr/0002-conditional-update-inventory-locking.md)
- [0003 — Transactional Outbox & Kafka Notifications](docs/adr/0003-transactional-outbox-kafka-notifications.md)
- [0004 — Out-of-TX Payment & Idempotency](docs/adr/0004-out-of-tx-payment-and-idempotency.md)
- [0005 — Search Cache Singleflight & Checkout Revalidation](docs/adr/0005-search-cache-singleflight-and-checkout-revalidation.md)
- [0006 — Money Value Object & Timezone Cutoffs](docs/adr/0006-money-value-object-and-timezone-cutoffs.md)
- [0007 — Auth, Webhook HMAC, Outbox Leasing & Watermark](docs/adr/0007-auth-webhook-hmac-outbox-leasing-and-watermark.md)
- [0008 — Password Auth, HttpOnly Cookies, Durable Refund & pgx Dedup](docs/adr/0008-password-auth-httponly-cookies-durable-refund-and-pgx-dedup.md)

### Architecture, Runbooks & Agent Harness
- **Agent Entrypoint:** [AGENTS.md](AGENTS.md) & [CLAUDE.md](CLAUDE.md)
- **Live State & Backlog:** [docs/harness/STATE.md](docs/harness/STATE.md) · [docs/harness/ROADMAP.md](docs/harness/ROADMAP.md) · [docs/harness/HANDOFF_LOG.md](docs/harness/HANDOFF_LOG.md)
- **Standards & Verification Gates:** [docs/harness/CONVENTIONS.md](docs/harness/CONVENTIONS.md) · [docs/harness/VERIFICATION.md](docs/harness/VERIFICATION.md) · [docs/harness/AGENT_PLAYBOOK.md](docs/harness/AGENT_PLAYBOOK.md)
- **System Design & Postgres Scaling:** [docs/architecture/SYSTEM_DESIGN.md](docs/architecture/SYSTEM_DESIGN.md) · [docs/architecture/POSTGRES_SCALING.md](docs/architecture/POSTGRES_SCALING.md)
