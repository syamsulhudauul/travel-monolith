export type TopologyLayer =
  | "Frontend"
  | "Monolith"
  | "Data & Cache"
  | "Messaging & Edge"
  | "Observability";

export interface TopologyNode {
  id: string;
  name: string;
  shortLabel: string;
  layer: TopologyLayer;
  tech: string;
  port: string;
  role: string;
  sourcePaths: string[];
  failureModes: string[];
  metrics: string[];
  x: number;
  y: number;
}

export interface TopologyEdge {
  from: string;
  to: string;
  label: string;
  protocol: string;
}

export type SchemaDomain =
  | "Catalog & Reviews"
  | "Inventory & Pricing"
  | "Booking & Payment"
  | "Outbox & Batch"
  | "Go Edge Worker";

export interface TableColumn {
  name: string;
  type: string;
  constraint?: string;
}

export interface ErTable {
  name: string;
  domain: SchemaDomain;
  migration: string;
  description: string;
  columns: TableColumn[];
  indexes: string[];
  relations: string[];
  x: number;
  y: number;
}

export interface FlowStep {
  step: number;
  title: string;
  caller: string;
  callee: string;
  txBoundary:
    | "NO_TX"
    | "READ_ONLY_TX"
    | "SHORT_TX"
    | "OUT_OF_TX_IO"
    | "KAFKA_ASYNC";
  summary: string;
  snippet: string;
}

export interface RequestFlow {
  id: string;
  title: string;
  subtitle: string;
  endpoint: string;
  steps: FlowStep[];
}

export interface AdrSummary {
  id: string;
  title: string;
  status: "Accepted";
  date: string;
  context: string;
  decisions: string[];
  consequences: string;
  filePath: string;
}

export interface ArchUnitRule {
  id: string;
  methodName: string;
  rule: string;
  rationale: string;
}

export interface ModulePortMapping {
  port: string;
  packagePath: string;
  providerModule: string;
  consumers: string[];
  fallbackBean: string;
}

export interface ReviewScorecardEntry {
  reviewRound: string;
  date: string;
  milestone: string;
  overallScore: number;
  securityScore: number;
  concurrencyScore: number;
  reliabilityScore: number;
  testSummary: string;
  keyOutcome: string;
}

export interface BacklogItem {
  id: string;
  priority: "P1" | "P2";
  area: string;
  title: string;
  detail: string;
  status: "Planned" | "In Progress";
}

export const EXTERNAL_LINKS = {
  trdPages: "https://syamsulhudauul.github.io/travel-monolith/",
  opsLab: "/ops",
} as const;

export const TOPOLOGY_LAYERS: TopologyLayer[] = [
  "Frontend",
  "Monolith",
  "Data & Cache",
  "Messaging & Edge",
  "Observability",
];

export const TOPOLOGY_NODES: TopologyNode[] = [
  {
    id: "nextjs",
    name: "Next.js 15 App Router",
    shortLabel: "Next.js Web",
    layer: "Frontend",
    tech: "Next.js 15.3 / React 19 / TypeScript strict",
    port: ":3000",
    role: "Traveler search, checkout, bookings, /ops Scale Lab, and /architecture TRD UI. Sends HttpOnly session cookies via credentials: include.",
    sourcePaths: [
      "apps/web/src/app/",
      "apps/web/src/lib/api.ts",
      "apps/web/src/components/AuthProvider.tsx",
    ],
    failureModes: [
      "Mutating calls throw IndeterminateMutationError on network ambiguity (never silent demo fallback).",
      "Read endpoints degrade gracefully only when backend is unreachable on initial probe.",
    ],
    metrics: ["next build standalone", "7 Vitest files / 26+ tests"],
    x: 60,
    y: 120,
  },
  {
    id: "monolith",
    name: "Spring Boot Modular Monolith",
    shortLabel: "Java 25 Monolith",
    layer: "Monolith",
    tech: "Java 25 / Spring Boot 3.5.16 / Resilience4j",
    port: ":8080",
    role: "Hosts catalog, search, pricing, review, inventory, booking, payment, auth, batch, and ops modules behind com.tabitravel.common.port.*.",
    sourcePaths: [
      "backend/src/main/java/com/tabitravel/booking/",
      "backend/src/main/java/com/tabitravel/inventory/",
      "backend/src/main/java/com/tabitravel/payment/",
    ],
    failureModes: [
      "OSIV disabled (open-in-view=false) prevents lazy-load connection leaks in controllers.",
      "Resilience4j circuit breaker trips on payment provider timeouts without holding DB locks.",
    ],
    metrics: [
      "http_server_requests_seconds (p95/p99)",
      "hikaricp_connections_active",
      "52 JUnit/ArchUnit tests",
    ],
    x: 310,
    y: 120,
  },
  {
    id: "redis",
    name: "Redis 7 Singleflight Cache",
    shortLabel: "Redis Cache",
    layer: "Data & Cache",
    tech: "Redis 7 Alpine / Singleflight + SCAN",
    port: ":6379",
    role: "Caches hot hotel search responses with +/-15% TTL jitter, singleflight miss coalescing, and non-blocking cursor SCAN invalidation.",
    sourcePaths: [
      "backend/src/main/java/com/tabitravel/search/",
      "backend/src/main/java/com/tabitravel/common/port/SearchCache.java",
    ],
    failureModes: [
      "Cache miss storm prevented via ConcurrentHashMap<String, CompletableFuture<?>> singleflight.",
      "Standalone profile falls back to InMemorySearchCache cleanly.",
    ],
    metrics: ["cacheHits / cacheMisses", "singleflight coalesced ratio"],
    x: 310,
    y: 25,
  },
  {
    id: "postgres",
    name: "PostgreSQL 16 Primary",
    shortLabel: "PostgreSQL 16",
    layer: "Data & Cache",
    tech: "PostgreSQL 16 Alpine / Flyway V1–V7",
    port: ":5432",
    role: "System of record for 16 Flyway tables + 2 Go dedup tables. Enforces CHECK (available_rooms >= 0), idempotency, and outbox atomicity.",
    sourcePaths: [
      "backend/src/main/resources/db/migration/",
      "services/notification-worker/internal/dedup/postgres_store.go",
    ],
    failureModes: [
      "Conditional UPDATE WHERE available_rooms >= :rooms returns 0 rows -> 409 SOLD_OUT.",
      "Multi-night pessimistic locks sort stay_date ascending to eliminate deadlocks.",
    ],
    metrics: ["pg_stat_activity", "0 oversold invariant"],
    x: 560,
    y: 45,
  },
  {
    id: "outbox-relay",
    name: "Outbox Lease Relay",
    shortLabel: "Outbox Relay",
    layer: "Monolith",
    tech: "Spring @Scheduled + claimed_until lease",
    port: "in-process",
    role: "Claims PENDING outbox_events via short TX lease, releases DB connection, publishes to Kafka, then marks PUBLISHED or schedules backoff.",
    sourcePaths: [
      "backend/src/main/java/com/tabitravel/outbox/",
      "backend/src/main/resources/db/migration/V6__hardening_outbox_lease_and_webhook_dedup.sql",
    ],
    failureModes: [
      "Multi-replica safe via atomic claimed_by + claimed_until lease window.",
      "Exhausted retries transition to FAILED; operators inspect outboxFailedCount and trigger replay-failed.",
    ],
    metrics: ["outboxPendingCount", "outboxFailedCount", "oldestOutboxAgeSeconds"],
    x: 560,
    y: 195,
  },
  {
    id: "redpanda",
    name: "Redpanda / Kafka Broker",
    shortLabel: "Redpanda Kafka",
    layer: "Messaging & Edge",
    tech: "Redpanda (Kafka API) + Console",
    port: ":19092 / :8081",
    role: "Partitions travel.booking.events.v1 by bookingId so CONFIRMED never overtakes CANCELLED. Routes poison pills to .dlq.",
    sourcePaths: [
      "contracts/events/booking-events.v1.json",
      "infra/compose.yml",
    ],
    failureModes: [
      "Per-bookingId partition key preserves strict causal event order.",
      "Malformed or permanently failing payloads land in travel.booking.events.v1.dlq.",
    ],
    metrics: ["consumer_group_lag", "dlq_message_count"],
    x: 785,
    y: 195,
  },
  {
    id: "go-worker",
    name: "Go 1.27 Notification Worker",
    shortLabel: "Go Edge Worker",
    layer: "Messaging & Edge",
    tech: "Go 1.27 / pgx/v5/stdlib / slog",
    port: ":8090",
    role: "Consumes Kafka events, deduplicates via shared Postgres notification_dedup, suppresses cancelled bookings, and advances commit-confirmed watermarks.",
    sourcePaths: [
      "services/notification-worker/cmd/worker/",
      "services/notification-worker/internal/dedup/postgres_store.go",
      "services/notification-worker/internal/pipeline/",
    ],
    failureModes: [
      "Transient dedup store errors do not strand partition watermarks or mark events processed.",
      "Production mode rejects ephemeral in-memory dedup store on startup.",
    ],
    metrics: ["go test -race (6/6 packages)", "partition watermark lag"],
    x: 785,
    y: 70,
  },
  {
    id: "provider",
    name: "HTTP / Mailpit SMTP Provider",
    shortLabel: "SMTP / HTTP Sink",
    layer: "Messaging & Edge",
    tech: "Idempotent HTTPProvider + Mailpit SMTP",
    port: ":1025 / :8025",
    role: "Delivers booking confirmation, cancellation, and refund emails with idempotency keys and captures test emails in Mailpit UI.",
    sourcePaths: [
      "services/notification-worker/internal/provider/",
      "infra/compose.yml",
    ],
    failureModes: [
      "Retries with exponential backoff on 5xx/timeout; duplicate deliveries suppressed by event_id.",
    ],
    metrics: ["notification_delivery_success_total", "provider_latency_ms"],
    x: 985,
    y: 70,
  },
  {
    id: "observability",
    name: "Prometheus & Grafana",
    shortLabel: "Prometheus + Grafana",
    layer: "Observability",
    tech: "Prometheus + Grafana Dashboards",
    port: ":9090 / :3001",
    role: "Scrapes Spring Boot Actuator /actuator/prometheus, Go worker :8090/metrics, and renders provisioned latency/pool/outbox dashboards.",
    sourcePaths: [
      "infra/prometheus/prometheus.yml",
      "infra/compose.yml",
    ],
    failureModes: [
      "Alerts on outboxFailedCount > 0, HikariCP saturation, or rising consumer lag.",
    ],
    metrics: ["p99 latency", "HikariCP active", "JVM GC / JFR"],
    x: 60,
    y: 235,
  },
];

export const TOPOLOGY_EDGES: TopologyEdge[] = [
  {
    from: "nextjs",
    to: "monolith",
    label: "REST + HttpOnly Cookie",
    protocol: "HTTPS / JSON",
  },
  {
    from: "monolith",
    to: "redis",
    label: "Singleflight + SCAN",
    protocol: "RESP",
  },
  {
    from: "monolith",
    to: "postgres",
    label: "ACID TX + Conditional SQL",
    protocol: "JDBC",
  },
  {
    from: "postgres",
    to: "outbox-relay",
    label: "Claim Lease (claimed_until)",
    protocol: "JDBC",
  },
  {
    from: "outbox-relay",
    to: "redpanda",
    label: "Key = bookingId",
    protocol: "Kafka",
  },
  {
    from: "redpanda",
    to: "go-worker",
    label: "travel.booking.events.v1",
    protocol: "Kafka",
  },
  {
    from: "go-worker",
    to: "postgres",
    label: "pgx Dedup Claim",
    protocol: "pgx/v5",
  },
  {
    from: "go-worker",
    to: "provider",
    label: "Idempotent Send",
    protocol: "HTTP / SMTP",
  },
  {
    from: "observability",
    to: "monolith",
    label: "Scrape /actuator/prometheus",
    protocol: "HTTP",
  },
];

export const SCHEMA_DOMAINS: SchemaDomain[] = [
  "Catalog & Reviews",
  "Inventory & Pricing",
  "Booking & Payment",
  "Outbox & Batch",
  "Go Edge Worker",
];

export const ER_TABLES: ErTable[] = [
  {
    name: "hotels",
    domain: "Catalog & Reviews",
    migration: "V1",
    description: "Core property catalog with city, timezone, and ratings.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "slug", type: "VARCHAR(128)", constraint: "UNIQUE NOT NULL" },
      { name: "name", type: "VARCHAR(255)", constraint: "NOT NULL" },
      { name: "city", type: "VARCHAR(100)", constraint: "NOT NULL" },
      { name: "timezone", type: "VARCHAR(64)", constraint: "DEFAULT Asia/Tokyo" },
      { name: "guest_rating", type: "NUMERIC(3,2)", constraint: "NOT NULL" },
      { name: "active", type: "BOOLEAN", constraint: "DEFAULT TRUE" },
    ],
    indexes: ["PRIMARY KEY (id)", "UNIQUE (slug)"],
    relations: ["1:N -> room_types", "1:N -> hotel_amenities", "1:N -> reviews"],
    x: 30,
    y: 30,
  },
  {
    name: "room_types",
    domain: "Catalog & Reviews",
    migration: "V1",
    description: "Room categories per hotel including lab race room flag.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "hotel_id", type: "VARCHAR(64)", constraint: "FK -> hotels(id)" },
      { name: "code", type: "VARCHAR(64)", constraint: "NOT NULL" },
      { name: "max_guests", type: "INT", constraint: "NOT NULL" },
      { name: "total_rooms", type: "INT", constraint: "NOT NULL" },
      { name: "is_lab_room", type: "BOOLEAN", constraint: "DEFAULT FALSE" },
    ],
    indexes: ["PRIMARY KEY (id)", "UNIQUE (hotel_id, code)"],
    relations: ["N:1 -> hotels", "1:N -> rate_plans", "1:N -> room_inventory"],
    x: 230,
    y: 30,
  },
  {
    name: "rate_plans",
    domain: "Catalog & Reviews",
    migration: "V1",
    description: "Meal board, cancellation cutoff rules, multiplier, and tax.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "room_type_id", type: "VARCHAR(64)", constraint: "FK -> room_types(id)" },
      { name: "board_type", type: "VARCHAR(64)", constraint: "NOT NULL" },
      { name: "cancellation_type", type: "VARCHAR(32)", constraint: "NOT NULL" },
      { name: "free_cancel_days_before", type: "INT", constraint: "NOT NULL" },
      { name: "free_cancel_cutoff_hour", type: "INT", constraint: "NOT NULL" },
      { name: "price_multiplier", type: "NUMERIC(6,4)", constraint: "DEFAULT 1.0000" },
    ],
    indexes: ["PRIMARY KEY (id)"],
    relations: ["N:1 -> room_types"],
    x: 430,
    y: 30,
  },
  {
    name: "hotel_amenities",
    domain: "Catalog & Reviews",
    migration: "V1",
    description: "Normalized amenity codes attached to each hotel.",
    columns: [
      { name: "hotel_id", type: "VARCHAR(64)", constraint: "PK, FK -> hotels(id)" },
      { name: "amenity_code", type: "VARCHAR(64)", constraint: "PK" },
    ],
    indexes: ["PRIMARY KEY (hotel_id, amenity_code)"],
    relations: ["N:1 -> hotels"],
    x: 30,
    y: 165,
  },
  {
    name: "reviews",
    domain: "Catalog & Reviews",
    migration: "V1",
    description: "Verified guest reviews per property.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "hotel_id", type: "VARCHAR(64)", constraint: "FK -> hotels(id)" },
      { name: "guest_name", type: "VARCHAR(128)", constraint: "NOT NULL" },
      { name: "rating", type: "NUMERIC(3,2)", constraint: "NOT NULL" },
      { name: "stayed_at", type: "DATE", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (id)"],
    relations: ["N:1 -> hotels"],
    x: 230,
    y: 165,
  },
  {
    name: "room_inventory",
    domain: "Inventory & Pricing",
    migration: "V2",
    description: "Per-night inventory ledger with CHECK (available_rooms >= 0).",
    columns: [
      { name: "id", type: "VARCHAR(128)", constraint: "PK" },
      { name: "hotel_id", type: "VARCHAR(64)", constraint: "FK -> hotels(id)" },
      { name: "room_type_id", type: "VARCHAR(64)", constraint: "FK -> room_types(id)" },
      { name: "stay_date", type: "DATE", constraint: "NOT NULL" },
      { name: "available_rooms", type: "INT", constraint: "CHECK >= 0" },
      { name: "held_rooms", type: "INT", constraint: "CHECK >= 0" },
      { name: "nightly_rate_jpy", type: "NUMERIC(14,2)", constraint: "NOT NULL" },
      { name: "version", type: "BIGINT", constraint: "DEFAULT 0" },
    ],
    indexes: [
      "UNIQUE (room_type_id, stay_date)",
      "idx_room_inventory_hotel_date (hotel_id, stay_date)",
      "idx_room_inventory_room_date (room_type_id, stay_date)",
    ],
    relations: ["N:1 -> hotels", "N:1 -> room_types"],
    x: 640,
    y: 30,
  },
  {
    name: "promotions",
    domain: "Inventory & Pricing",
    migration: "V2",
    description: "Promo codes (e.g. RAKUTEN10) with cap and stay window.",
    columns: [
      { name: "code", type: "VARCHAR(32)", constraint: "PK" },
      { name: "discount_percent", type: "NUMERIC(5,2)", constraint: "NOT NULL" },
      { name: "max_discount_jpy", type: "NUMERIC(14,2)", constraint: "NOT NULL" },
      { name: "min_nights", type: "INT", constraint: "DEFAULT 1" },
      { name: "active", type: "BOOLEAN", constraint: "DEFAULT TRUE" },
    ],
    indexes: ["PRIMARY KEY (code)"],
    relations: ["Referenced by pricing quote validation"],
    x: 640,
    y: 165,
  },
  {
    name: "fx_rates",
    domain: "Inventory & Pricing",
    migration: "V2",
    description: "FX conversion table from JPY to USD / IDR with 6-decimal precision.",
    columns: [
      { name: "currency", type: "VARCHAR(3)", constraint: "PK" },
      { name: "rate_from_jpy", type: "NUMERIC(16,6)", constraint: "NOT NULL" },
      { name: "scale_digits", type: "INT", constraint: "NOT NULL" },
      { name: "captured_at", type: "TIMESTAMP", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (currency)"],
    relations: ["Snapshotted into bookings.fx_rate_applied"],
    x: 840,
    y: 165,
  },
  {
    name: "bookings",
    domain: "Booking & Payment",
    migration: "V3 + V6",
    description: "Booking aggregate with optimistic version, owner_user_id, and cutoff UTC.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "booking_reference", type: "VARCHAR(32)", constraint: "UNIQUE" },
      { name: "owner_user_id", type: "VARCHAR(128)", constraint: "V6 owner scope" },
      { name: "status", type: "VARCHAR(32)", constraint: "HOLD/CONFIRMED/..." },
      { name: "total_amount", type: "NUMERIC(14,2)", constraint: "NOT NULL" },
      { name: "fx_rate_applied", type: "NUMERIC(16,6)", constraint: "NOT NULL" },
      { name: "free_cancellation_cutoff_utc", type: "TIMESTAMP", constraint: "TZ resolved" },
      { name: "version", type: "BIGINT", constraint: "Optimistic lock" },
    ],
    indexes: [
      "UNIQUE (booking_reference)",
      "idx_bookings_guest_email (guest_email, created_at)",
      "idx_bookings_status_expires (status, hold_expires_at)",
      "idx_bookings_owner_created (owner_user_id, created_at)",
    ],
    relations: ["1:N -> booking_nights", "1:N -> payment_attempts", "N:1 -> users"],
    x: 430,
    y: 165,
  },
  {
    name: "booking_nights",
    domain: "Booking & Payment",
    migration: "V3",
    description: "Per-night rate snapshot locked for a booking.",
    columns: [
      { name: "id", type: "VARCHAR(128)", constraint: "PK" },
      { name: "booking_id", type: "VARCHAR(64)", constraint: "FK -> bookings(id)" },
      { name: "room_type_id", type: "VARCHAR(64)", constraint: "FK -> room_types(id)" },
      { name: "stay_date", type: "DATE", constraint: "NOT NULL" },
      { name: "nightly_rate_jpy", type: "NUMERIC(14,2)", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (id)", "UNIQUE (booking_id, stay_date)"],
    relations: ["N:1 -> bookings"],
    x: 430,
    y: 300,
  },
  {
    name: "idempotency_records",
    domain: "Booking & Payment",
    migration: "V3",
    description: "Stores request hash and serialized response per caller + key.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "caller_id", type: "VARCHAR(128)", constraint: "NOT NULL" },
      { name: "operation", type: "VARCHAR(64)", constraint: "NOT NULL" },
      { name: "idempotency_key", type: "VARCHAR(128)", constraint: "NOT NULL" },
      { name: "request_hash", type: "VARCHAR(128)", constraint: "NOT NULL" },
      { name: "response_status", type: "INT", constraint: "NOT NULL" },
    ],
    indexes: ["UNIQUE (caller_id, operation, idempotency_key)"],
    relations: ["Guards holds, confirm, cancel"],
    x: 640,
    y: 300,
  },
  {
    name: "payment_attempts",
    domain: "Booking & Payment",
    migration: "V3",
    description: "Tracks payment gateway charges, failures, and reconciliation.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "booking_id", type: "VARCHAR(64)", constraint: "FK -> bookings(id)" },
      { name: "provider_attempt_id", type: "VARCHAR(128)", constraint: "UNIQUE" },
      { name: "provider_event_id", type: "VARCHAR(128)", constraint: "Nullable" },
      { name: "amount", type: "NUMERIC(14,2)", constraint: "NOT NULL" },
      { name: "status", type: "VARCHAR(32)", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (id)", "UNIQUE (provider_attempt_id)"],
    relations: ["N:1 -> bookings"],
    x: 230,
    y: 300,
  },
  {
    name: "webhook_events",
    domain: "Booking & Payment",
    migration: "V6 + V7",
    description: "Deduplicates signed payment webhooks and drives durable REFUND_PENDING retries.",
    columns: [
      { name: "provider_event_id", type: "VARCHAR(128)", constraint: "PK" },
      { name: "provider_attempt_id", type: "VARCHAR(128)", constraint: "NOT NULL" },
      { name: "status", type: "VARCHAR(32)", constraint: "NOT NULL" },
      { name: "processing_status", type: "VARCHAR(32)", constraint: "V7 NOT NULL" },
      { name: "retry_count", type: "INT", constraint: "V7 DEFAULT 0" },
      { name: "last_error", type: "TEXT", constraint: "V7 Nullable" },
    ],
    indexes: ["PRIMARY KEY (provider_event_id)"],
    relations: ["Reconciles late-captured payment_attempts"],
    x: 30,
    y: 300,
  },
  {
    name: "users",
    domain: "Booking & Payment",
    migration: "V7",
    description: "Registered traveler accounts with PBKDF2-HMAC-SHA256 password hashes.",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK (usr-<uuid>)" },
      { name: "email", type: "VARCHAR(255)", constraint: "UNIQUE NOT NULL" },
      { name: "name", type: "VARCHAR(120)", constraint: "NOT NULL" },
      { name: "password_hash", type: "VARCHAR(255)", constraint: "PBKDF2" },
      { name: "created_at", type: "TIMESTAMP", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (id)", "UNIQUE (email)"],
    relations: ["1:N -> bookings (owner_user_id)"],
    x: 840,
    y: 30,
  },
  {
    name: "outbox_events",
    domain: "Outbox & Batch",
    migration: "V4 + V6",
    description: "Transactional outbox with multi-replica lease claiming (claimed_by, claimed_until).",
    columns: [
      { name: "id", type: "VARCHAR(64)", constraint: "PK" },
      { name: "aggregate_id", type: "VARCHAR(64)", constraint: "bookingId" },
      { name: "event_type", type: "VARCHAR(64)", constraint: "NOT NULL" },
      { name: "partition_key", type: "VARCHAR(64)", constraint: "bookingId" },
      { name: "status", type: "VARCHAR(32)", constraint: "PENDING/PUBLISHED/FAILED" },
      { name: "claimed_by", type: "VARCHAR(128)", constraint: "V6 lease" },
      { name: "claimed_until", type: "TIMESTAMP", constraint: "V6 lease" },
    ],
    indexes: [
      "idx_outbox_pending (status, next_attempt_at, created_at)",
      "idx_outbox_claimable (status, next_attempt_at, claimed_until, created_at)",
    ],
    relations: ["Relayed to Kafka travel.booking.events.v1"],
    x: 840,
    y: 300,
  },
  {
    name: "batch_checkpoints",
    domain: "Outbox & Batch",
    migration: "V4",
    description: "Resumable cursor state for hold expiration sweeper jobs.",
    columns: [
      { name: "job_name", type: "VARCHAR(64)", constraint: "PK" },
      { name: "partition_key", type: "VARCHAR(64)", constraint: "PK" },
      { name: "last_cursor", type: "VARCHAR(128)", constraint: "Nullable" },
      { name: "processed_count", type: "BIGINT", constraint: "DEFAULT 0" },
      { name: "status", type: "VARCHAR(32)", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (job_name, partition_key)"],
    relations: ["Tracks batch hold-expiry sweeps"],
    x: 30,
    y: 430,
  },
  {
    name: "notification_dedup",
    domain: "Go Edge Worker",
    migration: "Go pgx DDL",
    description: "Shared Postgres dedup table across horizontally scaled Go worker replicas.",
    columns: [
      { name: "event_id", type: "TEXT", constraint: "PK (UUID)" },
      { name: "booking_id", type: "TEXT", constraint: "NOT NULL" },
      { name: "event_type", type: "TEXT", constraint: "NOT NULL" },
      { name: "status", type: "TEXT", constraint: "PENDING/SENT" },
      { name: "provider_msg_id", type: "TEXT", constraint: "DEFAULT ''" },
      { name: "updated_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (event_id)"],
    relations: ["INSERT ... ON CONFLICT (event_id) DO NOTHING"],
    x: 230,
    y: 430,
  },
  {
    name: "notification_cancelled_bookings",
    domain: "Go Edge Worker",
    migration: "Go pgx DDL",
    description: "Suppresses stale confirmation notifications once a booking is cancelled.",
    columns: [
      { name: "booking_id", type: "TEXT", constraint: "PK" },
      { name: "cancelled_at", type: "TIMESTAMPTZ", constraint: "NOT NULL" },
    ],
    indexes: ["PRIMARY KEY (booking_id)"],
    relations: ["Checked by Go pipeline before SMTP/HTTP send"],
    x: 430,
    y: 430,
  },
];

export const REQUEST_FLOWS: RequestFlow[] = [
  {
    id: "search-singleflight",
    title: "1. Search Singleflight",
    subtitle: "Cache-aside + miss coalescing + +/-15% TTL jitter",
    endpoint: "GET /api/v1/search/hotels?city=Tokyo&checkIn=...&currency=JPY",
    steps: [
      {
        step: 1,
        title: "Compute canonical cache key",
        caller: "Next.js Web",
        callee: "SearchController",
        txBoundary: "NO_TX",
        summary:
          "Normalizes city, dates, rooms, guests, and currency into a deterministic cache key.",
        snippet:
          "search:v1:city=tokyo:2027-02-02:2027-02-04:r1:g2:JPY",
      },
      {
        step: 2,
        title: "Probe Redis / InMemorySearchCache",
        caller: "HotelSearchService",
        callee: "SearchCache",
        txBoundary: "NO_TX",
        summary:
          "On HIT, returns cached response immediately and increments cacheHits without touching PostgreSQL.",
        snippet: "X-Cache: HIT | cacheHits++",
      },
      {
        step: 3,
        title: "Coalesce concurrent misses",
        caller: "HotelSearchService",
        callee: "Singleflight Map",
        txBoundary: "NO_TX",
        summary:
          "Concurrent callers for the same hot key await one CompletableFuture instead of stampeding the DB.",
        snippet:
          "inFlight.computeIfAbsent(key, k -> CompletableFuture.supplyAsync(...))",
      },
      {
        step: 4,
        title: "Execute single-roundtrip read & cache with jitter",
        caller: "HotelSearchService",
        callee: "PostgreSQL 16",
        txBoundary: "READ_ONLY_TX",
        summary:
          "Fetches matching hotels + lowest nightly rate in one query (0 N+1) and stores with +/-15% TTL jitter.",
        snippet: "ttlSeconds * (0.85 + random * 0.30)",
      },
    ],
  },
  {
    id: "last-room-hold",
    title: "2. Last-Room Hold",
    subtitle: "Idempotent atomic inventory decrement without overselling",
    endpoint: "POST /api/v1/bookings/holds (Idempotency-Key required)",
    steps: [
      {
        step: 1,
        title: "Authenticate caller & check Idempotency-Key",
        caller: "Next.js Web",
        callee: "BookingController",
        txBoundary: "SHORT_TX",
        summary:
          "Resolves owner_user_id from HttpOnly tabitravel_session cookie (or Bearer token). Replays matching idempotency_records with X-Idempotency-Replayed: true.",
        snippet:
          "UNIQUE (caller_id, operation, idempotency_key) -> 200 Replay or 409 Hash Mismatch",
      },
      {
        step: 2,
        title: "Sort stay dates ascending",
        caller: "BookingHoldService",
        callee: "Stay.datesInOrder()",
        txBoundary: "SHORT_TX",
        summary:
          "Orders multi-night stay_date values ascending to prevent circular lock deadlocks across concurrent bookings.",
        snippet: "checkIn.datesUntil(checkOut).toList() // strictly ascending",
      },
      {
        step: 3,
        title: "Atomic conditional inventory decrement",
        caller: "InventoryService",
        callee: "PostgreSQL room_inventory",
        txBoundary: "SHORT_TX",
        summary:
          "Executes conditional UPDATE per night. If updated row count != 1, rolls back and returns RFC 7807 409 SOLD_OUT.",
        snippet:
          "UPDATE room_inventory SET available_rooms = available_rooms - :rooms, held_rooms = held_rooms + :rooms, version = version + 1 WHERE room_type_id = :id AND stay_date = :d AND available_rooms >= :rooms",
      },
      {
        step: 4,
        title: "Insert HOLD booking + outbox event in same TX",
        caller: "BookingHoldService",
        callee: "PostgreSQL bookings + outbox_events",
        txBoundary: "SHORT_TX",
        summary:
          "Commits HOLD booking, booking_nights, idempotency_records, and BOOKING_HELD outbox event atomically.",
        snippet: "201 Created | status: HOLD | version: 1 | oversold: 0",
      },
    ],
  },
  {
    id: "late-capture-refund",
    title: "3. Late-Capture Refund Reconciliation",
    subtitle: "Signed webhook + durable REFUND_PENDING state machine",
    endpoint: "POST /api/v1/payments/webhooks",
    steps: [
      {
        step: 1,
        title: "Verify HMAC-SHA256 & timestamp skew",
        caller: "Payment Provider",
        callee: "PaymentWebhookController",
        txBoundary: "NO_TX",
        summary:
          "Validates X-Webhook-Timestamp freshness and X-Webhook-Signature using constant-time HMAC-SHA256 against TABITRAVEL_WEBHOOK_SECRET.",
        snippet: "HMAC_SHA256(secret, timestamp + '.' + rawBody) -> 401 if invalid",
      },
      {
        step: 2,
        title: "Deduplicate providerEventId",
        caller: "WebhookService",
        callee: "PostgreSQL webhook_events",
        txBoundary: "SHORT_TX",
        summary:
          "Persists provider_event_id in webhook_events. Duplicate deliveries return 200 idempotently.",
        snippet: "PK (provider_event_id) | processing_status = 'RECEIVED'",
      },
      {
        step: 3,
        title: "Detect EXPIRED/CANCELLED booking -> REFUND_PENDING",
        caller: "WebhookService",
        callee: "PostgreSQL payment_attempts + webhook_events",
        txBoundary: "SHORT_TX",
        summary:
          "If CAPTURED arrives after hold expiry or cancellation, records REFUND_PENDING durably before releasing the DB connection.",
        snippet: "processing_status = 'REFUND_PENDING' // survives pod crash",
      },
      {
        step: 4,
        title: "Execute out-of-TX refund & emit outbox event",
        caller: "RefundReconciler",
        callee: "PaymentGateway + outbox_events",
        txBoundary: "OUT_OF_TX_IO",
        summary:
          "Calls provider refund API outside TX; on failure increments retry_count for durable retry, on success emits PAYMENT_RECONCILIATION_REFUNDED.",
        snippet: "status = 'COMPLETED' | event_type = 'PAYMENT_RECONCILIATION_REFUNDED'",
      },
    ],
  },
  {
    id: "outbox-kafka-watermark",
    title: "4. Outbox -> Kafka -> Go Watermark",
    subtitle: "Lease claim, non-TX publish, pgx dedup & contiguous offset commit",
    endpoint: "Topic: travel.booking.events.v1 (partition key = bookingId)",
    steps: [
      {
        step: 1,
        title: "Claim PENDING outbox batch with lease",
        caller: "OutboxRelay",
        callee: "PostgreSQL outbox_events",
        txBoundary: "SHORT_TX",
        summary:
          "Atomically sets claimed_by and claimed_until in a short TX, then closes the DB connection before Kafka I/O.",
        snippet:
          "WHERE status = 'PENDING' AND (claimed_until IS NULL OR claimed_until < NOW())",
      },
      {
        step: 2,
        title: "Publish to Redpanda/Kafka out of TX",
        caller: "OutboxRelay",
        callee: "Redpanda Broker",
        txBoundary: "OUT_OF_TX_IO",
        summary:
          "Sends JSON event keyed by bookingId. Marks PUBLISHED or increments retry_count (transitioning to FAILED after max retries).",
        snippet: "topic=travel.booking.events.v1, key=bookingId",
      },
      {
        step: 3,
        title: "Go worker pgx dedup & cancellation check",
        caller: "Go Notification Worker",
        callee: "PostgreSQL notification_dedup",
        txBoundary: "KAFKA_ASYNC",
        summary:
          "Claims event_id via INSERT ... ON CONFLICT DO NOTHING and checks notification_cancelled_bookings before sending via HTTP/SMTP.",
        snippet: "INSERT INTO notification_dedup (...) ON CONFLICT (event_id) DO NOTHING",
      },
      {
        step: 4,
        title: "Commit-confirmed contiguous watermark",
        caller: "Go Watermark Tracker",
        callee: "Kafka Consumer Group",
        txBoundary: "KAFKA_ASYNC",
        summary:
          "Advances committed partition offset only up to the highest contiguous completed offset; store errors never strand watermarks.",
        snippet: "commitOffset = contiguousLowWatermark + 1",
      },
    ],
  },
  {
    id: "pbkdf2-auth-cookie",
    title: "5. PBKDF2 Auth + HttpOnly Cookie",
    subtitle: "Random server user IDs, zero web storage tokens, owner scoping",
    endpoint: "POST /api/v1/auth/register | /login | /logout | GET /auth/me",
    steps: [
      {
        step: 1,
        title: "Register or Login with PBKDF2-HMAC-SHA256",
        caller: "Next.js AuthForm",
        callee: "AuthController",
        txBoundary: "SHORT_TX",
        summary:
          "Hashes password with salted PBKDF2-HMAC-SHA256 and assigns a random server-generated usr-<uuid> ID (never derived from email).",
        snippet: "POST /api/v1/auth/register -> 201 Created { id: 'usr-...' }",
      },
      {
        step: 2,
        title: "Mint HMAC-signed HttpOnly session cookie",
        caller: "AuthService",
        callee: "Browser Cookie Jar",
        txBoundary: "NO_TX",
        summary:
          "Sets Set-Cookie: tabitravel_session=...; HttpOnly; SameSite=Lax (Secure via TABITRAVEL_COOKIE_SECURE). Zero tokens stored in localStorage.",
        snippet: "Set-Cookie: tabitravel_session=<hmac-token>; HttpOnly; SameSite=Lax",
      },
      {
        step: 3,
        title: "Authenticate /api/v1/bookings/** via credentials: include",
        caller: "Next.js api.ts",
        callee: "AuthFilter",
        txBoundary: "NO_TX",
        summary:
          "Reads tabitravel_session cookie (or Authorization: Bearer for CLI/k6). Missing/invalid auth returns RFC 7807 401.",
        snippet: "fetch(url, { credentials: 'include' })",
      },
      {
        step: 4,
        title: "Enforce booking ownership",
        caller: "BookingService",
        callee: "PostgreSQL bookings",
        txBoundary: "READ_ONLY_TX",
        summary:
          "Verifies booking.owner_user_id equals authenticated callerId; cross-user access returns 403 Forbidden.",
        snippet: "if (!booking.ownerUserId().equals(callerId)) throw FORBIDDEN",
      },
    ],
  },
];

export const ADR_SUMMARIES: AdrSummary[] = [
  {
    id: "ADR 0001",
    title: "Modular Monolith with Go Notification Edge",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Microservices from day one add distributed TX overhead, while a pure monolith struggles with high-throughput Kafka notification fan-out.",
    decisions: [
      "Keep core domains in a Spring Boot 3.5 (Java 25) modular monolith with ArchUnit-enforced com.tabitravel.common.port.* boundaries.",
      "Offload Kafka notification fan-out (HTTP/SMTP/DLQ) to a lightweight Go 1.27 edge worker.",
    ],
    consequences:
      "Single-DB ACID commits across bookings, inventory, idempotency, and outbox with low-footprint Go edge delivery.",
    filePath: "docs/adr/0001-modular-monolith-with-go-edge.md",
  },
  {
    id: "ADR 0002",
    title: "Conditional Update & Pessimistic Inventory Locking",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Naive read-check-write inventory updates cause lost updates and overselling under last-room concurrency.",
    decisions: [
      "Default CONDITIONAL strategy executes atomic SQL UPDATE ... WHERE available_rooms >= :rooms.",
      "Optional PESSIMISTIC strategy locks rows via SELECT ... FOR UPDATE in ascending stay_date order.",
      "PostgreSQL CHECK (available_rooms >= 0) enforces a hard DB safety net.",
    ],
    consequences:
      "Zero overselling under concurrent load and deadlock-free multi-night holds.",
    filePath: "docs/adr/0002-conditional-update-inventory-locking.md",
  },
  {
    id: "ADR 0003",
    title: "Transactional Outbox & Per-Key Kafka Notifications",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Direct Kafka publishing inside service methods risks dual-write inconsistency between DB commits and broker delivery.",
    decisions: [
      "Persist outbox_events in the same PostgreSQL transaction as booking state changes.",
      "Publish to travel.booking.events.v1 with partition_key = bookingId; route poison pills to .dlq.",
    ],
    consequences:
      "At-least-once delivery without 2PC/XA and strict per-booking causal ordering.",
    filePath: "docs/adr/0003-transactional-outbox-kafka-notifications.md",
  },
  {
    id: "ADR 0004",
    title: "Out-of-Transaction Payment Calls & Idempotency",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Holding DB transactions open across slow external payment gateway HTTP calls exhausts HikariCP pools.",
    decisions: [
      "Transition HOLD -> PAYMENT_PENDING in a short TX, release DB connection, call gateway, then confirm with optimistic expectedVersion.",
      "Require Idempotency-Key on holds, confirm, and cancel backed by idempotency_records.",
    ],
    consequences:
      "High connection pool efficiency and safe client retries without double charges.",
    filePath: "docs/adr/0004-out-of-tx-payment-and-idempotency.md",
  },
  {
    id: "ADR 0005",
    title: "Search Cache Singleflight & Checkout Revalidation",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Search queries are read-heavy across 90-day windows, but cached results can go stale before checkout.",
    decisions: [
      "Cache search responses with +/-15% TTL jitter and coalesce concurrent misses via singleflight.",
      "Revalidate live price and availability from PostgreSQL primary on quotes/validate and bookings/holds.",
    ],
    consequences:
      "Protects PostgreSQL from thundering-herd stampedes while guaranteeing accurate checkout totals.",
    filePath: "docs/adr/0005-search-cache-singleflight-and-checkout-revalidation.md",
  },
  {
    id: "ADR 0006",
    title: "Money Value Object & Hotel-Local Timezone Cutoffs",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "float/double causes rounding drift in multi-night taxes and FX; DST transitions complicate cancellation cutoffs.",
    decisions: [
      "Represent money as immutable Money(BigDecimal, Currency) serialized as exact decimal strings.",
      "Snapshot FX rates at booking time and compute cutoffs in hotel ZoneId with withEarlierOffsetAtOverlap().",
    ],
    consequences:
      "Zero floating-point drift and deterministic timezone-aware cancellation enforcement.",
    filePath: "docs/adr/0006-money-value-object-and-timezone-cutoffs.md",
  },
  {
    id: "ADR 0007",
    title: "Auth, Webhook HMAC, Outbox Leasing & Kafka Watermark",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Hardening Round 1 addressed spoofable caller headers, unsigned webhooks, multi-replica outbox races, and non-contiguous Kafka commits.",
    decisions: [
      "Enforce signed auth tokens + owner_user_id scoping and HMAC-SHA256 webhook verification with webhook_events dedup.",
      "Claim outbox rows with claimed_until leases, publish out-of-TX, use Redis SCAN, and commit contiguous Go watermarks.",
    ],
    consequences:
      "Eliminated impersonation, duplicate webhook processing, and multi-replica outbox double-publishes.",
    filePath: "docs/adr/0007-auth-webhook-hmac-outbox-leasing-and-watermark.md",
  },
  {
    id: "ADR 0008",
    title: "Password Auth, HttpOnly Cookies, Durable Refund & pgx Dedup",
    status: "Accepted",
    date: "2026-12-28",
    context:
      "Hardening Round 2 replaced email-only session minting, browser-readable tokens, ephemeral refunds, and single-node file dedup.",
    decisions: [
      "Add PBKDF2 password auth (/register, /login, /logout, /me) with HttpOnly tabitravel_session cookies and fail-fast prod secrets.",
      "Add durable REFUND_PENDING webhook reconciliation, outbox FAILED metrics/replay, and shared pgx Postgres dedup in Compose.",
    ],
    consequences:
      "Production-ready multi-replica worker scaling, XSS-resistant auth cookies, and crash-safe refund reconciliation.",
    filePath:
      "docs/adr/0008-password-auth-httponly-cookies-durable-refund-and-pgx-dedup.md",
  },
];

export const ARCHUNIT_RULES: ArchUnitRule[] = [
  {
    id: "AU-1",
    methodName: "controllersNeverAccessJpaRepositoriesDirectly",
    rule: "No *Controller class may depend on any *Repository class.",
    rationale:
      "Keeps HTTP controllers thin and prevents OSIV-style persistence leakage across web boundaries.",
  },
  {
    id: "AU-2",
    methodName: "bookingModuleNeverDependsDirectlyOnCatalogSearchOrPricingRepositories",
    rule: "com.tabitravel.booking.. must not depend directly on com.tabitravel.{catalog,search,pricing}..",
    rationale:
      "Enforces modular monolith decoupling via com.tabitravel.common.port.* interfaces.",
  },
  {
    id: "AU-3",
    methodName: "pureDomainValueObjectsHaveNoSpringOrJpaDependencies",
    rule: "common.money.., common.time.., and booking.domain.. have zero Spring or Jakarta Persistence imports.",
    rationale:
      "Guarantees pure Java 25 domain logic that tests in milliseconds without Spring context startup.",
  },
  {
    id: "AU-4",
    methodName: "noAutowiredFieldInjectionAnywhereInMainCode",
    rule: "No field in com.tabitravel.. may be annotated with @Autowired.",
    rationale:
      "Enforces explicit constructor injection for immutability and deterministic unit testing.",
  },
];

export const MODULE_PORTS: ModulePortMapping[] = [
  {
    port: "CatalogQueryPort",
    packagePath: "com.tabitravel.common.port.CatalogQueryPort",
    providerModule: "catalog (CatalogQueryAdapter @Primary)",
    consumers: ["booking", "search"],
    fallbackBean: "FallbackCatalogQueryPort (@ConditionalOnMissingBean)",
  },
  {
    port: "PricingQuotePort",
    packagePath: "com.tabitravel.common.port.PricingQuotePort",
    providerModule: "pricing (PricingQuoteAdapter @Primary)",
    consumers: ["booking", "search"],
    fallbackBean: "FallbackPricingQuotePort (@ConditionalOnMissingBean)",
  },
  {
    port: "SearchCache",
    packagePath: "com.tabitravel.common.port.SearchCache",
    providerModule: "search (RedisSearchCache / InMemorySearchCache)",
    consumers: ["search", "inventory"],
    fallbackBean: "InMemorySearchCache",
  },
  {
    port: "EventPublisherPort",
    packagePath: "com.tabitravel.common.port.EventPublisherPort",
    providerModule: "outbox (KafkaEventPublisher / NoOpEventPublisher)",
    consumers: ["outbox"],
    fallbackBean: "NoOpEventPublisher (standalone)",
  },
  {
    port: "CacheMetricsPort",
    packagePath: "com.tabitravel.common.port.CacheMetricsPort",
    providerModule: "ops / search",
    consumers: ["ops"],
    fallbackBean: "InMemoryCacheMetricsPort",
  },
];

export const REVIEW_SCORECARD: ReviewScorecardEntry[] = [
  {
    reviewRound: "Review #1",
    date: "Wave 1–3 Baseline",
    milestone: "Modular Monolith + Go Edge + Next.js Integration",
    overallScore: 78,
    securityScore: 62,
    concurrencyScore: 92,
    reliabilityScore: 76,
    testSummary: "BE 42/42 | Go 8/8 (-race) | FE 4 files (9 tests)",
    keyOutcome:
      "Core last-room locking (0 oversold) and contract alignment verified; flagged spoofable X-Caller-Id and unsigned webhooks.",
  },
  {
    reviewRound: "Review #2",
    date: "Hardening Round 1 (ADR 0007)",
    milestone: "Bearer Auth, Webhook HMAC, Outbox Lease & Watermark",
    overallScore: 90,
    securityScore: 86,
    concurrencyScore: 95,
    reliabilityScore: 89,
    testSummary: "BE 48/48 | Go 4 pkgs / 13 tests (-race) | FE 6 files (21 tests)",
    keyOutcome:
      "Resolved 1 P0 + 7 P1 + 4 P2 findings: HMAC webhooks, outbox leases, Redis SCAN, Resilience4j, and Go contiguous watermarks.",
  },
  {
    reviewRound: "Review #3",
    date: "Hardening Round 2 (ADR 0008)",
    milestone: "PBKDF2 + HttpOnly Cookies, Durable Refund & pgx Dedup",
    overallScore: 97,
    securityScore: 96,
    concurrencyScore: 98,
    reliabilityScore: 96,
    testSummary: "BE 52/52 | Go 6/6 pkgs (-race) | FE 7 files (26 tests)",
    keyOutcome:
      "Zero web-storage tokens, fail-fast Compose secrets, durable REFUND_PENDING state machine, outbox replay, and shared Postgres pgx dedup.",
  },
];

export const PHASE2_BACKLOG: BacklogItem[] = [
  {
    id: "P1-1",
    priority: "P1",
    area: "E2E Compose",
    title: "Full Compose Stack Integration Smoke (BE + Redpanda + Go + Mailpit + FE)",
    detail:
      "Verify end-to-end booking -> outbox -> Redpanda -> Go pgx worker -> Mailpit email delivery under docker compose --profile app.",
    status: "Planned",
  },
  {
    id: "P1-2",
    priority: "P1",
    area: "Load Testing",
    title: "k6 Search Throughput & Last-Room Race Baseline",
    detail:
      "Run make loadtest-search and make loadtest-race against Compose stack and assert oversold == 0 and p99 within SLA.",
    status: "Planned",
  },
  {
    id: "P1-3",
    priority: "P1",
    area: "JVM Profiling",
    title: "JFR CPU & Allocation Profiling Baseline",
    detail:
      "Capture Java Flight Recorder profile during k6 checkout/race runs to inspect GC pauses and HikariCP wait times.",
    status: "Planned",
  },
  {
    id: "P1-4",
    priority: "P1",
    area: "Database",
    title: "PostgreSQL Monthly Range Partitioning (room_inventory & outbox_events)",
    detail:
      "Partition high-churn time-series tables by stay_date / created_at to keep B-tree indexes compact at scale.",
    status: "Planned",
  },
  {
    id: "P1-5",
    priority: "P1",
    area: "Connection Scaling",
    title: "PgBouncer Transaction Pooling + Read-Replica Search Routing",
    detail:
      "Route read-only catalog/search queries to read replicas while keeping conditional inventory writes on primary.",
    status: "Planned",
  },
  {
    id: "P2-1",
    priority: "P2",
    area: "Hot-Row Scaling",
    title: "Hot-Row Inventory Sharding for Flash-Sale Properties",
    detail:
      "Split ultra-hot room_inventory rows into sub-buckets to reduce row-lock contention during peak drops.",
    status: "Planned",
  },
  {
    id: "P2-2",
    priority: "P2",
    area: "Multi-Region",
    title: "Multi-Region Active-Active Read Replicas",
    detail:
      "Serve regional search traffic from nearest read replica with primary-pinned checkout revalidation.",
    status: "Planned",
  },
];
