package com.tabitravel.catalog;

import com.tabitravel.common.TestQueryCounterConfig;
import com.tabitravel.search.HotelSearchQuery;
import com.tabitravel.search.HotelSearchResponse;
import com.tabitravel.search.HotelSearchService;
import com.tabitravel.search.SearchSort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestQueryCounterConfig.class)
class ZeroNPlusOneQueryTest {

    @Autowired
    private CatalogService catalogService;

    @Autowired
    private HotelSearchService hotelSearchService;

    @Autowired
    private TestQueryCounterConfig.SqlQueryCounter sqlQueryCounter;

    @BeforeEach
    void setUp() {
        sqlQueryCounter.reset();
    }

    @Test
    void loadsAllEightHotelsWithAmenitiesRoomTypesAndRatePlansInSingleSqlQuery() {
        List<HotelEntity> hotels = catalogService.loadAllActiveHotelsFullGraph();

        assertThat(hotels).hasSize(8);
        int totalAmenities = hotels.stream().mapToInt(h -> h.getAmenities().size()).sum();
        int totalRoomTypes = hotels.stream().mapToInt(h -> h.getRoomTypes().size()).sum();
        int totalRatePlans = hotels.stream()
                .flatMap(h -> h.getRoomTypes().stream())
                .mapToInt(rt -> rt.getRatePlans().size())
                .sum();

        assertThat(totalAmenities).isGreaterThan(0);
        assertThat(totalRoomTypes).isEqualTo(17);
        assertThat(totalRatePlans).isEqualTo(19);
        assertThat(sqlQueryCounter.getSelectCount()).isEqualTo(1);
    }

    @Test
    void coldSearchAcrossAllHotelsExecutesBoundedSqlQueries() {
        LocalDate checkIn = LocalDate.now().plusDays(14);
        LocalDate checkOut = checkIn.plusDays(2);

        HotelSearchResponse response = hotelSearchService.search(new HotelSearchQuery(
                null, null, checkIn, checkOut, 2, 1,
                null, null, null, List.of(), null, "JPY",
                SearchSort.RECOMMENDED, 0, 12
        ));

        assertThat(response.items()).hasSize(8);
        assertThat(response.cacheStatus()).isEqualTo("MISS");
        // 1 FX rate + 1 Criteria hotels + 1 room_inventory aggregation + 1 amenities fetch = 4 SELECTs
        assertThat(sqlQueryCounter.getSelectCount()).isLessThanOrEqualTo(4);
    }
}
