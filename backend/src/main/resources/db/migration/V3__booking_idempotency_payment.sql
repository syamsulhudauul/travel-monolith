CREATE TABLE bookings (
    id VARCHAR(64) PRIMARY KEY,
    booking_reference VARCHAR(32) NOT NULL UNIQUE,
    hotel_id VARCHAR(64) NOT NULL REFERENCES hotels(id),
    room_type_id VARCHAR(64) NOT NULL REFERENCES room_types(id),
    rate_plan_id VARCHAR(64) NOT NULL REFERENCES rate_plans(id),
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    rooms_count INT NOT NULL,
    guests_count INT NOT NULL,
    status VARCHAR(32) NOT NULL,
    guest_name VARCHAR(128) NOT NULL,
    guest_email VARCHAR(255) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    subtotal_amount NUMERIC(14,2) NOT NULL,
    tax_amount NUMERIC(14,2) NOT NULL,
    discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14,2) NOT NULL,
    fx_rate_applied NUMERIC(16,6) NOT NULL,
    promo_code VARCHAR(32),
    cancellation_type VARCHAR(32) NOT NULL,
    free_cancellation_cutoff_utc TIMESTAMP,
    hold_expires_at TIMESTAMP,
    payment_attempt_id VARCHAR(64),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_bookings_guest_email ON bookings (guest_email, created_at);
CREATE INDEX idx_bookings_status_expires ON bookings (status, hold_expires_at);

CREATE TABLE booking_nights (
    id VARCHAR(128) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id),
    room_type_id VARCHAR(64) NOT NULL REFERENCES room_types(id),
    stay_date DATE NOT NULL,
    rooms_count INT NOT NULL,
    nightly_rate_jpy NUMERIC(14,2) NOT NULL,
    UNIQUE (booking_id, stay_date)
);

CREATE TABLE idempotency_records (
    id VARCHAR(64) PRIMARY KEY,
    caller_id VARCHAR(128) NOT NULL,
    operation VARCHAR(64) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    request_hash VARCHAR(128) NOT NULL,
    response_status INT NOT NULL,
    response_body TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    UNIQUE (caller_id, operation, idempotency_key)
);

CREATE TABLE payment_attempts (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id),
    provider_attempt_id VARCHAR(128) NOT NULL UNIQUE,
    provider_event_id VARCHAR(128),
    amount NUMERIC(14,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(32) NOT NULL,
    failure_reason VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
