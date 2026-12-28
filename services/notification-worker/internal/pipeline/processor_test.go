package pipeline_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/prometheus/client_golang/prometheus/testutil"
	"github.com/tabitravel/notification-worker/internal/consumer"
	"github.com/tabitravel/notification-worker/internal/dedup"
	"github.com/tabitravel/notification-worker/internal/domain"
	"github.com/tabitravel/notification-worker/internal/httpserver"
	"github.com/tabitravel/notification-worker/internal/pipeline"
	"github.com/tabitravel/notification-worker/internal/provider"
)

func makeEventBytes(t *testing.T, eventID, bookingID string, eventType domain.EventType) []byte {
	t.Helper()
	ev := domain.BookingEvent{
		EventID:       eventID,
		EventType:     eventType,
		SchemaVersion: 1,
		OccurredAt:    "2026-12-28T11:00:00Z",
		BookingID:     bookingID,
		CorrelationID: "corr-" + eventID,
		Payload: domain.BookingPayload{
			BookingReference: "TRV-" + bookingID,
			HotelName:        "Shinjuku Grand Ryokan",
			RoomTypeName:     "Deluxe Tatami Suite",
			GuestName:        "Ari Pratama",
			GuestEmail:       "ari@example.com",
			CheckIn:          "2027-01-10",
			CheckOut:         "2027-01-12",
			TotalAmount:      "49000.00",
			Currency:         "JPY",
		},
	}
	b, err := json.Marshal(ev)
	if err != nil {
		t.Fatalf("marshal event: %v", err)
	}
	return b
}

func runSourceToCompletion(t *testing.T, src *consumer.InMemorySource, proc *pipeline.Processor) {
	t.Helper()
	_ = src.Close()
	if err := proc.Run(context.Background()); err != nil {
		t.Fatalf("proc.Run() error = %v", err)
	}
}

func newTestHarness(maxRetries int) (*consumer.InMemorySource, *consumer.InMemoryDLQPublisher, *dedup.MemoryStore, *provider.MockProvider, *httpserver.Metrics, *pipeline.Processor) {
	src := consumer.NewInMemorySource(128)
	dlq := consumer.NewInMemoryDLQPublisher()
	store := dedup.NewMemoryStore()
	prov := provider.NewMockProvider()
	metrics := httpserver.NewMetrics()
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	proc := pipeline.NewProcessor(src, dlq, store, prov, metrics, logger, pipeline.Options{
		ShardCount:      8,
		MaxRetries:      maxRetries,
		BaseBackoff:     5 * time.Millisecond,
		ShutdownTimeout: 2 * time.Second,
		ShardQueueSize:  64,
	})
	return src, dlq, store, prov, metrics, proc
}

// Scenario 1: Duplicate eventId redelivery -> provider called ONCE, deduplicated metric = 1.
func TestDuplicateEventRedelivery(t *testing.T) {
	src, _, _, prov, metrics, proc := newTestHarness(2)
	payload := makeEventBytes(t, "evt-dup-1", "bkg-1", domain.EventBookingConfirmed)

	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: 1, Key: "bkg-1", Value: payload})
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: 2, Key: "bkg-1", Value: payload})

	runSourceToCompletion(t, src, proc)

	if got := prov.SendCount(); got != 1 {
		t.Fatalf("expected provider Send called once, got %d", got)
	}
	if got := testutil.ToFloat64(metrics.DeduplicatedTotal); got != 1 {
		t.Fatalf("expected deduplicated metric = 1, got %v", got)
	}
	if len(src.CommittedOffsets()) != 2 {
		t.Fatalf("expected both offsets committed, got %v", src.CommittedOffsets())
	}
}

// Scenario 2: Out-of-order BOOKING_CANCELLED before delayed BOOKING_CONFIRMED -> confirmation suppressed.
func TestOutOfOrderCancelledBeforeConfirmedSuppressed(t *testing.T) {
	src, _, _, prov, metrics, proc := newTestHarness(2)

	cancelBytes := makeEventBytes(t, "evt-cancel-1", "bkg-ooo", domain.EventBookingCancelled)
	confirmBytes := makeEventBytes(t, "evt-confirm-1", "bkg-ooo", domain.EventBookingConfirmed)

	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: 10, Key: "bkg-ooo", Value: cancelBytes})
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: 11, Key: "bkg-ooo", Value: confirmBytes})

	runSourceToCompletion(t, src, proc)

	calls := prov.SentCalls()
	if len(calls) != 1 {
		t.Fatalf("expected 1 provider call (cancellation only), got %d", len(calls))
	}
	if calls[0].EventType != domain.EventBookingCancelled {
		t.Fatalf("expected BOOKING_CANCELLED sent, got %s", calls[0].EventType)
	}
	if got := testutil.ToFloat64(metrics.SuppressedTotal); got != 1 {
		t.Fatalf("expected suppressed metric = 1, got %v", got)
	}
}

// Scenario 3: Provider timeout / uncertain outcome -> Reconcile() discovers already-sent -> NO duplicate send.
func TestTimeoutReconciliationPreventsDoubleEmail(t *testing.T) {
	src, dlq, store, prov, _, proc := newTestHarness(3)
	prov.SetRule("evt-uncertain-1", provider.MockRule{Mode: provider.MockModeUncertainAlreadyOK})

	payload := makeEventBytes(t, "evt-uncertain-1", "bkg-timeout", domain.EventBookingConfirmed)
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: 20, Key: "bkg-timeout", Value: payload})

	runSourceToCompletion(t, src, proc)

	if got := prov.SendCount(); got != 1 {
		t.Fatalf("expected Send called exactly once before reconciliation, got %d", got)
	}
	if got := prov.ReconcileCount(); got != 1 {
		t.Fatalf("expected Reconcile called once, got %d", got)
	}
	if len(dlq.Snapshot()) != 0 {
		t.Fatalf("expected 0 DLQ messages, got %d", len(dlq.Snapshot()))
	}
	rec, ok, err := store.Lookup(context.Background(), "evt-uncertain-1")
	if err != nil || !ok || rec.Status != domain.StatusSent {
		t.Fatalf("expected event marked SENT in dedup store, got rec=%+v ok=%v err=%v", rec, ok, err)
	}
}

// Scenario 4: Poison pill (malformed JSON + permanent failure past retries) -> routed to DLQ preserving raw bytes, partition NOT blocked.
func TestPoisonPillRoutedToDLQWithoutBlockingPartition(t *testing.T) {
	src, dlq, _, prov, metrics, proc := newTestHarness(2)
	prov.SetRule("evt-perm-fail", provider.MockRule{Mode: provider.MockModePermanentFail})

	malformed := []byte(`{"eventId": "bad-json", broken`)
	permFail := makeEventBytes(t, "evt-perm-fail", "bkg-poison", domain.EventBookingConfirmed)
	validAfter := makeEventBytes(t, "evt-healthy-1", "bkg-poison", domain.EventBookingConfirmed)

	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 30, Key: "bkg-poison", Value: malformed})
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 31, Key: "bkg-poison", Value: permFail})
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 32, Key: "bkg-poison", Value: validAfter})

	runSourceToCompletion(t, src, proc)

	envelopes := dlq.Snapshot()
	if len(envelopes) != 2 {
		t.Fatalf("expected 2 DLQ envelopes, got %d", len(envelopes))
	}
	if envelopes[0].RawPayload != string(malformed) {
		t.Fatalf("expected raw malformed payload preserved, got %q", envelopes[0].RawPayload)
	}
	if envelopes[1].RawPayload != string(permFail) {
		t.Fatalf("expected raw permFail payload preserved, got %q", envelopes[1].RawPayload)
	}
	if got := testutil.ToFloat64(metrics.DLQTotal); got != 2 {
		t.Fatalf("expected DLQ metric = 2, got %v", got)
	}

	// Verify healthy message right behind poison pills was NOT blocked.
	calls := prov.SentCalls()
	foundHealthy := false
	for _, c := range calls {
		if c.IdempotencyKey == "evt-healthy-1" {
			foundHealthy = true
		}
	}
	if !foundHealthy {
		t.Fatal("expected healthy event after poison pills to be processed")
	}
}

type orderTrackingProvider struct {
	mu          sync.Mutex
	inFlight    map[string]int
	maxInFlight map[string]int
	orderByBkg  map[string][]string
}

func newOrderTrackingProvider() *orderTrackingProvider {
	return &orderTrackingProvider{
		inFlight:    make(map[string]int),
		maxInFlight: make(map[string]int),
		orderByBkg:  make(map[string][]string),
	}
}

func (p *orderTrackingProvider) Send(ctx context.Context, intent domain.NotificationIntent) (string, error) {
	p.mu.Lock()
	p.inFlight[intent.BookingID]++
	if p.inFlight[intent.BookingID] > p.maxInFlight[intent.BookingID] {
		p.maxInFlight[intent.BookingID] = p.inFlight[intent.BookingID]
	}
	p.mu.Unlock()

	time.Sleep(2 * time.Millisecond)

	p.mu.Lock()
	p.inFlight[intent.BookingID]--
	p.orderByBkg[intent.BookingID] = append(p.orderByBkg[intent.BookingID], intent.IdempotencyKey)
	p.mu.Unlock()
	return "ok-" + intent.IdempotencyKey, nil
}

func (p *orderTrackingProvider) Reconcile(context.Context, string) (bool, string, error) {
	return false, "", nil
}

// Scenario 5: Per-bookingId serial ordering verified across concurrent multi-booking load.
func TestPerBookingSerialOrderingUnderConcurrentLoad(t *testing.T) {
	src := consumer.NewInMemorySource(256)
	dlq := consumer.NewInMemoryDLQPublisher()
	store := dedup.NewMemoryStore()
	prov := newOrderTrackingProvider()
	metrics := httpserver.NewMetrics()
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	proc := pipeline.NewProcessor(src, dlq, store, prov, metrics, logger, pipeline.Options{
		ShardCount:      8,
		MaxRetries:      1,
		BaseBackoff:     5 * time.Millisecond,
		ShutdownTimeout: 2 * time.Second,
		ShardQueueSize:  64,
	})

	bookings := 12
	eventsPerBooking := 5
	var offset int64
	for seq := 0; seq < eventsPerBooking; seq++ {
		for b := 0; b < bookings; b++ {
			offset++
			bkgID := fmt.Sprintf("bkg-serial-%d", b)
			evtID := fmt.Sprintf("%s-seq-%d", bkgID, seq)
			payload := makeEventBytes(t, evtID, bkgID, domain.EventPaymentReconciliationRefunded)
			_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: offset, Key: bkgID, Value: payload})
		}
	}

	runSourceToCompletion(t, src, proc)

	for b := 0; b < bookings; b++ {
		bkgID := fmt.Sprintf("bkg-serial-%d", b)
		if got := prov.maxInFlight[bkgID]; got != 1 {
			t.Fatalf("booking %s had %d concurrent executions; expected strict serial = 1", bkgID, got)
		}
		gotOrder := prov.orderByBkg[bkgID]
		if len(gotOrder) != eventsPerBooking {
			t.Fatalf("booking %s processed %d events, want %d", bkgID, len(gotOrder), eventsPerBooking)
		}
		for seq := 0; seq < eventsPerBooking; seq++ {
			wantID := fmt.Sprintf("%s-seq-%d", bkgID, seq)
			if gotOrder[seq] != wantID {
				t.Fatalf("booking %s out of order at %d: got %s, want %s", bkgID, seq, gotOrder[seq], wantID)
			}
		}
	}
}

// Scenario 6: Graceful shutdown via context cancellation drains in-flight messages cleanly.
func TestGracefulShutdownDrainsInFlight(t *testing.T) {
	src, _, _, prov, _, proc := newTestHarness(1)
	for i := 0; i < 10; i++ {
		evtID := fmt.Sprintf("evt-drain-%d", i)
		bkgID := fmt.Sprintf("bkg-drain-%d", i)
		prov.SetRule(evtID, provider.MockRule{Mode: provider.MockModeSuccess, Delay: 15 * time.Millisecond})
		payload := makeEventBytes(t, evtID, bkgID, domain.EventBookingConfirmed)
		_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Offset: int64(i + 1), Key: bkgID, Value: payload})
	}

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() {
		done <- proc.Run(ctx)
	}()

	// Give intake enough time to dispatch messages to shards, then cancel intake.
	time.Sleep(30 * time.Millisecond)
	cancel()

	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("expected clean shutdown, got err=%v", err)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("timed out waiting for graceful shutdown")
	}

	if got := prov.SendCount(); got != 10 {
		t.Fatalf("expected all 10 dispatched messages drained, got %d", got)
	}
}

type blockingFirstBookingProvider struct {
	slowBookingID string
	startedSlow   chan struct{}
	releaseSlow   chan struct{}
	finishedFast  chan struct{}
	onceSlow      sync.Once
	onceFast      sync.Once
}

func (p *blockingFirstBookingProvider) Send(ctx context.Context, intent domain.NotificationIntent) (string, error) {
	if intent.BookingID == p.slowBookingID {
		p.onceSlow.Do(func() { close(p.startedSlow) })
		select {
		case <-p.releaseSlow:
		case <-ctx.Done():
			return "", ctx.Err()
		}
		return "msg-slow", nil
	}
	p.onceFast.Do(func() { close(p.finishedFast) })
	return "msg-fast", nil
}

func (p *blockingFirstBookingProvider) Reconcile(context.Context, string) (bool, string, error) {
	return false, "", nil
}

// Scenario 7: Contiguous per-partition watermark prevents fast shard (offset 1) from committing before slow shard (offset 0).
func TestProcessorCommitsContiguouslyAcrossShards(t *testing.T) {
	src := consumer.NewInMemorySource(64)
	dlq := consumer.NewInMemoryDLQPublisher()
	store := dedup.NewMemoryStore()
	prov := &blockingFirstBookingProvider{
		slowBookingID: "bkg-alpha",
		startedSlow:   make(chan struct{}),
		releaseSlow:   make(chan struct{}),
		finishedFast:  make(chan struct{}),
	}
	metrics := httpserver.NewMetrics()
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	proc := pipeline.NewProcessor(src, dlq, store, prov, metrics, logger, pipeline.Options{
		ShardCount:      8,
		MaxRetries:      1,
		BaseBackoff:     5 * time.Millisecond,
		ShutdownTimeout: 2 * time.Second,
		ShardQueueSize:  64,
	})

	slowPayload := makeEventBytes(t, "evt-slow-0", "bkg-alpha", domain.EventBookingConfirmed)
	fastPayload := makeEventBytes(t, "evt-fast-1", "bkg-beta", domain.EventBookingConfirmed)

	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 0, Key: "bkg-alpha", Value: slowPayload})
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 1, Key: "bkg-beta", Value: fastPayload})
	_ = src.Close()

	runDone := make(chan error, 1)
	go func() {
		runDone <- proc.Run(context.Background())
	}()

	select {
	case <-prov.startedSlow:
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for slow booking to start")
	}

	select {
	case <-prov.finishedFast:
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for fast booking on distinct shard to finish")
	}

	// Give the fast shard's completion path a moment to run; offset 1 must NOT be committed while offset 0 is blocked.
	time.Sleep(30 * time.Millisecond)
	if committed := src.CommittedOffsets(); len(committed) != 0 {
		close(prov.releaseSlow)
		<-runDone
		t.Fatalf("expected 0 committed offsets while offset 0 is in-flight, got %v", committed)
	}

	close(prov.releaseSlow)
	select {
	case err := <-runDone:
		if err != nil {
			t.Fatalf("proc.Run() error = %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for processor completion")
	}

	committed := src.CommittedOffsets()
	if len(committed) != 1 || committed[0] != 1 {
		t.Fatalf("expected single contiguous commit advancing to offset 1, got %v", committed)
	}
}

type failingDedupStore struct {
	claimCalls atomic.Int32
	err        error
}

func (s *failingDedupStore) Claim(context.Context, string, string, domain.EventType) (bool, error) {
	s.claimCalls.Add(1)
	return false, s.err
}

func (s *failingDedupStore) MarkSent(context.Context, string, string) error {
	return s.err
}

func (s *failingDedupStore) Lookup(context.Context, string) (dedup.Record, bool, error) {
	return dedup.Record{}, false, s.err
}

func (s *failingDedupStore) IsBookingCancelled(context.Context, string) (bool, error) {
	return false, s.err
}

func (s *failingDedupStore) MarkBookingCancelled(context.Context, string) error {
	return s.err
}

func TestProcessorStopsCleanlyOnPersistentStoreFailure(t *testing.T) {
	src := consumer.NewInMemorySource(64)
	dlq := consumer.NewInMemoryDLQPublisher()
	store := &failingDedupStore{err: errors.New("postgres connection refused")}
	prov := provider.NewMockProvider()
	metrics := httpserver.NewMetrics()
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))

	proc := pipeline.NewProcessor(src, dlq, store, prov, metrics, logger, pipeline.Options{
		ShardCount:      4,
		MaxRetries:      2,
		BaseBackoff:     2 * time.Millisecond,
		ShutdownTimeout: 2 * time.Second,
		ShardQueueSize:  16,
	})

	payload := makeEventBytes(t, "evt-store-fail-1", "bkg-store-fail", domain.EventBookingConfirmed)
	_ = src.Enqueue(consumer.Message{Topic: "travel.booking.events.v1", Partition: 0, Offset: 1, Key: "bkg-store-fail", Value: payload})

	err := proc.Run(context.Background())
	if err == nil {
		t.Fatal("expected proc.Run() to return fatal error when dedup store persistently fails")
	}
	if got := store.claimCalls.Load(); got != 3 {
		t.Fatalf("expected MaxRetries+1 = 3 claim attempts, got %d", got)
	}
	if got := testutil.ToFloat64(metrics.StoreErrorsTotal); got != 1 {
		t.Fatalf("expected tabitravel_notifications_store_errors_total = 1, got %v", got)
	}
	if got := prov.SendCount(); got != 0 {
		t.Fatalf("expected 0 provider sends when store fails, got %d", got)
	}
	if committed := src.CommittedOffsets(); len(committed) != 0 {
		t.Fatalf("expected 0 committed offsets on store failure, got %v", committed)
	}
}
