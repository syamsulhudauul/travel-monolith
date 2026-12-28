package pipeline

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"io"
	"log/slog"
	"math/rand/v2"
	"sync"
	"time"

	"github.com/tabitravel/notification-worker/internal/consumer"
	"github.com/tabitravel/notification-worker/internal/dedup"
	"github.com/tabitravel/notification-worker/internal/domain"
	"github.com/tabitravel/notification-worker/internal/httpserver"
	"github.com/tabitravel/notification-worker/internal/provider"
)

// Options configures the sharded notification pipeline.
type Options struct {
	ShardCount      int
	MaxRetries      int
	BaseBackoff     time.Duration
	ShutdownTimeout time.Duration
	ShardQueueSize  int
}

// Processor consumes booking events, shards them by bookingId for strict per-booking
// serial ordering, and executes idempotent delivery with timeout reconciliation and DLQ routing.
type Processor struct {
	consumer  consumer.Consumer
	dlq       consumer.DLQPublisher
	store     dedup.Store
	provider  provider.NotificationProvider
	metrics   *httpserver.Metrics
	logger    *slog.Logger
	opts      Options
	watermark *PartitionWatermarkTracker
}

// NewProcessor constructs a Processor with all hexagonal ports wired.
func NewProcessor(
	c consumer.Consumer,
	dlq consumer.DLQPublisher,
	store dedup.Store,
	prov provider.NotificationProvider,
	metrics *httpserver.Metrics,
	logger *slog.Logger,
	opts Options,
) *Processor {
	if opts.ShardCount < 1 {
		opts.ShardCount = 8
	}
	if opts.BaseBackoff <= 0 {
		opts.BaseBackoff = 50 * time.Millisecond
	}
	if opts.ShutdownTimeout <= 0 {
		opts.ShutdownTimeout = 10 * time.Second
	}
	if opts.ShardQueueSize < 1 {
		opts.ShardQueueSize = 64
	}
	if metrics == nil {
		metrics = httpserver.NewMetrics()
	}
	if logger == nil {
		logger = slog.New(slog.NewJSONHandler(io.Discard, nil))
	}
	return &Processor{
		consumer:  c,
		dlq:       dlq,
		store:     store,
		provider:  prov,
		metrics:   metrics,
		logger:    logger,
		opts:      opts,
		watermark: NewPartitionWatermarkTracker(),
	}
}

// Run starts the sharded worker pool and fetches messages until ctx is cancelled,
// a fatal store error occurs, or the source ends (io.EOF).
// On shutdown, it stops intake, closes shard queues, and drains all in-flight messages within ShutdownTimeout.
func (p *Processor) Run(ctx context.Context) error {
	shards := make([]chan consumer.Message, p.opts.ShardCount)
	for i := range shards {
		shards[i] = make(chan consumer.Message, p.opts.ShardQueueSize)
	}

	runCtx, cancelRun := context.WithCancel(ctx)
	defer cancelRun()

	// Drain context allows already-fetched messages to finish cleanly after intake stops.
	drainCtx, cancelDrain := context.WithCancel(context.Background())
	defer cancelDrain()

	var fatalMu sync.Mutex
	var fatalErr error
	onFatal := func(err error) {
		fatalMu.Lock()
		if fatalErr == nil {
			fatalErr = err
		}
		fatalMu.Unlock()
		cancelRun()
	}

	var wg sync.WaitGroup
	for i := range shards {
		wg.Add(1)
		go func(ch <-chan consumer.Message) {
			defer wg.Done()
			for msg := range ch {
				p.processMessage(drainCtx, msg, onFatal)
			}
		}(shards[i])
	}

	var fetchErr error
fetchLoop:
	for {
		msg, err := p.consumer.FetchMessage(runCtx)
		if err != nil {
			if errors.Is(err, context.Canceled) || errors.Is(err, io.EOF) {
				break
			}
			p.logger.Error("fetch message failed", "error", err)
			fetchErr = err
			break
		}

		p.watermark.Track(msg)
		shardIdx := p.shardForMessage(msg)
		select {
		case shards[shardIdx] <- msg:
		case <-runCtx.Done():
			break fetchLoop
		}
	}

	// Close all shard channels so workers drain queued messages and exit.
	for _, ch := range shards {
		close(ch)
	}

	done := make(chan struct{})
	go func() {
		wg.Wait()
		close(done)
	}()

	select {
	case <-done:
	case <-time.After(p.opts.ShutdownTimeout):
		cancelDrain()
		<-done
		p.logger.Warn("shutdown drain timed out", "timeout", p.opts.ShutdownTimeout)
	}

	fatalMu.Lock()
	err := fatalErr
	fatalMu.Unlock()
	if err != nil {
		return err
	}
	return fetchErr
}

// shardForMessage extracts bookingId for consistent per-booking serial ordering.
func (p *Processor) shardForMessage(msg consumer.Message) int {
	key := msg.Key
	var peek struct {
		BookingID string `json:"bookingId"`
	}
	if err := json.Unmarshal(msg.Value, &peek); err == nil && peek.BookingID != "" {
		key = peek.BookingID
	}
	if key == "" {
		return 0
	}
	h := fnv.New32a()
	_, _ = h.Write([]byte(key))
	return int(h.Sum32() % uint32(p.opts.ShardCount))
}

func (p *Processor) processMessage(ctx context.Context, msg consumer.Message, onFatal func(error)) {
	start := time.Now()
	defer func() {
		p.metrics.ProcessingDuration.Observe(time.Since(start).Seconds())
	}()

	var event domain.BookingEvent
	if err := json.Unmarshal(msg.Value, &event); err != nil {
		p.logger.Warn("malformed json payload routed to dlq",
			"topic", msg.Topic,
			"partition", msg.Partition,
			"offset", msg.Offset,
			"error", err,
		)
		p.sendToDLQAndCommit(ctx, msg, "unknown", 0, fmt.Errorf("json unmarshal: %w", err))
		return
	}

	if err := event.Validate(); err != nil {
		p.logger.Warn("invalid event schema routed to dlq",
			"eventId", event.EventID,
			"bookingId", event.BookingID,
			"eventType", event.EventType,
			"error", err,
		)
		p.sendToDLQAndCommit(ctx, msg, string(event.EventType), 0, fmt.Errorf("validation: %w", err))
		return
	}

	// Idempotency check: skip if this eventId was already durably delivered.
	var alreadySent bool
	if err := p.retryStoreOp(ctx, func() error {
		var claimErr error
		alreadySent, claimErr = p.store.Claim(ctx, event.EventID, event.BookingID, event.EventType)
		return claimErr
	}); err != nil {
		p.handleFatalStoreError("claim", event.EventID, event.BookingID, err, onFatal)
		return
	}
	if alreadySent {
		p.metrics.DeduplicatedTotal.Inc()
		p.metrics.ProcessedTotal.WithLabelValues(string(event.EventType), "deduplicated").Inc()
		p.logger.Info("duplicate event skipped",
			"eventId", event.EventID,
			"bookingId", event.BookingID,
			"correlationId", event.CorrelationID,
		)
		p.completeAndCommit(ctx, msg, event.EventID)
		return
	}

	// Out-of-order guard: suppress delayed BOOKING_CONFIRMED if BOOKING_CANCELLED was already processed.
	var isCancelled bool
	if err := p.retryStoreOp(ctx, func() error {
		var lookupErr error
		isCancelled, lookupErr = p.store.IsBookingCancelled(ctx, event.BookingID)
		return lookupErr
	}); err != nil {
		p.handleFatalStoreError("is_booking_cancelled", event.EventID, event.BookingID, err, onFatal)
		return
	}
	if event.ShouldSuppress(isCancelled) {
		p.metrics.SuppressedTotal.Inc()
		p.metrics.ProcessedTotal.WithLabelValues(string(event.EventType), "suppressed").Inc()
		p.logger.Warn("suppressed stale confirmation for cancelled booking",
			"eventId", event.EventID,
			"bookingId", event.BookingID,
			"correlationId", event.CorrelationID,
		)
		p.completeAndCommit(ctx, msg, event.EventID)
		return
	}

	intent := event.ToIntent()
	msgID, attempts, err := p.deliverWithRetryAndReconcile(ctx, intent)
	if err != nil {
		p.logger.Error("delivery exhausted retries, routing to dlq",
			"eventId", event.EventID,
			"bookingId", event.BookingID,
			"eventType", event.EventType,
			"attempts", attempts,
			"error", err,
		)
		p.sendToDLQAndCommit(ctx, msg, string(event.EventType), attempts, err)
		return
	}

	if err := p.retryStoreOp(ctx, func() error {
		return p.store.MarkSent(ctx, event.EventID, msgID)
	}); err != nil {
		p.handleFatalStoreError("mark_sent", event.EventID, event.BookingID, err, onFatal)
		return
	}
	if event.EventType == domain.EventBookingCancelled {
		if err := p.retryStoreOp(ctx, func() error {
			return p.store.MarkBookingCancelled(ctx, event.BookingID)
		}); err != nil {
			p.handleFatalStoreError("mark_booking_cancelled", event.EventID, event.BookingID, err, onFatal)
			return
		}
	}

	p.metrics.ProcessedTotal.WithLabelValues(string(event.EventType), "sent").Inc()
	p.logger.Info("notification delivered",
		"eventId", event.EventID,
		"bookingId", event.BookingID,
		"eventType", event.EventType,
		"correlationId", event.CorrelationID,
		"providerMsgId", msgID,
		"attempts", attempts,
	)
	p.completeAndCommit(ctx, msg, event.EventID)
}

func (p *Processor) retryStoreOp(ctx context.Context, op func() error) error {
	maxAttempts := p.opts.MaxRetries + 1
	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		if err := op(); err == nil {
			return nil
		} else {
			lastErr = err
		}
		if attempt < maxAttempts {
			backoff := p.backoffWithJitter(attempt)
			select {
			case <-time.After(backoff):
			case <-ctx.Done():
				return ctx.Err()
			}
		}
	}
	return lastErr
}

func (p *Processor) handleFatalStoreError(op, eventID, bookingID string, err error, onFatal func(error)) {
	p.metrics.StoreErrorsTotal.Inc()
	p.logger.Error("dedup store unavailable after retries; stopping processor",
		"operation", op,
		"eventId", eventID,
		"bookingId", bookingID,
		"error", err,
	)
	if onFatal != nil {
		onFatal(fmt.Errorf("dedup store %s failed: %w", op, err))
	}
}

func (p *Processor) deliverWithRetryAndReconcile(ctx context.Context, intent domain.NotificationIntent) (string, int, error) {
	maxAttempts := p.opts.MaxRetries + 1
	var lastErr error

	for attempt := 1; attempt <= maxAttempts; attempt++ {
		msgID, err := p.provider.Send(ctx, intent)
		if err == nil {
			return msgID, attempt, nil
		}
		lastErr = err

		// Permanent failures must not be retried.
		if errors.Is(err, provider.ErrPermanentFailure) {
			return "", attempt, err
		}

		// Timeout / uncertain outcome: reconcile with provider BEFORE retrying to prevent double-emailing.
		if errors.Is(err, provider.ErrUncertainDelivery) {
			sent, reconciledID, recErr := p.provider.Reconcile(ctx, intent.IdempotencyKey)
			if recErr == nil && sent {
				p.logger.Info("timeout reconciled as already delivered",
					"eventId", intent.IdempotencyKey,
					"bookingId", intent.BookingID,
					"providerMsgId", reconciledID,
				)
				return reconciledID, attempt, nil
			}
		}

		if attempt < maxAttempts {
			backoff := p.backoffWithJitter(attempt)
			select {
			case <-time.After(backoff):
			case <-ctx.Done():
				return "", attempt, ctx.Err()
			}
		}
	}

	return "", maxAttempts, lastErr
}

func (p *Processor) backoffWithJitter(attempt int) time.Duration {
	shift := attempt - 1
	if shift > 6 {
		shift = 6
	}
	base := p.opts.BaseBackoff * time.Duration(1<<shift)
	jitter := time.Duration(rand.Int64N(int64(base/2) + 1))
	return base + jitter
}

func (p *Processor) sendToDLQAndCommit(ctx context.Context, msg consumer.Message, eventType string, attempts int, cause error) {
	env := consumer.DLQEnvelope{
		OriginalTopic: msg.Topic,
		Partition:     msg.Partition,
		Offset:        msg.Offset,
		Key:           msg.Key,
		Attempts:      attempts,
		Error:         cause.Error(),
		FailedAt:      time.Now().UTC().Format(time.RFC3339Nano),
		RawPayload:    string(msg.Value),
	}
	if err := p.dlq.Publish(ctx, msg.Key, env); err != nil {
		p.logger.Error("dlq publish failed; offset not committed",
			"topic", msg.Topic,
			"partition", msg.Partition,
			"offset", msg.Offset,
			"error", err,
		)
		return
	}
	p.metrics.DLQTotal.Inc()
	p.metrics.ProcessedTotal.WithLabelValues(eventType, "dlq").Inc()
	p.completeAndCommit(ctx, msg, msg.Key)
}

func (p *Processor) completeAndCommit(ctx context.Context, msg consumer.Message, ref string) {
	committed, err := p.watermark.CommitCompleted(ctx, msg, func(commitCtx context.Context, target consumer.Message) error {
		if target.Commit == nil {
			return nil
		}
		return target.Commit(commitCtx)
	})
	if err != nil && committed != nil {
		p.logger.Error("offset commit failed; watermark retained",
			"ref", ref,
			"partition", committed.Partition,
			"offset", committed.Offset,
			"error", err,
		)
	}
}
