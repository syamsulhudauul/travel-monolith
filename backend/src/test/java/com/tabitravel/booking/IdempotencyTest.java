package com.tabitravel.booking;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.payment.ConfirmBookingRequest;
import com.tabitravel.payment.PaymentConfirmationCoordinator;
import com.tabitravel.payment.SimulatePaymentOutcome;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class IdempotencyTest {

    @Autowired
    private BookingService bookingService;

    @Autowired
    private PaymentConfirmationCoordinator paymentCoordinator;

    @Autowired
    private InventoryService inventoryService;

    @Test
    void duplicateHoldAndConfirmReplayIdenticalResponseAndChangedPayloadConflicts() {
        LocalDate stayDate = LocalDate.of(2027, 6, 1);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", "rt-lab-last-room", stayDate, 3);

        CreateHoldRequest holdReq = new CreateHoldRequest(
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
                "Taro Yamada",
                "taro@example.com",
                LockStrategy.CONDITIONAL
        );

        String holdKey = "idem-hold-" + UUID.randomUUID();
        var firstHold = bookingService.createHold(holdReq, "caller-1", holdKey);
        assertThat(firstHold.replayed()).isFalse();
        assertThat(firstHold.value().status()).isEqualTo("HOLD");

        var replayedHold = bookingService.createHold(holdReq, "caller-1", holdKey);
        assertThat(replayedHold.replayed()).isTrue();
        assertThat(replayedHold.value().bookingId()).isEqualTo(firstHold.value().bookingId());
        assertThat(replayedHold.value().bookingReference()).isEqualTo(firstHold.value().bookingReference());

        // Inventory should only be decremented once
        assertThat(inventoryService.getAvailableRooms("rt-lab-last-room", stayDate)).isEqualTo(2);

        // Same key with changed payload -> IDEMPOTENCY_CONFLICT
        CreateHoldRequest modifiedHoldReq = new CreateHoldRequest(
                "htl-tokyo-shinjuku",
                "rt-lab-last-room",
                "rp-lab-last-room-flex",
                stayDate,
                stayDate.plusDays(1),
                1,
                2, // changed guests
                "JPY",
                null,
                "35200.00",
                "Taro Yamada",
                "taro@example.com",
                LockStrategy.CONDITIONAL
        );
        assertThatThrownBy(() -> bookingService.createHold(modifiedHoldReq, "caller-1", holdKey))
                .isInstanceOf(DomainException.class)
                .extracting(ex -> ((DomainException) ex).errorCode())
                .isEqualTo(ErrorCode.IDEMPOTENCY_CONFLICT);

        // Confirm idempotency
        String confirmKey = "idem-confirm-" + UUID.randomUUID();
        ConfirmBookingRequest confirmReq = new ConfirmBookingRequest(
                firstHold.value().version(), "tok_visa", SimulatePaymentOutcome.SUCCESS);

        var firstConfirm = paymentCoordinator.confirmBooking(
                firstHold.value().bookingId(), "caller-1", confirmKey, confirmReq, "corr-1");
        assertThat(firstConfirm.replayed()).isFalse();
        assertThat(firstConfirm.value().status()).isEqualTo("CONFIRMED");

        var replayedConfirm = paymentCoordinator.confirmBooking(
                firstHold.value().bookingId(), "caller-1", confirmKey, confirmReq, "corr-1");
        assertThat(replayedConfirm.replayed()).isTrue();
        assertThat(replayedConfirm.value().bookingId()).isEqualTo(firstConfirm.value().bookingId());
        assertThat(replayedConfirm.value().status()).isEqualTo("CONFIRMED");
    }
}
