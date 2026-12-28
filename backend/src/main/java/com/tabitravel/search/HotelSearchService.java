package com.tabitravel.search;

import com.tabitravel.catalog.HotelAmenityEntity;
import com.tabitravel.catalog.HotelEntity;
import com.tabitravel.catalog.CatalogJsonParser;
import com.tabitravel.catalog.HotelRepository;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.money.FxSnapshot;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.port.SearchCache;
import com.tabitravel.common.time.Stay;
import com.tabitravel.pricing.PricingService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class HotelSearchService {

    private static final Set<String> VALID_CANCELLATION_TYPES = Set.of(
            "FREE_UNTIL_CUTOFF", "PARTIAL_REFUND", "NON_REFUNDABLE"
    );

    public record CachedSearchPayload(
            List<HotelSearchItem> items,
            long totalElements,
            int totalPages
    ) {
    }

    private record AggregatedRateRow(
            String hotelId,
            String roomTypeId,
            int minAvailableRooms,
            BigDecimal minNightlyJpy,
            BigDecimal sumNightlyJpy,
            BigDecimal priceMultiplier,
            String cancellationType
    ) {
    }

    private record HotelPricingAggregate(
            HotelEntity hotel,
            Money lowestNightly,
            Money totalStay,
            int availableRooms,
            String cancellationType
    ) {
    }

    private final HotelRepository hotelRepository;
    private final CatalogJsonParser jsonParser;
    private final PricingService pricingService;
    private final NamedParameterJdbcTemplate namedJdbcTemplate;
    private final SearchCache searchCache;
    private final Duration searchTtl;

    public HotelSearchService(
            HotelRepository hotelRepository,
            CatalogJsonParser jsonParser,
            PricingService pricingService,
            NamedParameterJdbcTemplate namedJdbcTemplate,
            SearchCache searchCache,
            @Value("${tabitravel.cache.search-ttl-seconds:60}") long searchTtlSeconds
    ) {
        this.hotelRepository = hotelRepository;
        this.jsonParser = jsonParser;
        this.pricingService = pricingService;
        this.namedJdbcTemplate = namedJdbcTemplate;
        this.searchCache = searchCache;
        this.searchTtl = Duration.ofSeconds(Math.max(1L, searchTtlSeconds));
    }

    @Transactional(readOnly = true)
    public HotelSearchResponse search(HotelSearchQuery query) {
        validateQuery(query);
        long startNanos = System.nanoTime();
        String cacheKey = buildCacheKey(query);

        SearchCache.CacheResult<CachedSearchPayload> cached = searchCache.getOrLoad(
                cacheKey,
                CachedSearchPayload.class,
                searchTtl,
                () -> executeSearch(query)
        );

        int latencyMs = (int) Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
        CachedSearchPayload payload = cached.value();
        return new HotelSearchResponse(
                payload.items(),
                query.page(),
                query.size(),
                payload.totalElements(),
                payload.totalPages(),
                cached.status().name(),
                latencyMs
        );
    }

    protected CachedSearchPayload executeSearch(HotelSearchQuery query) {
        Stay stay = new Stay(query.checkIn(), query.checkOut());
        FxSnapshot fxSnapshot = pricingService.loadFxSnapshot(query.currency());

        List<HotelEntity> candidates = hotelRepository.findAll(HotelSpecifications.build(query));
        if (candidates.isEmpty()) {
            return new CachedSearchPayload(List.of(), 0L, 0);
        }

        Map<String, HotelEntity> candidateMap = candidates.stream()
                .collect(Collectors.toMap(HotelEntity::getId, Function.identity()));
        List<String> hotelIds = new ArrayList<>(candidateMap.keySet());

        String normalizedCancellation = normalizeUpper(query.cancellationType());
        StringBuilder sql = new StringBuilder("""
                SELECT
                    ri.hotel_id,
                    ri.room_type_id,
                    MIN(ri.available_rooms) AS min_available_rooms,
                    MIN(ri.nightly_rate_jpy) AS min_nightly_jpy,
                    SUM(ri.nightly_rate_jpy) AS sum_nightly_jpy,
                    rp.price_multiplier,
                    rp.cancellation_type
                FROM room_inventory ri
                JOIN room_types rt ON rt.id = ri.room_type_id
                JOIN rate_plans rp ON rp.room_type_id = rt.id
                WHERE ri.hotel_id IN (:hotelIds)
                  AND ri.stay_date >= :checkIn
                  AND ri.stay_date < :checkOut
                  AND rt.is_lab_room = FALSE
                  AND (rt.max_guests * :rooms) >= :guests
                """);

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("hotelIds", hotelIds)
                .addValue("checkIn", stay.checkIn())
                .addValue("checkOut", stay.checkOut())
                .addValue("rooms", query.rooms())
                .addValue("guests", query.guests())
                .addValue("nights", stay.nights());

        if (normalizedCancellation != null) {
            sql.append("  AND rp.cancellation_type = :cancellationType\n");
            params.addValue("cancellationType", normalizedCancellation);
        }

        sql.append("""
                GROUP BY ri.hotel_id, ri.room_type_id, rp.id, rp.price_multiplier, rp.cancellation_type
                HAVING COUNT(*) = :nights AND MIN(ri.available_rooms) >= :rooms
                """);

        List<AggregatedRateRow> rows = namedJdbcTemplate.query(
                sql.toString(),
                params,
                (rs, rowNum) -> new AggregatedRateRow(
                        rs.getString("hotel_id"),
                        rs.getString("room_type_id"),
                        rs.getInt("min_available_rooms"),
                        rs.getBigDecimal("min_nightly_jpy"),
                        rs.getBigDecimal("sum_nightly_jpy"),
                        rs.getBigDecimal("price_multiplier"),
                        rs.getString("cancellation_type")
                )
        );

        Map<String, List<AggregatedRateRow>> rowsByHotel = rows.stream()
                .collect(Collectors.groupingBy(AggregatedRateRow::hotelId));

        List<HotelPricingAggregate> matched = new ArrayList<>();
        for (Map.Entry<String, List<AggregatedRateRow>> entry : rowsByHotel.entrySet()) {
            HotelEntity hotel = candidateMap.get(entry.getKey());
            if (hotel == null) {
                continue;
            }
            HotelPricingAggregate aggregate = aggregateHotel(hotel, entry.getValue(), query.rooms(), fxSnapshot);
            if (matchesPriceRange(aggregate.lowestNightly().amount(), query.minPrice(), query.maxPrice())) {
                matched.add(aggregate);
            }
        }

        matched.sort(comparatorFor(query.sort()));

        long totalElements = matched.size();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / query.size());
        int fromIndex = Math.min(query.page() * query.size(), matched.size());
        int toIndex = Math.min(fromIndex + query.size(), matched.size());
        List<HotelPricingAggregate> pageSlice = matched.subList(fromIndex, toIndex);

        if (pageSlice.isEmpty()) {
            return new CachedSearchPayload(List.of(), totalElements, totalPages);
        }

        List<String> pageHotelIds = pageSlice.stream()
                .map(agg -> agg.hotel().getId())
                .toList();
        Map<String, List<String>> amenitiesByHotel = hotelRepository.findByIdInWithAmenities(pageHotelIds).stream()
                .collect(Collectors.toMap(
                        HotelEntity::getId,
                        h -> h.getAmenities().stream()
                                .map(HotelAmenityEntity::getAmenityCode)
                                .sorted()
                                .toList()
                ));

        List<HotelSearchItem> items = pageSlice.stream()
                .map(agg -> {
                    HotelEntity h = agg.hotel();
                    return new HotelSearchItem(
                            h.getId(),
                            h.getSlug(),
                            h.getName(),
                            h.getCity(),
                            h.getPrefecture(),
                            h.getStarRating(),
                            h.getGuestRating(),
                            h.getReviewCount(),
                            h.getThumbnailUrl(),
                            amenitiesByHotel.getOrDefault(h.getId(), List.of()),
                            agg.lowestNightly().toDto(),
                            agg.totalStay().toDto(),
                            agg.availableRooms(),
                            agg.cancellationType(),
                            jsonParser.parseStringList(h.getHighlightsJson())
                    );
                })
                .toList();

        return new CachedSearchPayload(items, totalElements, totalPages);
    }

    private HotelPricingAggregate aggregateHotel(
            HotelEntity hotel,
            List<AggregatedRateRow> rows,
            int rooms,
            FxSnapshot fxSnapshot
    ) {
        Map<String, Integer> availableByRoomType = new HashMap<>();
        BigDecimal lowestNightlyJpy = null;
        BigDecimal lowestStayJpy = null;
        String bestCancellation = null;

        for (AggregatedRateRow row : rows) {
            availableByRoomType.putIfAbsent(row.roomTypeId(), row.minAvailableRooms());
            BigDecimal nightlyJpy = row.minNightlyJpy()
                    .multiply(row.priceMultiplier())
                    .setScale(0, RoundingMode.HALF_UP);
            BigDecimal stayJpy = row.sumNightlyJpy()
                    .multiply(row.priceMultiplier())
                    .setScale(0, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(rooms));

            if (lowestNightlyJpy == null || nightlyJpy.compareTo(lowestNightlyJpy) < 0) {
                lowestNightlyJpy = nightlyJpy;
            }
            if (lowestStayJpy == null || stayJpy.compareTo(lowestStayJpy) < 0) {
                lowestStayJpy = stayJpy;
            }
            bestCancellation = pickPreferredCancellation(bestCancellation, row.cancellationType());
        }

        int totalAvailableRooms = availableByRoomType.values().stream()
                .mapToInt(Integer::intValue)
                .sum();

        Money lowestNightly = fxSnapshot.convertFromJpy(Money.jpy(lowestNightlyJpy));
        Money totalStay = fxSnapshot.convertFromJpy(Money.jpy(lowestStayJpy));
        return new HotelPricingAggregate(hotel, lowestNightly, totalStay, totalAvailableRooms, bestCancellation);
    }

    private String pickPreferredCancellation(String current, String candidate) {
        if (current == null) {
            return candidate;
        }
        return cancellationRank(candidate) < cancellationRank(current) ? candidate : current;
    }

    private int cancellationRank(String cancellationType) {
        return switch (cancellationType) {
            case "FREE_UNTIL_CUTOFF" -> 0;
            case "PARTIAL_REFUND" -> 1;
            default -> 2;
        };
    }

    private boolean matchesPriceRange(BigDecimal price, BigDecimal minPrice, BigDecimal maxPrice) {
        if (minPrice != null && price.compareTo(minPrice) < 0) {
            return false;
        }
        if (maxPrice != null && price.compareTo(maxPrice) > 0) {
            return false;
        }
        return true;
    }

    private Comparator<HotelPricingAggregate> comparatorFor(SearchSort sort) {
        SearchSort effective = sort != null ? sort : SearchSort.RECOMMENDED;
        return switch (effective) {
            case PRICE_ASC -> Comparator
                    .comparing((HotelPricingAggregate a) -> a.lowestNightly().amount())
                    .thenComparing(a -> a.hotel().getId());
            case PRICE_DESC -> Comparator
                    .comparing((HotelPricingAggregate a) -> a.lowestNightly().amount(), Comparator.reverseOrder())
                    .thenComparing(a -> a.hotel().getId());
            case RATING_DESC, RECOMMENDED -> Comparator
                    .comparing((HotelPricingAggregate a) -> a.hotel().getGuestRating(), Comparator.reverseOrder())
                    .thenComparing(a -> a.hotel().getReviewCount(), Comparator.reverseOrder())
                    .thenComparing(a -> a.hotel().getId());
        };
    }

    private void validateQuery(HotelSearchQuery query) {
        new Stay(query.checkIn(), query.checkOut());
        if (query.guests() < 1 || query.rooms() < 1) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "guests and rooms must be at least 1");
        }
        if (query.page() < 0) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "page must be >= 0");
        }
        if (query.size() < 1 || query.size() > 50) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "size must be between 1 and 50");
        }
        if (query.minPrice() != null && query.maxPrice() != null
                && query.minPrice().compareTo(query.maxPrice()) > 0) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "minPrice must not exceed maxPrice");
        }
        String ct = normalizeUpper(query.cancellationType());
        if (ct != null && !VALID_CANCELLATION_TYPES.contains(ct)) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Invalid cancellationType: " + query.cancellationType());
        }
    }

    public String buildCacheKey(HotelSearchQuery query) {
        String normalizedAmenities = query.amenities() == null ? "" : query.amenities().stream()
                .filter(a -> a != null && !a.isBlank())
                .map(a -> a.trim().toUpperCase(Locale.ROOT))
                .sorted()
                .collect(Collectors.joining(","));

        return "search:hotels:v1:"
                + "city=" + normalizeLower(query.city())
                + "|pref=" + normalizeLower(query.prefecture())
                + "|in=" + query.checkIn()
                + "|out=" + query.checkOut()
                + "|g=" + query.guests()
                + "|r=" + query.rooms()
                + "|minP=" + (query.minPrice() != null ? query.minPrice().stripTrailingZeros().toPlainString() : "")
                + "|maxP=" + (query.maxPrice() != null ? query.maxPrice().stripTrailingZeros().toPlainString() : "")
                + "|minR=" + (query.minRating() != null ? query.minRating().stripTrailingZeros().toPlainString() : "")
                + "|am=" + normalizedAmenities
                + "|ct=" + normalizeUpperOrEmpty(query.cancellationType())
                + "|cur=" + (query.currency() != null ? query.currency().trim().toUpperCase(Locale.ROOT) : "JPY")
                + "|sort=" + (query.sort() != null ? query.sort().name() : SearchSort.RECOMMENDED.name())
                + "|p=" + query.page()
                + "|s=" + query.size();
    }

    private String normalizeLower(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeUpper(String value) {
        return (value == null || value.isBlank()) ? null : value.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeUpperOrEmpty(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }
}
