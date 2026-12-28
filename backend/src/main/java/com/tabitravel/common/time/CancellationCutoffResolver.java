package com.tabitravel.common.time;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Objects;

/**
 * Resolves hotel-local free cancellation cutoffs to UTC instants with deterministic DST handling.
 */
public final class CancellationCutoffResolver {

    private CancellationCutoffResolver() {
    }

    /**
     * Resolves (checkIn - daysBefore) at cutoffHour:00 in hotelZone.
     * During a DST spring-forward gap, ZonedDateTime.of shifts forward to the next valid instant.
     * During a DST fall-back overlap, withEarlierOffsetAtOverlap() deterministically selects the earlier offset.
     */
    public static ZonedDateTime resolveCutoffHotelLocal(
            LocalDate checkIn,
            int daysBefore,
            int cutoffHour,
            ZoneId hotelZone
    ) {
        Objects.requireNonNull(checkIn, "checkIn must not be null");
        Objects.requireNonNull(hotelZone, "hotelZone must not be null");
        if (daysBefore < 0) {
            throw new IllegalArgumentException("daysBefore must be non-negative");
        }
        if (cutoffHour < 0 || cutoffHour > 23) {
            throw new IllegalArgumentException("cutoffHour must be in [0, 23]");
        }
        LocalDate cutoffDate = checkIn.minusDays(daysBefore);
        LocalDateTime localDateTime = LocalDateTime.of(cutoffDate, LocalTime.of(cutoffHour, 0));
        return localDateTime.atZone(hotelZone).withEarlierOffsetAtOverlap();
    }

    public static Instant resolveCutoffUtc(
            LocalDate checkIn,
            int daysBefore,
            int cutoffHour,
            ZoneId hotelZone
    ) {
        return resolveCutoffHotelLocal(checkIn, daysBefore, cutoffHour, hotelZone).toInstant();
    }

    public static boolean isBeforeCutoff(Instant cutoffUtc, Clock clock) {
        Objects.requireNonNull(cutoffUtc, "cutoffUtc must not be null");
        Objects.requireNonNull(clock, "clock must not be null");
        return Instant.now(clock).isBefore(cutoffUtc);
    }
}
