package com.tabitravel.booking;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import com.tabitravel.common.security.AuthContext;
import com.tabitravel.common.security.AuthenticatedUser;
import com.tabitravel.payment.ConfirmBookingRequest;
import com.tabitravel.payment.PaymentConfirmationCoordinator;
import jakarta.servlet.http.HttpServletRequest;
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
            HttpServletRequest httpRequest,
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @Valid @RequestBody CreateHoldRequest request
    ) {
        AuthenticatedUser user = AuthContext.requireUser(httpRequest);
        BookingService.ResultWithReplay<BookingDto> result =
                bookingService.createHold(request, user.userId(), idempotencyKey);
        if (result.replayed()) {
            return ResponseEntity.ok()
                    .header(HEADER_REPLAYED, "true")
                    .body(result.value());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result.value());
    }

    @PostMapping("/{bookingId}/confirm")
    public ResponseEntity<BookingDto> confirmBooking(
            HttpServletRequest httpRequest,
            @PathVariable String bookingId,
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @RequestHeader(value = HEADER_CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody ConfirmBookingRequest request
    ) {
        AuthenticatedUser user = AuthContext.requireUser(httpRequest);
        BookingService.ResultWithReplay<BookingDto> result =
                paymentCoordinator.confirmBooking(bookingId, user.userId(), idempotencyKey, request, correlationId);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (result.replayed()) {
            builder.header(HEADER_REPLAYED, "true");
        }
        return builder.body(result.value());
    }

    @PostMapping("/{bookingId}/cancel")
    public ResponseEntity<CancelBookingResponse> cancelBooking(
            HttpServletRequest httpRequest,
            @PathVariable String bookingId,
            @RequestHeader(HEADER_IDEMPOTENCY_KEY) String idempotencyKey,
            @RequestHeader(value = HEADER_CORRELATION_ID, required = false) String correlationId,
            @RequestBody(required = false) CancelBookingRequest request
    ) {
        AuthenticatedUser user = AuthContext.requireUser(httpRequest);
        String reason = request != null ? request.reason() : null;
        BookingService.ResultWithReplay<CancelBookingResponse> result =
                bookingService.cancelBooking(bookingId, user.userId(), idempotencyKey, reason, correlationId);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (result.replayed()) {
            builder.header(HEADER_REPLAYED, "true");
        }
        return builder.body(result.value());
    }

    @GetMapping("/{bookingId}")
    public ResponseEntity<BookingDto> getBooking(
            HttpServletRequest httpRequest,
            @PathVariable String bookingId
    ) {
        AuthenticatedUser user = AuthContext.requireUser(httpRequest);
        return ResponseEntity.ok(bookingService.getBooking(bookingId, user.userId()));
    }

    @GetMapping
    public ResponseEntity<BookingListResponse> listBookings(
            HttpServletRequest httpRequest,
            @RequestParam(value = "guestEmail", required = false) String guestEmail
    ) {
        AuthenticatedUser user = AuthContext.requireUser(httpRequest);
        if (guestEmail != null && !guestEmail.isBlank()
                && !guestEmail.trim().equalsIgnoreCase(user.email())) {
            throw new DomainException(ErrorCode.FORBIDDEN, "Cannot list bookings for another user's email");
        }
        return ResponseEntity.ok(bookingService.listByOwnerUserId(user.userId()));
    }
}
