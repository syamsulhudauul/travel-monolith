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
import com.tabitravel.inventory.RoomInventoryRepository;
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
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=25")
@ActiveProfiles("test")
class LastRoomConcurrencyTest {

    @TestConfiguration
    static class StubPortsConfig {
        @Bean
        @Primary
        CatalogQueryPort testCatalogQueryPort() {
            return new CatalogQueryPort() {
                @Override
                public Optional<CatalogHotelSummary> findHotelById(String hotelId) {
                    return Optional.of(new CatalogHotelSummary(
                            hotelId, "shinjuku-grand", "Shinjuku Grand Horizon",
                            "Tokyo", "Tokyo", "Asia/Tokyo", 5, new BigDecimal("4.8"),
                            120, "", List.of(), List.of()
                    ));
                }

                @Override
                public List<CatalogHotelSummary> findAllActiveHotels() {
                    return List.of();
                }

                @Override
                public Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId) {
                    return Optional.of(new CatalogRoomSummary(
                            roomTypeId, "htl-tokyo-shinjuku", "LAB-LAST-ROOM",
                            "Concurrency Lab Last-Room Suite", "Lab room",
                            2, "1 Queen Bed", 28, 1, true
                    ));
                }

                @Override
                public Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId) {
                    return Optional.of(new CatalogRatePlanSummary(
                            ratePlanId, "rt-lab-last-room", "Lab Flexible Rate",
                            "ROOM_ONLY", "FREE_UNTIL_CUTOFF", 1, 18, 0,
                            BigDecimal.ONE, new BigDecimal("0.1000")
                    ));
                }
            };
        }

        @Bean
        @Primary
        PricingQuotePort testPricingQuotePort() {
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
    private InventoryService inventoryService;

    @Autowired
    private RoomInventoryRepository inventoryRepository;

    @Test
    void singleNightLastRoomRaceConditionalLockAllowsExactlyOneWinner() throws InterruptedException {
        runLastRoomRace(LockStrategy.CONDITIONAL, LocalDate.of(2027, 3, 10));
    }

    @Test
    void singleNightLastRoomRacePessimisticLockAllowsExactlyOneWinner() throws InterruptedException {
        runLastRoomRace(LockStrategy.PESSIMISTIC, LocalDate.of(2027, 3, 15));
    }

    @Test
    void multiNightStayRollsBackEarlierNightsWhenMiddleNightIsSoldOutConditional() {
        verifyMiddleNightRollback(LockStrategy.CONDITIONAL, LocalDate.of(2027, 4, 1));
    }

    @Test
    void multiNightStayRollsBackEarlierNightsWhenMiddleNightIsSoldOutPessimistic() {
        verifyMiddleNightRollback(LockStrategy.PESSIMISTIC, LocalDate.of(2027, 4, 10));
    }

    private void runLastRoomRace(LockStrategy strategy, LocalDate stayDate) throws InterruptedException {
        String roomTypeId = "rt-lab-last-room";
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", roomTypeId, stayDate, 1);

        int threads = 20;
        CountDownLatch startGate = new CountDownLatch(1);
        CountDownLatch doneGate = new CountDownLatch(threads);
        AtomicInteger succeeded = new AtomicInteger();
        AtomicInteger soldOut = new AtomicInteger();
        AtomicInteger otherErrors = new AtomicInteger();

        try (ExecutorService executor = Executors.newFixedThreadPool(threads)) {
            for (int i = 0; i < threads; i++) {
                final int idx = i;
                executor.submit(() -> {
                    try {
                        startGate.await();
                        bookingService.createHold(
                                new CreateHoldRequest(
                                        "htl-tokyo-shinjuku",
                                        roomTypeId,
                                        "rp-lab-last-room-flex",
                                        stayDate,
                                        stayDate.plusDays(1),
                                        1,
                                        1,
                                        "JPY",
                                        null,
                                        "35200.00",
                                        "Guest " + idx,
                                        "guest" + idx + "@example.com",
                                        strategy
                                ),
                                "race-test",
                                "key-" + strategy + "-" + stayDate + "-" + idx
                        );
                        succeeded.incrementAndGet();
                    } catch (DomainException ex) {
                        if (ex.errorCode() == ErrorCode.SOLD_OUT) {
                            soldOut.incrementAndGet();
                        } else {
                            otherErrors.incrementAndGet();
                        }
                    } catch (Exception ex) {
                        otherErrors.incrementAndGet();
                    } finally {
                        doneGate.countDown();
                    }
                });
            }
            startGate.countDown();
            assertThat(doneGate.await(30, TimeUnit.SECONDS)).isTrue();
        }

        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(soldOut.get()).isEqualTo(19);
        assertThat(otherErrors.get()).isZero();

        var after = inventoryRepository.findByRoomTypeIdAndStayDate(roomTypeId, stayDate).orElseThrow();
        assertThat(after.getAvailableRooms()).isZero();
        assertThat(after.getHeldRooms()).isEqualTo(1);
    }

    private void verifyMiddleNightRollback(LockStrategy strategy, LocalDate checkIn) {
        String roomTypeId = "rt-lab-last-room";
        LocalDate night1 = checkIn;
        LocalDate night2 = checkIn.plusDays(1);
        LocalDate night3 = checkIn.plusDays(2);

        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", roomTypeId, night1, 2);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", roomTypeId, night2, 0);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", roomTypeId, night3, 2);

        assertThatThrownBy(() -> bookingService.createHold(
                new CreateHoldRequest(
                        "htl-tokyo-shinjuku",
                        roomTypeId,
                        "rp-lab-last-room-flex",
                        night1,
                        night3.plusDays(1),
                        1,
                        1,
                        "JPY",
                        null,
                        "35200.00",
                        "Rollback Guest",
                        "rollback@example.com",
                        strategy
                ),
                "rollback-test",
                "key-rollback-" + strategy + "-" + checkIn
        ))
                .isInstanceOf(DomainException.class)
                .extracting(ex -> ((DomainException) ex).errorCode())
                .isEqualTo(ErrorCode.SOLD_OUT);

        assertThat(inventoryService.getAvailableRooms(roomTypeId, night1)).isEqualTo(2);
        assertThat(inventoryService.getAvailableRooms(roomTypeId, night2)).isZero();
        assertThat(inventoryService.getAvailableRooms(roomTypeId, night3)).isEqualTo(2);
    }
}
