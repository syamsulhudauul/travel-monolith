package com.tabitravel.common.port.fallback;

import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import java.util.List;
import java.util.Optional;

public class FallbackCatalogQueryPort implements CatalogQueryPort {

    @Override
    public Optional<CatalogHotelSummary> findHotelById(String hotelId) {
        return Optional.empty();
    }

    @Override
    public List<CatalogHotelSummary> findAllActiveHotels() {
        return List.of();
    }

    @Override
    public Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId) {
        return Optional.empty();
    }

    @Override
    public Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId) {
        return Optional.empty();
    }
}
