package com.tabitravel.search;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CriteriaSearchFilterTest {

    @Autowired
    private MockMvc mockMvc;

    private final LocalDate checkIn = LocalDate.now().plusDays(15);
    private final LocalDate checkOut = checkIn.plusDays(2);

    @Test
    void filtersByCityAndPrefecture() throws Exception {
        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("city", "Tokyo")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].hotelId", is("htl-tokyo-shinjuku")));

        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("prefecture", "Kanagawa")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].hotelId", is("htl-hakone-onsen")));
    }

    @Test
    void filtersByMinRatingAndMultipleAmenities() throws Exception {
        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("minRating", "4.80")
                        .param("amenities", "ONSEN,SPA")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[*].guestRating", everyItem(greaterThanOrEqualTo(4.80))))
                .andExpect(jsonPath("$.items[*].hotelId", hasItem("htl-kyoto-gion")))
                .andExpect(jsonPath("$.items[*].hotelId", hasItem("htl-hakone-onsen")));
    }

    @Test
    void filtersByPriceRangeAndCancellationType() throws Exception {
        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("minPrice", "13000")
                        .param("maxPrice", "17000")
                        .param("cancellationType", "FREE_UNTIL_CUTOFF")
                        .param("currency", "JPY")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(3)))
                .andExpect(jsonPath("$.items[*].cancellationType", everyItem(is("FREE_UNTIL_CUTOFF"))));
    }

    @Test
    void supportsSortingAndPagination() throws Exception {
        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("sort", "PRICE_ASC")
                        .param("page", "0")
                        .param("size", "3")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(3)))
                .andExpect(jsonPath("$.totalElements", is(8)))
                .andExpect(jsonPath("$.totalPages", is(3)))
                .andExpect(jsonPath("$.items[0].hotelId", is("htl-fukuoka-hakata")));

        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("sort", "PRICE_DESC")
                        .param("page", "0")
                        .param("size", "2")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].hotelId", is("htl-kyoto-gion")));

        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("sort", "RATING_DESC")
                        .param("page", "1")
                        .param("size", "3")
                        .param("checkIn", checkIn.toString())
                        .param("checkOut", checkOut.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(3)))
                .andExpect(jsonPath("$.page", is(1)));
    }

    @Test
    void rejectsInvalidDateRangeWith400() throws Exception {
        mockMvc.perform(get("/api/v1/search/hotels")
                        .param("checkIn", checkOut.toString())
                        .param("checkOut", checkIn.toString()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("VALIDATION_ERROR")));
    }
}
