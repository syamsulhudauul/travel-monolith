package com.tabitravel.pricing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "promotions")
public class PromotionEntity {

    @Id
    @Column(name = "code", length = 32, nullable = false)
    private String code;

    @Column(name = "description", length = 255, nullable = false)
    private String description;

    @Column(name = "discount_percent", precision = 5, scale = 2, nullable = false)
    private BigDecimal discountPercent;

    @Column(name = "max_discount_jpy", precision = 14, scale = 2, nullable = false)
    private BigDecimal maxDiscountJpy;

    @Column(name = "min_nights", nullable = false)
    private int minNights;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "valid_from", nullable = false)
    private LocalDate validFrom;

    @Column(name = "valid_until", nullable = false)
    private LocalDate validUntil;

    protected PromotionEntity() {
    }

    public String getCode() {
        return code;
    }

    public String getDescription() {
        return description;
    }

    public BigDecimal getDiscountPercent() {
        return discountPercent;
    }

    public BigDecimal getMaxDiscountJpy() {
        return maxDiscountJpy;
    }

    public int getMinNights() {
        return minNights;
    }

    public boolean isActive() {
        return active;
    }

    public LocalDate getValidFrom() {
        return validFrom;
    }

    public LocalDate getValidUntil() {
        return validUntil;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof PromotionEntity other)) {
            return false;
        }
        return code != null && code.equals(other.code);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(code);
    }
}
