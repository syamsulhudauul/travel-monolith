package com.tabitravel.payment;

import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.CreateHoldRequest;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class Resilience4jPaymentCircuitBreakerTest {

    @Autowired
    private BookingService bookingService;

    @Autowired
    private PaymentConfirmationCoordinator paymentCoordinator;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private CircuitBreakerRegistry circuitBreakerRegistry;

    @Test
    void paymentCircuitBreakerOpensAfterFailuresAndTransitionsBookingCleanlyToPaymentPending() {
        CircuitBreaker cb = circuitBreakerRegistry.circuitBreaker("paymentGateway");
        cb.reset();

        LocalDate stayDate = LocalDate.of(2027, 11, 1);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", "rt-lab-last-room", stayDate, 10);

        // Trigger 5 TIMEOUT outcomes (minimumNumberOfCalls=5, failureRateThreshold=50) -> circuit opens
        for (int i = 0; i < 5; i++) {
            BookingDto hold = createHold(stayDate);
            BookingDto result = paymentCoordinator.confirmBooking(
                    hold.bookingId(),
                    "cb-test-user",
                    "cb-confirm-" + i + "-" + UUID.randomUUID(),
                    new ConfirmBookingRequest(hold.version(), "tok_timeout", SimulatePaymentOutcome.TIMEOUT),
                    "corr-cb-" + i
            ).value();
            assertThat(result.status()).isEqualTo("PAYMENT_PENDING");
        }

        assertThat(cb.getState()).isEqualTo(CircuitBreaker.State.OPEN);

        // Subsequent confirm even with SUCCESS outcome is short-circuited cleanly to PAYMENT_PENDING
        BookingDto openHold = createHold(stayDate);
        BookingDto openResult = paymentCoordinator.confirmBooking(
                openHold.bookingId(),
                "cb-test-user",
                "cb-open-" + UUID.randomUUID(),
                new ConfirmBookingRequest(openHold.version(), "tok_visa", SimulatePaymentOutcome.SUCCESS),
                "corr-cb-open"
        ).value();
        assertThat(openResult.status()).isEqualTo("PAYMENT_PENDING");

        cb.reset();
    }

    private BookingDto createHold(LocalDate stayDate) {
        return bookingService.createHold(
                new CreateHoldRequest(
                        "htl-tokyo-shinjuku",
                        "rt-lab-last-room",
                        "rp-lab-last-room-flex",
                        stayDate,
                        stayDate.plusDays(1),
                        1,
                        1,
                        "JPY",
                        null,
                        "35200.00",
                        "CB Guest",
                        "cb@example.com",
                        LockStrategy.CONDITIONAL
                ),
                "cb-test-user",
                "cb-hold-" + UUID.randomUUID()
        ).value();
    }
}
