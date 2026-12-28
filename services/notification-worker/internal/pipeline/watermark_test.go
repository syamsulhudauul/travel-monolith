package pipeline_test

import (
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
