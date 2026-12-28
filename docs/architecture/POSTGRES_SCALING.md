# PostgreSQL Scaling Strategy — TabiTravel

## 1. Composite Indexing
- **`room_inventory`**:
  - `UNIQUE (room_type_id, stay_date)` supports exact point lookups and atomic conditional updates for a room type across a stay's dates.
  - `idx_room_inventory_hotel_date (hotel_id, stay_date)` accelerates hotel-level availability scans during search and detail views.
- **`bookings`**:
  - `(guest_email, created_at)` for customer booking history lookups.
  - `(status, hold_expires_at)` for the hold-expiration batch sweeper without full-table scans.
- **`outbox_events`**:
  - `idx_outbox_pending (status, next_attempt_at, created_at)` keeps relay polling index-only and bounded.

## 2. Range Partitioning by `stay_date` / `created_at`
At Rakuten Travel scale (tens of millions of room-night rows):
- Partition `room_inventory` by **monthly `RANGE (stay_date)`** (see reference template in `infra/postgres/init/01-extensions-and-partition-reference.sql`).
  - Queries with `stay_date BETWEEN check_in AND check_out - 1` prune to 1–2 monthly partitions.
  - Historical partitions older than retention window can be `DETACH`ed and archived with zero `VACUUM` overhead.
- Partition `outbox_events` by **weekly/monthly `RANGE (created_at)`** so published event cleanup is an instant `DROP TABLE` on expired partitions rather than `DELETE` bloat.

## 3. Connection Pooling (HikariCP + PgBouncer)
- **Little's Law Sizing**: `connections = concurrency_target * avg_tx_duration_sec`.
  - With out-of-TX payment calls, write transactions average ~3–8 ms. A HikariCP pool of `20` per backend instance sustains ~2,500–6,000 TPS per instance without saturating PostgreSQL `max_connections`.
- **PgBouncer (Transaction Pooling)**:
  - Placed in front of PostgreSQL primary when scaling to >10 backend pods, multiplexing hundreds of application Hikari connections onto ~100–200 physical Postgres backends (`pool_mode = transaction`).

## 4. Read-Replica Routing
- Search (`GET /api/v1/search/hotels`), hotel detail (`GET /api/v1/hotels/{id}`), and review reads can route to `@Transactional(readOnly = true)` read replicas via a `AbstractRoutingDataSource`.
- Checkout quote revalidation and booking mutations ALWAYS route to the **primary** to guarantee read-your-writes consistency.

## 5. Hot-Row Sharding & Autovacuum
- **Hot-Row Mitigation**: Popular properties (e.g., Shinjuku flagship during Sakura season) experience contention on a single `room_inventory` row.
  - Short transactions + ascending `stay_date` lock order minimize lock hold time.
  - At extreme contention, split `available_rooms` into `N` sub-buckets (`bucket_id = hash(caller) % N`) and sum on read.
- **Autovacuum Tuning**:
  - `room_inventory` and `outbox_events` have high `UPDATE` churn. Tune per-table `autovacuum_vacuum_scale_factor = 0.02` and `fillfactor = 80` to enable HOT (Heap-Only Tuple) updates and avoid index bloat.
