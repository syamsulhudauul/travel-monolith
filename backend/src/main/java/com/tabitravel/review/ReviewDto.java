package com.tabitravel.review;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ReviewDto(
        String reviewId,
        String guestName,
        BigDecimal rating,
        String title,
        String comment,
        LocalDate stayedAt,
        Instant createdAt
) {
}
