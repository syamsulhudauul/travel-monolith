package com.tabitravel.pricing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "fx_rates")
public class FxRateEntity {

    @Id
    @Column(name = "currency", length = 3, nullable = false)
    private String currency;

    @Column(name = "rate_from_jpy", precision = 16, scale = 6, nullable = false)
    private BigDecimal rateFromJpy;

    @Column(name = "scale_digits", nullable = false)
    private int scaleDigits;

    @Column(name = "captured_at", nullable = false)
    private Instant capturedAt;

    protected FxRateEntity() {
    }

    public String getCurrency() {
        return currency;
    }

    public BigDecimal getRateFromJpy() {
        return rateFromJpy;
    }

    public int getScaleDigits() {
        return scaleDigits;
    }

    public Instant getCapturedAt() {
        return capturedAt;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof FxRateEntity other)) {
            return false;
        }
        return currency != null && currency.equals(other.currency);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(currency);
    }
}
