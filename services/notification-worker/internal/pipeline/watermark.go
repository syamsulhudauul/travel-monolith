package pipeline

import (
	"sync"

	"github.com/tabitravel/notification-worker/internal/consumer"
)

// PartitionKey uniquely identifies a Kafka topic partition.
type PartitionKey struct {
	Topic     string
	Partition int
}

type watermarkEntry struct {
	msg       consumer.Message
	completed bool
}

type partitionWatermark struct {
	mu             sync.Mutex
	commitMu       sync.Mutex
	entries        []watermarkEntry
	highestRetired int64
	hasRetired     bool
}

// PartitionWatermarkTracker tracks in-flight Kafka offsets per (topic, partition)
// in strict receipt order and only advances the commit watermark contiguously.
type PartitionWatermarkTracker struct {
	mu         sync.Mutex
	partitions map[PartitionKey]*partitionWatermark
}

// NewPartitionWatermarkTracker constructs an empty PartitionWatermarkTracker.
func NewPartitionWatermarkTracker() *PartitionWatermarkTracker {
	return &PartitionWatermarkTracker{
		partitions: make(map[PartitionKey]*partitionWatermark),
	}
}

func (t *PartitionWatermarkTracker) getOrCreatePartition(key PartitionKey) *partitionWatermark {
	t.mu.Lock()
	defer t.mu.Unlock()

	state, ok := t.partitions[key]
	if !ok {
		state = &partitionWatermark{}
		t.partitions[key] = state
	}
	return state
}

// Track records msg's offset as pending in receipt order for its (topic, partition).
// Duplicate or already-retired offsets are ignored.
func (t *PartitionWatermarkTracker) Track(msg consumer.Message) {
	state := t.getOrCreatePartition(PartitionKey{
		Topic:     msg.Topic,
		Partition: msg.Partition,
	})

	state.mu.Lock()
	defer state.mu.Unlock()

	if state.hasRetired && msg.Offset <= state.highestRetired {
		return
	}
	for i := range state.entries {
		if state.entries[i].msg.Offset == msg.Offset {
			return
		}
	}

	state.entries = append(state.entries, watermarkEntry{
		msg:       msg,
		completed: false,
	})
}

// Complete marks msg's offset as completed and advances from the head of the partition's
// FIFO queue while head offsets are completed. It returns the highest contiguous completed
// message to commit, or nil if an earlier offset is still pending.
func (t *PartitionWatermarkTracker) Complete(msg consumer.Message) *consumer.Message {
	state := t.getOrCreatePartition(PartitionKey{
		Topic:     msg.Topic,
		Partition: msg.Partition,
	})

	state.mu.Lock()
	defer state.mu.Unlock()

	if state.hasRetired && msg.Offset <= state.highestRetired {
		return nil
	}

	found := false
	for i := range state.entries {
		if state.entries[i].msg.Offset == msg.Offset {
			state.entries[i].completed = true
			found = true
			break
		}
	}
	if !found {
		return nil
	}

	advance := 0
	for advance < len(state.entries) && state.entries[advance].completed {
		advance++
	}
	if advance == 0 {
		return nil
	}

	highest := state.entries[advance-1].msg
	state.highestRetired = highest.Offset
	state.hasRetired = true

	remaining := len(state.entries) - advance
	if remaining == 0 {
		state.entries = nil
	} else {
		next := make([]watermarkEntry, remaining)
		copy(next, state.entries[advance:])
		state.entries = next
	}

	return &highest
}

// WithPartitionCommitLock serializes completion and offset commit operations per (topic, partition)
// so concurrent shard completions cannot submit out-of-order commits.
func (t *PartitionWatermarkTracker) WithPartitionCommitLock(topic string, partition int, fn func()) {
	state := t.getOrCreatePartition(PartitionKey{
		Topic:     topic,
		Partition: partition,
	})
	state.commitMu.Lock()
	defer state.commitMu.Unlock()
	fn()
}
