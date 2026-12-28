package com.tabitravel.config;

import com.tabitravel.outbox.OutboxEventRepository;
import com.tabitravel.outbox.OutboxStatus;
import io.micrometer.core.aop.TimedAspect;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ObservabilityConfig {

    @Bean
    public TimedAspect timedAspect(MeterRegistry registry) {
        return new TimedAspect(registry);
    }

    @Bean
    public MeterBinder outboxFailedGauge(OutboxEventRepository outboxEventRepository) {
        return registry -> Gauge.builder(
                        "tabitravel_outbox_failed_count",
                        outboxEventRepository,
                        repo -> repo.countByStatus(OutboxStatus.FAILED)
                )
                .description("Number of outbox events in FAILED state")
                .register(registry);
    }
}
