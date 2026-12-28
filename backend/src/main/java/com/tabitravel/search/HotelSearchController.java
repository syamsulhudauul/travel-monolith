package com.tabitravel.search;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1/search")
public class HotelSearchController {

    private final HotelSearchService hotelSearchService;

    public HotelSearchController(HotelSearchService hotelSearchService) {
        this.hotelSearchService = hotelSearchService;
    }

    @GetMapping("/hotels")
    public HotelSearchResponse searchHotels(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String prefecture,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut,
            @RequestParam(defaultValue = "2") int guests,
            @RequestParam(defaultValue = "1") int rooms,
            @RequestParam(required = false) String minPrice,
            @RequestParam(required = false) String maxPrice,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) String amenities,
            @RequestParam(required = false) String cancellationType,
            @RequestParam(defaultValue = "JPY") String currency,
            @RequestParam(defaultValue = "RECOMMENDED") SearchSort sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        BigDecimal minPriceBd = parseOptionalDecimal(minPrice, "minPrice");
        BigDecimal maxPriceBd = parseOptionalDecimal(maxPrice, "maxPrice");
        List<String> amenityList = parseAmenities(amenities);

        HotelSearchQuery query = new HotelSearchQuery(
                city,
                prefecture,
                checkIn,
                checkOut,
                guests,
                rooms,
                minPriceBd,
                maxPriceBd,
                minRating,
                amenityList,
                cancellationType,
                currency,
                sort,
                page,
                size
        );
        return hotelSearchService.search(query);
    }

    private BigDecimal parseOptionalDecimal(String raw, String field) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(raw.trim());
        } catch (NumberFormatException ex) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Invalid decimal for " + field);
        }
    }

    private List<String> parseAmenities(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
