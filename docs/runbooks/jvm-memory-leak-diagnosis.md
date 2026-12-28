# Runbook: JVM Memory Leak Diagnosis

## 1. Symptom
- Old-gen heap utilization climbs monotonically across GC cycles (sawtooth baseline never returns to normal).
- Increasing Full GC frequency/duration, followed by `OutOfMemoryError: Java heap space` and container restarts (`-XX:+ExitOnOutOfMemoryError`).

## 2. First Diagnostic: Leak vs. Legitimate Load
Distinguish a **memory leak** from **under-sized heap under higher traffic**:
- **Legitimate load**: Live set rises with RPS/cache size and **drops back down** when traffic subsides.
- **Memory leak**: Live set after Full GC (`GC.heap_info`) grows continuously even at constant or low RPS.

## 3. Diagnostic Commands
```sh
# 1. Check live heap usage & GC state without pausing the JVM for long
PID=$(jcmd | awk '/travel|tabitravel|Application|jar/ && !/jcmd/ {print $1; exit}')
jcmd "$PID" GC.heap_info

# 2. Capture class histogram at T0 and T0 + 10m to spot growing object counts
jcmd "$PID" GC.class_histogram | head -n 40 > /tmp/hist-t0.txt
# (wait 10 minutes)
jcmd "$PID" GC.class_histogram | head -n 40 > /tmp/hist-t1.txt
diff -u /tmp/hist-t0.txt /tmp/hist-t1.txt || true

# 3. Capture full heap dump (WARNING: causes stop-the-world pause proportional to heap size)
jcmd "$PID" GC.heap_dump /tmp/tabitravel-heap-$(date -u +%Y%m%dT%H%M%SZ).hprof
```

## 4. Heap Dump Analysis (Eclipse MAT)
1. Open the `.hprof` file in **Eclipse Memory Analyzer (MAT)**.
2. Run **Leak Suspects Report** and inspect the **Dominator Tree** sorted by *Retained Heap*.
3. If comparing two dumps (`T0` vs `T1`), use **Histogram -> Compare Basket** to isolate classes whose instance count and retained bytes grew monotonically.
4. Trace **Path to GC Roots (exclude weak/soft references)** on the largest suspect to find the static/singleton holder.

## 5. Classic Java Leak Patterns to Check
- **Unbounded in-memory caches / maps**: `ConcurrentHashMap` without `maximumSize` or TTL eviction (always use Caffeine with explicit bounds).
- **ThreadLocal leaks**: Values stored in `ThreadLocal` on pooled Tomcat/executor threads without `try { ... } finally { threadLocal.remove(); }`.
- **Unclosed streams / HTTP response bodies**: Leaked buffers or connections when exceptions occur before `.close()`.
- **Listener / Metric cardinality explosion**: Micrometer tags with unbounded values (e.g. `bookingId` or `userId` as a Prometheus label!).

## 6. Mitigation & Permanent Fix
- **Mitigation**: Drain traffic from the degraded pod via readiness probe, capture `.hprof` for postmortem, then restart the pod.
- **Permanent Fix**: Bound all caches/queues, remove high-cardinality metric tags, and verify steady-state heap with a 15-minute `k6` soak (`loadtest/k6/checkout-mix.js`) + `jcmd GC.heap_info`.
