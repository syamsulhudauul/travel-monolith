package com.tabitravel.inventory;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.time.Stay;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class InventoryService {

    private final RoomInventoryRepository inventoryRepository;

    public InventoryService(RoomInventoryRepository inventoryRepository) {
        this.inventoryRepository = inventoryRepository;
    }

    /**
     * Reserves rooms for every night in deterministic ascending stay_date order.
     * Must be called inside an active transaction so any SOLD_OUT rolls back prior nights.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Map<LocalDate, BigDecimal> reserveNights(
            String roomTypeId,
            Stay stay,
            int rooms,
            LockStrategy lockStrategy
    ) {
        if (rooms <= 0) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "rooms must be positive");
        }
        LockStrategy effectiveStrategy = lockStrategy != null ? lockStrategy : LockStrategy.CONDITIONAL;
        Map<LocalDate, BigDecimal> nightlyRates = new LinkedHashMap<>();

        for (LocalDate stayDate : stay.datesInOrder()) {
            BigDecimal rate = switch (effectiveStrategy) {
                case CONDITIONAL -> reserveSingleNightConditionally(roomTypeId, stayDate, rooms);
                case PESSIMISTIC -> reserveSingleNightPessimistically(roomTypeId, stayDate, rooms);
            };
            nightlyRates.put(stayDate, rate);
        }
        return nightlyRates;
    }

    private BigDecimal reserveSingleNightConditionally(String roomTypeId, LocalDate stayDate, int rooms) {
        int updated = inventoryRepository.reserveConditionally(roomTypeId, stayDate, rooms);
        if (updated != 1) {
            throw soldOut(roomTypeId, stayDate);
        }
        return inventoryRepository.findByRoomTypeIdAndStayDate(roomTypeId, stayDate)
                .map(RoomInventoryEntity::getNightlyRateJpy)
                .orElseThrow(() -> soldOut(roomTypeId, stayDate));
    }

    private BigDecimal reserveSingleNightPessimistically(String roomTypeId, LocalDate stayDate, int rooms) {
        RoomInventoryEntity row = inventoryRepository.findForUpdate(roomTypeId, stayDate)
                .orElseThrow(() -> soldOut(roomTypeId, stayDate));
        if (!row.canReserve(rooms)) {
            throw soldOut(roomTypeId, stayDate);
        }
        row.decrementForHold(rooms);
        inventoryRepository.saveAndFlush(row);
        return row.getNightlyRateJpy();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void releaseHoldNights(String roomTypeId, Stay stay, int rooms) {
        for (LocalDate stayDate : stay.datesInOrder()) {
            inventoryRepository.releaseHold(roomTypeId, stayDate, rooms);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void releaseConfirmedNights(String roomTypeId, Stay stay, int rooms) {
        for (LocalDate stayDate : stay.datesInOrder()) {
            inventoryRepository.releaseConfirmed(roomTypeId, stayDate, rooms);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void finalizeConfirmedHold(String roomTypeId, Stay stay, int rooms) {
        for (LocalDate stayDate : stay.datesInOrder()) {
            inventoryRepository.finalizeConfirmedHold(roomTypeId, stayDate, rooms);
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void ensureLabInventoryAvailable(String roomTypeId, LocalDate stayDate, int rooms) {
        ensureLabInventoryAvailable("htl-tokyo-shinjuku", roomTypeId, stayDate, rooms);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void ensureLabInventoryAvailable(String hotelId, String roomTypeId, LocalDate stayDate, int rooms) {
        RoomInventoryEntity existing = inventoryRepository.findByRoomTypeIdAndStayDate(roomTypeId, stayDate)
                .orElse(null);
        if (existing != null) {
            existing.resetForLab(rooms);
            inventoryRepository.saveAndFlush(existing);
            return;
        }
        String id = "inv-" + roomTypeId + "-" + stayDate;
        RoomInventoryEntity created = new RoomInventoryEntity(
                id,
                hotelId,
                roomTypeId,
                stayDate,
                rooms,
                rooms,
                0,
                new BigDecimal("32000.00")
        );
        inventoryRepository.saveAndFlush(created);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void upsertInventory(
            String hotelId,
            String roomTypeId,
            LocalDate stayDate,
            int totalRooms,
            BigDecimal nightlyRateJpy
    ) {
        RoomInventoryEntity existing = inventoryRepository.findByRoomTypeIdAndStayDate(roomTypeId, stayDate)
                .orElse(null);
        if (existing != null) {
            existing.syncFromPartner(totalRooms, nightlyRateJpy);
            inventoryRepository.save(existing);
            return;
        }
        String id = "inv-" + roomTypeId + "-" + stayDate;
        RoomInventoryEntity created = new RoomInventoryEntity(
                id,
                hotelId,
                roomTypeId,
                stayDate,
                totalRooms,
                totalRooms,
                0,
                nightlyRateJpy
        );
        inventoryRepository.save(created);
    }

    @Transactional(readOnly = true)
    public int getAvailableRooms(String roomTypeId, LocalDate stayDate) {
        return inventoryRepository.findByRoomTypeIdAndStayDate(roomTypeId, stayDate)
                .map(RoomInventoryEntity::getAvailableRooms)
                .orElse(0);
    }

    private DomainException soldOut(String roomTypeId, LocalDate stayDate) {
        return new DomainException(
                ErrorCode.SOLD_OUT,
                "Requested rooms are sold out for " + roomTypeId + " on " + stayDate,
                Map.of("roomTypeId", roomTypeId, "stayDate", stayDate.toString())
        );
    }
}
