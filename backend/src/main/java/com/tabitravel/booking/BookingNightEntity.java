package com.tabitravel.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "booking_nights")
public class BookingNightEntity {

    @Id
    @Column(name = "id", length = 128, nullable = false)
    private String id;

    @Column(name = "booking_id", length = 64, nullable = false)
    private String bookingId;

    @Column(name = "room_type_id", length = 64, nullable = false)
    private String roomTypeId;

    @Column(name = "stay_date", nullable = false)
    private LocalDate stayDate;

    @Column(name = "rooms_count", nullable = false)
    private int roomsCount;

    @Column(name = "nightly_rate_jpy", precision = 14, scale = 2, nullable = false)
    private BigDecimal nightlyRateJpy;

    protected BookingNightEntity() {
    }

    public BookingNightEntity(
            String id,
            String bookingId,
            String roomTypeId,
            LocalDate stayDate,
            int roomsCount,
            BigDecimal nightlyRateJpy
    ) {
        this.id = id;
        this.bookingId = bookingId;
        this.roomTypeId = roomTypeId;
        this.stayDate = stayDate;
        this.roomsCount = roomsCount;
        this.nightlyRateJpy = nightlyRateJpy;
    }

    public String getId() {
        return id;
    }

    public String getBookingId() {
        return bookingId;
    }

    public String getRoomTypeId() {
        return roomTypeId;
    }

    public LocalDate getStayDate() {
        return stayDate;
    }

    public int getRoomsCount() {
        return roomsCount;
    }

    public BigDecimal getNightlyRateJpy() {
        return nightlyRateJpy;
    }
}
