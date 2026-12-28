package com.tabitravel.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record PaymentWebhookRequest(
        @NotBlank String providerAttemptId,
        @NotBlank String providerEventId,
        @NotNull WebhookStatus status
) {
    public enum WebhookStatus {
        CAPTURED,
        FAILED,
        VOIDED
    }
}
