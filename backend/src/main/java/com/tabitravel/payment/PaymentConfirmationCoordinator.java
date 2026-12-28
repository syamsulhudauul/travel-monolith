package com.tabitravel.payment;

import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingEntity;
import com.tabitravel.booking.BookingMapper;
import com.tabitravel.booking.BookingRepository;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.IdempotencyService;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.time.Stay;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.outbox.OutboxWriter;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.Currency;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class PaymentConfirmationCoordinator {

    private static final String OP_CONFIRM_BOOKING = "CONFIRM_BOOKING";

    private final BookingRepository bookingRepository;
    private final PaymentAttemptRepository paymentAttemptRepository;
    private final InventoryService inventoryService;
    private final IdempotencyService idempotencyService;
    private final OutboxWriter outboxWriter;
    private final BookingMapper bookingMapper;
    private final PaymentGateway paymentGateway;
    private final CircuitBreaker paymentCircuitBreaker;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public PaymentConfirmationCoordinator(
            BookingRepository bookingRepository,
            PaymentAttemptRepository paymentAttemptRepository,
            InventoryService inventoryService,
            IdempotencyService idempotencyService,
            OutboxWriter outboxWriter,
            BookingMapper bookingMapper,
            PaymentGateway paymentGateway,
            CircuitBreakerRegistry circuitBreakerRegistry,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.bookingRepository = bookingRepository;
        this.paymentAttemptRepository = paymentAttemptRepository;
        this.inventoryService = inventoryService;
        this.idempotencyService = idempotencyService;
        this.outboxWriter = outboxWriter;
        this.bookingMapper = bookingMapper;
        this.paymentGateway = paymentGateway;
        this.paymentCircuitBreaker = circuitBreakerRegistry.circuitBreaker("paymentGateway");
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    private record PendingAttempt(String attemptId, String providerAttemptId, Money amount) {
    }

    private static final class GatewayTimeoutSignal extends RuntimeException {
        private final PaymentGateway.PaymentChargeResult result;

        private GatewayTimeoutSignal(PaymentGateway.PaymentChargeResult result) {
            super(result.failureReason(), null, false, false);
            this.result = result;
        }
    }

    public BookingService.ResultWithReplay<BookingDto> confirmBooking(
            String bookingId,
            String callerId,
            String idempotencyKey,
            ConfirmBookingRequest request,
            String correlationId
    ) {
        String requestHash = idempotencyService.hashPayload(Map.of(
                "bookingId", bookingId,
                "expectedVersion", request.expectedVersion(),
                "paymentMethodToken", request.paymentMethodToken(),
                "simulatePaymentOutcome", request.simulatePaymentOutcome() != null
                        ? request.simulatePaymentOutcome().name() : "SUCCESS"
        ));

        Optional<IdempotencyService.IdempotencyReplay> replay =
                idempotencyService.findReplay(callerId, OP_CONFIRM_BOOKING, idempotencyKey, requestHash);
        if (replay.isPresent()) {
            BookingDto cached = idempotencyService.deserialize(replay.get().body(), BookingDto.class);
            return new BookingService.ResultWithReplay<>(cached, true);
        }

        // TX 1: Validate ownership, state & optimistic version, transition HOLD -> PAYMENT_PENDING, persist attempt
        PendingAttempt pending = transactionTemplate.execute(status -> {
            BookingEntity booking = bookingRepository.findById(bookingId)
                    .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Booking not found: " + bookingId));

            if (booking.getOwnerUserId() == null || !booking.getOwnerUserId().equals(callerId)) {
                throw new DomainException(ErrorCode.FORBIDDEN, "Booking does not belong to authenticated user");
            }

            if (booking.getVersion() != request.expectedVersion()) {
                throw new DomainException(
                        ErrorCode.VERSION_CONFLICT,
                        "Booking version mismatch",
                        Map.of("expectedVersion", request.expectedVersion(), "actualVersion", booking.getVersion())
                );
            }

            Instant now = clock.instant();
            String attemptId = "pa-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
            String providerAttemptId = "prov-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);

            booking.markPaymentPending(attemptId, now);
            bookingRepository.save(booking);

            PaymentAttemptEntity attempt = new PaymentAttemptEntity(
                    attemptId,
                    booking.getId(),
                    providerAttemptId,
                    booking.getTotalAmount(),
                    booking.getCurrency(),
                    PaymentStatus.PENDING,
                    now
            );
            paymentAttemptRepository.save(attempt);

            Money total = Money.of(booking.getTotalAmount(), Currency.getInstance(booking.getCurrency()));
            return new PendingAttempt(attemptId, providerAttemptId, total);
        });

        // Out-of-TX: External payment gateway call protected by Resilience4j circuit breaker
        PaymentGateway.PaymentChargeResult chargeResult = executeChargeWithCircuitBreaker(
                pending.providerAttemptId(),
                pending.amount(),
                request.paymentMethodToken(),
                request.simulatePaymentOutcome()
        );

        // TX 2: Reconcile gateway outcome atomically
        BookingDto resultDto = transactionTemplate.execute(status -> {
            BookingEntity booking = bookingRepository.findById(bookingId)
                    .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Booking not found: " + bookingId));
            PaymentAttemptEntity attempt = paymentAttemptRepository.findById(pending.attemptId())
                    .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Payment attempt not found"));

            Instant now = clock.instant();
            switch (chargeResult.outcome()) {
                case CAPTURED -> {
                    attempt.markCaptured(null, now);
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

                    BookingDto dto = bookingMapper.toDto(booking);
                    idempotencyService.store(callerId, OP_CONFIRM_BOOKING, idempotencyKey, requestHash, 200, dto);
                    return dto;
                }
                case DECLINED -> {
                    attempt.markDeclined(chargeResult.failureReason(), now);
                    paymentAttemptRepository.save(attempt);

                    if (booking.getHoldExpiresAt() == null || now.isBefore(booking.getHoldExpiresAt())) {
                        booking.returnToHoldAfterDecline(now);
                        bookingRepository.save(booking);
                    }
                    return null;
                }
                case TIMEOUT -> {
                    attempt.markTimeout(chargeResult.failureReason(), now);
                    paymentAttemptRepository.save(attempt);

                    BookingDto dto = bookingMapper.toDto(booking);
                    idempotencyService.store(callerId, OP_CONFIRM_BOOKING, idempotencyKey, requestHash, 200, dto);
                    return dto;
                }
            }
            return null;
        });

        if (chargeResult.outcome() == PaymentGateway.ChargeOutcome.DECLINED) {
            throw new DomainException(
                    ErrorCode.PAYMENT_DECLINED,
                    chargeResult.failureReason() != null ? chargeResult.failureReason() : "Payment was declined"
            );
        }

        return new BookingService.ResultWithReplay<>(resultDto, false);
    }

    private PaymentGateway.PaymentChargeResult executeChargeWithCircuitBreaker(
            String providerAttemptId,
            Money amount,
            String paymentMethodToken,
            SimulatePaymentOutcome simulateOutcome
    ) {
        try {
            return paymentCircuitBreaker.executeSupplier(() -> {
                PaymentGateway.PaymentChargeResult result = paymentGateway.charge(
                        providerAttemptId, amount, paymentMethodToken, simulateOutcome);
                // DECLINED is a business outcome (not a circuit failure); TIMEOUT counts as a gateway failure.
                if (result.outcome() == PaymentGateway.ChargeOutcome.TIMEOUT) {
                    throw new GatewayTimeoutSignal(result);
                }
                return result;
            });
        } catch (GatewayTimeoutSignal signal) {
            return signal.result;
        } catch (CallNotPermittedException ex) {
            return new PaymentGateway.PaymentChargeResult(
                    PaymentGateway.ChargeOutcome.TIMEOUT,
                    "Payment gateway circuit breaker open"
            );
        } catch (Exception ex) {
            return new PaymentGateway.PaymentChargeResult(
                    PaymentGateway.ChargeOutcome.TIMEOUT,
                    ex.getMessage() != null ? ex.getMessage() : "Payment gateway error"
            );
        }
    }
}
