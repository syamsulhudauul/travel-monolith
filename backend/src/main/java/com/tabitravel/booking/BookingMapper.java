package com.tabitravel.booking;

import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.outbox.OutboxWriter;
import org.springframework.stereotype.Component;

import java.math.RoundingMode;

@Component
public class BookingMapper {

    private final CatalogQueryPort catalogQueryPort;

    public BookingMapper(CatalogQueryPort catalogQueryPort) {
        this.catalogQueryPort = catalogQueryPort;
    }

    public BookingDto toDto(BookingEntity entity) {
        String hotelName = catalogQueryPort.findHotelById(entity.getHotelId())
                .map(CatalogHotelSummary::name)
                .orElse(entity.getHotelId());
        String roomTypeName = catalogQueryPort.findRoomTypeById(entity.getRoomTypeId())
                .map(CatalogRoomSummary::name)
                .orElse(entity.getRoomTypeId());
        String ratePlanName = catalogQueryPort.findRatePlanById(entity.getRatePlanId())
                .map(CatalogRatePlanSummary::name)
                .orElse(entity.getRatePlanId());

        return toDto(entity, hotelName, roomTypeName, ratePlanName);
    }

    public BookingDto toDto(
            BookingEntity entity,
            String hotelName,
            String roomTypeName,
            String ratePlanName
    ) {
        MoneyDto totalDto = new MoneyDto(
                entity.getTotalAmount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                entity.getCurrency()
        );
        return new BookingDto(
                entity.getId(),
                entity.getBookingReference(),
                entity.getHotelId(),
                hotelName,
                entity.getRoomTypeId(),
                roomTypeName,
                entity.getRatePlanId(),
                ratePlanName,
                entity.getCheckIn(),
                entity.getCheckOut(),
                entity.getRoomsCount(),
                entity.getGuestsCount(),
                entity.getStatus().name(),
                entity.getGuestName(),
                entity.getGuestEmail(),
                totalDto,
                entity.getFxRateApplied().toPlainString(),
                entity.getCancellationType(),
                entity.getFreeCancellationCutoffUtc(),
                entity.getHoldExpiresAt(),
                entity.getVersion(),
                entity.getPaymentAttemptId(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }

    public OutboxWriter.BookingEventData toOutboxData(BookingEntity entity, String refundAmount) {
        String hotelName = catalogQueryPort.findHotelById(entity.getHotelId())
                .map(CatalogHotelSummary::name)
                .orElse(entity.getHotelId());
        String roomTypeName = catalogQueryPort.findRoomTypeById(entity.getRoomTypeId())
                .map(CatalogRoomSummary::name)
                .orElse(entity.getRoomTypeId());

        return new OutboxWriter.BookingEventData(
                entity.getId(),
                entity.getBookingReference(),
                hotelName,
                roomTypeName,
                entity.getGuestName(),
                entity.getGuestEmail(),
                entity.getCheckIn().toString(),
                entity.getCheckOut().toString(),
                entity.getTotalAmount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                entity.getCurrency(),
                refundAmount
        );
    }
}
