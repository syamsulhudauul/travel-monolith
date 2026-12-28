# TabiTravel Load Testing & JVM Profiling

## Prerequisites

- [k6](https://k6.io/docs/get-started/installation/) (`brew install k6` on macOS)
- Running TabiTravel Java backend on `http://localhost:8080` (override with `BASE_URL`)
- JDK `jcmd` on `PATH` for JVM Flight Recorder profiling

## Running k6 Suites

```sh
# 1. Hot-key search cache & tail-latency test (p95 < 250ms, p99 < 600ms, cache hit > 80%)
k6 run loadtest/k6/search-hot-key.js

# 2. Last-room concurrency race test (expects oversold == 0, exact 1 winner)
k6 run loadtest/k6/last-room-race.js

# 3. Realistic production traffic mix (80% search, 12% detail, 5% quote, 3% hold+confirm/cancel)
k6 run loadtest/k6/checkout-mix.js
```

## Interpreting Concurrency via Little's Law

$$\text{in\_flight} = \text{RPS} \times \text{mean\_latency\_seconds}$$

Examples:
- At **200 RPS** with **20 ms** mean latency: `200 * 0.02 = 4` concurrent in-flight requests.
- If a downstream DB pool wait or partner timeout spikes mean latency to **500 ms**: `200 * 0.50 = 100` concurrent in-flight requests — exhausting a 20-connection HikariCP pool and causing queueing collapse.

## JVM Profiling with JFR

```sh
chmod +x loadtest/jfr-profile.sh
./loadtest/jfr-profile.sh
```

Open the generated `.jfr` file in **JDK Mission Control (`jmc`)** to inspect:
1. **Method Profiling**: hot CPU frames (JSON serialization, regex, lock contention).
2. **Thread Contention**: Java Monitor Blocked events (synchronized blocks / pool waits).
3. **GC & Allocation**: TLAB allocation rate and pause distribution.
