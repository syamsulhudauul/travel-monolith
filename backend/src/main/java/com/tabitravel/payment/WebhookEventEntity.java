package com.tabitravel.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "webhook_events")
public class WebhookEventEntity {

    @Id
    @Column(name = "provider_event_id", length = 128, nullable = false)
    private String providerEventId;

    @Column(name = "provider_attempt_id", length = 128, nullable = false)
    private String providerAttemptId;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;

    protected WebhookEventEntity() {
    }

    public WebhookEventEntity(
            String providerEventId,
            String providerAttemptId,
            String status,
            Instant receivedAt
    ) {
        this.providerEventId = providerEventId;
        this.providerAttemptId = providerAttemptId;
        this.status = status;
        this.receivedAt = receivedAt;
    }

    public String getProviderEventId() {
        return providerEventId;
    }

    public String getProviderAttemptId() {
        return providerAttemptId;
    }

    public String getStatus() {
        return status;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }
}
