package com.tabitravel.booking;

import com.tabitravel.payment.ConfirmBookingRequest;
import com.tabitravel.payment.PaymentConfirmationCoordinator;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
public class BookingController {

    private static final String HEADER_IDEMPOTENCY_KEY = "Idempotency-Key";
    private static final String HEADER_CALLER_ID = "X-Caller-Id";
    private static final String HEADER_CORRELATION_ID = "X-Correlation-Id";
    private static final String HEADER_REPLAYED = "X-Idempotency-Replayed";

    private final BookingService bookingService;
    private final PaymentConfirmationCoordinator paymentCoordinator;

    public BookingController(
            BookingService bookingService,
            PaymentConfirmationCoordinator paymentCoordinator
    ) {
        this.bookingService = bookingService;
        this.paymentCoordinator = paymentCoordinator;
    }

    @PostMapping("/holds")
    public ResponseEntity<BookingDto> createHold(
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @RequestHeader(value = HEADER_CALLER_ID, defaultValue = "web-client") String callerId,
            @Valid @RequestBody CreateHoldRequest request
    ) {
        BookingService.ResultWithReplay<BookingDto> result =
                bookingService.createHold(request, callerId, idempotencyKey);
        if (result.replayed()) {
            return ResponseEntity.ok()
                    .header(HEADER_REPLAYED, "true")
                    .body(result.value());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result.value());
    }

    @PostMapping("/{bookingId}/confirm")
    public ResponseEntity<BookingDto> confirmBooking(
            @PathVariable String bookingId,
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @RequestHeader(value = HEADER_CALLER_ID, defaultValue = "web-client") String callerId,
            @RequestHeader(value = HEADER_CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody ConfirmBookingRequest request
    ) {
        BookingService.ResultWithReplay<BookingDto> result =
                paymentCoordinator.confirmBooking(bookingId, callerId, idempotencyKey, request, correlationId);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (result.replayed()) {
            builder.header(HEADER_REPLAYED, "true");
        }
        return builder.body(result.value());
    }

    @PostMapping("/{bookingId}/cancel")
    public ResponseEntity<CancelBookingResponse> cancelBooking(
            @PathVariable String bookingId,
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @RequestHeader(value = HEADER_CALLER_ID, defaultValue = "web-client") String callerId,
            @RequestHeader(value = HEADER_CORRELATION_ID, required = false) String correlationId,
            @RequestBody(required = false) CancelBookingRequest request
    ) {
        String reason = request != null ? request.reason() : null;
        BookingService.ResultWithReplay<CancelBookingResponse> result =
                bookingService.cancelBooking(bookingId, callerId, idempotencyKey, reason, correlationId);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (result.replayed()) {
            builder.header(HEADER_REPLAYED, "true");
        }
        return builder.body(result.value());
    }

    @GetMapping("/{bookingId}")
    public ResponseEntity<BookingDto> getBooking(@PathVariable String bookingId) {
        return ResponseEntity.ok(bookingService.getBooking(bookingId));
    }

    @GetMapping
    public ResponseEntity<BookingListResponse> listBookingsByGuestEmail(
            @RequestParam("guestEmail") String guestEmail
    ) {
        return ResponseEntity.ok(bookingService.listByGuestEmail(guestEmail));
    }
}
