package dedup_test

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/tabitravel/notification-worker/internal/dedup"
	"github.com/tabitravel/notification-worker/internal/domain"
)

func TestFileStorePersistsAcrossRestart(t *testing.T) {
	ctx := context.Background()
	statePath := filepath.Join(t.TempDir(), "nested", "dedup-state.json")

	store1, err := dedup.NewFileStore(statePath)
	if err != nil {
		t.Fatalf("NewFileStore(store1) error = %v", err)
	}

	alreadySent, err := store1.Claim(ctx, "evt-1", "bkg-1", domain.EventBookingConfirmed)
	if err != nil {
		t.Fatalf("Claim(evt-1) error = %v", err)
	}
	if alreadySent {
		t.Fatal("expected evt-1 not already sent on first claim")
	}

	if err := store1.MarkSent(ctx, "evt-1", "smtp-msg-1"); err != nil {
		t.Fatalf("MarkSent(evt-1) error = %v", err)
	}
	if err := store1.MarkBookingCancelled(ctx, "bkg-1"); err != nil {
		t.Fatalf("MarkBookingCancelled(bkg-1) error = %v", err)
	}

	// Simulate worker restart with a brand new FileStore from the same path.
	store2, err := dedup.NewFileStore(statePath)
	if err != nil {
		t.Fatalf("NewFileStore(store2) error = %v", err)
	}

	alreadySent, err = store2.Claim(ctx, "evt-1", "bkg-1", domain.EventBookingConfirmed)
	if err != nil {
		t.Fatalf("Claim(evt-1) after restart error = %v", err)
	}
	if !alreadySent {
		t.Fatal("expected evt-1 to be deduplicated after restart")
	}

	rec, ok, err := store2.Lookup(ctx, "evt-1")
	if err != nil {
		t.Fatalf("Lookup(evt-1) error = %v", err)
	}
	if !ok || rec.Status != domain.StatusSent || rec.ProviderMsgID != "smtp-msg-1" {
		t.Fatalf("unexpected persisted record: ok=%v rec=%+v", ok, rec)
	}

	cancelled, err := store2.IsBookingCancelled(ctx, "bkg-1")
	if err != nil {
		t.Fatalf("IsBookingCancelled(bkg-1) error = %v", err)
	}
	if !cancelled {
		t.Fatal("expected bkg-1 to remain cancelled after restart")
	}
}
