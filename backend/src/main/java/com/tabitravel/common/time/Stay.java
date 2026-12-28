package com.tabitravel.common.time;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * Immutable hotel stay window [checkIn, checkOut) with ascending night order.
 */
public record Stay(LocalDate checkIn, LocalDate checkOut) {

    public Stay {
        Objects.requireNonNull(checkIn, "checkIn must not be null");
        Objects.requireNonNull(checkOut, "checkOut must not be null");
        if (!checkOut.isAfter(checkIn)) {
            throw new IllegalArgumentException("checkOut must be strictly after checkIn");
        }
    }

    public int nights() {
        return (int) (checkOut.toEpochDay() - checkIn.toEpochDay());
    }

    /**
     * Returns stay dates in ascending chronological order for deadlock-free inventory locking.
     */
    public List<LocalDate> datesInOrder() {
        int nightCount = nights();
        List<LocalDate> dates = new ArrayList<>(nightCount);
        for (int i = 0; i < nightCount; i++) {
            dates.add(checkIn.plusDays(i));
        }
        return Collections.unmodifiableList(dates);
    }
}
