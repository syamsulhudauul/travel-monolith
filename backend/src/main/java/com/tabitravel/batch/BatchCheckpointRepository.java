package com.tabitravel.batch;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BatchCheckpointRepository extends JpaRepository<BatchCheckpointEntity, BatchCheckpointId> {
}
