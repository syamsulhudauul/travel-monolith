package com.tabitravel.batch;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class BatchCheckpointId implements Serializable {

    @Column(name = "job_name", length = 64, nullable = false)
    private String jobName;

    @Column(name = "partition_key", length = 64, nullable = false)
    private String partitionKey;

    protected BatchCheckpointId() {
    }

    public BatchCheckpointId(String jobName, String partitionKey) {
        this.jobName = jobName;
        this.partitionKey = partitionKey;
    }

    public String getJobName() {
        return jobName;
    }

    public String getPartitionKey() {
        return partitionKey;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof BatchCheckpointId that)) return false;
        return Objects.equals(jobName, that.jobName) && Objects.equals(partitionKey, that.partitionKey);
    }

    @Override
    public int hashCode() {
        return Objects.hash(jobName, partitionKey);
    }
}
