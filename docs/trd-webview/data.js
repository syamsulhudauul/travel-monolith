// Canonical TRD dataset grounded in TabiTravel main (1b64dfd)
export const REPO_BASE = "https://github.com/syamsulhudauul/travel-monolith/blob/main";

export const KPIS = [
  { value: "Java 25 + Boot 3.5.16", label: "Modular Monolith (No Lombok)" },
  { value: "Go 1.27 Edge Worker", label: "Commit-Confirmed Watermark" },
  { value: "Next.js 15 App Router", label: "TypeScript Strict + Tailwind" },
  { value: "16 + 2 DB Tables", label: "Flyway V1–V7 + pgx Dedup" },
  { value: "8 ADRs (0001–0008)", label: "Accepted Architecture Decisions" },
  { value: "52 BE / 6 Go / 26 FE", label: "All Suites Green (0 P0s)" }
];

export const TOPOLOGY_NODES = [
  {
    id: "web",
    title: "Browser / Next.js 15",
    subtitle: "Port :3000 · App Router",
    domain: "infra",
    layer: "read",
    layers: ["read", "write"],
    x: 20, y: 126, w: 195, h: 78,
    role: "Server & client UI for hotel search, quote revalidation, HttpOnly cookie auth, checkout, and Ops Lab.",
    files: [
      { label: "apps/web/src/lib/api.ts", path: "apps/web/src/lib/api.ts" },
      { label: "apps/web/src/lib/types.ts", path: "apps/web/src/lib/types.ts" },
      { label: "infra/docker/web.Dockerfile", path: "infra/docker/web.Dockerfile" }
    ],
    budget: "SSR + client fetch with credentials: include; zero tokens in web storage; strict pnpm --frozen-lockfile.",
    invariants: [
      "NEXT_PUBLIC_API_BASE_URL must be root URL (http://localhost:8080 without /api/v1).",
      "Mutating booking calls (holds, confirm, cancel) never silently fall back to demo data.",
      "IndeterminateMutationError surfaces safe retry preserving Idempotency-Key."
    ],
    failures: ["Backend 5xx/timeout -> explicit retry banner with same Idempotency-Key.", "Missing image -> onError SVG fallback."],
    metrics: ["Next.js Vitest suite: 7 files, 26 tests passed", "tsc --noEmit clean"]
  },
  {
    id: "monolith",
    title: "Spring Boot Monolith",
    subtitle: "Port :8080 · Java 25",
    domain: "booking",
    layer: "write",
    layers: ["read", "write"],
    x: 320, y: 126, w: 210, h: 78,
    role: "Core domain modules (catalog, search, pricing, review, inventory, booking, payment, outbox, batch, ops) communicating via common.port.*.",
    files: [
      { label: "backend/pom.xml", path: "backend/pom.xml" },
      { label: "ModularMonolithArchitectureTest.java", path: "backend/src/test/java/com/tabitravel/arch/ModularMonolithArchitectureTest.java" }
    ],
    budget: "OSIV disabled (open-in-view=false); write TXs ~3–8ms; Resilience4j circuit breaker around external payment HTTP.",
    invariants: [
      "Pure Java 25 records & sealed interfaces — zero Lombok.",
      "No @Autowired field injection; controllers never touch JPA repositories.",
      "All /api/v1/bookings/** require HttpOnly cookie (tabitravel_session) or Bearer token + ownership check."
    ],
    failures: ["Payment timeout -> PAYMENT_PENDING + Resilience4j CB open.", "Sold out -> 409 SOLD_OUT ProblemDetail."],
    metrics: ["http_server_requests_seconds (p95/p99)", "hikaricp_connections_active / pending"]
  },
  {
    id: "redis",
    title: "Redis 7 Singleflight",
    subtitle: "Port :6379 · SCAN + Jitter",
    domain: "catalog",
    layer: "read",
    layers: ["read"],
    x: 635, y: 24, w: 215, h: 72,
    role: "Distributed search cache with +/-15% TTL jitter and in-process CompletableFuture singleflight miss coalescing.",
    files: [
      { label: "docs/adr/0005", path: "docs/adr/0005-search-cache-singleflight-and-checkout-revalidation.md" }
    ],
    budget: "Cache HIT < 5ms; coalesces N concurrent cold misses into 1 DB query.",
    invariants: [
      "Uses cursor-based Redis SCAN (never blocking KEYS *).",
      "Checkout always revalidates live price & availability against PostgreSQL primary."
    ],
    failures: ["Cache miss storm -> singleflight coalesces concurrent callers.", "Stale cache -> 409 PRICE_CHANGED / SOLD_OUT at hold."],
    metrics: ["cache_gets_total (hit/miss)", "searchLatencyMs in HotelSearchResponse"]
  },
  {
    id: "postgres",
    title: "PostgreSQL 16 (Primary)",
    subtitle: "Port :5432 · Flyway V1–V7",
    domain: "inventory",
    layer: "write",
    layers: ["read", "write", "async"],
    x: 635, y: 126, w: 215, h: 78,
    role: "ACID store for catalog, room_inventory, bookings, idempotency_records, payment_attempts, webhook_events, outbox_events, users, and Go dedup tables.",
    files: [
      { label: "V1__catalog_schema.sql", path: "backend/src/main/resources/db/migration/V1__catalog_schema.sql" },
      { label: "V6__hardening_outbox_lease_and_webhook_dedup.sql", path: "backend/src/main/resources/db/migration/V6__hardening_outbox_lease_and_webhook_dedup.sql" },
      { label: "V7__users_and_refund_reconciliation.sql", path: "backend/src/main/resources/db/migration/V7__users_and_refund_reconciliation.sql" }
    ],
    budget: "Atomic conditional UPDATE room_inventory WHERE available_rooms >= :rooms; HikariCP pool ~20/pod.",
    invariants: [
      "CHECK (available_rooms >= 0) and CHECK (held_rooms >= 0).",
      "Multi-night locks always acquired in ascending stay_date order.",
      "Portable SQL verified on PostgreSQL 16 and H2 2.x MODE=PostgreSQL."
    ],
    failures: ["Pool exhaustion -> hikaricp_connections_pending > 0.", "Oversell attempt -> 0 rows updated -> rollback -> 409 SOLD_OUT."],
    metrics: ["dbPoolActive / dbPoolMax", "pg_stat_activity duration"]
  },
  {
    id: "outbox",
    title: "Outbox Relay",
    subtitle: "3-Phase Lease · Non-TX Publish",
    domain: "ops",
    layer: "async",
    layers: ["async"],
    x: 635, y: 248, w: 215, h: 72,
    role: "Claims pending outbox_events via atomic DB lease (claimed_by, claimed_until), publishes outside TX, then marks PUBLISHED or schedules retry.",
    files: [
      { label: "V4__outbox_and_batch.sql", path: "backend/src/main/resources/db/migration/V4__outbox_and_batch.sql" },
      { label: "docs/adr/0007", path: "docs/adr/0007-auth-webhook-hmac-outbox-leasing-and-watermark.md" }
    ],
    budget: "Zero DB connection held during Kafka broker I/O; safe across multiple backend replicas.",
    invariants: [
      "Outbox rows written inside same DB TX as booking mutations (Propagation.MANDATORY).",
      "FAILED events exposed via outboxFailedCount and replayable via POST /api/v1/ops/outbox/replay-failed."
    ],
    failures: ["Relay crash after claim -> lease expires at claimed_until and another replica reclaims.", "Exhausted retries -> status=FAILED."],
    metrics: ["outboxPendingCount", "outboxFailedCount", "outboxOldestAgeSeconds"]
  },
  {
    id: "kafka",
    title: "Redpanda / Kafka",
    subtitle: "Port :19092 · Key = bookingId",
    domain: "infra",
    layer: "async",
    layers: ["async"],
    x: 955, y: 126, w: 210, h: 78,
    role: "Topic travel.booking.events.v1 (partitioned by bookingId for strict per-booking ordering) + travel.booking.events.v1.dlq.",
    files: [
      { label: "booking-events.v1.json", path: "contracts/events/booking-events.v1.json" }
    ],
    budget: "Per-booking ordering guarantees BOOKING_CONFIRMED never overtakes BOOKING_CANCELLED.",
    invariants: [
      "Schema v1 envelope: eventId, eventType, schemaVersion=1, occurredAt, bookingId, correlationId, payload.",
      "Poison pills or exhausted deliveries routed to travel.booking.events.v1.dlq with rawPayload + error."
    ],
    failures: ["Consumer lag spike -> check rebalance storm or SMTP outage.", "Malformed event -> DLQ."],
    metrics: ["Kafka consumer group lag (tabitravel-notification-worker)", "tabitravel_notifications_dlq_total"]
  },
  {
    id: "worker",
    title: "Go 1.27 Edge Worker",
    subtitle: "Port :8090 · pgx Dedup",
    domain: "ops",
    layer: "async",
    layers: ["async"],
    x: 955, y: 248, w: 210, h: 72,
    role: "Consumes Kafka shards by bookingId, deduplicates via shared PostgreSQL pgx store, advances commit-confirmed contiguous partition watermark.",
    files: [
      { label: "postgres_store.go", path: "services/notification-worker/internal/dedup/postgres_store.go" },
      { label: "docs/adr/0008", path: "docs/adr/0008-password-auth-httponly-cookies-durable-refund-and-pgx-dedup.md" }
    ],
    budget: "6/6 Go test packages pass with -race; horizontal scaling via shared Postgres dedup.",
    invariants: [
      "APP_ENV=production requires DEDUP_STORE_MODE=postgres (rejects memory/single-node file).",
      "Watermark advances only after contiguous offset completion AND Kafka commit confirmation."
    ],
    failures: ["Transient dedup store error -> non-stranding retry without advancing watermark.", "Provider failure -> backoff retry -> DLQ."],
    metrics: ["tabitravel_notifications_sent_total", "tabitravel_notifications_dlq_total"]
  },
  {
    id: "providers",
    title: "HTTP / SMTP + Mailpit",
    subtitle: "SMTP :1025 · UI :8025",
    domain: "infra",
    layer: "async",
    layers: ["async"],
    x: 1260, y: 175, w: 195, h: 78,
    role: "Notification delivery sinks: HTTPProvider (with idempotency header) and SMTP/Mailpit at-least-once boundary.",
    files: [
      { label: "docs/runbooks/kafka-lag-and-dlq.md", path: "docs/runbooks/kafka-lag-and-dlq.md" }
    ],
    budget: "Bounded retry + exponential backoff before DLQ.",
    invariants: ["SMTP lacks transactional dedup; Go worker Claim + MarkSent minimizes duplicate sends."],
    failures: ["SMTP down -> retries exhaust -> DLQ -> safe replay after recovery."],
    metrics: ["Provider delivery latency & error rate"]
  },
  {
    id: "observability",
    title: "Prometheus & Grafana",
    subtitle: "Prom :9090 · Grafana :3001",
    domain: "infra",
    layer: "obs",
    layers: ["obs"],
    x: 320, y: 248, w: 210, h: 72,
    role: "Scrapes Spring Boot Actuator (/actuator/prometheus) and Go worker (:8090/metrics); renders provisioned tabitravel-overview dashboard.",
    files: [
      { label: "infra/prometheus/prometheus.yml", path: "infra/prometheus/prometheus.yml" },
      { label: "infra/compose.yml", path: "infra/compose.yml" }
    ],
    budget: "Dashboards auto-provisioned at /var/lib/grafana/dashboards.",
    invariants: ["Never attach high-cardinality labels (bookingId, userId) to Prometheus metrics."],
    failures: ["High p99 -> triage via Little's Law & HikariCP pending connections."],
    metrics: ["http_server_requests_seconds", "hikaricp_connections_pending", "tabitravel_outbox_pending_count"]
  }
];

export const TOPOLOGY_EDGES = [
  { from: "web", to: "monolith", label: "REST + Auth", kind: "sync", layers: ["read", "write"] },
  { from: "monolith", to: "redis", label: "Singleflight", kind: "sync", layers: ["read"] },
  { from: "monolith", to: "postgres", label: "ACID SQL", kind: "sync", layers: ["read", "write"] },
  { from: "postgres", to: "outbox", label: "Lease Claim", kind: "async", layers: ["async"] },
  { from: "outbox", to: "kafka", label: "Non-TX Publish", kind: "async", layers: ["async"] },
  { from: "kafka", to: "worker", label: "Key=bookingId", kind: "async", layers: ["async"] },
  { from: "worker", to: "postgres", label: "pgx Dedup", kind: "async", layers: ["async"] },
  { from: "worker", to: "providers", label: "HTTP / SMTP", kind: "async", layers: ["async"] },
  { from: "monolith", to: "observability", label: "/actuator/prom", kind: "async", layers: ["obs"] },
  { from: "worker", to: "observability", label: ":8090/metrics", kind: "async", layers: ["obs"] }
];

export const SCHEMA_TABLES = [
  // Catalog & Pricing
  {
    name: "hotels", domain: "catalog", migration: "V1",
    x: 20, y: 20, w: 245, h: 52,
    partitioning: "Small reference table (~10K–100K rows); no partitioning needed.",
    indexes: ["PK (id)", "UNIQUE (slug)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["slug", "VARCHAR(128)", "NOT NULL, UNIQUE"],
      ["name", "VARCHAR(255)", "NOT NULL"],
      ["description", "TEXT", "NOT NULL"],
      ["city", "VARCHAR(100)", "NOT NULL"],
      ["prefecture", "VARCHAR(100)", "NOT NULL"],
      ["address", "VARCHAR(255)", "NOT NULL"],
      ["timezone", "VARCHAR(64)", "NOT NULL DEFAULT 'Asia/Tokyo'"],
      ["star_rating", "INT", "NOT NULL"],
      ["guest_rating", "NUMERIC(3,2)", "NOT NULL"],
      ["review_count", "INT", "NOT NULL DEFAULT 0"],
      ["thumbnail_url", "VARCHAR(512)", "NOT NULL"],
      ["images_json", "TEXT", "NOT NULL"],
      ["highlights_json", "TEXT", "NOT NULL"],
      ["active", "BOOLEAN", "NOT NULL DEFAULT TRUE"],
      ["created_at", "TIMESTAMP", "NOT NULL DEFAULT CURRENT_TIMESTAMP"]
    ]
  },
  {
    name: "room_types", domain: "catalog", migration: "V1",
    x: 300, y: 20, w: 245, h: 52,
    partitioning: "Reference table keyed by hotel_id.",
    indexes: ["PK (id)", "UNIQUE (hotel_id, code)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["hotel_id", "VARCHAR(64)", "FK -> hotels(id)"],
      ["code", "VARCHAR(64)", "NOT NULL"],
      ["name", "VARCHAR(255)", "NOT NULL"],
      ["description", "TEXT", "NOT NULL"],
      ["max_guests", "INT", "NOT NULL"],
      ["bed_config", "VARCHAR(128)", "NOT NULL"],
      ["size_sqm", "INT", "NOT NULL"],
      ["total_rooms", "INT", "NOT NULL"],
      ["is_lab_room", "BOOLEAN", "NOT NULL DEFAULT FALSE"]
    ]
  },
  {
    name: "rate_plans", domain: "catalog", migration: "V1",
    x: 580, y: 20, w: 245, h: 52,
    partitioning: "Reference table keyed by room_type_id.",
    indexes: ["PK (id)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["room_type_id", "VARCHAR(64)", "FK -> room_types(id)"],
      ["name", "VARCHAR(255)", "NOT NULL"],
      ["board_type", "VARCHAR(64)", "NOT NULL"],
      ["cancellation_type", "VARCHAR(32)", "NOT NULL"],
      ["free_cancel_days_before", "INT", "NOT NULL"],
      ["free_cancel_cutoff_hour", "INT", "NOT NULL"],
      ["partial_refund_percent", "INT", "NOT NULL DEFAULT 0"],
      ["price_multiplier", "NUMERIC(6,4)", "NOT NULL DEFAULT 1.0000"],
      ["tax_rate", "NUMERIC(5,4)", "NOT NULL DEFAULT 0.1000"]
    ]
  },
  {
    name: "hotel_amenities", domain: "catalog", migration: "V1",
    x: 20, y: 96, w: 245, h: 52,
    partitioning: "Reference join table.",
    indexes: ["PK (hotel_id, amenity_code)"],
    columns: [
      ["hotel_id", "VARCHAR(64)", "PK, FK -> hotels(id)"],
      ["amenity_code", "VARCHAR(64)", "PK"]
    ]
  },
  {
    name: "reviews", domain: "catalog", migration: "V1",
    x: 20, y: 172, w: 245, h: 52,
    partitioning: "Append-only; candidate for RANGE (created_at) at multi-million scale.",
    indexes: ["PK (id)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["hotel_id", "VARCHAR(64)", "FK -> hotels(id)"],
      ["guest_name", "VARCHAR(128)", "NOT NULL"],
      ["rating", "NUMERIC(3,2)", "NOT NULL"],
      ["title", "VARCHAR(255)", "NOT NULL"],
      ["comment", "TEXT", "NOT NULL"],
      ["stayed_at", "DATE", "NOT NULL"],
      ["created_at", "TIMESTAMP", "NOT NULL DEFAULT CURRENT_TIMESTAMP"]
    ]
  },
  {
    name: "promotions", domain: "catalog", migration: "V2",
    x: 860, y: 20, w: 240, h: 52,
    partitioning: "Small active promo lookup table.",
    indexes: ["PK (code)"],
    columns: [
      ["code", "VARCHAR(32)", "PK"],
      ["description", "VARCHAR(255)", "NOT NULL"],
      ["discount_percent", "NUMERIC(5,2)", "NOT NULL"],
      ["max_discount_jpy", "NUMERIC(14,2)", "NOT NULL"],
      ["min_nights", "INT", "NOT NULL DEFAULT 1"],
      ["active", "BOOLEAN", "NOT NULL DEFAULT TRUE"],
      ["valid_from", "DATE", "NOT NULL"],
      ["valid_until", "DATE", "NOT NULL"]
    ]
  },
  {
    name: "fx_rates", domain: "catalog", migration: "V2",
    x: 860, y: 96, w: 240, h: 52,
    partitioning: "3-currency snapshot reference (JPY, USD, IDR).",
    indexes: ["PK (currency)"],
    columns: [
      ["currency", "VARCHAR(3)", "PK"],
      ["rate_from_jpy", "NUMERIC(16,6)", "NOT NULL"],
      ["scale_digits", "INT", "NOT NULL"],
      ["captured_at", "TIMESTAMP", "NOT NULL DEFAULT CURRENT_TIMESTAMP"]
    ]
  },
  // Inventory & Locking
  {
    name: "room_inventory", domain: "inventory", migration: "V2",
    x: 300, y: 116, w: 245, h: 56,
    partitioning: "Monthly RANGE (stay_date) in Postgres 16; autovacuum_vacuum_scale_factor=0.02, fillfactor=80 for HOT updates.",
    indexes: [
      "PK (id)",
      "UNIQUE (room_type_id, stay_date)",
      "idx_room_inventory_hotel_date (hotel_id, stay_date)",
      "idx_room_inventory_room_date (room_type_id, stay_date)"
    ],
    columns: [
      ["id", "VARCHAR(128)", "PK"],
      ["hotel_id", "VARCHAR(64)", "FK -> hotels(id)"],
      ["room_type_id", "VARCHAR(64)", "FK -> room_types(id)"],
      ["stay_date", "DATE", "NOT NULL"],
      ["total_rooms", "INT", "NOT NULL"],
      ["available_rooms", "INT", "NOT NULL, CHECK (available_rooms >= 0)"],
      ["held_rooms", "INT", "NOT NULL DEFAULT 0, CHECK (held_rooms >= 0)"],
      ["nightly_rate_jpy", "NUMERIC(14,2)", "NOT NULL"],
      ["version", "BIGINT", "NOT NULL DEFAULT 0"]
    ]
  },
  // Booking & Payment
  {
    name: "bookings", domain: "booking", migration: "V3+V6",
    x: 580, y: 116, w: 245, h: 56,
    partitioning: "Yearly/monthly RANGE (created_at) at scale; owner_user_id added in V6.",
    indexes: [
      "PK (id)",
      "UNIQUE (booking_reference)",
      "idx_bookings_guest_email (guest_email, created_at)",
      "idx_bookings_status_expires (status, hold_expires_at)",
      "idx_bookings_owner_created (owner_user_id, created_at)"
    ],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["booking_reference", "VARCHAR(32)", "NOT NULL, UNIQUE"],
      ["hotel_id", "VARCHAR(64)", "FK -> hotels(id)"],
      ["room_type_id", "VARCHAR(64)", "FK -> room_types(id)"],
      ["rate_plan_id", "VARCHAR(64)", "FK -> rate_plans(id)"],
      ["check_in / check_out", "DATE", "NOT NULL"],
      ["rooms_count / guests_count", "INT", "NOT NULL"],
      ["status", "VARCHAR(32)", "HOLD | PAYMENT_PENDING | CONFIRMED | EXPIRED | CANCELLED"],
      ["guest_name / guest_email", "VARCHAR(128/255)", "NOT NULL"],
      ["currency", "VARCHAR(3)", "JPY | USD | IDR"],
      ["subtotal / tax / discount / total_amount", "NUMERIC(14,2)", "NOT NULL"],
      ["fx_rate_applied", "NUMERIC(16,6)", "NOT NULL"],
      ["promo_code", "VARCHAR(32)", "NULLABLE"],
      ["cancellation_type", "VARCHAR(32)", "NOT NULL"],
      ["free_cancellation_cutoff_utc", "TIMESTAMP", "NULLABLE"],
      ["hold_expires_at", "TIMESTAMP", "NULLABLE"],
      ["payment_attempt_id", "VARCHAR(64)", "NULLABLE"],
      ["owner_user_id", "VARCHAR(128)", "Added in V6"],
      ["version", "BIGINT", "NOT NULL DEFAULT 0 (Optimistic lock)"]
    ]
  },
  {
    name: "booking_nights", domain: "booking", migration: "V3",
    x: 300, y: 212, w: 245, h: 52,
    partitioning: "Co-partitioned with bookings by stay_date/created_at.",
    indexes: ["PK (id)", "UNIQUE (booking_id, stay_date)"],
    columns: [
      ["id", "VARCHAR(128)", "PK"],
      ["booking_id", "VARCHAR(64)", "FK -> bookings(id)"],
      ["room_type_id", "VARCHAR(64)", "FK -> room_types(id)"],
      ["stay_date", "DATE", "NOT NULL"],
      ["rooms_count", "INT", "NOT NULL"],
      ["nightly_rate_jpy", "NUMERIC(14,2)", "NOT NULL"]
    ]
  },
  {
    name: "idempotency_records", domain: "booking", migration: "V3",
    x: 860, y: 172, w: 240, h: 52,
    partitioning: "TTL-expired rows pruned by batch job.",
    indexes: ["PK (id)", "UNIQUE (caller_id, operation, idempotency_key)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["caller_id", "VARCHAR(128)", "NOT NULL"],
      ["operation", "VARCHAR(64)", "NOT NULL"],
      ["idempotency_key", "VARCHAR(128)", "NOT NULL"],
      ["request_hash", "VARCHAR(128)", "SHA-256 payload digest"],
      ["response_status", "INT", "NOT NULL"],
      ["response_body", "TEXT", "NOT NULL"],
      ["expires_at", "TIMESTAMP", "NOT NULL"]
    ]
  },
  {
    name: "payment_attempts", domain: "booking", migration: "V3",
    x: 580, y: 212, w: 245, h: 52,
    partitioning: "Append-heavy payment ledger.",
    indexes: ["PK (id)", "UNIQUE (provider_attempt_id)"],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["booking_id", "VARCHAR(64)", "FK -> bookings(id)"],
      ["provider_attempt_id", "VARCHAR(128)", "NOT NULL, UNIQUE"],
      ["provider_event_id", "VARCHAR(128)", "NULLABLE"],
      ["amount", "NUMERIC(14,2)", "NOT NULL"],
      ["currency", "VARCHAR(3)", "NOT NULL"],
      ["status", "VARCHAR(32)", "PENDING | CAPTURED | FAILED | REFUND_PENDING | REFUNDED"],
      ["failure_reason", "VARCHAR(255)", "NULLABLE"]
    ]
  },
  {
    name: "webhook_events", domain: "booking", migration: "V6+V7",
    x: 860, y: 248, w: 240, h: 52,
    partitioning: "Deduplication + durable refund reconciliation ledger.",
    indexes: ["PK (provider_event_id)"],
    columns: [
      ["provider_event_id", "VARCHAR(128)", "PK"],
      ["provider_attempt_id", "VARCHAR(128)", "NOT NULL"],
      ["status", "VARCHAR(32)", "CAPTURED | FAILED | VOIDED"],
      ["received_at", "TIMESTAMP", "NOT NULL"],
      ["processing_status", "VARCHAR(32)", "V7: DEFAULT 'COMPLETED'"],
      ["retry_count", "INT", "V7: DEFAULT 0"],
      ["last_error", "TEXT", "V7: NULLABLE"],
      ["updated_at", "TIMESTAMP", "V7: NULLABLE"]
    ]
  },
  // Auth, Outbox & Go Dedup
  {
    name: "users", domain: "ops", migration: "V7",
    x: 20, y: 248, w: 245, h: 52,
    partitioning: "User account directory with PBKDF2-HMAC-SHA256 hashes.",
    indexes: ["PK (id)", "UNIQUE (email)"],
    columns: [
      ["id", "VARCHAR(64)", "PK (random usr-<uuid>)"],
      ["email", "VARCHAR(255)", "NOT NULL, UNIQUE"],
      ["name", "VARCHAR(120)", "NOT NULL"],
      ["password_hash", "VARCHAR(255)", "PBKDF2-HMAC-SHA256"],
      ["created_at", "TIMESTAMP", "NOT NULL"]
    ]
  },
  {
    name: "outbox_events", domain: "ops", migration: "V4+V6",
    x: 300, y: 308, w: 245, h: 56,
    partitioning: "Weekly/monthly RANGE (created_at); instant DROP TABLE cleanup instead of DELETE bloat.",
    indexes: [
      "PK (id)",
      "idx_outbox_pending (status, next_attempt_at, created_at)",
      "idx_outbox_claimable (status, next_attempt_at, claimed_until, created_at)"
    ],
    columns: [
      ["id", "VARCHAR(64)", "PK"],
      ["aggregate_type / aggregate_id", "VARCHAR(64)", "NOT NULL"],
      ["event_type", "VARCHAR(64)", "BOOKING_CONFIRMED | ..."],
      ["topic", "VARCHAR(128)", "travel.booking.events.v1"],
      ["partition_key", "VARCHAR(64)", "bookingId"],
      ["payload", "TEXT", "JSON envelope v1"],
      ["status", "VARCHAR(32)", "PENDING | PUBLISHED | FAILED"],
      ["retry_count", "INT", "NOT NULL DEFAULT 0"],
      ["claimed_by / claimed_until", "VARCHAR(128) / TIMESTAMP", "V6: 3-phase lease"]
    ]
  },
  {
    name: "batch_checkpoints", domain: "ops", migration: "V4",
    x: 580, y: 308, w: 245, h: 52,
    partitioning: "Tiny job checkpoint table.",
    indexes: ["PK (job_name, partition_key)"],
    columns: [
      ["job_name", "VARCHAR(64)", "PK"],
      ["partition_key", "VARCHAR(64)", "PK"],
      ["last_cursor", "VARCHAR(128)", "NULLABLE"],
      ["processed_count", "BIGINT", "NOT NULL DEFAULT 0"],
      ["status", "VARCHAR(32)", "NOT NULL"],
      ["updated_at", "TIMESTAMP", "NOT NULL"]
    ]
  },
  {
    name: "notification_dedup", domain: "ops", migration: "Go pgx",
    x: 860, y: 324, w: 240, h: 52,
    partitioning: "Created by Go PostgresStore.EnsureSchema via pgx/v5/stdlib.",
    indexes: ["PK (event_id)"],
    columns: [
      ["event_id", "TEXT", "PK"],
      ["booking_id", "TEXT", "NOT NULL"],
      ["event_type", "TEXT", "NOT NULL"],
      ["status", "TEXT", "PENDING | SENT | RECONCILED"],
      ["provider_msg_id", "TEXT", "NOT NULL DEFAULT ''"],
      ["updated_at", "TIMESTAMPTZ", "NOT NULL"]
    ]
  },
  {
    name: "notification_cancelled_bookings", domain: "ops", migration: "Go pgx",
    x: 20, y: 324, w: 245, h: 68,
    partitioning: "Created by Go PostgresStore.EnsureSchema for cancellation suppression.",
    indexes: ["PK (booking_id)"],
    columns: [
      ["booking_id", "TEXT", "PK"],
      ["cancelled_at", "TIMESTAMPTZ", "NOT NULL"]
    ]
  }
];

export const SCHEMA_EDGES = [
  { from: "hotels", to: "room_types", cardinality: "1:N" },
  { from: "room_types", to: "rate_plans", cardinality: "1:N" },
  { from: "hotels", to: "hotel_amenities", cardinality: "1:N" },
  { from: "hotels", to: "reviews", cardinality: "1:N" },
  { from: "room_types", to: "room_inventory", cardinality: "1:N" },
  { from: "room_types", to: "bookings", cardinality: "1:N" },
  { from: "rate_plans", to: "bookings", cardinality: "1:N" },
  { from: "bookings", to: "booking_nights", cardinality: "1:N" },
  { from: "bookings", to: "payment_attempts", cardinality: "1:N" }
];

export const REQUEST_FLOWS = [
  {
    id: "search",
    title: "1. Hotel Search + Singleflight Cache Stampede Protection",
    summary: "Coalesces concurrent cache misses via CompletableFuture singleflight and uses non-blocking Redis SCAN + +/-15% TTL jitter.",
    steps: [
      {
        title: "Client requests hotel availability",
        caller: "Next.js Web (:3000)",
        callee: "SearchController (:8080)",
        tx: "OUTSIDE TX",
        txBadge: "badge-indigo",
        payload: "GET /api/v1/search/hotels?city=Tokyo&checkIn=2027-02-02&checkOut=2027-02-04&currency=JPY",
        recovery: "Stateless read; safe to retry at any load balancer."
      },
      {
        title: "Check SearchCache (Redis / InMemory)",
        caller: "HotelSearchService",
        callee: "RedisSearchCache",
        tx: "OUTSIDE TX",
        txBadge: "badge-indigo",
        payload: "Key: search:Tokyo:2027-02-02:2027-02-04:2:1:JPY:RECOMMENDED:0:12\nInvalidation uses cursor-based SCAN (never KEYS *)",
        recovery: "Cache miss falls through to singleflight map."
      },
      {
        title: "Singleflight coalesces concurrent misses",
        caller: "50 concurrent threads",
        callee: "ConcurrentHashMap<String, CompletableFuture<?>>",
        tx: "OUTSIDE TX",
        txBadge: "badge-indigo",
        payload: "inFlight.computeIfAbsent(cacheKey, k -> CompletableFuture.supplyAsync(...))",
        recovery: "Only 1 thread hits PostgreSQL; 49 threads await the same CompletableFuture."
      },
      {
        title: "Single SQL query + +/-15% jitter populate",
        caller: "HotelSearchService",
        callee: "PostgreSQL 16 (idx_room_inventory_hotel_date)",
        tx: "READ-ONLY TX",
        txBadge: "badge-emerald",
        payload: "SELECT ... FROM hotels JOIN room_inventory WHERE city = 'Tokyo' AND stay_date BETWEEN '2027-02-02' AND '2027-02-03'\n-- Zero N+1 queries verified by SqlQueryCounter",
        recovery: "TTL +/-15% jitter prevents synchronized cache expiration."
      }
    ]
  },
  {
    id: "last-room",
    title: "2. Sell the Last Room Once (Hold + Live Revalidation + Idempotency)",
    summary: "Revalidates live price/availability from Postgres primary, locks nights in ascending stay_date order, and enforces Idempotency-Key.",
    steps: [
      {
        title: "Authenticate & verify Idempotency-Key",
        caller: "Authenticated User (tabitravel_session)",
        callee: "BookingController -> IdempotencyService",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "POST /api/v1/bookings/holds\nCookie: tabitravel_session=<signed>\nIdempotency-Key: hold-991a-4b2c\n{ hotelId, roomTypeId, ratePlanId, expectedTotalAmount: \"49000.00\" }",
        recovery: "Exact replay returns 200 + X-Idempotency-Replayed: true; payload mismatch returns 409 IDEMPOTENCY_CONFLICT."
      },
      {
        title: "Live price & promo revalidation on primary",
        caller: "BookingService",
        callee: "PricingQuotePort (@Primary)",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "Compare live total vs expectedTotalAmount.\nIf stale -> throw PriceChangedException (409 PRICE_CHANGED).",
        recovery: "Protects traveler from paying a stale cached rate."
      },
      {
        title: "Atomic conditional inventory decrement in ascending stay_date",
        caller: "InventoryPort",
        callee: "room_inventory (PostgreSQL 16)",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "UPDATE room_inventory\nSET available_rooms = available_rooms - :rooms,\n    held_rooms = held_rooms + :rooms,\n    version = version + 1\nWHERE room_type_id = :id AND stay_date = :d AND available_rooms >= :rooms",
        recovery: "0 rows updated on any night -> full TX 1 rollback -> 409 SOLD_OUT. Ascending stay_date order eliminates multi-night deadlocks."
      },
      {
        title: "Persist HOLD booking + idempotency_records",
        caller: "BookingService",
        callee: "bookings + booking_nights + idempotency_records",
        tx: "TX 1 COMMIT",
        txBadge: "badge-emerald",
        payload: "INSERT INTO bookings (..., status='HOLD', owner_user_id='usr-...', version=0)\n-> HTTP 201 Created",
        recovery: "If hold expires before confirm, batch sweeper releases held_rooms back to available_rooms."
      }
    ]
  },
  {
    id: "payment-refund",
    title: "3. Payment Timeout & Late-Capture Durable Refund",
    summary: "Never holds a DB TX across payment HTTP. Reconciles late CAPTURED webhooks via durable REFUND_PENDING state machine.",
    steps: [
      {
        title: "TX 1: Transition HOLD -> PAYMENT_PENDING",
        caller: "BookingController",
        callee: "BookingService (Optimistic Lock)",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "POST /api/v1/bookings/{id}/confirm { expectedVersion: 0 }\nUPDATE bookings SET status='PAYMENT_PENDING', version=1 WHERE id=:id AND version=0",
        recovery: "DB connection released immediately before payment HTTP call."
      },
      {
        title: "OUTSIDE TX: Call Payment Gateway (Resilience4j CB)",
        caller: "PaymentService",
        callee: "External Payment Provider",
        tx: "OUTSIDE TX",
        txBadge: "badge-indigo",
        payload: "Resilience4j CircuitBreaker + TimeLimiter -> gateway TIMEOUT.\nBooking remains PAYMENT_PENDING; hold expires -> EXPIRED.",
        recovery: "HikariCP pool stays completely unblocked during gateway stalls."
      },
      {
        title: "Late HMAC-signed CAPTURED webhook arrives",
        caller: "Payment Provider",
        callee: "WebhookController -> PaymentWebhookService",
        tx: "TX 2",
        txBadge: "badge-amber",
        payload: "POST /api/v1/payments/webhooks\nX-Webhook-Timestamp: 1798450000\nX-Webhook-Signature: hmac_sha256(<ts>.<rawBody>)\n{ providerAttemptId, providerEventId, status: \"CAPTURED\" }",
        recovery: "webhook_events PK(provider_event_id) deduplicates replays; booking is already EXPIRED/CANCELLED -> marks REFUND_PENDING."
      },
      {
        title: "Durable voidOrRefund + REFUNDED + Outbox",
        caller: "RefundReconciliationJob",
        callee: "PaymentGateway.voidOrRefund -> bookings + outbox_events",
        tx: "OUTSIDE TX -> TX 3",
        txBadge: "badge-emerald",
        payload: "1. Call gateway voidOrRefund()\n2. TX 3: Mark payment_attempts/webhook_events COMPLETED\n3. Insert PAYMENT_RECONCILIATION_REFUNDED into outbox_events",
        recovery: "If voidOrRefund fails, webhook_events.retry_count increments and retries durably."
      }
    ]
  },
  {
    id: "outbox-kafka-go",
    title: "4. Transactional Outbox -> Kafka -> Go Contiguous Watermark",
    summary: "3-phase outbox lease, per-bookingId Kafka partitioning, and commit-confirmed contiguous partition watermark in Go.",
    steps: [
      {
        title: "Write outbox_events inside booking TX",
        caller: "BookingService",
        callee: "OutboxWriter (Propagation.MANDATORY)",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "INSERT INTO outbox_events (id, aggregate_id, event_type, topic, partition_key, payload, status)\nVALUES ('evt-...', 'bkg-...', 'BOOKING_CONFIRMED', 'travel.booking.events.v1', 'bkg-...', '{...}', 'PENDING')",
        recovery: "Atomic commit guarantees zero dual-write split-brain."
      },
      {
        title: "Outbox Relay 3-phase lease & non-TX Kafka publish",
        caller: "OutboxRelay",
        callee: "PostgreSQL -> Redpanda/Kafka",
        tx: "TX A -> OUTSIDE TX -> TX B",
        txBadge: "badge-amber",
        payload: "1. TX A: Claim rows with claimed_by, claimed_until\n2. OUTSIDE TX: Produce to travel.booking.events.v1 (key = bookingId)\n3. TX B: Mark PUBLISHED (or backoff / FAILED)",
        recovery: "Replica crash before TX B lets another replica reclaim after claimed_until."
      },
      {
        title: "Go Worker shards by bookingId & deduplicates via pgx",
        caller: "Go Consumer (:8090)",
        callee: "PostgresStore.Claim -> HTTP/SMTP -> MarkSent",
        tx: "ASYNC",
        txBadge: "badge-indigo",
        payload: "INSERT INTO notification_dedup (event_id, ..., status='PENDING') ON CONFLICT DO NOTHING\n-> Deliver email/HTTP -> MarkSent(event_id, provider_msg_id)",
        recovery: "Transient store errors never mark event done or strand the partition watermark."
      },
      {
        title: "MarkDone -> Commit -> AckCommitted watermark",
        caller: "PartitionWatermarkTracker",
        callee: "Kafka Consumer Group",
        tx: "ASYNC",
        txBadge: "badge-emerald",
        payload: "Only contiguous completed offsets advance low-watermark.\nWatermark persists ONLY after Kafka CommitOffsets confirmation.",
        recovery: "Crash before commit replays safely; pgx dedup suppresses duplicate notifications."
      }
    ]
  },
  {
    id: "auth-cookie",
    title: "5. PBKDF2 Password Auth + HttpOnly Cookie Session",
    summary: "Replaces spoofable caller headers with PBKDF2-HMAC-SHA256 passwords, random server user IDs, and HttpOnly SameSite=Lax cookies.",
    steps: [
      {
        title: "Register with email & password",
        caller: "Browser / API Client",
        callee: "AuthController",
        tx: "TX 1",
        txBadge: "badge-red",
        payload: "POST /api/v1/auth/register { email, password, name }\n-> Hashes password with PBKDF2-HMAC-SHA256\n-> Assigns random server id: usr-<uuid>",
        recovery: "Duplicate email returns 409 Conflict ProblemDetail."
      },
      {
        title: "Issue HttpOnly session cookie + Bearer token",
        caller: "AuthService",
        callee: "HTTP Response",
        tx: "OUTSIDE TX",
        txBadge: "badge-indigo",
        payload: "Set-Cookie: tabitravel_session=<HMAC-signed>; HttpOnly; SameSite=Lax; Path=/\nBody: { token, tokenType: \"Bearer\", expiresAt, user }",
        recovery: "HttpOnly mitigates XSS token exfiltration; Bearer remains available for API/k6 clients."
      },
      {
        title: "Enforce caller ownership on /api/v1/bookings/**",
        caller: "Client (credentials: include)",
        callee: "AuthSessionResolver -> BookingService",
        tx: "READ/WRITE TX",
        txBadge: "badge-emerald",
        payload: "GET /api/v1/bookings/{id}\nChecks booking.ownerUserId == caller.callerId.\nMismatch -> 403 Forbidden; Unauthenticated -> 401 Unauthorized.",
        recovery: "Fail-fast startup validator requires TABITRAVEL_TOKEN_SECRET >= 32 chars in prod."
      }
    ]
  }
];

export const ARCH_MODULES = [
  "catalog", "search", "pricing", "review", "inventory", "booking", "payment", "outbox", "batch", "ops", "common/port"
];

export const ARCH_RULES = [
  {
    name: "controllersNeverAccessJpaRepositoriesDirectly",
    rule: "noClasses().that().haveSimpleNameEndingWith(\"Controller\").should().dependOnClassesThat().haveSimpleNameEndingWith(\"Repository\")",
    why: "Enforces service-layer transaction boundaries with OSIV disabled (open-in-view=false)."
  },
  {
    name: "bookingModuleNeverDependsDirectlyOnCatalogSearchOrPricingRepositories",
    rule: "noClasses().that().resideInAPackage(\"com.tabitravel.booking..\").should().dependOnClassesThat().resideInAnyPackage(\"com.tabitravel.catalog..\", \"com.tabitravel.search..\", \"com.tabitravel.pricing..\")",
    why: "Forces cross-module calls through com.tabitravel.common.port.* interfaces."
  },
  {
    name: "pureDomainValueObjectsHaveNoSpringOrJpaDependencies",
    rule: "noClasses().that().resideInAnyPackage(\"com.tabitravel.common.money..\", \"com.tabitravel.common.time..\", \"com.tabitravel.booking.domain..\").should().dependOnClassesThat().resideInAnyPackage(\"org.springframework..\", \"jakarta.persistence..\")",
    why: "Keeps Money, Stay, CancellationCutoffResolver, and domain models pure Java 25."
  },
  {
    name: "noAutowiredFieldInjectionAnywhereInMainCode",
    rule: "fields().that().areDeclaredInClassesThat().resideInAPackage(\"com.tabitravel..\").should().notBeAnnotatedWith(Autowired.class)",
    why: "Mandates constructor injection for testability and immutability."
  }
];

export const API_ENDPOINTS = [
  { method: "POST", path: "/api/v1/auth/register", auth: "Public", idem: "No", statuses: "201, 400, 409", summary: "Register user with PBKDF2 password and issue tabitravel_session cookie + Bearer token", sampleBody: '{"email":"haruki@example.com","password":"Str0ngPassword!","name":"Haruki Sato"}' },
  { method: "POST", path: "/api/v1/auth/login", auth: "Public", idem: "No", statuses: "200, 400, 401", summary: "Authenticate with email + password and issue session", sampleBody: '{"email":"haruki@example.com","password":"Str0ngPassword!"}' },
  { method: "POST", path: "/api/v1/auth/logout", auth: "Public", idem: "No", statuses: "204", summary: "Clear active tabitravel_session cookie", sampleBody: "" },
  { method: "GET", path: "/api/v1/auth/me", auth: "Cookie / Bearer", idem: "No", statuses: "200, 401", summary: "Resolve authenticated caller profile (callerId, email, name)", sampleBody: "" },
  { method: "GET", path: "/api/v1/health", auth: "Public", idem: "No", statuses: "200", summary: "Service health & dependency status (database, cache, broker)", sampleBody: "" },
  { method: "GET", path: "/api/v1/search/hotels?city=Tokyo&checkIn=2027-02-02&checkOut=2027-02-04&currency=JPY", auth: "Public", idem: "No", statuses: "200, 400", summary: "Search available hotels with filters, singleflight cache & latency telemetry", sampleBody: "" },
  { method: "GET", path: "/api/v1/hotels/{hotelId}?checkIn=2027-02-01&checkOut=2027-02-03&currency=USD", auth: "Public", idem: "No", statuses: "200, 404", summary: "Hotel detail, room types, rate plans, cutoffs, and recent reviews", sampleBody: "" },
  { method: "POST", path: "/api/v1/quotes/validate", auth: "Public", idem: "No", statuses: "200, 400", summary: "Revalidate live price, promotion (e.g. RAKUTEN10), and availability", sampleBody: '{"hotelId":"htl-tokyo-shinjuku","roomTypeId":"rm-shinjuku-dlx","ratePlanId":"rp-shinjuku-dlx-flex","checkIn":"2027-02-02","checkOut":"2027-02-04","rooms":1,"guests":2,"currency":"JPY","promoCode":"RAKUTEN10"}' },
  { method: "POST", path: "/api/v1/bookings/holds", auth: "Cookie / Bearer", idem: "Required", statuses: "201, 200, 401, 403, 409", summary: "Create inventory hold in HOLD status (atomic conditional/pessimistic lock)", sampleBody: '{"hotelId":"htl-tokyo-shinjuku","roomTypeId":"rm-shinjuku-dlx","ratePlanId":"rp-shinjuku-dlx-flex","checkIn":"2027-02-02","checkOut":"2027-02-04","rooms":1,"guests":2,"currency":"JPY","expectedTotalAmount":"49000.00","guestName":"Haruki Sato","guestEmail":"haruki@example.com","lockStrategy":"CONDITIONAL"}' },
  { method: "POST", path: "/api/v1/bookings/{bookingId}/confirm", auth: "Cookie / Bearer", idem: "Required", statuses: "200, 401, 402, 403, 409", summary: "Confirm held booking via out-of-TX payment call + optimistic expectedVersion", sampleBody: '{"expectedVersion":0,"paymentMethodToken":"pm_tok_visa","simulatePaymentOutcome":"SUCCESS"}' },
  { method: "POST", path: "/api/v1/bookings/{bookingId}/cancel", auth: "Cookie / Bearer", idem: "Required", statuses: "200, 401, 403, 409", summary: "Cancel booking, evaluate hotel-local cutoff policy, and emit outbox event", sampleBody: '{"reason":"Plans changed"}' },
  { method: "GET", path: "/api/v1/bookings/{bookingId}", auth: "Cookie / Bearer", idem: "No", statuses: "200, 401, 403, 404", summary: "Get owner-scoped booking details", sampleBody: "" },
  { method: "GET", path: "/api/v1/bookings?guestEmail=haruki@example.com", auth: "Cookie / Bearer", idem: "No", statuses: "200, 401, 403", summary: "List bookings owned by authenticated caller", sampleBody: "" },
  { method: "POST", path: "/api/v1/payments/webhooks", auth: "HMAC-SHA256", idem: "providerEventId", statuses: "200, 401", summary: "Payment provider webhook callback (X-Webhook-Timestamp + X-Webhook-Signature)", sampleBody: '{"providerAttemptId":"pa-123","providerEventId":"pe-999","status":"CAPTURED"}' },
  { method: "GET", path: "/api/v1/ops/metrics-summary", auth: "Ops Lab", idem: "No", statuses: "200", summary: "Operational summary (outboxPendingCount, outboxFailedCount, Hikari pool, cache)", sampleBody: "" },
  { method: "POST", path: "/api/v1/ops/simulate-last-room-race", auth: "Ops Lab", idem: "No", statuses: "200", summary: "Concurrent last-room booking race lab (CONDITIONAL vs PESSIMISTIC)", sampleBody: '{"roomTypeId":"rm-shinjuku-lab","stayDate":"2027-02-15","concurrentRequests":10,"lockStrategy":"CONDITIONAL"}' },
  { method: "POST", path: "/api/v1/ops/outbox/replay-failed", auth: "Ops Lab", idem: "No", statuses: "200", summary: "Requeue FAILED outbox events back to PENDING for relay", sampleBody: "" }
];

export const KAFKA_EVENTS = [
  {
    eventId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    eventType: "BOOKING_CONFIRMED",
    schemaVersion: 1,
    occurredAt: "2026-12-28T10:15:30Z",
    bookingId: "bkg-01JFK1234567890",
    correlationId: "corr-9a8b7c6d",
    payload: {
      bookingReference: "TABI-2026-88412",
      hotelName: "Shinjuku Grand Horizon Hotel",
      roomTypeName: "Deluxe King City View",
      guestName: "Haruki Sato",
      guestEmail: "haruki.sato@example.com",
      checkIn: "2027-01-15",
      checkOut: "2027-01-17",
      totalAmount: "49000.00",
      currency: "JPY"
    }
  },
  {
    eventId: "a1111111-2222-4333-8444-555555555555",
    eventType: "BOOKING_CANCELLED",
    schemaVersion: 1,
    occurredAt: "2026-12-28T11:00:00Z",
    bookingId: "bkg-01JFK1234567890",
    correlationId: "corr-11223344",
    payload: {
      bookingReference: "TABI-2026-88412",
      hotelName: "Shinjuku Grand Horizon Hotel",
      roomTypeName: "Deluxe King City View",
      guestName: "Haruki Sato",
      guestEmail: "haruki.sato@example.com",
      checkIn: "2027-01-15",
      checkOut: "2027-01-17",
      totalAmount: "49000.00",
      currency: "JPY",
      refundAmount: "49000.00"
    }
  },
  {
    eventId: "b2222222-3333-4444-8555-666666666666",
    eventType: "BOOKING_HOLD_EXPIRED",
    schemaVersion: 1,
    occurredAt: "2026-12-28T11:30:00Z",
    bookingId: "bkg-01JFK9999999999",
    correlationId: "corr-batch-hold-sweeper",
    payload: {
      bookingReference: "TABI-2026-88499",
      hotelName: "Kyoto Gion Machiya Inn",
      roomTypeName: "Traditional Tatami Suite",
      guestName: "Aoi Takahashi",
      guestEmail: "aoi.takahashi@example.com",
      checkIn: "2027-02-01",
      checkOut: "2027-02-03",
      totalAmount: "64000.00",
      currency: "JPY"
    }
  },
  {
    eventId: "c3333333-4444-4555-8666-777777777777",
    eventType: "PAYMENT_RECONCILIATION_REFUNDED",
    schemaVersion: 1,
    occurredAt: "2026-12-28T12:00:00Z",
    bookingId: "bkg-01JFK7777777777",
    correlationId: "corr-webhook-reconcile",
    payload: {
      bookingReference: "TABI-2026-88477",
      hotelName: "Hakone Onsen Retreat",
      roomTypeName: "Open-Air Bath Suite",
      guestName: "Kenji Tanaka",
      guestEmail: "kenji.tanaka@example.com",
      checkIn: "2027-02-10",
      checkOut: "2027-02-12",
      totalAmount: "82000.00",
      currency: "JPY",
      refundAmount: "82000.00"
    }
  }
];

export const ADRS = [
  {
    id: "0001",
    title: "Modular Monolith with Go Notification Edge",
    file: "docs/adr/0001-modular-monolith-with-go-edge.md",
    context: "Microservices from day one add distributed TX overhead, while a pure monolith struggles with polyglot high-throughput Kafka fan-out.",
    decision: "Spring Boot 3.5 modular monolith (Java 25) with common.port.* boundaries enforced by ArchUnit + Go 1.27 edge notification worker.",
    consequences: "ACID commits across bookings, inventory, idempotency, and outbox; low-memory Go consumer at the edge."
  },
  {
    id: "0002",
    title: "Conditional Update & Pessimistic Inventory Locking",
    file: "docs/adr/0002-conditional-update-inventory-locking.md",
    context: "Read-check-write inventory updates under peak concurrency cause lost updates and overselling.",
    decision: "Default CONDITIONAL atomic UPDATE ... WHERE available_rooms >= :rooms; optional PESSIMISTIC SELECT ... FOR UPDATE acquired strictly in ascending stay_date order.",
    consequences: "Zero overselling (backed by CHECK available_rooms >= 0); deadlock-free multi-night holds."
  },
  {
    id: "0003",
    title: "Transactional Outbox & Per-Key Kafka Notifications",
    file: "docs/adr/0003-transactional-outbox-kafka-notifications.md",
    context: "Direct Kafka publishing inside booking TXs causes dual-write inconsistency.",
    decision: "Insert outbox_events in same DB TX, relay to travel.booking.events.v1 with partition key = bookingId, deduplicate in Go by eventId, route failures to .dlq.",
    consequences: "At-least-once delivery without 2PC/XA; strict per-booking event ordering."
  },
  {
    id: "0004",
    title: "Out-of-Transaction Payment Calls & Idempotency",
    file: "docs/adr/0004-out-of-tx-payment-and-idempotency.md",
    context: "Holding PostgreSQL connections across 100ms–5s payment gateway calls exhausts HikariCP.",
    decision: "HOLD -> PAYMENT_PENDING (release DB) -> payment HTTP -> short optimistic-locked TX; require Idempotency-Key + request_hash check.",
    consequences: "Healthy DB pool under slow gateways; safe mobile retries with 409 IDEMPOTENCY_CONFLICT protection."
  },
  {
    id: "0005",
    title: "Search Cache Singleflight & Checkout Revalidation",
    file: "docs/adr/0005-search-cache-singleflight-and-checkout-revalidation.md",
    context: "Read-heavy search across 90-day windows risks thundering-herd misses and stale checkout prices.",
    decision: "SearchCache with +/-15% TTL jitter + CompletableFuture singleflight; always revalidate live price & stock on quotes/validate and holds.",
    consequences: "Protects PostgreSQL from cache stampedes while guaranteeing 100% accurate checkout totals."
  },
  {
    id: "0006",
    title: "Money Value Object & Hotel-Local Timezone Cutoffs",
    file: "docs/adr/0006-money-value-object-and-timezone-cutoffs.md",
    context: "float/double introduces rounding drift; cancellation cutoffs must respect hotel-local DST transitions.",
    decision: "Immutable Money(BigDecimal, Currency) with HALF_UP, FxSnapshot at booking time, and CancellationCutoffResolver using ZoneId + withEarlierOffsetAtOverlap().",
    consequences: "Zero floating-point drift and deterministic Clock-based tests."
  },
  {
    id: "0007",
    title: "Auth, Webhook HMAC, Outbox Leasing, Partition Watermark & Hardening",
    file: "docs/adr/0007-auth-webhook-hmac-outbox-leasing-and-watermark.md",
    context: "Hardening Round 1 addressed caller spoofing, unsigned webhooks, outbox multi-replica races, Kafka offset gaps, and Redis KEYS *.",
    decision: "Removed X-Caller-Id; added HMAC webhook verification + webhook_events dedup; 3-phase outbox lease; contiguous partition watermark; Redis SCAN; Resilience4j CB.",
    consequences: "Eliminated all P0s and hardened multi-replica correctness."
  },
  {
    id: "0008",
    title: "Password Auth, HttpOnly Cookies, Durable Refund & pgx Dedup",
    file: "docs/adr/0008-password-auth-httponly-cookies-durable-refund-and-pgx-dedup.md",
    context: "Hardening Round 2 replaced email-only session minting, client-accessible tokens, file-only worker dedup, and ephemeral late-refund handling.",
    decision: "PBKDF2 password auth + HttpOnly tabitravel_session cookie; fail-fast 32-char secrets; durable REFUND_PENDING reconciliation; outboxFailedCount + replay; commit-confirmed watermark; shared pgx Postgres dedup; strict --frozen-lockfile.",
    consequences: "Horizontal Go worker scaling, XSS-hardened sessions, and zero silent drops."
  }
];

export const RUNBOOKS = [
  {
    id: "tail-latency-p99",
    title: "Tail Latency Spike (p99 > SLO)",
    file: "docs/runbooks/tail-latency-p99.md",
    symptom: "p99 > 600ms on search or > 1200ms on checkout while p50 looks normal.",
    triage: "Apply Little's Law (L = RPS * mean_latency). Check hikaricp_connections_pending > 0, search_cache_hit_rate < 0.80, CPU > 85%, or partner timeouts.",
    command: "curl -s http://localhost:8080/actuator/prometheus | grep -E 'hikaricp_connections_(active|pending)|cache_gets_total'"
  },
  {
    id: "double-booking-incident",
    title: "Double-Booking / Oversell Incident",
    file: "docs/runbooks/double-booking-incident.md",
    symptom: "oversold > 0 alert, room_inventory.available_rooms < 0, or k6 last_room_winners > 1.",
    triage: "Verify CHECK constraints on room_inventory, audit bookings ORDER BY created_at ASC, freeze affected inventory, and issue PAYMENT_RECONCILIATION_REFUNDED for displaced guest.",
    command: "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'room_inventory'::regclass;"
  },
  {
    id: "kafka-lag-and-dlq",
    title: "Kafka Consumer Lag & DLQ Spike",
    file: "docs/runbooks/kafka-lag-and-dlq.md",
    symptom: "tabitravel-notification-worker lag growing or tabitravel_notifications_dlq_total > 0.",
    triage: "Separate rebalance storms from SMTP/provider outages; inspect tabitravel_outbox_pending_count and DLQEnvelope rawPayload.",
    command: "curl -s http://localhost:8090/metrics | grep tabitravel_notifications_"
  },
  {
    id: "jvm-memory-leak-diagnosis",
    title: "JVM Memory Leak Diagnosis",
    file: "docs/runbooks/jvm-memory-leak-diagnosis.md",
    symptom: "Old-gen heap climbs monotonically across GC cycles toward OutOfMemoryError.",
    triage: "Compare jcmd GC.class_histogram at T0 vs T0+10m; inspect Eclipse MAT Dominator Tree for unbounded maps, ThreadLocals, or high-cardinality Micrometer tags.",
    command: "jcmd \"$PID\" GC.heap_info && jcmd \"$PID\" GC.class_histogram | head -n 40"
  }
];

export const REVIEW_PROGRESSION = [
  { layer: "Architecture & Contracts", r1: 82, r2: 92, r3: 97 },
  { layer: "Backend Concurrency & Security", r1: 74, r2: 90, r3: 96 },
  { layer: "Go Edge Worker & Watermark", r1: 70, r2: 88, r3: 95 },
  { layer: "Frontend Hardening & UX", r1: 76, r2: 89, r3: 95 },
  { layer: "Infra, Compose & Observability", r1: 72, r2: 90, r3: 96 }
];

export const PHASE2_BACKLOG = [
  { id: "P1-1", layer: "Infra / Compose", item: "Full Compose app profile E2E verification (Backend + Redpanda + Go pgx Worker + Mailpit + Next.js)" },
  { id: "P1-2", layer: "Load Testing", item: "Run k6 search throughput & last-room race benchmarks (loadtest/k6/*.js) and record p99 baseline" },
  { id: "P1-3", layer: "Profiling", item: "Capture 30s JFR CPU/allocation/lock baseline under k6 checkout mix (loadtest/jfr-profile.sh)" },
  { id: "P1-4", layer: "Database", item: "Apply monthly RANGE partitioning template for room_inventory and outbox_events in production Postgres" },
  { id: "P1-5", layer: "Pooling", item: "Front PostgreSQL primary with PgBouncer transaction pooling + read-replica routing for search/catalog" },
  { id: "P2-1", layer: "Security", item: "Add CSRF double-submit / origin enforcement & rate limiting on /api/v1/auth/* endpoints" },
  { id: "P2-2", layer: "Observability", item: "Wire OpenTelemetry distributed trace propagation across Next.js -> Spring Boot -> Kafka -> Go worker" }
];
