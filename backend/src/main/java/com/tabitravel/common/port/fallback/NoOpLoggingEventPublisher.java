package com.tabitravel.common.port.fallback;

import com.tabitravel.common.port.EventPublisherPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class NoOpLoggingEventPublisher implements EventPublisherPort {

    private static final Logger log = LoggerFactory.getLogger(NoOpLoggingEventPublisher.class);

    @Override
    public void publish(String topic, String partitionKey, String payload) {
        log.info("[NoOpEventPublisher] topic={} key={} payloadSize={}", topic, partitionKey,
                payload != null ? payload.length() : 0);
    }
}
