package com.tabitravel.payment;

import com.tabitravel.booking.BookingEntity;
import com.tabitravel.booking.BookingMapper;
import com.tabitravel.booking.BookingRepository;
import com.tabitravel.booking.BookingStatus;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.time.Stay;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.outbox.OutboxWriter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;

@Service
public class PaymentWebhookService {

    private final PaymentAttemptRepository paymentAttemptRepository;
    private final WebhookEventRepository webhookEventRepository;
    private final BookingRepository bookingRepository;
    private final InventoryService inventoryService;
    private final OutboxWriter outboxWriter;
    private final BookingMapper bookingMapper;
    private final PaymentGateway paymentGateway;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public PaymentWebhookService(
            PaymentAttemptRepository paymentAttemptRepository,
            WebhookEventRepository webhookEventRepository,
            BookingRepository bookingRepository,
            InventoryService inventoryService,
            OutboxWriter outboxWriter,
            BookingMapper bookingMapper,
            PaymentGateway paymentGateway,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.paymentAttemptRepository = paymentAttemptRepository;
        this.webhookEventRepository = webhookEventRepository;
        this.bookingRepository = bookingRepository;
        this.inventoryService = inventoryService;
        this.outboxWriter = outboxWriter;
        this.bookingMapper = bookingMapper;
        this.paymentGateway = paymentGateway;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    private record ReconciliationPlan(
            boolean alreadyProcessed,
            boolean needsVoidOrRefund,
            String attemptId,
            String bookingId,
            String providerAttemptId,
            BigDecimal amount,
            String currency
    ) {
    }

    public void handleWebhook(PaymentWebhookRequest request, String correlationId) {
        ReconciliationPlan plan;
        try {
            plan = transactionTemplate.execute(status -> {
                if (webhookEventRepository.existsById(request.providerEventId())
                        || paymentAttemptRepository.existsByProviderEventId(request.providerEventId())) {
                    return new ReconciliationPlan(true, false, null, null, null, null, null);
                }

                Instant now = clock.instant();
                webhookEventRepository.saveAndFlush(new WebhookEventEntity(
                        request.providerEventId(),
                        request.providerAttemptId(),
                        request.status().name(),
                        now
                ));

                PaymentAttemptEntity attempt = paymentAttemptRepository.findByProviderAttemptId(request.providerAttemptId())
                        .orElseThrow(() -> new DomainException(
                                ErrorCode.NOT_FOUND,
                                "Payment attempt not found for providerAttemptId: " + request.providerAttemptId()
                        ));
                BookingEntity booking = bookingRepository.findById(attempt.getBookingId())
                        .orElseThrow(() -> new DomainException(
                                ErrorCode.NOT_FOUND,
                                "Booking not found: " + attempt.getBookingId()
                        ));

                switch (request.status()) {
                case CAPTURED -> {
                    if (booking.getStatus() == BookingStatus.PAYMENT_PENDING) {
                        attempt.markCaptured(request.providerEventId(), now);
                        paymentAttemptRepository.save(attempt);

                        booking.confirm(now);
                        bookingRepository.save(booking);

                        inventoryService.finalizeConfirmedHold(
                                booking.getRoomTypeId(),
                                new Stay(booking.getCheckIn(), booking.getCheckOut()),
                                booking.getRoomsCount()
                        );

                        outboxWriter.writeBookingEvent(
                                "BOOKING_CONFIRMED",
                                bookingMapper.toOutboxData(booking, null),
                                correlationId
                        );
                        return new ReconciliationPlan(false, false, attempt.getId(), booking.getId(),
                                attempt.getProviderAttemptId(), attempt.getAmount(), attempt.getCurrency());
                    } else if (booking.getStatus() == BookingStatus.EXPIRED
                            || booking.getStatus() == BookingStatus.CANCELLED) {
                        return new ReconciliationPlan(false, true, attempt.getId(), booking.getId(),
                                attempt.getProviderAttemptId(), attempt.getAmount(), attempt.getCurrency());
                    } else {
                        attempt.recordWebhookEvent(request.providerEventId(), now);
                        paymentAttemptRepository.save(attempt);
                        return new ReconciliationPlan(false, false, attempt.getId(), booking.getId(),
                                attempt.getProviderAttemptId(), attempt.getAmount(), attempt.getCurrency());
                    }
                }
                case FAILED -> {
                    attempt.markDeclined("Webhook reported payment failure", now);
                    attempt.recordWebhookEvent(request.providerEventId(), now);
                    paymentAttemptRepository.save(attempt);

                    if (booking.getStatus() == BookingStatus.PAYMENT_PENDING
                            && (booking.getHoldExpiresAt() == null || now.isBefore(booking.getHoldExpiresAt()))) {
                        booking.returnToHoldAfterDecline(now);
                        bookingRepository.save(booking);
                    }
                }
                case VOIDED -> {
                    attempt.markRefunded(request.providerEventId(), "Webhook reported voided", now);
                    paymentAttemptRepository.save(attempt);
                }
            }
            return new ReconciliationPlan(false, false, attempt.getId(), booking.getId(),
                    attempt.getProviderAttemptId(), attempt.getAmount(), attempt.getCurrency());
        });
        } catch (DataIntegrityViolationException ex) {
            // Concurrent duplicate providerEventId hit PRIMARY KEY constraint -> idempotent 200 OK
            return;
        }

        if (plan != null && !plan.alreadyProcessed() && plan.needsVoidOrRefund()) {
            // External gateway refund call strictly outside DB transaction
            paymentGateway.voidOrRefund(plan.providerAttemptId(), plan.amount(), plan.currency());

            transactionTemplate.executeWithoutResult(status -> {
                PaymentAttemptEntity attempt = paymentAttemptRepository.findById(plan.attemptId())
                        .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Payment attempt not found"));
                BookingEntity booking = bookingRepository.findById(plan.bookingId())
                        .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Booking not found"));

                if (paymentAttemptRepository.existsByProviderEventId(request.providerEventId())) {
                    return;
                }
                Instant now = clock.instant();
                attempt.markRefunded(
                        request.providerEventId(),
                        "Auto-refunded late capture after booking " + booking.getStatus(),
                        now
                );
                paymentAttemptRepository.save(attempt);

                String refundAmount = attempt.getAmount().setScale(2, RoundingMode.HALF_UP).toPlainString();
                outboxWriter.writeBookingEvent(
                        "PAYMENT_RECONCILIATION_REFUNDED",
                        bookingMapper.toOutboxData(booking, refundAmount),
                        correlationId != null ? correlationId : "corr-webhook-reconcile"
                );
            });
        }
    }
}
