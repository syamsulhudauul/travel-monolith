package com.tabitravel.common.error;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "Validation failed"),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "Authentication required"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Access denied"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Resource not found"),
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Email already registered"),
    SOLD_OUT(HttpStatus.CONFLICT, "Requested rooms are sold out"),
    PRICE_CHANGED(HttpStatus.CONFLICT, "Quoted price has changed"),
    IDEMPOTENCY_CONFLICT(HttpStatus.CONFLICT, "Idempotency key conflict"),
    HOLD_EXPIRED(HttpStatus.CONFLICT, "Booking hold has expired"),
    VERSION_CONFLICT(HttpStatus.CONFLICT, "Optimistic lock version conflict"),
    INVALID_STATE(HttpStatus.CONFLICT, "Invalid booking state transition"),
    PAYMENT_DECLINED(HttpStatus.PAYMENT_REQUIRED, "Payment was declined"),
    PAYMENT_TIMEOUT(HttpStatus.GATEWAY_TIMEOUT, "Payment gateway timed out"),
    SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Service temporarily unavailable"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error");

    private final HttpStatus status;
    private final String defaultTitle;

    ErrorCode(HttpStatus status, String defaultTitle) {
        this.status = status;
        this.defaultTitle = defaultTitle;
    }

    public HttpStatus status() {
        return status;
    }

    public String defaultTitle() {
        return defaultTitle;
    }
}
