package com.tabitravel.common.port.fallback;

import com.tabitravel.common.port.CacheMetricsPort;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

import java.util.concurrent.atomic.AtomicLong;

public class DefaultCacheMetricsPort implements CacheMetricsPort {

    private final AtomicLong hits = new AtomicLong();
    private final AtomicLong misses = new AtomicLong();
    private final Counter hitCounter;
    private final Counter missCounter;

    public DefaultCacheMetricsPort(MeterRegistry meterRegistry) {
        this.hitCounter = Counter.builder("tabitravel.cache.hits")
                .description("Total search cache hits")
                .register(meterRegistry);
        this.missCounter = Counter.builder("tabitravel.cache.misses")
                .description("Total search cache misses")
                .register(meterRegistry);
    }

    @Override
    public void recordHit() {
        hits.incrementAndGet();
        hitCounter.increment();
    }

    @Override
    public void recordMiss() {
        misses.incrementAndGet();
        missCounter.increment();
    }

    @Override
    public long getHits() {
        return hits.get();
    }

    @Override
    public long getMisses() {
        return misses.get();
    }
}
