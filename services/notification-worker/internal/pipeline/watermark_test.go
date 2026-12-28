package pipeline_test

import (
	"context"
	"errors"
	"testing"

	"github.com/tabitravel/notification-worker/internal/consumer"
	"github.com/tabitravel/notification-worker/internal/pipeline"
)

func TestWatermarkPreventsOutOfOrderCommit(t *testing.T) {
	tracker := pipeline.NewPartitionWatermarkTracker()

	msg10 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 10, Key: "bkg-a"}
	msg11 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 11, Key: "bkg-b"}

	tracker.Track(msg10)
	tracker.Track(msg11)

	// Offset 11 finishes before offset 10 -> must NOT yield a commit candidate.
	if commitMsg := tracker.Complete(msg11); commitMsg != nil {
		t.Fatalf("expected nil commit candidate when offset 10 is still pending, got offset %d", commitMsg.Offset)
	}

	// Offset 10 finishes -> watermark must advance contiguously to offset 11.
	commitMsg := tracker.Complete(msg10)
	if commitMsg == nil {
		t.Fatal("expected non-nil commit candidate once offset 10 completed")
	}
	if commitMsg.Offset != 11 {
		t.Fatalf("expected contiguous commit watermark at offset 11, got %d", commitMsg.Offset)
	}

	// Duplicate or already-retired Track/Complete must be ignored and not block offset 12.
	tracker.Track(msg10)
	if stale := tracker.Complete(msg10); stale != nil {
		t.Fatalf("expected nil for already-retired offset 10, got %d", stale.Offset)
	}
	msg12 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 12, Key: "bkg-c"}
	tracker.Track(msg12)
	commit12 := tracker.Complete(msg12)
	if commit12 == nil || commit12.Offset != 12 {
		t.Fatalf("expected offset 12 to commit cleanly, got %+v", commit12)
	}
}

func TestWatermarkBlocksCommitWhenEarlierAborted(t *testing.T) {
	tracker := pipeline.NewPartitionWatermarkTracker()

	msg10 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 10, Key: "bkg-a"}
	msg11 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 11, Key: "bkg-b"}

	tracker.Track(msg10)
	tracker.Track(msg11)

	// Complete offset 11 while offset 10 never completes (simulating crash/shutdown abort).
	if commitMsg := tracker.Complete(msg11); commitMsg != nil {
		t.Fatalf("expected nil commit candidate when earlier offset 10 is aborted, got offset %d", commitMsg.Offset)
	}

	// Even if another later offset 12 completes, offset 11/12 must remain blocked behind 10.
	msg12 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 12, Key: "bkg-c"}
	tracker.Track(msg12)
	if commitMsg := tracker.Complete(msg12); commitMsg != nil {
		t.Fatalf("expected nil commit candidate when offset 10 is still incomplete, got offset %d", commitMsg.Offset)
	}
}

func TestWatermarkRetainsEntriesOnCommitFailure(t *testing.T) {
	tracker := pipeline.NewPartitionWatermarkTracker()
	ctx := context.Background()

	msg10 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 10, Key: "bkg-a"}
	msg11 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 11, Key: "bkg-b"}

	tracker.Track(msg10)
	tracker.Track(msg11)

	var committed []int64
	commitErr := errors.New("broker unavailable")

	// First commit on offset 10 fails -> offset 10 must remain unretired in the queue.
	highest, err := tracker.CommitCompleted(ctx, msg10, func(_ context.Context, target consumer.Message) error {
		return commitErr
	})
	if !errors.Is(err, commitErr) {
		t.Fatalf("expected commit error, got %v", err)
	}
	if highest == nil || highest.Offset != 10 {
		t.Fatalf("expected commit candidate offset 10, got %+v", highest)
	}

	// Offset 11 completes and commit succeeds -> retries committing offset 11, retiring both 10 and 11.
	highest, err = tracker.CommitCompleted(ctx, msg11, func(_ context.Context, target consumer.Message) error {
		committed = append(committed, target.Offset)
		return nil
	})
	if err != nil {
		t.Fatalf("expected second commit to succeed, got %v", err)
	}
	if highest == nil || highest.Offset != 11 {
		t.Fatalf("expected contiguous commit watermark at offset 11, got %+v", highest)
	}
	if len(committed) != 1 || committed[0] != 11 {
		t.Fatalf("expected committed offsets [11], got %v", committed)
	}

	// Verify both 10 and 11 are now retired (re-marking 10 or 11 returns nil, and 12 commits cleanly).
	if stale := tracker.MarkDone(msg10); stale != nil {
		t.Fatalf("expected offset 10 to be retired, got %+v", stale)
	}
	if stale := tracker.MarkDone(msg11); stale != nil {
		t.Fatalf("expected offset 11 to be retired, got %+v", stale)
	}

	msg12 := consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 12, Key: "bkg-c"}
	tracker.Track(msg12)
	highest, err = tracker.CommitCompleted(ctx, msg12, func(_ context.Context, target consumer.Message) error {
		committed = append(committed, target.Offset)
		return nil
	})
	if err != nil || highest == nil || highest.Offset != 12 {
		t.Fatalf("expected offset 12 to commit cleanly, got highest=%+v err=%v", highest, err)
	}
}
