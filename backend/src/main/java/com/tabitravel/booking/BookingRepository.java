package com.tabitravel.booking;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface BookingRepository extends JpaRepository<BookingEntity, String> {

    List<BookingEntity> findByGuestEmailOrderByCreatedAtDesc(String guestEmail);

    List<BookingEntity> findByOwnerUserIdOrderByCreatedAtDesc(String ownerUserId);

    @Query("""
            SELECT b
              FROM BookingEntity b
             WHERE b.status IN :statuses
               AND b.holdExpiresAt IS NOT NULL
               AND b.holdExpiresAt < :now
             ORDER BY b.holdExpiresAt ASC
            """)
    List<BookingEntity> findExpiredHolds(
            @Param("statuses") List<BookingStatus> statuses,
            @Param("now") Instant now
    );

    long countByStatus(BookingStatus status);
}
