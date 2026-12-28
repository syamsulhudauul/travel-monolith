package com.tabitravel.booking;

import com.tabitravel.booking.domain.CancellationDecision;
import com.tabitravel.booking.domain.CancellationPolicy;
import com.tabitravel.booking.domain.CancellationPolicyFactory;
import com.tabitravel.booking.domain.CancellationTerms;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.money.Money;
import com.tabitravel.common.port.CatalogHotelSummary;
import com.tabitravel.common.port.CatalogQueryPort;
import com.tabitravel.common.port.CatalogRatePlanSummary;
import com.tabitravel.common.port.CatalogRoomSummary;
import com.tabitravel.common.port.MoneyDto;
import com.tabitravel.common.port.PricingQuotePort;
import com.tabitravel.common.port.PricingQuoteRequest;
import com.tabitravel.common.port.PricingQuoteResult;
import com.tabitravel.common.time.Stay;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.outbox.OutboxWriter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class BookingService {

    private static final String OP_CREATE_HOLD = "CREATE_HOLD";
    private static final String OP_CANCEL_BOOKING = "CANCEL_BOOKING";
    private static final long HOLD_TTL_MINUTES = 15L;

    private final BookingRepository bookingRepository;
    private final BookingNightRepository bookingNightRepository;
    private final InventoryService inventoryService;
    private final IdempotencyService idempotencyService;
    private final CatalogQueryPort catalogQueryPort;
    private final PricingQuotePort pricingQuotePort;
    private final OutboxWriter outboxWriter;
    private final BookingMapper bookingMapper;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public BookingService(
            BookingRepository bookingRepository,
            BookingNightRepository bookingNightRepository,
            InventoryService inventoryService,
            IdempotencyService idempotencyService,
            CatalogQueryPort catalogQueryPort,
            PricingQuotePort pricingQuotePort,
            OutboxWriter outboxWriter,
            BookingMapper bookingMapper,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.bookingRepository = bookingRepository;
        this.bookingNightRepository = bookingNightRepository;
        this.inventoryService = inventoryService;
        this.idempotencyService = idempotencyService;
        this.catalogQueryPort = catalogQueryPort;
        this.pricingQuotePort = pricingQuotePort;
        this.outboxWriter = outboxWriter;
        this.bookingMapper = bookingMapper;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    public record ResultWithReplay<T>(T value, boolean replayed) {
    }

    public ResultWithReplay<BookingDto> createHold(
            CreateHoldRequest req,
            String callerId,
            String idempotencyKey
    ) {
        String requestHash = idempotencyService.hashPayload(req);
        Optional<IdempotencyService.IdempotencyReplay> replay =
                idempotencyService.findReplay(callerId, OP_CREATE_HOLD, idempotencyKey, requestHash);
        if (replay.isPresent()) {
            BookingDto cached = idempotencyService.deserialize(replay.get().body(), BookingDto.class);
            return new ResultWithReplay<>(cached, true);
        }

        Stay stay = new Stay(req.checkIn(), req.checkOut());

        CatalogHotelSummary hotel = catalogQueryPort.findHotelById(req.hotelId())
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Hotel not found: " + req.hotelId()));
        CatalogRoomSummary roomType = catalogQueryPort.findRoomTypeById(req.roomTypeId())
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Room type not found: " + req.roomTypeId()));
        CatalogRatePlanSummary ratePlan = catalogQueryPort.findRatePlanById(req.ratePlanId())
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Rate plan not found: " + req.ratePlanId()));

        if (req.guests() > roomType.maxGuests() * req.rooms()) {
            throw new DomainException(
                    ErrorCode.VALIDATION_ERROR,
                    "Guests exceed room capacity",
                    Map.of("maxGuests", roomType.maxGuests() * req.rooms(), "requestedGuests", req.guests())
            );
        }

        PricingQuoteResult quote = pricingQuotePort.calculateQuote(new PricingQuoteRequest(
                req.hotelId(),
                req.roomTypeId(),
                req.ratePlanId(),
                req.checkIn(),
                req.checkOut(),
                req.rooms(),
                req.guests(),
                req.currency(),
                req.promoCode()
        ));

        BigDecimal quotedTotal = new BigDecimal(quote.total().amount());
        BigDecimal expectedTotal = parseAmount(req.expectedTotalAmount());
        if (quotedTotal.compareTo(expectedTotal) != 0) {
            throw new DomainException(
                    ErrorCode.PRICE_CHANGED,
                    "Quoted price has changed since checkout",
                    Map.of("currentTotal", quote.total(), "expectedTotalAmount", req.expectedTotalAmount())
            );
        }

        LockStrategy lockStrategy = req.lockStrategy() != null ? req.lockStrategy() : LockStrategy.CONDITIONAL;

        BookingDto created = transactionTemplate.execute(status -> {
            Map<LocalDate, BigDecimal> nightlyRates =
                    inventoryService.reserveNights(req.roomTypeId(), stay, req.rooms(), lockStrategy);

            Instant now = clock.instant();
            String bookingId = "bkg-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
            String reference = "TABI-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

            BookingEntity booking = new BookingEntity(
                    bookingId,
                    reference,
                    req.hotelId(),
                    req.roomTypeId(),
                    req.ratePlanId(),
                    req.checkIn(),
                    req.checkOut(),
                    req.rooms(),
                    req.guests(),
                    BookingStatus.HOLD,
                    req.guestName(),
                    req.guestEmail(),
                    quote.total().currency(),
                    new BigDecimal(quote.subtotal().amount()),
                    new BigDecimal(quote.taxes().amount()),
                    new BigDecimal(quote.discount().amount()),
                    quotedTotal,
                    quote.fxRateApplied(),
                    quote.promoApplied(),
                    ratePlan.cancellationType(),
                    quote.freeCancellationCutoffUtc(),
                    now.plus(HOLD_TTL_MINUTES, ChronoUnit.MINUTES),
                    now
            );
            booking.setOwnerUserId(callerId);
            bookingRepository.save(booking);

            List<BookingNightEntity> nights = new ArrayList<>(stay.nights());
            for (LocalDate stayDate : stay.datesInOrder()) {
                BigDecimal rate = nightlyRates.getOrDefault(stayDate, BigDecimal.ZERO);
                nights.add(new BookingNightEntity(
                        "bn-" + bookingId + "-" + stayDate,
                        bookingId,
                        req.roomTypeId(),
                        stayDate,
                        req.rooms(),
                        rate
                ));
            }
            bookingNightRepository.saveAll(nights);

            BookingDto dto = bookingMapper.toDto(booking, hotel.name(), roomType.name(), ratePlan.name());
            idempotencyService.store(callerId, OP_CREATE_HOLD, idempotencyKey, requestHash, 201, dto);
            return dto;
        });

        return new ResultWithReplay<>(created, false);
    }

    public ResultWithReplay<CancelBookingResponse> cancelBooking(
            String bookingId,
            String callerId,
            String idempotencyKey,
            String reason,
            String correlationId
    ) {
        String requestHash = idempotencyService.hashPayload(Map.of(
                "bookingId", bookingId,
                "reason", reason != null ? reason : ""
        ));
        Optional<IdempotencyService.IdempotencyReplay> replay =
                idempotencyService.findReplay(callerId, OP_CANCEL_BOOKING, idempotencyKey, requestHash);
        if (replay.isPresent()) {
            CancelBookingResponse cached = idempotencyService.deserialize(
                    replay.get().body(), CancelBookingResponse.class);
            return new ResultWithReplay<>(cached, true);
        }

        CancelBookingResponse response = transactionTemplate.execute(status -> {
            BookingEntity booking = bookingRepository.findById(bookingId)
                    .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Booking not found: " + bookingId));
            if (booking.getOwnerUserId() == null || !booking.getOwnerUserId().equals(callerId)) {
                throw new DomainException(ErrorCode.FORBIDDEN, "Booking does not belong to authenticated user");
            }

            BookingStatus previousStatus = booking.getStatus();
            int partialRefundPercent = catalogQueryPort.findRatePlanById(booking.getRatePlanId())
                    .map(CatalogRatePlanSummary::partialRefundPercent)
                    .orElse(0);

            Money paidAmount = Money.of(booking.getTotalAmount(), java.util.Currency.getInstance(booking.getCurrency()));
            CancellationTerms terms = new CancellationTerms(
                    booking.getCancellationType(),
                    booking.getFreeCancellationCutoffUtc(),
                    partialRefundPercent
            );
            CancellationPolicy policy = CancellationPolicyFactory.forType(booking.getCancellationType());
            CancellationDecision decision = policy.evaluate(paidAmount, terms, clock);

            Instant now = clock.instant();
            booking.cancel(now);
            bookingRepository.save(booking);

            Stay stay = new Stay(booking.getCheckIn(), booking.getCheckOut());
            if (previousStatus == BookingStatus.HOLD) {
                inventoryService.releaseHoldNights(booking.getRoomTypeId(), stay, booking.getRoomsCount());
            } else if (previousStatus == BookingStatus.CONFIRMED && decision instanceof CancellationDecision.Refund) {
                inventoryService.releaseConfirmedNights(booking.getRoomTypeId(), stay, booking.getRoomsCount());
            }

            String refundStr = switch (decision) {
                case CancellationDecision.Refund r ->
                        r.refundAmount().amount().setScale(2, RoundingMode.HALF_UP).toPlainString();
                case CancellationDecision.Denied ignored -> "0.00";
            };
            outboxWriter.writeBookingEvent(
                    "BOOKING_CANCELLED",
                    bookingMapper.toOutboxData(booking, refundStr),
                    correlationId
            );

            CancelBookingResponse.CancellationDecisionDto decisionDto = switch (decision) {
                case CancellationDecision.Refund r -> new CancelBookingResponse.CancellationDecisionDto(
                        "REFUND",
                        new MoneyDto(r.refundAmount().amount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                                r.refundAmount().currency().getCurrencyCode()),
                        new MoneyDto(r.penaltyAmount().amount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                                r.penaltyAmount().currency().getCurrencyCode()),
                        r.reason(),
                        r.evaluatedAt()
                );
                case CancellationDecision.Denied d -> new CancelBookingResponse.CancellationDecisionDto(
                        "DENIED",
                        new MoneyDto("0.00", booking.getCurrency()),
                        new MoneyDto(booking.getTotalAmount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                                booking.getCurrency()),
                        d.reason(),
                        d.evaluatedAt()
                );
            };

            CancelBookingResponse resp = new CancelBookingResponse(bookingMapper.toDto(booking), decisionDto);
            idempotencyService.store(callerId, OP_CANCEL_BOOKING, idempotencyKey, requestHash, 200, resp);
            return resp;
        });

        return new ResultWithReplay<>(response, false);
    }

    @Transactional(readOnly = true)
    public BookingDto getBooking(String bookingId, String ownerUserId) {
        BookingEntity booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Booking not found: " + bookingId));
        if (booking.getOwnerUserId() == null || !booking.getOwnerUserId().equals(ownerUserId)) {
            throw new DomainException(ErrorCode.FORBIDDEN, "Booking does not belong to authenticated user");
        }
        return bookingMapper.toDto(booking);
    }

    @Transactional(readOnly = true)
    public BookingListResponse listByOwnerUserId(String ownerUserId) {
        List<BookingDto> items = bookingRepository.findByOwnerUserIdOrderByCreatedAtDesc(ownerUserId).stream()
                .map(bookingMapper::toDto)
                .toList();
        return new BookingListResponse(items, items.size());
    }

    @Transactional(readOnly = true)
    public long countActiveHolds() {
        return bookingRepository.countByStatus(BookingStatus.HOLD);
    }

    @Transactional(readOnly = true)
    public long countConfirmedBookings() {
        return bookingRepository.countByStatus(BookingStatus.CONFIRMED);
    }

    private BigDecimal parseAmount(String raw) {
        try {
            return new BigDecimal(raw);
        } catch (NumberFormatException ex) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Invalid decimal amount: " + raw);
        }
    }
}
