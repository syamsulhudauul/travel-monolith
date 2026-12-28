package com.tabitravel.ops;

import com.tabitravel.inventory.LockStrategy;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.time.LocalDate;

public record SimulateRaceRequest(
        String roomTypeId,
        LocalDate stayDate,
        @Min(2) @Max(25) Integer concurrentRequests,
        LockStrategy lockStrategy
) {
}
