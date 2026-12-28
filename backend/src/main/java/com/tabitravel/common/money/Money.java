package com.tabitravel.common.money;

import com.tabitravel.common.port.MoneyDto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.Objects;

/**
 * Pure immutable monetary value object with scale-normalized equality.
 */
public final class Money implements Comparable<Money> {

    private final BigDecimal amount;
    private final Currency currency;

    private Money(BigDecimal amount, Currency currency) {
        this.amount = Objects.requireNonNull(amount, "amount must not be null");
        this.currency = Objects.requireNonNull(currency, "currency must not be null");
    }

    public static Money of(BigDecimal amount, Currency currency) {
        return new Money(amount, currency);
    }

    public static Money of(String amount, String currencyCode) {
        Objects.requireNonNull(amount, "amount must not be null");
        Objects.requireNonNull(currencyCode, "currencyCode must not be null");
        return new Money(new BigDecimal(amount), Currency.getInstance(currencyCode));
    }

    public static Money jpy(long amount) {
        return new Money(BigDecimal.valueOf(amount), Currency.getInstance("JPY"));
    }

    public static Money jpy(BigDecimal amount) {
        return new Money(amount, Currency.getInstance("JPY"));
    }

    public BigDecimal amount() {
        return amount;
    }

    public Currency currency() {
        return currency;
    }

    public Money add(Money other) {
        requireSameCurrency(other);
        return new Money(this.amount.add(other.amount), this.currency);
    }

    public Money subtract(Money other) {
        requireSameCurrency(other);
        return new Money(this.amount.subtract(other.amount), this.currency);
    }

    public Money multiply(BigDecimal factor, int scale) {
        Objects.requireNonNull(factor, "factor must not be null");
        BigDecimal scaled = this.amount.multiply(factor).setScale(scale, RoundingMode.HALF_UP);
        return new Money(scaled, this.currency);
    }

    public Money scaled(int scale) {
        return new Money(this.amount.setScale(scale, RoundingMode.HALF_UP), this.currency);
    }

    public MoneyDto toDto() {
        int scale = Math.max(0, currency.getDefaultFractionDigits());
        return new MoneyDto(amount.setScale(scale, RoundingMode.HALF_UP).toPlainString(), currency.getCurrencyCode());
    }

    private void requireSameCurrency(Money other) {
        Objects.requireNonNull(other, "other money must not be null");
        if (!this.currency.equals(other.currency)) {
            throw new IllegalArgumentException(
                    "Currency mismatch: " + this.currency.getCurrencyCode() + " vs " + other.currency.getCurrencyCode()
            );
        }
    }

    @Override
    public int compareTo(Money other) {
        requireSameCurrency(other);
        return this.amount.compareTo(other.amount);
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof Money other)) {
            return false;
        }
        return this.currency.equals(other.currency) && this.amount.compareTo(other.amount) == 0;
    }

    @Override
    public int hashCode() {
        BigDecimal normalized = amount.compareTo(BigDecimal.ZERO) == 0
                ? BigDecimal.ZERO
                : amount.stripTrailingZeros();
        return Objects.hash(normalized, currency);
    }

    @Override
    public String toString() {
        return amount.toPlainString() + " " + currency.getCurrencyCode();
    }
}
