package com.tabitravel.pricing;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FxRateRepository extends JpaRepository<FxRateEntity, String> {
}
