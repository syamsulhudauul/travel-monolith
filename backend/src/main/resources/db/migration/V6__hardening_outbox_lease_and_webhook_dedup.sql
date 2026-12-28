-- Portable Flyway migration for PostgreSQL 16 and H2 2.x (MODE=PostgreSQL).

ALTER TABLE outbox_events ADD COLUMN claimed_by VARCHAR(128);
ALTER TABLE outbox_events ADD COLUMN claimed_until TIMESTAMP;

CREATE INDEX idx_outbox_claimable ON outbox_events (status, next_attempt_at, claimed_until, created_at);

CREATE TABLE webhook_events (
    provider_event_id VARCHAR(128) PRIMARY KEY,
    provider_attempt_id VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    received_at TIMESTAMP NOT NULL
);

ALTER TABLE bookings ADD COLUMN owner_user_id VARCHAR(128);

CREATE INDEX idx_bookings_owner_created ON bookings (owner_user_id, created_at);
