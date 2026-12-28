package com.tabitravel.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payment_attempts")
public class PaymentAttemptEntity {

    @Id
    @Column(name = "id", length = 64, nullable = false)
    private String id;

    @Column(name = "booking_id", length = 64, nullable = false)
    private String bookingId;

    @Column(name = "provider_attempt_id", length = 128, nullable = false, unique = true)
    private String providerAttemptId;

    @Column(name = "provider_event_id", length = 128)
    private String providerEventId;

    @Column(name = "amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(name = "currency", length = 3, nullable = false)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private PaymentStatus status;

    @Column(name = "failure_reason", length = 255)
    private String failureReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PaymentAttemptEntity() {
    }

    public PaymentAttemptEntity(
            String id,
            String bookingId,
            String providerAttemptId,
            BigDecimal amount,
            String currency,
            PaymentStatus status,
            Instant now
    ) {
        this.id = id;
        this.bookingId = bookingId;
        this.providerAttemptId = providerAttemptId;
        this.amount = amount;
        this.currency = currency;
        this.status = status;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void markCaptured(String providerEventId, Instant now) {
        this.status = PaymentStatus.CAPTURED;
        if (providerEventId != null) {
            this.providerEventId = providerEventId;
        }
        this.failureReason = null;
        this.updatedAt = now;
    }

    public void markDeclined(String reason, Instant now) {
        this.status = PaymentStatus.DECLINED;
        this.failureReason = reason;
        this.updatedAt = now;
    }

    public void markTimeout(String reason, Instant now) {
        this.status = PaymentStatus.TIMEOUT;
        this.failureReason = reason;
        this.updatedAt = now;
    }

    public void markRefundPending(String reason, Instant now) {
        this.status = PaymentStatus.REFUND_PENDING;
        this.failureReason = reason;
        this.updatedAt = now;
    }

    public void markRefunded(String providerEventId, String reason, Instant now) {
        this.status = PaymentStatus.REFUNDED;
        if (providerEventId != null) {
            this.providerEventId = providerEventId;
        }
        this.failureReason = reason;
        this.updatedAt = now;
    }

    public void recordWebhookEvent(String providerEventId, Instant now) {
        this.providerEventId = providerEventId;
        this.updatedAt = now;
    }

    public String getId() {
        return id;
    }

    public String getBookingId() {
        return bookingId;
    }

    public String getProviderAttemptId() {
        return providerAttemptId;
    }

    public String getProviderEventId() {
        return providerEventId;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrency() {
        return currency;
    }

    public PaymentStatus getStatus() {
        return status;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
