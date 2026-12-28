package com.tabitravel.inventory;

import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface RoomInventoryRepository extends JpaRepository<RoomInventoryEntity, String> {

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE RoomInventoryEntity r
               SET r.availableRooms = r.availableRooms - :rooms,
                   r.heldRooms = r.heldRooms + :rooms,
                   r.version = r.version + 1
             WHERE r.roomTypeId = :roomTypeId
               AND r.stayDate = :stayDate
               AND r.availableRooms >= :rooms
            """)
    int reserveConditionally(
            @Param("roomTypeId") String roomTypeId,
            @Param("stayDate") LocalDate stayDate,
            @Param("rooms") int rooms
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("""
            SELECT r
              FROM RoomInventoryEntity r
             WHERE r.roomTypeId = :roomTypeId
               AND r.stayDate = :stayDate
            """)
    Optional<RoomInventoryEntity> findForUpdate(
            @Param("roomTypeId") String roomTypeId,
            @Param("stayDate") LocalDate stayDate
    );

    Optional<RoomInventoryEntity> findByRoomTypeIdAndStayDate(String roomTypeId, LocalDate stayDate);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE RoomInventoryEntity r
               SET r.availableRooms = r.availableRooms + :rooms,
                   r.heldRooms = CASE WHEN r.heldRooms >= :rooms THEN r.heldRooms - :rooms ELSE 0 END,
                   r.version = r.version + 1
             WHERE r.roomTypeId = :roomTypeId
               AND r.stayDate = :stayDate
            """)
    int releaseHold(
            @Param("roomTypeId") String roomTypeId,
            @Param("stayDate") LocalDate stayDate,
            @Param("rooms") int rooms
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE RoomInventoryEntity r
               SET r.availableRooms = r.availableRooms + :rooms,
                   r.version = r.version + 1
             WHERE r.roomTypeId = :roomTypeId
               AND r.stayDate = :stayDate
            """)
    int releaseConfirmed(
            @Param("roomTypeId") String roomTypeId,
            @Param("stayDate") LocalDate stayDate,
            @Param("rooms") int rooms
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE RoomInventoryEntity r
               SET r.heldRooms = CASE WHEN r.heldRooms >= :rooms THEN r.heldRooms - :rooms ELSE 0 END,
                   r.version = r.version + 1
             WHERE r.roomTypeId = :roomTypeId
               AND r.stayDate = :stayDate
            """)
    int finalizeConfirmedHold(
            @Param("roomTypeId") String roomTypeId,
            @Param("stayDate") LocalDate stayDate,
            @Param("rooms") int rooms
    );
}
