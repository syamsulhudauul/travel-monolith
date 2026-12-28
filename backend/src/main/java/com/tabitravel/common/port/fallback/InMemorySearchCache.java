package com.tabitravel.common.port.fallback;

import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.SearchCache;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;

/**
 * In-memory SearchCache with +/-15% TTL jitter and singleflight miss coalescing.
 */
public class InMemorySearchCache implements SearchCache {

    private record CacheEntry(Object value, Instant expiresAt) {
        boolean isExpired(Instant now) {
            return !now.isBefore(expiresAt);
        }
    }

    private final ConcurrentHashMap<String, CacheEntry> store = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CompletableFuture<?>> inFlight = new ConcurrentHashMap<>();
    private final Clock clock;
    private final CacheMetricsPort metrics;

    public InMemorySearchCache(Clock clock, CacheMetricsPort metrics) {
        this.clock = Objects.requireNonNull(clock, "clock must not be null");
        this.metrics = Objects.requireNonNull(metrics, "metrics must not be null");
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> CacheResult<T> getOrLoad(String key, Class<T> type, Duration ttl, Supplier<T> loader) {
        Instant now = clock.instant();
        CacheEntry existing = store.get(key);
        if (existing != null && !existing.isExpired(now) && type.isInstance(existing.value())) {
            metrics.recordHit();
            return new CacheResult<>(type.cast(existing.value()), CacheStatus.HIT);
        }

        CompletableFuture<T> newFuture = new CompletableFuture<>();
        CompletableFuture<T> leader = (CompletableFuture<T>) inFlight.putIfAbsent(key, newFuture);
        if (leader != null) {
            metrics.recordHit();
            return new CacheResult<>(await(leader), CacheStatus.HIT);
        }

        metrics.recordMiss();
        try {
            // Re-check store in case another thread populated it just before we became leader
            CacheEntry rechecked = store.get(key);
            if (rechecked != null && !rechecked.isExpired(clock.instant()) && type.isInstance(rechecked.value())) {
                T val = type.cast(rechecked.value());
                newFuture.complete(val);
                return new CacheResult<>(val, CacheStatus.HIT);
            }

            T loaded = loader.get();
            Duration jitteredTtl = applyJitter(ttl);
            store.put(key, new CacheEntry(loaded, clock.instant().plus(jitteredTtl)));
            newFuture.complete(loaded);
            return new CacheResult<>(loaded, CacheStatus.MISS);
        } catch (RuntimeException | Error ex) {
            newFuture.completeExceptionally(ex);
            throw ex;
        } finally {
            inFlight.remove(key, newFuture);
        }
    }

    @Override
    public void invalidatePrefix(String prefix) {
        store.keySet().removeIf(k -> k.startsWith(prefix));
    }

    private Duration applyJitter(Duration baseTtl) {
        long millis = Math.max(1L, baseTtl.toMillis());
        double factor = ThreadLocalRandom.current().nextDouble(0.85, 1.15);
        long jitteredMillis = Math.max(1L, Math.round(millis * factor));
        return Duration.ofMillis(jitteredMillis);
    }

    private <T> T await(CompletableFuture<T> future) {
        try {
            return future.get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted waiting for singleflight cache load", ex);
        } catch (ExecutionException ex) {
            Throwable cause = ex.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new IllegalStateException("Singleflight cache load failed", cause);
        }
    }
}
