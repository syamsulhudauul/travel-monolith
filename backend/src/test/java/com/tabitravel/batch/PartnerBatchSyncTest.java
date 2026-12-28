package com.tabitravel.batch;

import com.tabitravel.inventory.RoomInventoryEntity;
import com.tabitravel.inventory.RoomInventoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class PartnerBatchSyncTest {

    @Autowired
    private PartnerInventorySyncJob syncJob;

    @Autowired
    private BatchCheckpointRepository checkpointRepository;

    @Autowired
    private RoomInventoryRepository inventoryRepository;

    @Test
    void midBatchCrashResumesFromCheckpointWithoutDuplicateWrites() {
        String jobName = "partner-sync-" + UUID.randomUUID().toString().substring(0, 8);
        String partitionKey = "htl-tokyo-shinjuku";
        LocalDate baseDate = LocalDate.of(2027, 9, 1);

        List<PartnerInventoryItem> items = List.of(
                new PartnerInventoryItem("c-01", partitionKey, "rt-lab-last-room", baseDate, 5, new BigDecimal("31000.00")),
                new PartnerInventoryItem("c-02", partitionKey, "rt-lab-last-room", baseDate.plusDays(1), 5, new BigDecimal("31000.00")),
                new PartnerInventoryItem("c-03", partitionKey, "rt-lab-last-room", baseDate.plusDays(2), 6, new BigDecimal("33000.00")),
                new PartnerInventoryItem("c-04", partitionKey, "rt-lab-last-room", baseDate.plusDays(3), 6, new BigDecimal("33000.00"))
        );

        // Simulate crash after chunk 0 (first 2 items)
        assertThatThrownBy(() -> syncJob.sync(jobName, partitionKey, items, 2, chunkIdx -> {
            if (chunkIdx == 0) {
                throw new IllegalStateException("Simulated worker crash after chunk 0");
            }
        })).isInstanceOf(IllegalStateException.class);

        BatchCheckpointEntity midCheckpoint = checkpointRepository
                .findById(new BatchCheckpointId(jobName, partitionKey))
                .orElseThrow();
        assertThat(midCheckpoint.getLastCursor()).isEqualTo("c-02");
        assertThat(midCheckpoint.getProcessedCount()).isEqualTo(2L);
        assertThat(midCheckpoint.getStatus()).isEqualTo("RUNNING");

        // Resume run
        PartnerInventorySyncJob.SyncResult resumed = syncJob.sync(jobName, partitionKey, items, 2, chunkIdx -> {});
        assertThat(resumed.newlyProcessed()).isEqualTo(2L);
        assertThat(resumed.totalProcessed()).isEqualTo(4L);
        assertThat(resumed.lastCursor()).isEqualTo("c-04");
        assertThat(resumed.status()).isEqualTo("COMPLETED");

        for (PartnerInventoryItem item : items) {
            RoomInventoryEntity inv = inventoryRepository
                    .findByRoomTypeIdAndStayDate(item.roomTypeId(), item.stayDate())
                    .orElseThrow();
            assertThat(inv.getTotalRooms()).isEqualTo(item.totalRooms());
            assertThat(inv.getNightlyRateJpy()).isEqualByComparingTo(item.nightlyRateJpy());
        }

        // Re-running after COMPLETED is a safe no-op
        PartnerInventorySyncJob.SyncResult rerun = syncJob.sync(jobName, partitionKey, items, 2, chunkIdx -> {});
        assertThat(rerun.newlyProcessed()).isZero();
        assertThat(rerun.totalProcessed()).isEqualTo(4L);
    }
}
