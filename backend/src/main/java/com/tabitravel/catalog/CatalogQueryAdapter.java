package com.tabitravel.catalog;

import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Primary
public class CatalogQueryAdapter implements CatalogQueryPort {

    private final HotelRepository hotelRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final RatePlanRepository ratePlanRepository;
    private final CatalogJsonParser jsonParser;

    public CatalogQueryAdapter(
            HotelRepository hotelRepository,
            RoomTypeRepository roomTypeRepository,
            RatePlanRepository ratePlanRepository,
            CatalogJsonParser jsonParser
    ) {
        this.hotelRepository = hotelRepository;
        this.roomTypeRepository = roomTypeRepository;
        this.ratePlanRepository = ratePlanRepository;
        this.jsonParser = jsonParser;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<CatalogHotelSummary> findHotelById(String hotelId) {
        return hotelRepository.findActiveWithAmenitiesById(hotelId)
                .map(this::toHotelSummary);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CatalogHotelSummary> findAllActiveHotels() {
        return hotelRepository.findAllActiveWithAmenities().stream()
                .map(this::toHotelSummary)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId) {
        return roomTypeRepository.findByIdWithHotel(roomTypeId)
                .map(rt -> new CatalogRoomSummary(
                        rt.getId(),
                        rt.getHotel().getId(),
                        rt.getCode(),
                        rt.getName(),
                        rt.getDescription(),
                        rt.getMaxGuests(),
                        rt.getBedConfig(),
                        rt.getSizeSqm(),
                        rt.getTotalRooms(),
                        rt.isLabRoom()
                ));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId) {
        return ratePlanRepository.findByIdWithRoomType(ratePlanId)
                .map(rp -> new CatalogRatePlanSummary(
                        rp.getId(),
                        rp.getRoomType().getId(),
                        rp.getName(),
                        rp.getBoardType(),
                        rp.getCancellationType(),
                        rp.getFreeCancelDaysBefore(),
                        rp.getFreeCancelCutoffHour(),
                        rp.getPartialRefundPercent(),
                        rp.getPriceMultiplier(),
                        rp.getTaxRate()
                ));
    }

    private CatalogHotelSummary toHotelSummary(HotelEntity hotel) {
        List<String> amenities = hotel.getAmenities().stream()
                .map(HotelAmenityEntity::getAmenityCode)
                .sorted()
                .toList();
        return new CatalogHotelSummary(
                hotel.getId(),
                hotel.getSlug(),
                hotel.getName(),
                hotel.getCity(),
                hotel.getPrefecture(),
                hotel.getTimezone(),
                hotel.getStarRating(),
                hotel.getGuestRating(),
                hotel.getReviewCount(),
                hotel.getThumbnailUrl(),
                amenities,
                jsonParser.parseStringList(hotel.getHighlightsJson())
        );
    }
}
