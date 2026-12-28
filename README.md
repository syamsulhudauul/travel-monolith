# TabiTravel

Production-ready Rakuten-like travel monolith engineered for scale:

- `backend/` — Java 25 + Spring Boot 3.5 modular monolith (`com.tabitravel`)
- `services/notification-worker/` — Go 1.27 Kafka notification edge worker
- `apps/web/` — Next.js (App Router, TypeScript strict, Tailwind CSS) frontend
- `infra/` — Podman/Docker Compose stack (PostgreSQL 16, Redis 7, Redpanda, Prometheus, Grafana, Mailpit)
- `loadtest/` — k6 load & concurrency scripts + JFR profiling helper
- `docs/` — Cross-agent harness, architecture diagrams, ADRs, and incident runbooks
- `contracts/` — Canonical OpenAPI 3.1 & Kafka event JSON contracts

This repository is currently being scaffolded by parallel Orca workers. See `AGENTS.md` once Wave 1 merges.
