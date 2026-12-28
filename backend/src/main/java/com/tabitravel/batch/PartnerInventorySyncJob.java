package com.tabitravel.batch;

import com.tabitravel.inventory.InventoryService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.function.IntConsumer;

@Service
public class PartnerInventorySyncJob {

    public static final int DEFAULT_CHUNK_SIZE = 50;

    private final BatchCheckpointRepository checkpointRepository;
    private final InventoryService inventoryService;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public PartnerInventorySyncJob(
            BatchCheckpointRepository checkpointRepository,
            InventoryService inventoryService,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.checkpointRepository = checkpointRepository;
        this.inventoryService = inventoryService;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    public record SyncResult(long newlyProcessed, long totalProcessed, String lastCursor, String status) {
    }

    public SyncResult sync(String jobName, String partitionKey, List<PartnerInventoryItem> items) {
        return sync(jobName, partitionKey, items, DEFAULT_CHUNK_SIZE, chunkIndex -> {});
    }

    public SyncResult sync(
            String jobName,
            String partitionKey,
            List<PartnerInventoryItem> items,
            int chunkSize,
            IntConsumer afterChunkHook
    ) {
        int effectiveChunkSize = Math.max(1, chunkSize);
        List<PartnerInventoryItem> sorted = items.stream()
                .sorted(Comparator.comparing(PartnerInventoryItem::cursor))
                .toList();

        BatchCheckpointId checkpointId = new BatchCheckpointId(jobName, partitionKey);
        BatchCheckpointEntity existing = checkpointRepository.findById(checkpointId).orElse(null);

        String resumeCursor = existing != null ? existing.getLastCursor() : null;

        List<PartnerInventoryItem> remaining = sorted.stream()
                .filter(item -> resumeCursor == null || item.cursor().compareTo(resumeCursor) > 0)
                .toList();

        if (remaining.isEmpty()) {
            long total = existing != null ? existing.getProcessedCount() : 0L;
            String lastCursor = existing != null ? existing.getLastCursor() : null;
            String status = existing != null ? existing.getStatus() : "COMPLETED";
            return new SyncResult(0L, total, lastCursor, status);
        }

        long newlyProcessed = 0;
        int chunkIndex = 0;
        for (int start = 0; start < remaining.size(); start += effectiveChunkSize) {
            int end = Math.min(remaining.size(), start + effectiveChunkSize);
            List<PartnerInventoryItem> chunk = remaining.subList(start, end);
            boolean isLastChunk = end == remaining.size();

            transactionTemplate.executeWithoutResult(status -> {
                for (PartnerInventoryItem item : chunk) {
                    inventoryService.upsertInventory(
                            item.hotelId(),
                            item.roomTypeId(),
                            item.stayDate(),
                            item.totalRooms(),
                            item.nightlyRateJpy()
                    );
                }

                BatchCheckpointEntity cp = checkpointRepository.findById(checkpointId)
                        .orElseGet(() -> new BatchCheckpointEntity(
                                checkpointId, null, 0L, "RUNNING", clock.instant()));
                String lastCursorInChunk = chunk.get(chunk.size() - 1).cursor();
                cp.advance(lastCursorInChunk, chunk.size(), isLastChunk, clock.instant());
                checkpointRepository.save(cp);
            });

            newlyProcessed += chunk.size();
            afterChunkHook.accept(chunkIndex++);
        }

        BatchCheckpointEntity finalCp = checkpointRepository.findById(checkpointId).orElseThrow();
        return new SyncResult(
                newlyProcessed,
                finalCp.getProcessedCount(),
                finalCp.getLastCursor(),
                finalCp.getStatus()
        );
    }
}
