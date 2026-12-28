package com.tabitravel.booking;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.payment.ConfirmBookingRequest;
import com.tabitravel.payment.PaymentConfirmationCoordinator;
import com.tabitravel.payment.SimulatePaymentOutcome;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class IdempotencyTest {

    @TestConfiguration
    static class StubPortsConfig {
        @Bean
        @Primary
        CatalogQueryPort idempotencyCatalogPort() {
            return new CatalogQueryPort() {
                @Override
                public Optional<CatalogHotelSummary> findHotelById(String hotelId) {
                    return Optional.of(new CatalogHotelSummary(
                            hotelId, "shinjuku", "Shinjuku Hotel", "Tokyo", "Tokyo",
                            "Asia/Tokyo", 5, new BigDecimal("4.8"), 10, "", List.of(), List.of()
                    ));
                }

                @Override
                public List<CatalogHotelSummary> findAllActiveHotels() {
                    return List.of();
                }

                @Override
                public Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId) {
                    return Optional.of(new CatalogRoomSummary(
                            roomTypeId, "htl-tokyo-shinjuku", "LAB", "Lab Suite",
                            "desc", 2, "Queen", 28, 3, true
                    ));
                }

                @Override
                public Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId) {
                    return Optional.of(new CatalogRatePlanSummary(
                            ratePlanId, "rt-lab-last-room", "Flex", "ROOM_ONLY",
                            "FREE_UNTIL_CUTOFF", 1, 18, 0, BigDecimal.ONE, new BigDecimal("0.1000")
                    ));
                }
            };
        }

        @Bean
        @Primary
        PricingQuotePort idempotencyPricingPort() {
            return (PricingQuoteRequest req) -> new PricingQuoteResult(
                    UUID.randomUUID().toString(),
                    new MoneyDto("32000.00", req.currency()),
                    new MoneyDto("3200.00", req.currency()),
                    new MoneyDto("0.00", req.currency()),
                    new MoneyDto("35200.00", req.currency()),
                    BigDecimal.ONE,
                    Instant.now(),
                    null,
                    Instant.now().plusSeconds(86400)
            );
        }
    }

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
