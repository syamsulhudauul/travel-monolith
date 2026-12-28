package com.tabitravel.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RoomTypeRepository extends JpaRepository<RoomTypeEntity, String> {

    @Query("SELECT rt FROM RoomTypeEntity rt JOIN FETCH rt.hotel WHERE rt.id = :roomTypeId")
    Optional<RoomTypeEntity> findByIdWithHotel(@Param("roomTypeId") String roomTypeId);
}
