package com.tabitravel.inventory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "room_inventory")
public class RoomInventoryEntity {

    @Id
    @Column(name = "id", length = 128, nullable = false)
    private String id;

    @Column(name = "hotel_id", length = 64, nullable = false)
    private String hotelId;

    @Column(name = "room_type_id", length = 64, nullable = false)
    private String roomTypeId;

    @Column(name = "stay_date", nullable = false)
    private LocalDate stayDate;

    @Column(name = "total_rooms", nullable = false)
    private int totalRooms;

    @Column(name = "available_rooms", nullable = false)
    private int availableRooms;

    @Column(name = "held_rooms", nullable = false)
    private int heldRooms;

    @Column(name = "nightly_rate_jpy", precision = 14, scale = 2, nullable = false)
    private BigDecimal nightlyRateJpy;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected RoomInventoryEntity() {
    }

    public RoomInventoryEntity(
            String id,
            String hotelId,
            String roomTypeId,
            LocalDate stayDate,
            int totalRooms,
            int availableRooms,
            int heldRooms,
            BigDecimal nightlyRateJpy
    ) {
        this.id = id;
        this.hotelId = hotelId;
        this.roomTypeId = roomTypeId;
        this.stayDate = stayDate;
        this.totalRooms = totalRooms;
        this.availableRooms = availableRooms;
        this.heldRooms = heldRooms;
        this.nightlyRateJpy = nightlyRateJpy;
    }

    public String getId() {
        return id;
    }

    public String getHotelId() {
        return hotelId;
    }

    public String getRoomTypeId() {
        return roomTypeId;
    }

    public LocalDate getStayDate() {
        return stayDate;
    }

    public int getTotalRooms() {
        return totalRooms;
    }

    public int getAvailableRooms() {
        return availableRooms;
    }

    public int getHeldRooms() {
        return heldRooms;
    }

    public BigDecimal getNightlyRateJpy() {
        return nightlyRateJpy;
    }

    public long getVersion() {
        return version;
    }

    public boolean canReserve(int rooms) {
        return rooms > 0 && availableRooms >= rooms;
    }

    public void decrementForHold(int rooms) {
        if (!canReserve(rooms)) {
            throw new IllegalStateException("Insufficient available rooms for hold");
        }
        this.availableRooms -= rooms;
        this.heldRooms += rooms;
    }

    public void resetForLab(int rooms) {
        this.totalRooms = rooms;
        this.availableRooms = rooms;
        this.heldRooms = 0;
    }

    public void syncFromPartner(int totalRooms, BigDecimal nightlyRateJpy) {
        int delta = totalRooms - this.totalRooms;
        this.totalRooms = totalRooms;
        this.availableRooms = Math.max(0, this.availableRooms + delta);
        this.nightlyRateJpy = nightlyRateJpy;
    }
}
