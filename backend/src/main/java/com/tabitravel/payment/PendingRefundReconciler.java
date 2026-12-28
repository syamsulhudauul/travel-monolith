package com.tabitravel.payment;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class PendingRefundReconciler {

    private static final Logger log = LoggerFactory.getLogger(PendingRefundReconciler.class);

    private final WebhookEventRepository webhookEventRepository;
    private final PaymentWebhookService paymentWebhookService;

    public PendingRefundReconciler(
            WebhookEventRepository webhookEventRepository,
            PaymentWebhookService paymentWebhookService
    ) {
        this.webhookEventRepository = webhookEventRepository;
        this.paymentWebhookService = paymentWebhookService;
    }

    @Scheduled(fixedDelayString = "${tabitravel.payment.refund-reconcile-delay-ms:30000}")
    public int reconcilePendingRefunds() {
        List<WebhookEventEntity> pending = webhookEventRepository
                .findByProcessingStatusOrderByUpdatedAtAsc(WebhookProcessingStatus.REFUND_PENDING);
        int reconciled = 0;
        for (WebhookEventEntity event : pending) {
            try {
                paymentWebhookService.handleWebhook(
                        new PaymentWebhookRequest(
                                event.getProviderAttemptId(),
                                event.getProviderEventId(),
                                PaymentWebhookRequest.WebhookStatus.CAPTURED
                        ),
                        "corr-refund-reconciler"
                );
                reconciled++;
            } catch (Exception ex) {
                log.warn("Pending refund reconciliation failed for providerEventId={}: {}",
                        event.getProviderEventId(), ex.getMessage());
            }
        }
        return reconciled;
    }
}
