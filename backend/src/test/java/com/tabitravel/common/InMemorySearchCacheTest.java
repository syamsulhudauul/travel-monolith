package com.tabitravel.common;

import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.SearchCache;
import com.tabitravel.common.port.fallback.InMemorySearchCache;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

class InMemorySearchCacheTest {

    @Test
    void coalescesTenConcurrentMissesIntoSingleLoaderExecution() throws Exception {
        AtomicLong hits = new AtomicLong();
        AtomicLong misses = new AtomicLong();
        CacheMetricsPort metrics = new CacheMetricsPort() {
            @Override public void recordHit() { hits.incrementAndGet(); }
            @Override public void recordMiss() { misses.incrementAndGet(); }
            @Override public long getHits() { return hits.get(); }
            @Override public long getMisses() { return misses.get(); }
        };

        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-28T00:00:00Z"), ZoneOffset.UTC);
        InMemorySearchCache cache = new InMemorySearchCache(fixedClock, metrics);
        AtomicInteger loaderCalls = new AtomicInteger();

        int threads = 10;
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);

        try (ExecutorService pool = Executors.newFixedThreadPool(threads)) {
            List<Callable<SearchCache.CacheResult<String>>> tasks = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                tasks.add(() -> {
                    ready.countDown();
                    start.await();
                    return cache.getOrLoad("search:tokyo:2027-01-10", String.class, Duration.ofSeconds(60), () -> {
                        loaderCalls.incrementAndGet();
                        try {
                            Thread.sleep(50);
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                        }
                        return "tokyo-results";
                    });
                });
            }

            List<Future<SearchCache.CacheResult<String>>> futures = new ArrayList<>();
            for (Callable<SearchCache.CacheResult<String>> task : tasks) {
                futures.add(pool.submit(task));
            }
            ready.await();
            start.countDown();

            for (Future<SearchCache.CacheResult<String>> f : futures) {
                assertThat(f.get().value()).isEqualTo("tokyo-results");
            }
        }

        assertThat(loaderCalls.get()).isEqualTo(1);
        assertThat(misses.get()).isEqualTo(1);
        assertThat(hits.get()).isEqualTo(9);
    }
}
