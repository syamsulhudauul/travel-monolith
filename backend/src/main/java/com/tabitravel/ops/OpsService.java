package com.tabitravel.ops;

import com.tabitravel.booking.BookingDto;
import com.tabitravel.booking.BookingService;
import com.tabitravel.booking.CreateHoldRequest;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.outbox.OutboxRelay;
import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.HikariPoolMXBean;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@Service
public class OpsService {

    private static final String DEFAULT_LAB_ROOM_TYPE = "rt-lab-last-room";
    private static final String DEFAULT_LAB_HOTEL = "htl-tokyo-shinjuku";
    private static final String DEFAULT_LAB_RATE_PLAN = "rp-lab-last-room-flex";

    private final OutboxRelay outboxRelay;
    private final BookingService bookingService;
    private final InventoryService inventoryService;
    private final CatalogQueryPort catalogQueryPort;
    private final PricingQuotePort pricingQuotePort;
    private final CacheMetricsPort cacheMetricsPort;
    private final DataSource dataSource;
    private final Clock clock;

    public OpsService(
            OutboxRelay outboxRelay,
            BookingService bookingService,
            InventoryService inventoryService,
            CatalogQueryPort catalogQueryPort,
            PricingQuotePort pricingQuotePort,
            CacheMetricsPort cacheMetricsPort,
            DataSource dataSource,
            Clock clock
    ) {
        this.outboxRelay = outboxRelay;
        this.bookingService = bookingService;
        this.inventoryService = inventoryService;
        this.catalogQueryPort = catalogQueryPort;
        this.pricingQuotePort = pricingQuotePort;
        this.cacheMetricsPort = cacheMetricsPort;
        this.dataSource = dataSource;
        this.clock = clock;
    }

    public OpsMetricsSummary getMetricsSummary() {
        int dbPoolActive = 0;
        int dbPoolMax = 0;
        if (dataSource instanceof HikariDataSource hikari) {
            dbPoolMax = hikari.getMaximumPoolSize();
            HikariPoolMXBean mxBean = hikari.getHikariPoolMXBean();
            if (mxBean != null) {
                dbPoolActive = mxBean.getActiveConnections();
            }
        }
        return new OpsMetricsSummary(
                outboxRelay.countPending(),
                outboxRelay.countFailed(),
                outboxRelay.oldestPendingAgeSeconds(),
                bookingService.countActiveHolds(),
                bookingService.countConfirmedBookings(),
                cacheMetricsPort.getHits(),
                cacheMetricsPort.getMisses(),
                dbPoolActive,
                dbPoolMax
        );
    }

    public int replayFailedOutbox() {
        return outboxRelay.replayFailedEvents();
    }

    public SimulateRaceResponse simulateLastRoomRace(SimulateRaceRequest request) {
        String roomTypeId = (request.roomTypeId() != null && !request.roomTypeId().isBlank())
                ? request.roomTypeId() : DEFAULT_LAB_ROOM_TYPE;
        LocalDate stayDate = request.stayDate() != null
                ? request.stayDate() : LocalDate.now(clock).plusDays(1);
        int requested = request.concurrentRequests() != null
                ? Math.max(2, Math.min(25, request.concurrentRequests())) : 10;
        LockStrategy strategy = request.lockStrategy() != null
                ? request.lockStrategy() : LockStrategy.CONDITIONAL;

        String hotelId = catalogQueryPort.findRoomTypeById(roomTypeId)
                .map(CatalogRoomSummary::hotelId)
                .orElse(DEFAULT_LAB_HOTEL);

        inventoryService.ensureLabInventoryAvailable(hotelId, roomTypeId, stayDate, 1);

        PricingQuoteResult quote = pricingQuotePort.calculateQuote(new PricingQuoteRequest(
                hotelId,
                roomTypeId,
                DEFAULT_LAB_RATE_PLAN,
                stayDate,
                stayDate.plusDays(1),
                1,
                1,
                "JPY",
                null
        ));
        String expectedTotal = quote.total().amount();

        List<SimulateRaceResponse.AttemptOutcome> outcomes = Collections.synchronizedList(new ArrayList<>(requested));
        CountDownLatch startGate = new CountDownLatch(1);
        CountDownLatch doneGate = new CountDownLatch(requested);

        long startNanos = System.nanoTime();
        try (ExecutorService executor = Executors.newFixedThreadPool(requested)) {
            for (int i = 1; i <= requested; i++) {
                final int attemptNum = i;
                executor.submit(() -> {
                    try {
                        startGate.await();
                        CreateHoldRequest holdReq = new CreateHoldRequest(
                                hotelId,
                                roomTypeId,
                                DEFAULT_LAB_RATE_PLAN,
                                stayDate,
                                stayDate.plusDays(1),
                                1,
                                1,
                                "JPY",
                                null,
                                expectedTotal,
                                "Race Guest " + attemptNum,
                                "race" + attemptNum + "@example.com",
                                strategy
                        );
                        BookingDto dto = bookingService.createHold(
                                holdReq,
                                "ops-race-lab",
                                "race-" + UUID.randomUUID()
                        ).value();
                        outcomes.add(new SimulateRaceResponse.AttemptOutcome(
                                attemptNum, "SUCCEEDED", dto.bookingReference(), null));
                    } catch (DomainException ex) {
                        String status = ex.errorCode() == ErrorCode.SOLD_OUT ? "SOLD_OUT" : "ERROR";
                        outcomes.add(new SimulateRaceResponse.AttemptOutcome(
                                attemptNum, status, null, ex.errorCode().name()));
                    } catch (Exception ex) {
                        outcomes.add(new SimulateRaceResponse.AttemptOutcome(
                                attemptNum, "ERROR", null, ex.getClass().getSimpleName()));
                    } finally {
                        doneGate.countDown();
                    }
                });
            }
            startGate.countDown();
            doneGate.await(30, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;

        outcomes.sort(Comparator.comparingInt(SimulateRaceResponse.AttemptOutcome::attempt));

        int succeeded = (int) outcomes.stream().filter(o -> "SUCCEEDED".equals(o.status())).count();
        int soldOut = (int) outcomes.stream().filter(o -> "SOLD_OUT".equals(o.status())).count();
        int errors = (int) outcomes.stream().filter(o -> "ERROR".equals(o.status())).count();

        int availableAfter = inventoryService.getAvailableRooms(roomTypeId, stayDate);
        int oversold = Math.max(0, succeeded - 1);
        if (availableAfter < 0) {
            oversold = Math.max(oversold, Math.abs(availableAfter));
        }

        return new SimulateRaceResponse(
                roomTypeId,
                stayDate,
                strategy.name(),
                requested,
                succeeded,
                soldOut,
                errors,
                oversold,
                durationMs,
                List.copyOf(outcomes)
        );
    }
}
