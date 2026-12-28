package com.tabitravel.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;

import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Set;

@Entity
@Table(name = "room_types")
public class RoomTypeEntity {

    @Id
    @Column(name = "id", length = 64, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "hotel_id", nullable = false)
    private HotelEntity hotel;

    @Column(name = "code", length = 64, nullable = false)
    private String code;

    @Column(name = "name", length = 255, nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "max_guests", nullable = false)
    private int maxGuests;

    @Column(name = "bed_config", length = 128, nullable = false)
    private String bedConfig;

    @Column(name = "size_sqm", nullable = false)
    private int sizeSqm;

    @Column(name = "total_rooms", nullable = false)
    private int totalRooms;

    @Column(name = "is_lab_room", nullable = false)
    private boolean labRoom;

    @OneToMany(mappedBy = "roomType", fetch = FetchType.LAZY)
    private Set<RatePlanEntity> ratePlans = new LinkedHashSet<>();

    protected RoomTypeEntity() {
    }

    public String getId() {
        return id;
    }

    public HotelEntity getHotel() {
        return hotel;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public int getMaxGuests() {
        return maxGuests;
    }

    public String getBedConfig() {
        return bedConfig;
    }

    public int getSizeSqm() {
        return sizeSqm;
    }

    public int getTotalRooms() {
        return totalRooms;
    }

    public boolean isLabRoom() {
        return labRoom;
    }

    public Set<RatePlanEntity> getRatePlans() {
        return ratePlans;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof RoomTypeEntity other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
