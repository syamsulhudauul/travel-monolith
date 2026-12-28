package com.tabitravel.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ConfirmBookingRequest(
        @NotNull Long expectedVersion,
        @NotBlank String paymentMethodToken,
        SimulatePaymentOutcome simulatePaymentOutcome
) {
}
