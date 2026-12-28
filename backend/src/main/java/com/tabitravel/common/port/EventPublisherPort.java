package com.tabitravel.common.port;

public interface EventPublisherPort {

    void publish(String topic, String partitionKey, String payload);
}
