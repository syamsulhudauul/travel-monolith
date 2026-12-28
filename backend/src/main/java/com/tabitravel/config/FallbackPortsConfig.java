package com.tabitravel.config;

import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.EventPublisherPort;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.fallback.DefaultCacheMetricsPort;
import com.tabitravel.common.port.fallback.FallbackCatalogQueryPort;
import com.tabitravel.common.port.fallback.FallbackPricingQuotePort;
import com.tabitravel.common.port.fallback.NoOpLoggingEventPublisher;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Provides lightweight fallback beans for cross-module ports when Wave 2 domain
 * modules are not yet present. Wave 2 @Service/@Component implementations
 * marked @Primary (or registered before this configuration) override these cleanly.
 */
@Configuration
public class FallbackPortsConfig {

    @Bean
    @ConditionalOnMissingBean(CatalogQueryPort.class)
    public CatalogQueryPort fallbackCatalogQueryPort() {
        return new FallbackCatalogQueryPort();
    }

    @Bean
    @ConditionalOnMissingBean(PricingQuotePort.class)
    public PricingQuotePort fallbackPricingQuotePort() {
        return new FallbackPricingQuotePort();
    }

    @Bean
    @ConditionalOnMissingBean(CacheMetricsPort.class)
    public CacheMetricsPort defaultCacheMetricsPort(MeterRegistry meterRegistry) {
        return new DefaultCacheMetricsPort(meterRegistry);
    }

    @Bean
    @ConditionalOnMissingBean(EventPublisherPort.class)
    public EventPublisherPort noOpLoggingEventPublisher() {
        return new NoOpLoggingEventPublisher();
    }
}
