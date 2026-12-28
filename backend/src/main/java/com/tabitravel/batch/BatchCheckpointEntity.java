package com.tabitravel.batch;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "batch_checkpoints")
public class BatchCheckpointEntity {

    @EmbeddedId
    private BatchCheckpointId id;

    @Column(name = "last_cursor", length = 128)
    private String lastCursor;

    @Column(name = "processed_count", nullable = false)
    private long processedCount;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected BatchCheckpointEntity() {
    }

    public BatchCheckpointEntity(
            BatchCheckpointId id,
            String lastCursor,
            long processedCount,
            String status,
            Instant updatedAt
    ) {
        this.id = id;
        this.lastCursor = lastCursor;
        this.processedCount = processedCount;
        this.status = status;
        this.updatedAt = updatedAt;
    }

    public BatchCheckpointId getId() {
        return id;
    }

    public String getLastCursor() {
        return lastCursor;
    }

    public long getProcessedCount() {
        return processedCount;
    }

    public String getStatus() {
        return status;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void advance(String cursor, int chunkCount, boolean completed, Instant now) {
        this.lastCursor = cursor;
        this.processedCount += chunkCount;
        this.status = completed ? "COMPLETED" : "RUNNING";
        this.updatedAt = now;
    }

    public void markFailed(Instant now) {
        this.status = "FAILED";
        this.updatedAt = now;
    }
}
