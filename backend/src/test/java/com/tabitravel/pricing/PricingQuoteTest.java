package com.tabitravel.pricing;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class PricingQuoteTest {

    @Autowired
    private PricingService pricingService;

    private final LocalDate checkIn = LocalDate.now().plusDays(15);
    private final LocalDate checkOut2Nights = checkIn.plusDays(2);
    private final LocalDate checkOut1Night = checkIn.plusDays(1);

    @Test
    void convertsJpyUsdAndIdrWithHalfUpRounding() {
        // rt-tokyo-deluxe: 24,500 JPY/night * 2 nights * 1.0 multiplier = 49,000 subtotal + 4,900 tax = 53,900 JPY
        QuoteValidateResponse jpy = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "JPY", null, null
        ));
        assertThat(jpy.currentTotal().amount()).isEqualTo("53900");
        assertThat(jpy.currentTotal().currency()).isEqualTo("JPY");
        assertThat(jpy.valid()).isTrue();

        // USD: 53,900 * 0.006600 = 355.74 USD
        QuoteValidateResponse usd = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "USD", null, null
        ));
        assertThat(usd.currentTotal().amount()).isEqualTo("355.74");
        assertThat(usd.currentTotal().currency()).isEqualTo("USD");

        // IDR: 53,900 * 104.500000 = 5,632,550 IDR
        QuoteValidateResponse idr = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "IDR", null, null
        ));
        assertThat(new java.math.BigDecimal(idr.currentTotal().amount())).isEqualByComparingTo("5632550");
        assertThat(idr.currentTotal().currency()).isEqualTo("IDR");
    }

    @Test
    void validatesPromoEligibilityMinNightsRejectionAndMaxCap() {
        // RAKUTEN10: 10% of 49,000 = 4,900 discount -> 49,000 + 4,900 - 4,900 = 49,000 JPY
        QuoteValidateResponse rakuten = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "JPY", "rakuten10", null
        ));
        assertThat(rakuten.promoApplied()).isEqualTo("RAKUTEN10");
        assertThat(rakuten.discount().amount()).isEqualTo("4900");
        assertThat(rakuten.currentTotal().amount()).isEqualTo("49000");

        // EARLYBIRD20 requires min_nights = 2 -> rejected on 1-night stay
        assertThatThrownBy(() -> pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut1Night, 1, 2, "JPY", "EARLYBIRD20", null
        )))
                .isInstanceOf(DomainException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        // Unknown promo -> rejected
        assertThatThrownBy(() -> pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "JPY", "NOPE99", null
        )))
                .isInstanceOf(DomainException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        // SAKURA15 cap: rt-tokyo-suite 48,000 * 4 nights * 2 rooms = 384,000 JPY; 15% = 57,600 -> capped at 25,000 JPY
        QuoteValidateResponse capped = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-suite", "rp-tokyo-suite-flex",
                checkIn, checkIn.plusDays(4), 2, 2, "JPY", "SAKURA15", null
        ));
        assertThat(capped.discount().amount()).isEqualTo("25000");
    }

    @Test
    void detectsPriceDriftWithScaleNormalizedEquality() {
        // 53,900 JPY == 355.74 USD -> "355.740" vs "355.74" is scale-equal => no drift
        QuoteValidateResponse noDrift = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "USD", null, "355.740"
        ));
        assertThat(noDrift.priceChanged()).isFalse();
        assertThat(noDrift.valid()).isTrue();

        // Different amount => drift detected
        QuoteValidateResponse drifted = pricingService.validateQuote(new QuoteValidateRequest(
                "htl-tokyo-shinjuku", "rt-tokyo-deluxe", "rp-tokyo-dlx-flex",
                checkIn, checkOut2Nights, 1, 2, "USD", null, "350.00"
        ));
        assertThat(drifted.priceChanged()).isTrue();
        assertThat(drifted.valid()).isFalse();
        assertThat(drifted.previousTotal().amount()).isEqualTo("350.00");
        assertThat(drifted.currentTotal().amount()).isEqualTo("355.74");
    }
}
