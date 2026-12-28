package com.tabitravel.search;

import com.tabitravel.catalog.HotelRepository;
import com.tabitravel.common.port.CacheMetricsPort;
import com.tabitravel.common.port.SearchCache;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@SpringBootTest
@ActiveProfiles("test")
class SearchCacheCoalescingTest {

    @Autowired
    private HotelSearchService hotelSearchService;

    @Autowired
    private SearchCache searchCache;

    @Autowired
    private CacheMetricsPort cacheMetricsPort;

    @MockitoSpyBean
    private HotelRepository hotelRepository;

    @Test
    @SuppressWarnings("unchecked")
    void coalescesTenConcurrentColdMissesIntoSingleDbLoadAndSubsequentCallHitsCache() throws Exception {
        searchCache.invalidatePrefix("search:hotels:");
        long hitsBefore = cacheMetricsPort.getHits();
        long missesBefore = cacheMetricsPort.getMisses();

        LocalDate checkIn = LocalDate.now().plusDays(20);
        LocalDate checkOut = checkIn.plusDays(2);
        HotelSearchQuery query = new HotelSearchQuery(
                "Tokyo", null, checkIn, checkOut, 2, 1,
                null, null, null, List.of(), null, "JPY",
                SearchSort.RECOMMENDED, 0, 12
        );

        int threads = 10;
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);

        List<HotelSearchResponse> responses = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(threads)) {
            List<Callable<HotelSearchResponse>> tasks = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                tasks.add(() -> {
                    ready.countDown();
                    start.await();
                    return hotelSearchService.search(query);
                });
            }

            List<Future<HotelSearchResponse>> futures = new ArrayList<>();
            for (Callable<HotelSearchResponse> task : tasks) {
                futures.add(pool.submit(task));
            }
            ready.await();
            start.countDown();

            for (Future<HotelSearchResponse> future : futures) {
                responses.add(future.get());
            }
        }

        assertThat(responses).hasSize(threads);
        assertThat(responses).allSatisfy(r -> assertThat(r.items()).hasSize(1));
        verify(hotelRepository, times(1)).findAll(any(Specification.class));

        assertThat(cacheMetricsPort.getMisses() - missesBefore).isEqualTo(1);
        assertThat(cacheMetricsPort.getHits() - hitsBefore).isEqualTo(9);

        HotelSearchResponse subsequent = hotelSearchService.search(query);
        assertThat(subsequent.cacheStatus()).isEqualTo("HIT");
        verify(hotelRepository, times(1)).findAll(any(Specification.class));
    }
}
