package com.tabitravel.booking;

import java.util.List;

public record BookingListResponse(
        List<BookingDto> items,
        int total
) {
}
