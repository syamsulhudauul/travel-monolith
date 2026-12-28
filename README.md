# TabiTravel

Production-ready Rakuten Travel-class modular monolith engineered for high-concurrency hotel search, atomic inventory locking, idempotent booking, and outbox-driven notifications.

> **For AI coding agents**: Start at [AGENTS.md](AGENTS.md) and [docs/harness/STATE.md](docs/harness/STATE.md).

## Architecture Overview

- **`backend/`** — Java 25 + Spring Boot 3.5 modular monolith (`com.tabitravel`): catalog, search (singleflight cache), pricing/FX, inventory locking (conditional & pessimistic), booking state machine, idempotency, transactional outbox, and ops lab.
- **`services/notification-worker/`** — Go 1.27 Kafka consumer (`travel.booking.events.v1`) with Mailpit/SMTP delivery, idempotent dedup, and DLQ handling.
- **`apps/web/`** — Next.js App Router (TypeScript strict, Tailwind CSS) frontend for search, hotel detail, checkout, booking management, and concurrency lab.
- **`contracts/`** — Canonical OpenAPI 3.1 (`contracts/openapi/travel-api.yaml`) and Kafka event JSON Schema (`contracts/events/booking-events.v1.json`).
- **`infra/`** — Podman/Docker Compose stack (PostgreSQL 16, Redis 7, Redpanda, Redpanda Console, Prometheus, Grafana, Mailpit).
- **`loadtest/`** — k6 load & last-room race scripts + JFR profiling helper.
- **`docs/`** — Cross-agent harness (`docs/harness/`), system design & Postgres scaling (`docs/architecture/`), and ADRs (`docs/adr/`).

## Quickstart

### Standalone Backend (No Docker Required)
Runs on H2 in PostgreSQL mode with Flyway migrations (`V1`–`V5`) and in-memory singleflight cache:

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
make run-be-standalone
```

### Full Infrastructure Stack
```sh
make up      # Starts Postgres 16, Redis 7, Redpanda, Prometheus, Grafana, Mailpit
make run-be  # Starts backend against Postgres + Redis + Redpanda
make down    # Stops infra stack
```

### Verification
```sh
make verify  # Runs backend, Go worker, and Next.js checks (auto-detecting present layers)
```
