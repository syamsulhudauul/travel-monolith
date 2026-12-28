package com.tabitravel.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HotelRepository extends JpaRepository<HotelEntity, String>, JpaSpecificationExecutor<HotelEntity> {

    @Query("""
            SELECT DISTINCT h FROM HotelEntity h
            LEFT JOIN FETCH h.amenities
            LEFT JOIN FETCH h.roomTypes rt
            LEFT JOIN FETCH rt.ratePlans
            WHERE h.id = :hotelId AND h.active = true
            """)
    Optional<HotelEntity> findActiveDetailById(@Param("hotelId") String hotelId);

    @Query("""
            SELECT DISTINCT h FROM HotelEntity h
            LEFT JOIN FETCH h.amenities
            WHERE h.id = :hotelId AND h.active = true
            """)
    Optional<HotelEntity> findActiveWithAmenitiesById(@Param("hotelId") String hotelId);

    @Query("""
            SELECT DISTINCT h FROM HotelEntity h
            LEFT JOIN FETCH h.amenities
            WHERE h.active = true
            ORDER BY h.id ASC
            """)
    List<HotelEntity> findAllActiveWithAmenities();

    @Query("""
            SELECT DISTINCT h FROM HotelEntity h
            LEFT JOIN FETCH h.amenities
            LEFT JOIN FETCH h.roomTypes rt
            LEFT JOIN FETCH rt.ratePlans
            WHERE h.active = true
            ORDER BY h.id ASC
            """)
    List<HotelEntity> findAllActiveFullGraph();

    @Query("""
            SELECT DISTINCT h FROM HotelEntity h
            LEFT JOIN FETCH h.amenities
            WHERE h.id IN :hotelIds
            """)
    List<HotelEntity> findByIdInWithAmenities(@Param("hotelIds") List<String> hotelIds);
}
