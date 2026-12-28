package dedup

import (
	"context"
	"sync"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
)

// Record represents the persisted deduplication state for a single eventId.
type Record struct {
	EventID       string
	BookingID     string
	EventType     domain.EventType
	Status        domain.DeliveryStatus
	ProviderMsgID string
	UpdatedAt     time.Time
}

// Store defines the idempotency and per-booking state contract.
// Production deployments can swap MemoryStore for a Postgres or SQLite implementation
// backed by a UNIQUE(event_id) constraint and a booking_cancellations table.
type Store interface {
	// Claim records an eventId as PENDING if unseen.
	// If the eventId was already SENT or RECONCILED, alreadySent is true.
	Claim(ctx context.Context, eventID, bookingID string, eventType domain.EventType) (alreadySent bool, err error)

	// MarkSent marks an eventId as durably delivered with the provider's message ID.
	MarkSent(ctx context.Context, eventID, providerMsgID string) error

	// Lookup returns the current deduplication record for an eventId, if present.
	Lookup(ctx context.Context, eventID string) (Record, bool, error)

	// IsBookingCancelled reports whether BOOKING_CANCELLED has already been processed for bookingID.
	IsBookingCancelled(ctx context.Context, bookingID string) (bool, error)

	// MarkBookingCancelled records that bookingID has been cancelled so delayed confirmations are suppressed.
	MarkBookingCancelled(ctx context.Context, bookingID string) error
}

// MemoryStore is a thread-safe in-memory Store implementation suitable for
// single-instance edge workers, tests, and local development.
type MemoryStore struct {
	mu        sync.RWMutex
	events    map[string]Record
	cancelled map[string]time.Time
}

// NewMemoryStore initializes an empty MemoryStore.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		events:    make(map[string]Record),
		cancelled: make(map[string]time.Time),
	}
}

func (s *MemoryStore) Claim(ctx context.Context, eventID, bookingID string, eventType domain.EventType) (bool, error) {
	if err := ctx.Err(); err != nil {
		return false, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	if rec, ok := s.events[eventID]; ok {
		if rec.Status == domain.StatusSent || rec.Status == domain.StatusReconciled {
			return true, nil
		}
	}

	s.events[eventID] = Record{
		EventID:   eventID,
		BookingID: bookingID,
		EventType: eventType,
		Status:    domain.StatusPending,
		UpdatedAt: time.Now().UTC(),
	}
	return false, nil
}

func (s *MemoryStore) MarkSent(ctx context.Context, eventID, providerMsgID string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	rec := s.events[eventID]
	rec.EventID = eventID
	rec.Status = domain.StatusSent
	rec.ProviderMsgID = providerMsgID
	rec.UpdatedAt = time.Now().UTC()
	s.events[eventID] = rec
	return nil
}

func (s *MemoryStore) Lookup(ctx context.Context, eventID string) (Record, bool, error) {
	if err := ctx.Err(); err != nil {
		return Record{}, false, err
	}
	s.mu.RLock()
	defer s.mu.RUnlock()

	rec, ok := s.events[eventID]
	return rec, ok, nil
}

func (s *MemoryStore) IsBookingCancelled(ctx context.Context, bookingID string) (bool, error) {
	if err := ctx.Err(); err != nil {
		return false, err
	}
	s.mu.RLock()
	defer s.mu.RUnlock()

	_, ok := s.cancelled[bookingID]
	return ok, nil
}

func (s *MemoryStore) MarkBookingCancelled(ctx context.Context, bookingID string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	s.cancelled[bookingID] = time.Now().UTC()
	return nil
}
