CREATE TABLE hotels (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(128) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    prefecture VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Tokyo',
    star_rating INT NOT NULL,
    guest_rating NUMERIC(3,2) NOT NULL,
    review_count INT NOT NULL DEFAULT 0,
    thumbnail_url VARCHAR(512) NOT NULL,
    images_json TEXT NOT NULL,
    highlights_json TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE room_types (
    id VARCHAR(64) PRIMARY KEY,
    hotel_id VARCHAR(64) NOT NULL REFERENCES hotels(id),
    code VARCHAR(64) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    max_guests INT NOT NULL,
    bed_config VARCHAR(128) NOT NULL,
    size_sqm INT NOT NULL,
    total_rooms INT NOT NULL,
    is_lab_room BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (hotel_id, code)
);

CREATE TABLE rate_plans (
    id VARCHAR(64) PRIMARY KEY,
    room_type_id VARCHAR(64) NOT NULL REFERENCES room_types(id),
    name VARCHAR(255) NOT NULL,
    board_type VARCHAR(64) NOT NULL,
    cancellation_type VARCHAR(32) NOT NULL,
    free_cancel_days_before INT NOT NULL,
    free_cancel_cutoff_hour INT NOT NULL,
    partial_refund_percent INT NOT NULL DEFAULT 0,
    price_multiplier NUMERIC(6,4) NOT NULL DEFAULT 1.0000,
    tax_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1000
);

CREATE TABLE hotel_amenities (
    hotel_id VARCHAR(64) NOT NULL REFERENCES hotels(id),
    amenity_code VARCHAR(64) NOT NULL,
    PRIMARY KEY (hotel_id, amenity_code)
);

CREATE TABLE reviews (
    id VARCHAR(64) PRIMARY KEY,
    hotel_id VARCHAR(64) NOT NULL REFERENCES hotels(id),
    guest_name VARCHAR(128) NOT NULL,
    rating NUMERIC(3,2) NOT NULL,
    title VARCHAR(255) NOT NULL,
    comment TEXT NOT NULL,
    stayed_at DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
