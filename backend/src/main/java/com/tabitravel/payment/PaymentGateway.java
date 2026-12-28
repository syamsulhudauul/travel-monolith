package com.tabitravel.payment;

import com.tabitravel.common.money.Money;

import java.math.BigDecimal;

public interface PaymentGateway {

    enum ChargeOutcome {
        CAPTURED,
        DECLINED,
        TIMEOUT
    }

    record PaymentChargeResult(ChargeOutcome outcome, String failureReason) {
    }

    PaymentChargeResult charge(
            String providerAttemptId,
            Money amount,
            String paymentMethodToken,
            SimulatePaymentOutcome simulateOutcome
    );

    void voidOrRefund(String providerAttemptId, BigDecimal amount, String currency);
}
