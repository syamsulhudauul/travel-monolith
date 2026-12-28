package com.tabitravel.catalog;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.money.FxSnapshot;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.time.CancellationCutoffResolver;
import com.tabitravel.common.time.Stay;
import com.tabitravel.pricing.PricingService;
import com.tabitravel.review.ReviewDto;
import com.tabitravel.review.ReviewService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class CatalogService {

    private record InventoryRow(String roomTypeId, LocalDate stayDate, int availableRooms, BigDecimal nightlyRateJpy) {
    }

    private final HotelRepository hotelRepository;
    private final CatalogJsonParser jsonParser;
    private final PricingService pricingService;
    private final ReviewService reviewService;
    private final JdbcTemplate jdbcTemplate;

    public CatalogService(
            HotelRepository hotelRepository,
            CatalogJsonParser jsonParser,
            PricingService pricingService,
            ReviewService reviewService,
            JdbcTemplate jdbcTemplate
    ) {
        this.hotelRepository = hotelRepository;
        this.jsonParser = jsonParser;
        this.pricingService = pricingService;
        this.reviewService = reviewService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public HotelDetailDto getHotelDetail(
            String hotelId,
            LocalDate checkIn,
            LocalDate checkOut,
            int guests,
            int rooms,
            String currency
    ) {
        if (guests < 1 || rooms < 1) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "guests and rooms must be at least 1");
        }
        Stay stay = new Stay(checkIn, checkOut);

        HotelEntity hotel = hotelRepository.findActiveDetailById(hotelId)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Hotel not found: " + hotelId));

        FxSnapshot fxSnapshot = pricingService.loadFxSnapshot(currency);

        List<InventoryRow> inventoryRows = jdbcTemplate.query(
                """
                SELECT room_type_id, stay_date, available_rooms, nightly_rate_jpy
                FROM room_inventory
                WHERE hotel_id = ? AND stay_date >= ? AND stay_date < ?
                ORDER BY room_type_id ASC, stay_date ASC
                """,
                (rs, rowNum) -> new InventoryRow(
                        rs.getString("room_type_id"),
                        rs.getObject("stay_date", LocalDate.class),
                        rs.getInt("available_rooms"),
                        rs.getBigDecimal("nightly_rate_jpy")
                ),
                hotelId,
                stay.checkIn(),
                stay.checkOut()
        );

        Map<String, Map<LocalDate, InventoryRow>> inventoryByRoomAndDate = new HashMap<>();
        for (InventoryRow row : inventoryRows) {
            inventoryByRoomAndDate
                    .computeIfAbsent(row.roomTypeId(), k -> new HashMap<>())
                    .put(row.stayDate(), row);
        }

        ZoneId hotelZone = ZoneId.of(hotel.getTimezone());
        List<LocalDate> stayDates = stay.datesInOrder();

        List<HotelDetailDto.RoomTypeDetailDto> roomTypeDtos = hotel.getRoomTypes().stream()
                .sorted(Comparator.comparing(RoomTypeEntity::isLabRoom).thenComparing(RoomTypeEntity::getId))
                .map(rt -> toRoomTypeDetailDto(rt, stayDates, rooms, hotelZone, fxSnapshot,
                        inventoryByRoomAndDate.getOrDefault(rt.getId(), Map.of())))
                .toList();

        List<String> amenities = hotel.getAmenities().stream()
                .map(HotelAmenityEntity::getAmenityCode)
                .sorted()
                .toList();

        List<ReviewDto> recentReviews = reviewService.getRecentReviews(hotelId);

        return new HotelDetailDto(
                hotel.getId(),
                hotel.getSlug(),
                hotel.getName(),
                hotel.getDescription(),
                hotel.getCity(),
                hotel.getPrefecture(),
                hotel.getAddress(),
                hotel.getTimezone(),
                hotel.getStarRating(),
                hotel.getGuestRating(),
                hotel.getReviewCount(),
                jsonParser.parseStringList(hotel.getImagesJson()),
                amenities,
                roomTypeDtos,
                recentReviews
        );
    }

    @Transactional(readOnly = true)
    public List<HotelEntity> loadAllActiveHotelsFullGraph() {
        return hotelRepository.findAllActiveFullGraph();
    }

    private HotelDetailDto.RoomTypeDetailDto toRoomTypeDetailDto(
            RoomTypeEntity roomType,
            List<LocalDate> stayDates,
            int rooms,
            ZoneId hotelZone,
            FxSnapshot fxSnapshot,
            Map<LocalDate, InventoryRow> roomInventory
    ) {
        int minAvailable = Integer.MAX_VALUE;
        for (LocalDate date : stayDates) {
            InventoryRow row = roomInventory.get(date);
            if (row == null) {
                minAvailable = 0;
                break;
            }
            minAvailable = Math.min(minAvailable, row.availableRooms());
        }
        int availableRooms = minAvailable == Integer.MAX_VALUE ? 0 : minAvailable;

        List<HotelDetailDto.RatePlanQuoteDto> ratePlanDtos = roomType.getRatePlans().stream()
                .sorted(Comparator.comparing(RatePlanEntity::getId))
                .map(rp -> toRatePlanQuoteDto(rp, stayDates, rooms, hotelZone, fxSnapshot, roomInventory))
                .toList();

        return new HotelDetailDto.RoomTypeDetailDto(
                roomType.getId(),
                roomType.getCode(),
                roomType.getName(),
                roomType.getDescription(),
                roomType.getMaxGuests(),
                roomType.getBedConfig(),
                roomType.getSizeSqm(),
                availableRooms,
                ratePlanDtos
        );
    }

    private HotelDetailDto.RatePlanQuoteDto toRatePlanQuoteDto(
            RatePlanEntity ratePlan,
            List<LocalDate> stayDates,
            int rooms,
            ZoneId hotelZone,
            FxSnapshot fxSnapshot,
            Map<LocalDate, InventoryRow> roomInventory
    ) {
        List<HotelDetailDto.NightlyPriceDto> breakdown = new ArrayList<>(stayDates.size());
        BigDecimal perRoomSubtotalJpy = BigDecimal.ZERO;

        for (LocalDate date : stayDates) {
            InventoryRow row = roomInventory.get(date);
            BigDecimal baseRate = row != null ? row.nightlyRateJpy() : BigDecimal.ZERO;
            BigDecimal nightJpy = baseRate.multiply(ratePlan.getPriceMultiplier()).setScale(0, RoundingMode.HALF_UP);
            perRoomSubtotalJpy = perRoomSubtotalJpy.add(nightJpy);
            Money nightConverted = fxSnapshot.convertFromJpy(Money.jpy(nightJpy));
            breakdown.add(new HotelDetailDto.NightlyPriceDto(date, nightConverted.toDto()));
        }

        BigDecimal subtotalJpy = perRoomSubtotalJpy.multiply(BigDecimal.valueOf(rooms));
        BigDecimal taxesJpy = subtotalJpy.multiply(ratePlan.getTaxRate()).setScale(0, RoundingMode.HALF_UP);
        BigDecimal totalJpy = subtotalJpy.add(taxesJpy);

        Money subtotal = fxSnapshot.convertFromJpy(Money.jpy(subtotalJpy));
        Money taxes = fxSnapshot.convertFromJpy(Money.jpy(taxesJpy));
        Money total = fxSnapshot.convertFromJpy(Money.jpy(totalJpy));

        ZonedDateTime cutoffLocal = CancellationCutoffResolver.resolveCutoffHotelLocal(
                stayDates.getFirst(),
                ratePlan.getFreeCancelDaysBefore(),
                ratePlan.getFreeCancelCutoffHour(),
                hotelZone
        );

        return new HotelDetailDto.RatePlanQuoteDto(
                ratePlan.getId(),
                ratePlan.getName(),
                ratePlan.getBoardType(),
                ratePlan.getCancellationType(),
                cutoffLocal.toInstant(),
                DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(cutoffLocal),
                hotelZone.getId(),
                List.copyOf(breakdown),
                subtotal.toDto(),
                taxes.toDto(),
                total.toDto(),
                fxSnapshot.rateFromJpy().toPlainString(),
                fxSnapshot.capturedAt()
        );
    }
}
