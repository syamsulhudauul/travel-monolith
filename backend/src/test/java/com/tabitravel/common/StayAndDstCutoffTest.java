package com.tabitravel.common;

import com.tabitravel.common.time.CancellationCutoffResolver;
import com.tabitravel.common.time.Stay;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StayAndDstCutoffTest {

    @Test
    void rejectsInvalidStaysAndOrdersDatesAscending() {
        LocalDate d1 = LocalDate.of(2027, 3, 10);
        assertThatThrownBy(() -> new Stay(d1, d1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new Stay(d1, d1.minusDays(1))).isInstanceOf(IllegalArgumentException.class);

        Stay stay = new Stay(d1, d1.plusDays(3));
        assertThat(stay.nights()).isEqualTo(3);
        assertThat(stay.datesInOrder()).containsExactly(
                LocalDate.of(2027, 3, 10),
                LocalDate.of(2027, 3, 11),
                LocalDate.of(2027, 3, 12)
        );
    }

    @Test
    void handlesSpringForward23HourDayAndFallBack25HourDayInNewYork() {
        ZoneId nyZone = ZoneId.of("America/New_York");

        // Spring forward: 2026-03-08 clocks jump 02:00 -> 03:00 (23-hour day)
        // Cutoff at 02:30 doesn't exist, and 18:00 EDT is UTC-4 -> 22:00Z
        LocalDate springCheckIn = LocalDate.of(2026, 3, 10);
        ZonedDateTime springCutoff = CancellationCutoffResolver.resolveCutoffHotelLocal(springCheckIn, 2, 18, nyZone);
        assertThat(springCutoff.toInstant()).isEqualTo(Instant.parse("2026-03-08T22:00:00Z"));

        // Spring gap at 02:00 -> shifts forward to 03:00 EDT (UTC-4) -> 07:00Z
        ZonedDateTime springGapCutoff = CancellationCutoffResolver.resolveCutoffHotelLocal(springCheckIn, 2, 2, nyZone);
        assertThat(springGapCutoff.getHour()).isEqualTo(3);
        assertThat(springGapCutoff.toInstant()).isEqualTo(Instant.parse("2026-03-08T07:00:00Z"));

        // Fall back: 2026-11-01 clocks fall back 02:00 -> 01:00 (25-hour day)
        // 01:00 occurs twice (EDT UTC-4 then EST UTC-5); withEarlierOffsetAtOverlap picks EDT (05:00Z)
        LocalDate fallCheckIn = LocalDate.of(2026, 11, 3);
        ZonedDateTime fallOverlapCutoff = CancellationCutoffResolver.resolveCutoffHotelLocal(fallCheckIn, 2, 1, nyZone);
        assertThat(fallOverlapCutoff.toInstant()).isEqualTo(Instant.parse("2026-11-01T05:00:00Z"));
    }

    @Test
    void evaluatesTokyoCutoffAgainstFixedClock() {
        ZoneId tokyoZone = ZoneId.of("Asia/Tokyo");
        LocalDate checkIn = LocalDate.of(2027, 1, 20);

        // 2 days before at 18:00 JST = 2027-01-18T09:00:00Z
        Instant cutoffUtc = CancellationCutoffResolver.resolveCutoffUtc(checkIn, 2, 18, tokyoZone);
        assertThat(cutoffUtc).isEqualTo(Instant.parse("2027-01-18T09:00:00Z"));

        Clock before = Clock.fixed(Instant.parse("2027-01-18T08:59:59Z"), ZoneId.of("UTC"));
        Clock atCutoff = Clock.fixed(Instant.parse("2027-01-18T09:00:00Z"), ZoneId.of("UTC"));

        assertThat(CancellationCutoffResolver.isBeforeCutoff(cutoffUtc, before)).isTrue();
        assertThat(CancellationCutoffResolver.isBeforeCutoff(cutoffUtc, atCutoff)).isFalse();
    }
}
