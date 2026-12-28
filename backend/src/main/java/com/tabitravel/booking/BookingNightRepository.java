package com.tabitravel.booking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BookingNightRepository extends JpaRepository<BookingNightEntity, String> {

    List<BookingNightEntity> findByBookingIdOrderByStayDateAsc(String bookingId);
}
