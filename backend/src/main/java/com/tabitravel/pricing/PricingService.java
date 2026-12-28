package com.tabitravel.pricing;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.money.FxSnapshot;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import com.tabitravel.common.time.CancellationCutoffResolver;
import com.tabitravel.common.time.Stay;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class PricingService {

    private record InventoryNight(LocalDate stayDate, int availableRooms, BigDecimal nightlyRateJpy) {
    }

    private record ComputedQuote(
            String quoteId,
            Money subtotal,
            Money taxes,
            Money discount,
            Money total,
            FxSnapshot fxSnapshot,
            String promoApplied,
            boolean availabilityOk,
            Instant freeCancellationCutoffUtc,
            String termsSummary
    ) {
    }

    private final CatalogQueryPort catalogQueryPort;
    private final PromotionRepository promotionRepository;
    private final FxRateRepository fxRateRepository;
    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;

    public PricingService(
            CatalogQueryPort catalogQueryPort,
            PromotionRepository promotionRepository,
            FxRateRepository fxRateRepository,
            JdbcTemplate jdbcTemplate,
            Clock clock
    ) {
        this.catalogQueryPort = catalogQueryPort;
        this.promotionRepository = promotionRepository;
        this.fxRateRepository = fxRateRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public FxSnapshot loadFxSnapshot(String currencyCode) {
        String normalized = (currencyCode == null || currencyCode.isBlank())
                ? "JPY"
                : currencyCode.trim().toUpperCase(Locale.ROOT);
        FxRateEntity entity = fxRateRepository.findById(normalized)
                .orElseThrow(() -> new DomainException(
                        ErrorCode.VALIDATION_ERROR,
                        "Unsupported currency: " + normalized,
                        Map.of("currency", normalized)
                ));
        return new FxSnapshot(
                Currency.getInstance(entity.getCurrency()),
                entity.getRateFromJpy(),
                entity.getScaleDigits(),
                entity.getCapturedAt()
        );
    }

    @Transactional(readOnly = true)
    public PricingQuoteResult calculateQuote(PricingQuoteRequest request) {
        ComputedQuote computed = computeQuote(
                request.hotelId(),
                request.roomTypeId(),
                request.ratePlanId(),
                request.checkIn(),
                request.checkOut(),
                request.rooms(),
                request.guests(),
                request.currency(),
                request.promoCode()
        );
        return new PricingQuoteResult(
                computed.quoteId(),
                computed.subtotal().toDto(),
                computed.taxes().toDto(),
                computed.discount().toDto(),
                computed.total().toDto(),
                computed.fxSnapshot().rateFromJpy(),
                computed.fxSnapshot().capturedAt(),
                computed.promoApplied(),
                computed.freeCancellationCutoffUtc()
        );
    }

    @Transactional(readOnly = true)
    public QuoteValidateResponse validateQuote(QuoteValidateRequest request) {
        ComputedQuote computed = computeQuote(
                request.hotelId(),
                request.roomTypeId(),
                request.ratePlanId(),
                request.checkIn(),
                request.checkOut(),
                request.rooms(),
                request.guests(),
                request.currency(),
                request.promoCode()
        );

        boolean priceChanged = false;
        MoneyDto previousTotal = null;
        if (request.expectedTotalAmount() != null && !request.expectedTotalAmount().isBlank()) {
            BigDecimal expectedAmount;
            try {
                expectedAmount = new BigDecimal(request.expectedTotalAmount().trim());
            } catch (NumberFormatException ex) {
                throw new DomainException(ErrorCode.VALIDATION_ERROR, "Invalid expectedTotalAmount format");
            }
            Money expectedMoney = Money.of(expectedAmount, computed.fxSnapshot().targetCurrency());
            priceChanged = expectedMoney.amount().compareTo(computed.total().amount()) != 0;
            previousTotal = expectedMoney.toDto();
        }

        boolean valid = computed.availabilityOk() && !priceChanged;
        Instant expiresAt = Instant.now(clock).plus(Duration.ofMinutes(15));

        return new QuoteValidateResponse(
                computed.quoteId(),
                valid,
                priceChanged,
                previousTotal,
                computed.total().toDto(),
                computed.discount().toDto(),
                computed.promoApplied(),
                computed.availabilityOk(),
                computed.freeCancellationCutoffUtc(),
                computed.termsSummary(),
                expiresAt
        );
    }

    private ComputedQuote computeQuote(
            String hotelId,
            String roomTypeId,
            String ratePlanId,
            LocalDate checkIn,
            LocalDate checkOut,
            int rooms,
            int guests,
            String currency,
            String promoCode
    ) {
        if (rooms < 1 || guests < 1) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "rooms and guests must be at least 1");
        }
        Stay stay = new Stay(checkIn, checkOut);

        CatalogHotelSummary hotel = catalogQueryPort.findHotelById(hotelId)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Hotel not found: " + hotelId));
        CatalogRoomSummary roomType = catalogQueryPort.findRoomTypeById(roomTypeId)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Room type not found: " + roomTypeId));
        if (!roomType.hotelId().equals(hotel.hotelId())) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Room type does not belong to hotel");
        }
        CatalogRatePlanSummary ratePlan = catalogQueryPort.findRatePlanById(ratePlanId)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Rate plan not found: " + ratePlanId));
        if (!ratePlan.roomTypeId().equals(roomType.roomTypeId())) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Rate plan does not belong to room type");
        }

        FxSnapshot fxSnapshot = loadFxSnapshot(currency);

        List<InventoryNight> nights = jdbcTemplate.query(
                """
                SELECT stay_date, available_rooms, nightly_rate_jpy
                FROM room_inventory
                WHERE room_type_id = ? AND stay_date >= ? AND stay_date < ?
                ORDER BY stay_date ASC
                """,
                (rs, rowNum) -> new InventoryNight(
                        rs.getObject("stay_date", LocalDate.class),
                        rs.getInt("available_rooms"),
                        rs.getBigDecimal("nightly_rate_jpy")
                ),
                roomTypeId,
                stay.checkIn(),
                stay.checkOut()
        );

        if (nights.size() < stay.nights()) {
            throw new DomainException(
                    ErrorCode.SOLD_OUT,
                    "Inventory not available for all requested dates",
                    Map.of("roomTypeId", roomTypeId, "requestedNights", stay.nights(), "availableNights", nights.size())
            );
        }

        boolean availabilityOk = nights.stream().allMatch(n -> n.availableRooms() >= rooms);

        BigDecimal perRoomSubtotalJpy = BigDecimal.ZERO;
        for (InventoryNight night : nights) {
            BigDecimal adjustedNight = night.nightlyRateJpy()
                    .multiply(ratePlan.priceMultiplier())
                    .setScale(0, RoundingMode.HALF_UP);
            perRoomSubtotalJpy = perRoomSubtotalJpy.add(adjustedNight);
        }

        BigDecimal subtotalJpy = perRoomSubtotalJpy.multiply(BigDecimal.valueOf(rooms));
        BigDecimal taxesJpy = subtotalJpy.multiply(ratePlan.taxRate()).setScale(0, RoundingMode.HALF_UP);

        BigDecimal discountJpy = BigDecimal.ZERO;
        String appliedPromoCode = null;
        if (promoCode != null && !promoCode.isBlank()) {
            String normalizedPromo = promoCode.trim().toUpperCase(Locale.ROOT);
            PromotionEntity promo = promotionRepository.findById(normalizedPromo)
                    .orElseThrow(() -> new DomainException(
                            ErrorCode.VALIDATION_ERROR,
                            "Unknown promotion code: " + normalizedPromo,
                            Map.of("promoCode", normalizedPromo)
                    ));

            LocalDate today = LocalDate.now(clock);
            if (!promo.isActive() || today.isBefore(promo.getValidFrom()) || today.isAfter(promo.getValidUntil())) {
                throw new DomainException(
                        ErrorCode.VALIDATION_ERROR,
                        "Promotion code is not active for the current date: " + normalizedPromo,
                        Map.of("promoCode", normalizedPromo)
                );
            }
            if (stay.nights() < promo.getMinNights()) {
                throw new DomainException(
                        ErrorCode.VALIDATION_ERROR,
                        "Promotion requires at least " + promo.getMinNights() + " nights",
                        Map.of("promoCode", normalizedPromo, "minNights", promo.getMinNights(), "nights", stay.nights())
                );
            }

            BigDecimal rawDiscount = subtotalJpy
                    .multiply(promo.getDiscountPercent())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
            BigDecimal maxCap = promo.getMaxDiscountJpy().setScale(0, RoundingMode.HALF_UP);
            discountJpy = rawDiscount.min(maxCap);
            appliedPromoCode = promo.getCode();
        }

        BigDecimal totalJpy = subtotalJpy.add(taxesJpy).subtract(discountJpy).max(BigDecimal.ZERO);

        Money subtotal = fxSnapshot.convertFromJpy(Money.jpy(subtotalJpy));
        Money taxes = fxSnapshot.convertFromJpy(Money.jpy(taxesJpy));
        Money discount = fxSnapshot.convertFromJpy(Money.jpy(discountJpy));
        Money total = fxSnapshot.convertFromJpy(Money.jpy(totalJpy));

        Instant cutoffUtc = CancellationCutoffResolver.resolveCutoffUtc(
                stay.checkIn(),
                ratePlan.freeCancelDaysBefore(),
                ratePlan.freeCancelCutoffHour(),
                ZoneId.of(hotel.timezone())
        );

        String termsSummary = switch (ratePlan.cancellationType()) {
            case "FREE_UNTIL_CUTOFF" -> "Free cancellation until " + cutoffUtc;
            case "PARTIAL_REFUND" -> ratePlan.partialRefundPercent() + "% refund after cutoff (" + cutoffUtc + ")";
            default -> "Non-refundable rate plan";
        };

        return new ComputedQuote(
                "qt-" + UUID.randomUUID(),
                subtotal,
                taxes,
                discount,
                total,
                fxSnapshot,
                appliedPromoCode,
                availabilityOk,
                cutoffUtc,
                termsSummary
        );
    }
}
