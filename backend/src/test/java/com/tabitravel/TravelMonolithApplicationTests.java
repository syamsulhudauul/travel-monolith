package com.tabitravel;

import com.tabitravel.common.TestQueryCounterConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestQueryCounterConfig.class)
class TravelMonolithApplicationTests {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void flywayMigratesAndSeedsEightHotelsAndLabRoom() {
        Integer hotelCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM hotels", Integer.class);
        Integer labRoomCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM room_types WHERE id = 'rt-lab-last-room' AND is_lab_room = TRUE",
                Integer.class
        );
        Integer labInventoryDays = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM room_inventory WHERE room_type_id = 'rt-lab-last-room' AND available_rooms = 1",
                Integer.class
        );

        assertThat(hotelCount).isEqualTo(8);
        assertThat(labRoomCount).isEqualTo(1);
        assertThat(labInventoryDays).isEqualTo(90);
    }

    @Test
    void healthEndpointReturnsUp() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.dependencies.database").value("UP"))
                .andExpect(jsonPath("$.dependencies.cache").value("memory"));
    }
}
