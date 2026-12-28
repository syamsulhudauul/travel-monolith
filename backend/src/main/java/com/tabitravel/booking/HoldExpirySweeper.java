package com.tabitravel.booking;

import com.tabitravel.common.time.Stay;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.outbox.OutboxWriter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

@Service
public class HoldExpirySweeper {

    private static final Logger log = LoggerFactory.getLogger(HoldExpirySweeper.class);

    private final BookingRepository bookingRepository;
    private final InventoryService inventoryService;
    private final OutboxWriter outboxWriter;
    private final BookingMapper bookingMapper;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public HoldExpirySweeper(
            BookingRepository bookingRepository,
            InventoryService inventoryService,
            OutboxWriter outboxWriter,
            BookingMapper bookingMapper,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.bookingRepository = bookingRepository;
        this.inventoryService = inventoryService;
        this.outboxWriter = outboxWriter;
        this.bookingMapper = bookingMapper;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${tabitravel.hold-sweeper.delay-ms:30000}")
    public int sweepExpiredHolds() {
        Instant now = clock.instant();
        List<BookingEntity> candidates = bookingRepository.findExpiredHolds(
                List.of(BookingStatus.HOLD, BookingStatus.PAYMENT_PENDING),
                now
        );

        int expiredCount = 0;
        for (BookingEntity candidate : candidates) {
            boolean expired = Boolean.TRUE.equals(transactionTemplate.execute(status -> {
                BookingEntity booking = bookingRepository.findById(candidate.getId()).orElse(null);
                if (booking == null) {
                    return false;
                }
                if (booking.getStatus() != BookingStatus.HOLD && booking.getStatus() != BookingStatus.PAYMENT_PENDING) {
                    return false;
                }
                Instant currentNow = clock.instant();
                if (booking.getHoldExpiresAt() == null || !booking.getHoldExpiresAt().isBefore(currentNow)) {
                    return false;
                }

                booking.expire(currentNow);
                bookingRepository.save(booking);

                inventoryService.releaseHoldNights(
                        booking.getRoomTypeId(),
                        new Stay(booking.getCheckIn(), booking.getCheckOut()),
                        booking.getRoomsCount()
                );

                outboxWriter.writeBookingEvent(
                        "BOOKING_HOLD_EXPIRED",
                        bookingMapper.toOutboxData(booking, null),
                        "corr-batch-hold-sweeper"
                );
                return true;
            }));
            if (expired) {
                expiredCount++;
            }
        }
        if (expiredCount > 0) {
            log.info("Expired {} stale booking hold(s)", expiredCount);
        }
        return expiredCount;
    }
}
