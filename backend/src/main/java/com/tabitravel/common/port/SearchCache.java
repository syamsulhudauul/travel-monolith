package com.tabitravel.common.port;

import java.time.Duration;
import java.util.function.Supplier;

public interface SearchCache {

    <T> CacheResult<T> getOrLoad(String key, Class<T> type, Duration ttl, Supplier<T> loader);

    void invalidatePrefix(String prefix);

    enum CacheStatus {
        HIT, MISS, BYPASS
    }

    record CacheResult<T>(T value, CacheStatus status) {
    }
}
