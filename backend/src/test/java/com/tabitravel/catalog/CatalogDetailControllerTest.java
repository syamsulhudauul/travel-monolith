package com.tabitravel.catalog;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CatalogDetailControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void returnsHotelDetailWithRoomTypesRatePlansDualTimezoneCutoffsAndReviews() throws Exception {
        LocalDate checkIn = LocalDate.now().plusDays(15);
        LocalDate checkOut = checkIn.plusDays(2);

        mockMvc.perform(get("/api/v1/hotels/htl-tokyo-shinjuku")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString())
                        .param("guests", "2")
                        .param("rooms", "1")
                        .param("currency", "JPY"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hotelId", is("htl-tokyo-shinjuku")))
                .andExpect(jsonPath("$.timezone", is("Asia/Tokyo")))
                .andExpect(jsonPath("$.amenities", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.roomTypes", hasSize(3)))
                .andExpect(jsonPath("$.roomTypes[0].ratePlans", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.roomTypes[0].ratePlans[0].freeCancellationCutoffUtc", notNullValue()))
                .andExpect(jsonPath("$.roomTypes[0].ratePlans[0].freeCancellationCutoffHotelLocal", notNullValue()))
                .andExpect(jsonPath("$.roomTypes[0].ratePlans[0].hotelTimezone", is("Asia/Tokyo")))
                .andExpect(jsonPath("$.roomTypes[0].ratePlans[0].nightlyBreakdown", hasSize(2)))
                .andExpect(jsonPath("$.recentReviews", hasSize(2)));
    }

    @Test
    void returns404OnUnknownHotel() throws Exception {
        LocalDate checkIn = LocalDate.now().plusDays(15);
        LocalDate checkOut = checkIn.plusDays(2);

        mockMvc.perform(get("/api/v1/hotels/htl-unknown-999")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("NOT_FOUND")));
    }
}
