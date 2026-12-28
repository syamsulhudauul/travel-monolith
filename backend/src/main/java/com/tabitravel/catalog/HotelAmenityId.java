package com.tabitravel.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class HotelAmenityId implements Serializable {

    @Column(name = "hotel_id", length = 64, nullable = false)
    private String hotelId;

    @Column(name = "amenity_code", length = 64, nullable = false)
    private String amenityCode;

    protected HotelAmenityId() {
    }

    public HotelAmenityId(String hotelId, String amenityCode) {
        this.hotelId = hotelId;
        this.amenityCode = amenityCode;
    }

    public String getHotelId() {
        return hotelId;
    }

    public String getAmenityCode() {
        return amenityCode;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof HotelAmenityId other)) {
            return false;
        }
        return Objects.equals(hotelId, other.hotelId) && Objects.equals(amenityCode, other.amenityCode);
    }

    @Override
    public int hashCode() {
        return Objects.hash(hotelId, amenityCode);
    }
}
