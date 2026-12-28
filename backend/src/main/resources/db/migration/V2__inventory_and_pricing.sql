CREATE TABLE room_inventory (
    id VARCHAR(128) PRIMARY KEY,
    hotel_id VARCHAR(64) NOT NULL REFERENCES hotels(id),
    room_type_id VARCHAR(64) NOT NULL REFERENCES room_types(id),
    stay_date DATE NOT NULL,
    total_rooms INT NOT NULL,
    available_rooms INT NOT NULL CHECK (available_rooms >= 0),
    held_rooms INT NOT NULL DEFAULT 0 CHECK (held_rooms >= 0),
    nightly_rate_jpy NUMERIC(14,2) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (room_type_id, stay_date)
);

CREATE INDEX idx_room_inventory_hotel_date ON room_inventory (hotel_id, stay_date);
CREATE INDEX idx_room_inventory_room_date ON room_inventory (room_type_id, stay_date);

CREATE TABLE promotions (
    code VARCHAR(32) PRIMARY KEY,
    description VARCHAR(255) NOT NULL,
    discount_percent NUMERIC(5,2) NOT NULL,
    max_discount_jpy NUMERIC(14,2) NOT NULL,
    min_nights INT NOT NULL DEFAULT 1,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    valid_from DATE NOT NULL,
    valid_until DATE NOT NULL
);

CREATE TABLE fx_rates (
    currency VARCHAR(3) PRIMARY KEY,
    rate_from_jpy NUMERIC(16,6) NOT NULL,
    scale_digits INT NOT NULL,
    captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
