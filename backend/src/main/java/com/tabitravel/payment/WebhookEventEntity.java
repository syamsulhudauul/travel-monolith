package com.tabitravel.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

    @Enumerated(EnumType.STRING)
    @Column(name = "processing_status", length = 32, nullable = false)
    private WebhookProcessingStatus processingStatus;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "last_error", columnDefinition = "TEXT")
    private String lastError;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected WebhookEventEntity() {
    }

    public WebhookEventEntity(
            String providerEventId,
            String providerAttemptId,
            String status,
            Instant receivedAt,
            WebhookProcessingStatus processingStatus
    ) {
        this.providerEventId = providerEventId;
        this.providerAttemptId = providerAttemptId;
        this.status = status;
        this.receivedAt = receivedAt;
        this.processingStatus = processingStatus;
        this.retryCount = 0;
        this.updatedAt = receivedAt;
    }

    public void markCompleted(Instant now) {
        this.processingStatus = WebhookProcessingStatus.COMPLETED;
        this.lastError = null;
        this.updatedAt = now;
    }

    public void recordRefundFailure(String error, Instant now) {
        this.processingStatus = WebhookProcessingStatus.REFUND_PENDING;
        this.retryCount += 1;
        this.lastError = error;
        this.updatedAt = now;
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

    public WebhookProcessingStatus getProcessingStatus() {
        return processingStatus;
    }

    public int getRetryCount() {
        return retryCount;
    }

    public String getLastError() {
        return lastError;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
