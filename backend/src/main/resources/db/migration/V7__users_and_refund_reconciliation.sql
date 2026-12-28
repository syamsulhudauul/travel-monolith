-- Portable Flyway migration for PostgreSQL 16 and H2 2.x (MODE=PostgreSQL).

CREATE TABLE users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL
);

ALTER TABLE webhook_events ADD COLUMN processing_status VARCHAR(32) DEFAULT 'COMPLETED' NOT NULL;
ALTER TABLE webhook_events ADD COLUMN retry_count INT DEFAULT 0 NOT NULL;
ALTER TABLE webhook_events ADD COLUMN last_error TEXT;
ALTER TABLE webhook_events ADD COLUMN updated_at TIMESTAMP;
