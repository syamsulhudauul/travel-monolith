package dedup

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
)

// PostgresStore is a production shared SQL Store adapter backed by PostgreSQL via database/sql.
// Callers using DEDUP_STORE_MODE=postgres must register a PostgreSQL database/sql driver
// (for example, `import _ "github.com/jackc/pgx/v5/stdlib"`).
type PostgresStore struct {
	db *sql.DB
}

// NewPostgresStore constructs a PostgresStore wrapping an existing *sql.DB pool.
func NewPostgresStore(db *sql.DB) (*PostgresStore, error) {
	if db == nil {
		return nil, errors.New("postgres db must not be nil")
	}
	return &PostgresStore{db: db}, nil
}

// EnsureSchema creates the deduplication and cancellation suppression tables if they do not exist.
func (s *PostgresStore) EnsureSchema(ctx context.Context) error {
	const ddl = `
CREATE TABLE IF NOT EXISTS notification_dedup (
	event_id TEXT PRIMARY KEY,
	booking_id TEXT NOT NULL,
	event_type TEXT NOT NULL,
	status TEXT NOT NULL,
	provider_msg_id TEXT NOT NULL DEFAULT '',
	updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_cancelled_bookings (
	booking_id TEXT PRIMARY KEY,
	cancelled_at TIMESTAMPTZ NOT NULL
);`
	if _, err := s.db.ExecContext(ctx, ddl); err != nil {
		return fmt.Errorf("ensure dedup schema: %w", err)
	}
	return nil
}

func (s *PostgresStore) Claim(ctx context.Context, eventID, bookingID string, eventType domain.EventType) (bool, error) {
	now := time.Now().UTC()
	res, err := s.db.ExecContext(ctx, `
INSERT INTO notification_dedup (event_id, booking_id, event_type, status, provider_msg_id, updated_at)
VALUES ($1, $2, $3, $4, '', $5)
ON CONFLICT (event_id) DO NOTHING`,
		eventID, bookingID, string(eventType), string(domain.StatusPending), now,
	)
	if err != nil {
		return false, fmt.Errorf("claim event %q: %w", eventID, err)
	}

	rowsAffected, err := res.RowsAffected()
	if err == nil && rowsAffected > 0 {
		return false, nil
	}

	var statusStr string
	err = s.db.QueryRowContext(ctx, `
SELECT status FROM notification_dedup WHERE event_id = $1`,
		eventID,
	).Scan(&statusStr)
	if err != nil {
		return false, fmt.Errorf("lookup existing claim %q: %w", eventID, err)
	}

	status := domain.DeliveryStatus(statusStr)
	if status == domain.StatusSent || status == domain.StatusReconciled {
		return true, nil
	}

	if _, err := s.db.ExecContext(ctx, `
UPDATE notification_dedup
SET booking_id = $2, event_type = $3, status = $4, updated_at = $5
WHERE event_id = $1 AND status NOT IN ('SENT', 'RECONCILED')`,
		eventID, bookingID, string(eventType), string(domain.StatusPending), now,
	); err != nil {
		return false, fmt.Errorf("refresh pending claim %q: %w", eventID, err)
	}

	return false, nil
}

func (s *PostgresStore) MarkSent(ctx context.Context, eventID, providerMsgID string) error {
	now := time.Now().UTC()
	if _, err := s.db.ExecContext(ctx, `
INSERT INTO notification_dedup (event_id, booking_id, event_type, status, provider_msg_id, updated_at)
VALUES ($1, '', '', $2, $3, $4)
ON CONFLICT (event_id) DO UPDATE
SET status = EXCLUDED.status,
    provider_msg_id = EXCLUDED.provider_msg_id,
    updated_at = EXCLUDED.updated_at`,
		eventID, string(domain.StatusSent), providerMsgID, now,
	); err != nil {
		return fmt.Errorf("mark sent %q: %w", eventID, err)
	}
	return nil
}

func (s *PostgresStore) Lookup(ctx context.Context, eventID string) (Record, bool, error) {
	var rec Record
	var eventTypeStr, statusStr string
	err := s.db.QueryRowContext(ctx, `
SELECT event_id, booking_id, event_type, status, provider_msg_id, updated_at
FROM notification_dedup
WHERE event_id = $1`,
		eventID,
	).Scan(&rec.EventID, &rec.BookingID, &eventTypeStr, &statusStr, &rec.ProviderMsgID, &rec.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return Record{}, false, nil
	}
	if err != nil {
		return Record{}, false, fmt.Errorf("lookup event %q: %w", eventID, err)
	}
	rec.EventType = domain.EventType(eventTypeStr)
	rec.Status = domain.DeliveryStatus(statusStr)
	return rec, true, nil
}

func (s *PostgresStore) IsBookingCancelled(ctx context.Context, bookingID string) (bool, error) {
	var marker int
	err := s.db.QueryRowContext(ctx, `
SELECT 1 FROM notification_cancelled_bookings WHERE booking_id = $1`,
		bookingID,
	).Scan(&marker)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("check booking cancelled %q: %w", bookingID, err)
	}
	return true, nil
}

func (s *PostgresStore) MarkBookingCancelled(ctx context.Context, bookingID string) error {
	now := time.Now().UTC()
	if _, err := s.db.ExecContext(ctx, `
INSERT INTO notification_cancelled_bookings (booking_id, cancelled_at)
VALUES ($1, $2)
ON CONFLICT (booking_id) DO NOTHING`,
		bookingID, now,
	); err != nil {
		return fmt.Errorf("mark booking cancelled %q: %w", bookingID, err)
	}
	return nil
}
