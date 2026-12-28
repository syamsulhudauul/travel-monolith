package com.tabitravel.payment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WebhookEventRepository extends JpaRepository<WebhookEventEntity, String> {

    List<WebhookEventEntity> findByProcessingStatusOrderByUpdatedAtAsc(WebhookProcessingStatus processingStatus);
}
