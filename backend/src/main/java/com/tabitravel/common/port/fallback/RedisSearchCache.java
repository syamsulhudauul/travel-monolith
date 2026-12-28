package com.tabitravel.common.port.fallback;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.SearchCache;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;

/**
 * Redis-backed SearchCache with local singleflight miss coalescing, +/-15% TTL jitter,
 * cursor-based SCAN invalidation, and Resilience4j circuit breaker protection.
 */
public class RedisSearchCache implements SearchCache {

    private static final Logger log = LoggerFactory.getLogger(RedisSearchCache.class);
    private static final int SCAN_BATCH_SIZE = 100;

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final CacheMetricsPort metrics;
    private final CircuitBreaker redisCircuitBreaker;
    private final ConcurrentHashMap<String, CompletableFuture<?>> inFlight = new ConcurrentHashMap<>();

    public RedisSearchCache(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            CacheMetricsPort metrics,
            CircuitBreakerRegistry circuitBreakerRegistry
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.metrics = metrics;
        this.redisCircuitBreaker = circuitBreakerRegistry.circuitBreaker("redisCache");
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> CacheResult<T> getOrLoad(String key, Class<T> type, Duration ttl, Supplier<T> loader) {
        try {
            String cached = redisCircuitBreaker.executeSupplier(() -> redisTemplate.opsForValue().get(key));
            if (cached != null) {
                metrics.recordHit();
                return new CacheResult<>(objectMapper.readValue(cached, type), CacheStatus.HIT);
            }
        } catch (Exception ex) {
            log.warn("Redis read failed for key={}, bypassing cache: {}", key, ex.getMessage());
            metrics.recordMiss();
            return new CacheResult<>(loader.get(), CacheStatus.BYPASS);
        }

        CompletableFuture<T> newFuture = new CompletableFuture<>();
        CompletableFuture<T> leader = (CompletableFuture<T>) inFlight.putIfAbsent(key, newFuture);
        if (leader != null) {
            metrics.recordHit();
            return new CacheResult<>(await(leader), CacheStatus.HIT);
        }

        metrics.recordMiss();
        try {
            T loaded = loader.get();
            Duration jittered = applyJitter(ttl);
            try {
                String serialized = objectMapper.writeValueAsString(loaded);
                redisCircuitBreaker.executeRunnable(() ->
                        redisTemplate.opsForValue().set(key, serialized, jittered));
            } catch (Exception ex) {
                log.warn("Redis write failed for key={}: {}", key, ex.getMessage());
            }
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
        try {
            redisCircuitBreaker.executeRunnable(() -> {
                ScanOptions options = ScanOptions.scanOptions()
                        .match(prefix + "*")
                        .count(SCAN_BATCH_SIZE)
                        .build();
                List<String> batch = new ArrayList<>(SCAN_BATCH_SIZE);
                try (Cursor<String> cursor = redisTemplate.scan(options)) {
                    while (cursor.hasNext()) {
                        batch.add(cursor.next());
                        if (batch.size() >= SCAN_BATCH_SIZE) {
                            redisTemplate.delete(batch);
                            batch.clear();
                        }
                    }
                    if (!batch.isEmpty()) {
                        redisTemplate.delete(batch);
                    }
                }
            });
        } catch (Exception ex) {
            log.warn("Redis prefix invalidation failed for prefix={}: {}", prefix, ex.getMessage());
        }
    }

    private Duration applyJitter(Duration baseTtl) {
        long millis = Math.max(1L, baseTtl.toMillis());
        double factor = ThreadLocalRandom.current().nextDouble(0.85, 1.15);
        return Duration.ofMillis(Math.max(1L, Math.round(millis * factor)));
    }

    private <T> T await(CompletableFuture<T> future) {
        try {
            return future.get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted waiting for Redis singleflight load", ex);
        } catch (ExecutionException ex) {
            Throwable cause = ex.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new IllegalStateException("Redis singleflight load failed", cause);
        }
    }
}
