package com.tabitravel.booking.domain;

public final class CancellationPolicyFactory {

    private CancellationPolicyFactory() {
    }

    public static CancellationPolicy forType(String cancellationType) {
        if (cancellationType == null) {
            return new NonRefundablePolicy();
        }
        return switch (cancellationType) {
            case "FREE_UNTIL_CUTOFF" -> new FreeUntilCutoffPolicy();
            case "PARTIAL_REFUND" -> new PartialRefundPolicy();
            case "NON_REFUNDABLE" -> new NonRefundablePolicy();
            default -> throw new IllegalArgumentException("Unsupported cancellation type: " + cancellationType);
        };
    }
}
