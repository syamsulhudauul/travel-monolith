package com.tabitravel.booking;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;

@Entity
@Table(name = "bookings")
public class BookingEntity {

    @Id
    @Column(name = "id", length = 64, nullable = false)
    private String id;

    @Column(name = "booking_reference", length = 32, nullable = false, unique = true)
    private String bookingReference;

    @Column(name = "hotel_id", length = 64, nullable = false)
    private String hotelId;

    @Column(name = "room_type_id", length = 64, nullable = false)
    private String roomTypeId;

    @Column(name = "rate_plan_id", length = 64, nullable = false)
    private String ratePlanId;

    @Column(name = "check_in", nullable = false)
    private LocalDate checkIn;

    @Column(name = "check_out", nullable = false)
    private LocalDate checkOut;

    @Column(name = "rooms_count", nullable = false)
    private int roomsCount;

    @Column(name = "guests_count", nullable = false)
    private int guestsCount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private BookingStatus status;

    @Column(name = "guest_name", length = 128, nullable = false)
    private String guestName;

    @Column(name = "guest_email", length = 255, nullable = false)
    private String guestEmail;

    @Column(name = "currency", length = 3, nullable = false)
    private String currency;

    @Column(name = "subtotal_amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal subtotalAmount;

    @Column(name = "tax_amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal taxAmount;

    @Column(name = "discount_amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal discountAmount;

    @Column(name = "total_amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal totalAmount;

    @Column(name = "fx_rate_applied", precision = 16, scale = 6, nullable = false)
    private BigDecimal fxRateApplied;

    @Column(name = "promo_code", length = 32)
    private String promoCode;

    @Column(name = "cancellation_type", length = 32, nullable = false)
    private String cancellationType;

    @Column(name = "free_cancellation_cutoff_utc")
    private Instant freeCancellationCutoffUtc;

    @Column(name = "hold_expires_at")
    private Instant holdExpiresAt;

    @Column(name = "payment_attempt_id", length = 64)
    private String paymentAttemptId;

    @Column(name = "owner_user_id", length = 128)
    private String ownerUserId;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected BookingEntity() {
    }

    public BookingEntity(
            String id,
            String bookingReference,
            String hotelId,
            String roomTypeId,
            String ratePlanId,
            LocalDate checkIn,
            LocalDate checkOut,
            int roomsCount,
            int guestsCount,
            BookingStatus status,
            String guestName,
            String guestEmail,
            String currency,
            BigDecimal subtotalAmount,
            BigDecimal taxAmount,
            BigDecimal discountAmount,
            BigDecimal totalAmount,
            BigDecimal fxRateApplied,
            String promoCode,
            String cancellationType,
            Instant freeCancellationCutoffUtc,
            Instant holdExpiresAt,
            Instant now
    ) {
        this.id = id;
        this.bookingReference = bookingReference;
        this.hotelId = hotelId;
        this.roomTypeId = roomTypeId;
        this.ratePlanId = ratePlanId;
        this.checkIn = checkIn;
        this.checkOut = checkOut;
        this.roomsCount = roomsCount;
        this.guestsCount = guestsCount;
        this.status = status;
        this.guestName = guestName;
        this.guestEmail = guestEmail;
        this.currency = currency;
        this.subtotalAmount = subtotalAmount;
        this.taxAmount = taxAmount;
        this.discountAmount = discountAmount;
        this.totalAmount = totalAmount;
        this.fxRateApplied = fxRateApplied;
        this.promoCode = promoCode;
        this.cancellationType = cancellationType;
        this.freeCancellationCutoffUtc = freeCancellationCutoffUtc;
        this.holdExpiresAt = holdExpiresAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void markPaymentPending(String attemptId, Instant now) {
        if (this.status != BookingStatus.HOLD) {
            throw new DomainException(
                    ErrorCode.INVALID_STATE,
                    "Cannot start payment from status " + this.status,
                    Map.of("bookingId", id, "status", status.name())
            );
        }
        if (this.holdExpiresAt != null && !now.isBefore(this.holdExpiresAt)) {
            throw new DomainException(
                    ErrorCode.HOLD_EXPIRED,
                    "Booking hold has expired",
                    Map.of("bookingId", id, "holdExpiresAt", holdExpiresAt.toString())
            );
        }
        this.status = BookingStatus.PAYMENT_PENDING;
        this.paymentAttemptId = attemptId;
        this.updatedAt = now;
    }

    public void returnToHoldAfterDecline(Instant now) {
        if (this.status != BookingStatus.PAYMENT_PENDING) {
            throw new DomainException(
                    ErrorCode.INVALID_STATE,
                    "Cannot return to HOLD from status " + this.status,
                    Map.of("bookingId", id, "status", status.name())
            );
        }
        this.status = BookingStatus.HOLD;
        this.updatedAt = now;
    }

    public void confirm(Instant now) {
        if (this.status != BookingStatus.PAYMENT_PENDING) {
            throw new DomainException(
                    ErrorCode.INVALID_STATE,
                    "Cannot confirm booking from status " + this.status,
                    Map.of("bookingId", id, "status", status.name())
            );
        }
        this.status = BookingStatus.CONFIRMED;
        this.updatedAt = now;
    }

    public void expire(Instant now) {
        if (this.status != BookingStatus.HOLD && this.status != BookingStatus.PAYMENT_PENDING) {
            throw new DomainException(
                    ErrorCode.INVALID_STATE,
                    "Cannot expire booking from status " + this.status,
                    Map.of("bookingId", id, "status", status.name())
            );
        }
        this.status = BookingStatus.EXPIRED;
        this.updatedAt = now;
    }

    public void cancel(Instant now) {
        if (this.status != BookingStatus.HOLD && this.status != BookingStatus.CONFIRMED) {
            throw new DomainException(
                    ErrorCode.INVALID_STATE,
                    "Cannot cancel booking from status " + this.status,
                    Map.of("bookingId", id, "status", status.name())
            );
        }
        this.status = BookingStatus.CANCELLED;
        this.updatedAt = now;
    }

    public String getId() {
        return id;
    }

    public String getBookingReference() {
        return bookingReference;
    }

    public String getHotelId() {
        return hotelId;
    }

    public String getRoomTypeId() {
        return roomTypeId;
    }

    public String getRatePlanId() {
        return ratePlanId;
    }

    public LocalDate getCheckIn() {
        return checkIn;
    }

    public LocalDate getCheckOut() {
        return checkOut;
    }

    public int getRoomsCount() {
        return roomsCount;
    }

    public int getGuestsCount() {
        return guestsCount;
    }

    public BookingStatus getStatus() {
        return status;
    }

    public String getGuestName() {
        return guestName;
    }

    public String getGuestEmail() {
        return guestEmail;
    }

    public String getCurrency() {
        return currency;
    }

    public BigDecimal getSubtotalAmount() {
        return subtotalAmount;
    }

    public BigDecimal getTaxAmount() {
        return taxAmount;
    }

    public BigDecimal getDiscountAmount() {
        return discountAmount;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public BigDecimal getFxRateApplied() {
        return fxRateApplied;
    }

    public String getPromoCode() {
        return promoCode;
    }

    public String getCancellationType() {
        return cancellationType;
    }

    public Instant getFreeCancellationCutoffUtc() {
        return freeCancellationCutoffUtc;
    }

    public Instant getHoldExpiresAt() {
        return holdExpiresAt;
    }

    public String getPaymentAttemptId() {
        return paymentAttemptId;
    }

    public String getOwnerUserId() {
        return ownerUserId;
    }

    public void setOwnerUserId(String ownerUserId) {
        this.ownerUserId = ownerUserId;
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
