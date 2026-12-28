# ADR 0001: Modular Monolith with Go Notification Edge

- **Status**: Accepted
- **Date**: 2026-12-28

## Context
Building TabiTravel as a distributed set of microservices from day one introduces network serialization overhead, distributed transaction complexity, and operational sprawl, while a pure monolith can struggle with polyglot edge workloads such as high-throughput Kafka email/webhook fan-out.

## Decision
1. Implement core business domains (`catalog`, `search`, `pricing`, `review`, `inventory`, `booking`, `payment`, `outbox`, `batch`, `ops`) as a **Spring Boot 3.5 modular monolith** (`backend/`, Java 25) with strict package boundaries enforced via `com.tabitravel.common.port.*` and ArchUnit.
2. Offload asynchronous notification fan-out (Kafka consumer -> SMTP/Mailpit -> DLQ) to a lightweight **Go 1.27 edge worker** (`services/notification-worker/`).

## Consequences
- **Positive**: ACID transactions across `bookings`, `room_inventory`, `idempotency_records`, and `outbox_events` in a single PostgreSQL commit; simple local development (`make run-be-standalone`); low-memory Go consumer at the edge.
- **Negative**: Requires discipline (and ArchUnit tests) to prevent domain modules from bypassing `common.port` interfaces.
