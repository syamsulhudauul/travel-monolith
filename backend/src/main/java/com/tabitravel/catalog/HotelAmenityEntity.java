package com.tabitravel.catalog;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

import java.util.Objects;

@Entity
@Table(name = "hotel_amenities")
public class HotelAmenityEntity {

    @EmbeddedId
    private HotelAmenityId id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("hotelId")
    @JoinColumn(name = "hotel_id", nullable = false)
    private HotelEntity hotel;

    protected HotelAmenityEntity() {
    }

    public HotelAmenityId getId() {
        return id;
    }

    public HotelEntity getHotel() {
        return hotel;
    }

    public String getAmenityCode() {
        return id != null ? id.getAmenityCode() : null;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof HotelAmenityEntity other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
