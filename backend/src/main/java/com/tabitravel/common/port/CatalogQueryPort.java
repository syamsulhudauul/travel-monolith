package com.tabitravel.common.port;

import java.util.List;
import java.util.Optional;

public interface CatalogQueryPort {

    Optional<CatalogHotelSummary> findHotelById(String hotelId);

    List<CatalogHotelSummary> findAllActiveHotels();

    Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId);

    Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId);
}
