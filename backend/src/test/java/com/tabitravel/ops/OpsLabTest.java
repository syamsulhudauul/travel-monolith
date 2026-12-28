package com.tabitravel.ops;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.inventory.LockStrategy;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=25")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpsLabTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void metricsSummaryAndSimulateLastRoomRaceEndpointWorkEndToEnd() throws Exception {
        mockMvc.perform(get("/api/v1/ops/metrics-summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outboxPendingCount").isNumber())
                .andExpect(jsonPath("$.outboxFailedCount").isNumber())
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
