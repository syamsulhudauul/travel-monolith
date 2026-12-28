package com.tabitravel.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RatePlanRepository extends JpaRepository<RatePlanEntity, String> {

    @Query("SELECT rp FROM RatePlanEntity rp JOIN FETCH rp.roomType WHERE rp.id = :ratePlanId")
    Optional<RatePlanEntity> findByIdWithRoomType(@Param("ratePlanId") String ratePlanId);
}
