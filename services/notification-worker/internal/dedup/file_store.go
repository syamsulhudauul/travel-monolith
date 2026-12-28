package dedup

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
)

type fileState struct {
	Records           map[string]Record `json:"records"`
	CancelledBookings map[string]bool   `json:"cancelledBookings"`
}

// FileStore is a zero-CGO durable Store implementation backed by a JSON file
// persisted via crash-safe atomic writes (temp file -> fsync -> rename -> fsync dir).
type FileStore struct {
	mu                sync.Mutex
	path              string
	records           map[string]Record
	cancelledBookings map[string]bool
}

// NewFileStore opens or initializes a FileStore at path.
// If the file does not exist yet, it starts with an empty state.
func NewFileStore(path string) (*FileStore, error) {
	if path == "" {
		return nil, errors.New("file store path must not be empty")
	}

	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("create dedup store directory %q: %w", dir, err)
	}

	store := &FileStore{
		path:              path,
		records:           make(map[string]Record),
		cancelledBookings: make(map[string]bool),
	}

	data, err := os.ReadFile(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return store, nil
		}
		return nil, fmt.Errorf("read dedup state %q: %w", path, err)
	}

	if len(data) == 0 {
		return store, nil
	}

	var state fileState
	if err := json.Unmarshal(data, &state); err != nil {
		return nil, fmt.Errorf("decode dedup state %q: %w", path, err)
	}
	if state.Records != nil {
		store.records = state.Records
	}
	if state.CancelledBookings != nil {
		store.cancelledBookings = state.CancelledBookings
	}
	return store, nil
}

func (s *FileStore) Claim(ctx context.Context, eventID, bookingID string, eventType domain.EventType) (bool, error) {
	if err := ctx.Err(); err != nil {
		return false, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	prev, hadPrev := s.records[eventID]
	if hadPrev && (prev.Status == domain.StatusSent || prev.Status == domain.StatusReconciled) {
		return true, nil
	}

	s.records[eventID] = Record{
		EventID:   eventID,
		BookingID: bookingID,
		EventType: eventType,
		Status:    domain.StatusPending,
		UpdatedAt: time.Now().UTC(),
	}
	if err := s.persistLocked(); err != nil {
		if hadPrev {
			s.records[eventID] = prev
		} else {
			delete(s.records, eventID)
		}
		return false, err
	}
	return false, nil
}

func (s *FileStore) MarkSent(ctx context.Context, eventID, providerMsgID string) error {
	if err := ctx.Err(); err != nil {
		return err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	prev, hadPrev := s.records[eventID]
	rec := prev
	rec.EventID = eventID
	rec.Status = domain.StatusSent
	rec.ProviderMsgID = providerMsgID
	rec.UpdatedAt = time.Now().UTC()
	s.records[eventID] = rec

	if err := s.persistLocked(); err != nil {
		if hadPrev {
			s.records[eventID] = prev
		} else {
			delete(s.records, eventID)
		}
		return err
	}
	return nil
}

func (s *FileStore) Lookup(ctx context.Context, eventID string) (Record, bool, error) {
	if err := ctx.Err(); err != nil {
		return Record{}, false, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	rec, ok := s.records[eventID]
	return rec, ok, nil
}

func (s *FileStore) IsBookingCancelled(ctx context.Context, bookingID string) (bool, error) {
	if err := ctx.Err(); err != nil {
		return false, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	return s.cancelledBookings[bookingID], nil
}

func (s *FileStore) MarkBookingCancelled(ctx context.Context, bookingID string) error {
	if err := ctx.Err(); err != nil {
		return err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	if s.cancelledBookings[bookingID] {
		return nil
	}

	s.cancelledBookings[bookingID] = true
	if err := s.persistLocked(); err != nil {
		delete(s.cancelledBookings, bookingID)
		return err
	}
	return nil
}

func (s *FileStore) persistLocked() error {
	payload, err := json.MarshalIndent(fileState{
		Records:           s.records,
		CancelledBookings: s.cancelledBookings,
	}, "", "  ")
	if err != nil {
		return fmt.Errorf("encode dedup state: %w", err)
	}

	dir := filepath.Dir(s.path)
	tmpFile, err := os.CreateTemp(dir, ".dedup-state-*.tmp")
	if err != nil {
		return fmt.Errorf("create temp dedup file: %w", err)
	}
	tmpPath := tmpFile.Name()

	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(tmpPath)
		}
	}()

	if _, err := tmpFile.Write(payload); err != nil {
		_ = tmpFile.Close()
		return fmt.Errorf("write temp dedup file: %w", err)
	}
	if err := tmpFile.Sync(); err != nil {
		_ = tmpFile.Close()
		return fmt.Errorf("fsync temp dedup file: %w", err)
	}
	if err := tmpFile.Close(); err != nil {
		return fmt.Errorf("close temp dedup file: %w", err)
	}

	if err := os.Rename(tmpPath, s.path); err != nil {
		return fmt.Errorf("rename dedup state file: %w", err)
	}
	cleanup = false

	dirHandle, err := os.Open(dir)
	if err != nil {
		return fmt.Errorf("open dedup dir for fsync: %w", err)
	}
	defer func() { _ = dirHandle.Close() }()

	if err := dirHandle.Sync(); err != nil {
		return fmt.Errorf("fsync dedup dir: %w", err)
	}
	return nil
}
