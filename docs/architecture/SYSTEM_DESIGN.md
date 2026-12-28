# System Design — TabiTravel Modular Monolith & Go Edge

TabiTravel is a Rakuten Travel-class hotel reservation platform structured as a **Spring Boot 3.5 modular monolith** (`backend/`, Java 25) paired with a **Go 1.27 Kafka notification edge worker** (`services/notification-worker/`) and a **Next.js App Router** frontend (`apps/web/`).

## 1. High-Level Topology

```mermaid
flowchart LR
    User["Traveler / Ops Browser"] -->|"HTTPS :3000"| Web["Next.js App Router (apps/web)"]
    Web -->|"/api/v1/*"| API["Spring Boot 3.5 Modular Monolith (:8080)"]

    subgraph Backend["backend/ (Java 25)"]
        Search["Search & Catalog"]
        Pricing["Pricing & FX"]
        Booking["Booking & Inventory"]
        OutboxRelay["Outbox Relay"]
    end

    API --> Search
    API --> Pricing
    API --> Booking
    Search -->|"Singleflight + TTL+Jitter"| Redis["Redis 7 / In-Memory Cache"]
    Search -->|"Read Path"| PG[("PostgreSQL 16 (Primary / Replica)")]
    Booking -->|"Atomic Conditional / FOR UPDATE + Outbox"| PG
    OutboxRelay -->|"Poll PENDING"| PG
    OutboxRelay -->|"Key = bookingId"| Kafka["Redpanda / Kafka (travel.booking.events.v1)"]
    Kafka --> GoWorker["Go Notification Worker (:8090)"]
    GoWorker -->|"Dedup + Send"| Mailpit["Mailpit / SMTP"]
    Kafka -->|"Poison Pills"| DLQ["travel.booking.events.v1.dlq"]
```

## 2. Read Path (Search & Hotel Detail)
1. **CDN / Next.js** sends `GET /api/v1/search/hotels` with filter/sort/pagination parameters.
2. **Search Cache (`SearchCache`)** applies **singleflight miss coalescing** (`ConcurrentHashMap<String, CompletableFuture<?>>` in-memory, or distributed lock/coalescing in Redis) so 1,000 concurrent cache misses for the same key execute **one** DB query.
3. Cache TTL includes **+/-15% jitter** to prevent synchronized thundering-herd expirations.
4. **Catalog & Pricing** execute batched queries (`default_batch_fetch_size: 32`, `open-in-view: false`) to eliminate N+1 queries.

## 3. Write Path (Revalidate -> Hold -> Out-of-TX Payment -> Confirm -> Outbox)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client / Web
    participant B as Booking Service
    participant DB as PostgreSQL
    participant PGW as Payment Gateway
    participant R as Outbox Relay
    participant K as Redpanda/Kafka
    participant G as Go Worker

    C->>B: POST /api/v1/bookings/holds (Idempotency-Key)
    B->>DB: Revalidate price & availability
    B->>DB: TX1: Atomic decrement room_inventory (ordered by stay_date) + INSERT bookings(HOLD) + idempotency_records
    DB-->>B: 201 Created (BookingDto, version=0)
    B-->>C: 201 Created

    C->>B: POST /api/v1/bookings/{id}/confirm (Idempotency-Key, expectedVersion)
    B->>DB: TX2: Verify HOLD & version, set PAYMENT_PENDING
    Note over B,PGW: DB connection released BEFORE external payment call
    B->>PGW: Charge paymentMethodToken
    PGW-->>B: CAPTURED / DECLINED / TIMEOUT
    B->>DB: TX3: Update bookings(CONFIRMED) + payment_attempts + INSERT outbox_events(PENDING)
    DB-->>B: Committed
    B-->>C: 200 OK (BookingDto)

    R->>DB: Poll outbox_events WHERE status='PENDING'
    R->>K: Publish to travel.booking.events.v1 (key=bookingId)
    R->>DB: Mark outbox_events PUBLISHED
    K->>G: Consume event (at-least-once)
    G->>G: Dedup by eventId -> Send SMTP -> Commit offset
```

## 4. Crash Windows & Recovery
| Crash Window | Invariant & Recovery |
|---|---|
| **Before TX1 commits** | No inventory deducted, no booking created; client safely retries with same `Idempotency-Key`. |
| **After TX1, before confirm** | `bookings` remains `HOLD` until `hold_expires_at`; `batch` sweeper atomically restores `room_inventory.available_rooms` and emits `BOOKING_HOLD_EXPIRED`. |
| **During out-of-TX payment call** | No DB locks held. Booking stays `PAYMENT_PENDING`; payment webhook (`POST /api/v1/payments/webhooks`) or reconciliation resolves final state. |
| **After TX3, before Outbox Relay publishes** | `outbox_events` row is durably committed in PG; relay retries with exponential backoff. |
| **After Kafka publish, before `PUBLISHED` mark** | Relay re-publishes; Go worker deduplicates on `eventId` (`UUID`). |
| **Go worker crash before offset commit** | Kafka redelivers to consumer group; idempotent dedup prevents duplicate emails; unprocessable payloads route to `travel.booking.events.v1.dlq`. |

## 5. Evolution Path: Modular Monolith -> Extracted Services
Because all cross-module calls go through `com.tabitravel.common.port.*` (enforced by ArchUnit), extracting `search` or `booking` later only requires swapping the local `@Primary` Spring bean for an HTTP/gRPC client adapter implementing the same port interface.
