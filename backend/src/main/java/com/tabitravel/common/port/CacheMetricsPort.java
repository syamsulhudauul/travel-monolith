package com.tabitravel.common.port;

public interface CacheMetricsPort {

    void recordHit();

    void recordMiss();

    long getHits();

    long getMisses();
}
