package com.tabitravel.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.SearchCache;
import com.tabitravel.common.port.fallback.InMemorySearchCache;
import com.tabitravel.common.port.fallback.RedisSearchCache;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Clock;

@Configuration
public class CacheConfig {

    @Bean
    @ConditionalOnProperty(name = "tabitravel.cache.mode", havingValue = "redis")
    public SearchCache redisSearchCache(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            CacheMetricsPort metrics
    ) {
        return new RedisSearchCache(redisTemplate, objectMapper, metrics);
    }

    @Bean
    @ConditionalOnMissingBean(SearchCache.class)
    public SearchCache inMemorySearchCache(Clock clock, CacheMetricsPort metrics) {
        return new InMemorySearchCache(clock, metrics);
    }
}
