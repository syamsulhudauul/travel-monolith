package com.tabitravel.catalog;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class SeedImagePathsTest {

    @Autowired
    private HotelRepository hotelRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void allSeededHotelsUseLocalSvgImagePathsWithoutJpgOrHotelsSubdir() throws Exception {
        List<HotelEntity> hotels = hotelRepository.findAll();
        assertThat(hotels).hasSize(8);

        for (HotelEntity hotel : hotels) {
            assertThat(hotel.getThumbnailUrl())
                    .startsWith("/images/")
                    .endsWith(".svg")
                    .doesNotContain(".jpg")
                    .doesNotContain("/images/hotels/");

            List<String> images = objectMapper.readValue(
                    hotel.getImagesJson(), new TypeReference<List<String>>() {
                    });
            assertThat(images).isNotEmpty();
            for (String img : images) {
                assertThat(img)
                        .startsWith("/images/")
                        .endsWith(".svg")
                        .doesNotContain(".jpg")
                        .doesNotContain("/images/hotels/");
            }
        }
    }
}
