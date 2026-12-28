# Runbook: Tail Latency Spike (p99 > SLO)

## 1. Symptom
- Grafana **HTTP Latency (p95 & p99)** panel breaches SLO (`p99 > 600ms` on search or `> 1200ms` on checkout).
- Users report intermittent slow page loads or gateway timeouts while median (`p50`) may still look normal.

## 2. First Diagnostic (Triage in 2 Minutes)
Apply **Little's Law** ($\text{in\_flight} = \text{RPS} \times \text{mean\_latency}$) to separate **traffic surge** from **downstream queueing**:
1. Check **HTTP Request Rate (RPS)** vs **HikariCP Active & Pending Connections** in Grafana (`tabitravel-overview`).
   - If `hikaricp_connections_pending > 0`: threads are blocked waiting for DB connections.
   - If `search_cache_hit_rate` dropped below `0.80`: cache churn or cold keys are hitting Postgres directly.
   - If CPU is saturated (`> 85%`) with low DB wait: hot serialization, regex, or GC pauses.
   - If threads are idle/waiting with low CPU and low DB wait: partner/payment HTTP timeout.

## 3. Diagnostic Commands & Queries
```sh
# 1. Inspect active/blocked DB queries in Postgres
psql "$DATABASE_URL" -c "
SELECT pid, now() - query_start AS duration, state, wait_event_type, wait_event, left(query, 120)
FROM pg_stat_activity
WHERE state <> 'idle'
ORDER BY duration DESC
LIMIT 20;"

# 2. Capture 30s JFR CPU/lock/GC profile on the Java backend
./loadtest/jfr-profile.sh /tmp/jfr-incident

# 3. Check HikariCP & cache metrics directly from Actuator/Prometheus
curl -s http://localhost:8080/actuator/prometheus | grep -E 'hikaricp_connections_(active|pending)|cache_gets_total'
```

## 4. Immediate Mitigation
- **DB Pool Wait**: Terminate runaway analytical/unindexed queries (`SELECT pg_terminate_backend(<pid>);`). Temporarily shed non-critical traffic or raise `spring.datasource.hikari.maximum-pool-size` only if Postgres CPU/IOPS has headroom.
- **Cache Churn**: Verify Redis/Caffeine TTLs and check for unbounded high-cardinality cache keys (e.g. timestamps or user IDs leaking into search cache keys).
- **Partner Timeout**: Lower partner client read timeout and enable circuit breaker fallback so slow partner calls do not tie up Tomcat/virtual-thread worker pools.

## 5. Permanent Fix
- Add missing composite indexes for slow `pg_stat_statements` queries.
- Enforce strict timeouts + bulkheads on all outbound HTTP clients.
- Add k6 regression threshold in CI (`loadtest/k6/search-hot-key.js`).
