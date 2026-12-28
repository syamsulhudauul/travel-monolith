package com.tabitravel.payment;

import com.tabitravel.common.money.Money;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

@Component
public class SimulatedPaymentGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(SimulatedPaymentGateway.class);

    public record VoidOrRefundRecord(String providerAttemptId, BigDecimal amount, String currency) {
    }

    private final List<VoidOrRefundRecord> voidOrRefundHistory = new CopyOnWriteArrayList<>();

    @Override
    public PaymentChargeResult charge(
            String providerAttemptId,
            Money amount,
            String paymentMethodToken,
            SimulatePaymentOutcome simulateOutcome
    ) {
        SimulatePaymentOutcome effective = simulateOutcome != null ? simulateOutcome : SimulatePaymentOutcome.SUCCESS;
        return switch (effective) {
            case SUCCESS -> new PaymentChargeResult(ChargeOutcome.CAPTURED, null);
            case DECLINED -> new PaymentChargeResult(ChargeOutcome.DECLINED, "Simulated card declined");
            case TIMEOUT -> new PaymentChargeResult(ChargeOutcome.TIMEOUT, "Simulated payment gateway timeout");
        };
    }

    @Override
    public void voidOrRefund(String providerAttemptId, BigDecimal amount, String currency) {
        log.info("Voiding/refunding payment attempt {} amount={} {}", providerAttemptId, amount, currency);
        voidOrRefundHistory.add(new VoidOrRefundRecord(providerAttemptId, amount, currency));
    }

    public List<VoidOrRefundRecord> getVoidOrRefundHistory() {
        return List.copyOf(voidOrRefundHistory);
    }

    public void clearHistory() {
        voidOrRefundHistory.clear();
    }
}
