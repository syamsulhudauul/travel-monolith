package com.tabitravel.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.Objects;

@Entity
@Table(name = "rate_plans")
public class RatePlanEntity {

    @Id
    @Column(name = "id", length = 64, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_type_id", nullable = false)
    private RoomTypeEntity roomType;

    @Column(name = "name", length = 255, nullable = false)
    private String name;

    @Column(name = "board_type", length = 64, nullable = false)
    private String boardType;

    @Column(name = "cancellation_type", length = 32, nullable = false)
    private String cancellationType;

    @Column(name = "free_cancel_days_before", nullable = false)
    private int freeCancelDaysBefore;

    @Column(name = "free_cancel_cutoff_hour", nullable = false)
    private int freeCancelCutoffHour;

    @Column(name = "partial_refund_percent", nullable = false)
    private int partialRefundPercent;

    @Column(name = "price_multiplier", precision = 6, scale = 4, nullable = false)
    private BigDecimal priceMultiplier;

    @Column(name = "tax_rate", precision = 5, scale = 4, nullable = false)
    private BigDecimal taxRate;

    protected RatePlanEntity() {
    }

    public String getId() {
        return id;
    }

    public RoomTypeEntity getRoomType() {
        return roomType;
    }

    public String getName() {
        return name;
    }

    public String getBoardType() {
        return boardType;
    }

    public String getCancellationType() {
        return cancellationType;
    }

    public int getFreeCancelDaysBefore() {
        return freeCancelDaysBefore;
    }

    public int getFreeCancelCutoffHour() {
        return freeCancelCutoffHour;
    }

    public int getPartialRefundPercent() {
        return partialRefundPercent;
    }

    public BigDecimal getPriceMultiplier() {
        return priceMultiplier;
    }

    public BigDecimal getTaxRate() {
        return taxRate;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof RatePlanEntity other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
