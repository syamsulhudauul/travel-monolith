# Runbook: Kafka Consumer Lag & DLQ Spike

## 1. Symptom
- Kafka consumer group `tabitravel-notification-worker` lag grows steadily on `travel.booking.events.v1`.
- Or `tabitravel_notifications_dlq_total` rate spikes in Grafana (`tabitravel-overview`).
- Guests report delayed or missing booking confirmation/cancellation emails.

## 2. First Diagnostic
Separate **consumer slowdown / rebalance storm** from **downstream provider failure / poison pills**:
1. Check consumer group state and per-partition lag.
2. Check Go worker logs (`slog` JSON) for `delivery exhausted retries, routing to dlq` vs `fetch message failed` vs rebalance loops.
3. Check `tabitravel_outbox_pending_count` in Grafana: if outbox is also backing up, the Java outbox publisher or Kafka broker itself is unhealthy.

## 3. Diagnostic Commands
```sh
# 1. Inspect consumer group lag & partition assignment
kafka-consumer-groups --bootstrap-server "$KAFKA_BROKERS" \
  --describe --group tabitravel-notification-worker

# 2. Inspect recent DLQ envelopes (preserving rawPayload + error + attempts)
kafka-console-consumer --bootstrap-server "$KAFKA_BROKERS" \
  --topic travel.booking.events.v1.dlq \
  --from-beginning --max-messages 10

# 3. Check Go worker Prometheus metrics
curl -s http://localhost:8090/metrics | grep tabitravel_notifications_
```

## 4. Mitigation
- **Rebalance Storm**:
  - Symptom: group state repeatedly flips `PreparingRebalance` / `CompletingRebalance`, zero throughput.
  - Fix: Ensure `Process` time per batch stays well below `max.poll.interval.ms` (default 5m), reduce `MAX_RETRIES` or `RETRY_BASE_BACKOFF` if slow SMTP retries block shard queues, and scale replicas up to at most the Kafka partition count.
- **Downstream SMTP / Provider Outage**:
  - Verify Mailpit/SMTP relay health (`nc -zv $SMTP_HOST $SMTP_PORT`).
  - Once SMTP recovers, replay DLQ messages safely (idempotency key = `eventId` prevents double-emailing already-sent events).
- **Safe DLQ Replay**:
  - Extract `rawPayload` from each `DLQEnvelope` after fixing the root cause (e.g. schema mismatch or transient outage) and republish with `key = bookingId` to `travel.booking.events.v1`.
  - Never replay malformed/corrupt payloads without fixing them first.

## 5. Permanent Fix
- Keep `WORKER_PARTITIONS >= Kafka partition count` so per-`bookingId` shards do not head-of-line block across unrelated bookings.
- Alert on `tabitravel_outbox_oldest_pending_age_seconds > 30` and `tabitravel_notifications_dlq_total` > 0.
