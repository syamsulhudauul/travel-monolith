package com.tabitravel.ops;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import com.tabitravel.inventory.LockStrategy;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=25")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpsLabTest {

    @TestConfiguration
    static class StubPortsConfig {
        @Bean
        @Primary
        CatalogQueryPort opsCatalogPort() {
            return new CatalogQueryPort() {
                @Override
                public Optional<CatalogHotelSummary> findHotelById(String hotelId) {
                    return Optional.of(new CatalogHotelSummary(
                            hotelId, "shinjuku", "Shinjuku Grand Horizon", "Tokyo", "Tokyo",
                            "Asia/Tokyo", 5, new BigDecimal("4.8"), 10, "", List.of(), List.of()
                    ));
                }

                @Override
                public List<CatalogHotelSummary> findAllActiveHotels() {
                    return List.of();
                }

                @Override
                public Optional<CatalogRoomSummary> findRoomTypeById(String roomTypeId) {
                    return Optional.of(new CatalogRoomSummary(
                            roomTypeId, "htl-tokyo-shinjuku", "LAB-LAST-ROOM", "Lab Suite",
                            "desc", 2, "Queen", 28, 1, true
                    ));
                }

                @Override
                public Optional<CatalogRatePlanSummary> findRatePlanById(String ratePlanId) {
                    return Optional.of(new CatalogRatePlanSummary(
                            ratePlanId, "rt-lab-last-room", "Lab Flex", "ROOM_ONLY",
                            "FREE_UNTIL_CUTOFF", 1, 18, 0, BigDecimal.ONE, new BigDecimal("0.1000")
                    ));
                }
            };
        }

        @Bean
        @Primary
        PricingQuotePort opsPricingPort() {
            return (PricingQuoteRequest req) -> new PricingQuoteResult(
                    UUID.randomUUID().toString(),
                    new MoneyDto("32000.00", req.currency()),
                    new MoneyDto("3200.00", req.currency()),
                    new MoneyDto("0.00", req.currency()),
                    new MoneyDto("35200.00", req.currency()),
                    BigDecimal.ONE,
                    Instant.now(),
                    null,
                    Instant.now().plusSeconds(86400)
            );
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void metricsSummaryAndSimulateLastRoomRaceEndpointWorkEndToEnd() throws Exception {
        mockMvc.perform(get("/api/v1/ops/metrics-summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outboxPendingCount").isNumber())
                .andExpect(jsonPath("$.activeHoldsCount").isNumber())
                .andExpect(jsonPath("$.confirmedBookingsCount").isNumber());

        SimulateRaceRequest req = new SimulateRaceRequest(
                "rt-lab-last-room",
                LocalDate.of(2027, 10, 15),
                12,
                LockStrategy.CONDITIONAL
        );

        MvcResult result = mockMvc.perform(post("/api/v1/ops/simulate-last-room-race")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();

        SimulateRaceResponse resp = objectMapper.readValue(
                result.getResponse().getContentAsString(), SimulateRaceResponse.class);
        assertThat(resp.requested()).isEqualTo(12);
        assertThat(resp.succeeded()).isEqualTo(1);
        assertThat(resp.soldOut()).isEqualTo(11);
        assertThat(resp.errors()).isZero();
        assertThat(resp.oversold()).isZero();
        assertThat(resp.outcomes()).hasSize(12);
    }
}
