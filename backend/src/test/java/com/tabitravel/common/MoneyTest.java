package com.tabitravel.common;

import com.tabitravel.common.money.FxSnapshot;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.port.MoneyDto;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Currency;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MoneyTest {

    @Test
    void scaleNormalizedEqualityAndHashCode() {
        Money m1 = Money.of("24500.0", "JPY");
        Money m2 = Money.of("24500.00", "JPY");

        assertThat(m1).isEqualTo(m2);
        assertThat(m1.hashCode()).isEqualTo(m2.hashCode());
    }

    @Test
    void rejectsMixedCurrencyArithmetic() {
        Money jpy = Money.jpy(10000);
        Money usd = Money.of("50.00", "USD");

        assertThatThrownBy(() -> jpy.add(usd)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> jpy.subtract(usd)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> jpy.compareTo(usd)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void convertsJpyToUsdAndIdrWithHalfUpRounding() {
        Instant captured = Instant.parse("2026-12-28T00:00:00Z");
        Money jpy = Money.jpy(24500);

        FxSnapshot usdFx = new FxSnapshot(Currency.getInstance("USD"), new BigDecimal("0.006600"), 2, captured);
        Money usd = usdFx.convertFromJpy(jpy);
        assertThat(usd.toDto()).isEqualTo(new MoneyDto("161.70", "USD"));

        FxSnapshot idrFx = new FxSnapshot(Currency.getInstance("IDR"), new BigDecimal("104.500000"), 0, captured);
        Money idr = idrFx.convertFromJpy(jpy);
        assertThat(idr.amount()).isEqualByComparingTo("2560250");
        assertThat(idr.currency().getCurrencyCode()).isEqualTo("IDR");
    }
}
