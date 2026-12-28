package com.tabitravel.payment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PaymentAttemptRepository extends JpaRepository<PaymentAttemptEntity, String> {

    Optional<PaymentAttemptEntity> findByProviderAttemptId(String providerAttemptId);

    boolean existsByProviderEventId(String providerEventId);
}
