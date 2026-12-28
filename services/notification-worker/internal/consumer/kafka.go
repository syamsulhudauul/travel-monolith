package consumer

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"sync"
	"time"

	"github.com/segmentio/kafka-go"
)

// Message represents a consumed Kafka record with an explicit manual commit hook.
type Message struct {
	Topic     string
	Partition int
	Offset    int64
	Key       string
	Value     []byte
	Headers   map[string]string
	Commit    func(ctx context.Context) error
}

// Consumer fetches messages from a stream source using manual offset commits.
type Consumer interface {
	FetchMessage(ctx context.Context) (Message, error)
	Close() error
}

// DLQEnvelope wraps a failed message with failure metadata while preserving raw bytes.
type DLQEnvelope struct {
	OriginalTopic string `json:"originalTopic"`
	Partition     int    `json:"partition"`
	Offset        int64  `json:"offset"`
	Key           string `json:"key"`
	Attempts      int    `json:"attempts"`
	Error         string `json:"error"`
	FailedAt      string `json:"failedAt"`
	RawPayload    string `json:"rawPayload"`
}

// DLQPublisher publishes poison-pill or retry-exhausted messages to the DLQ topic.
type DLQPublisher interface {
	Publish(ctx context.Context, key string, envelope DLQEnvelope) error
	Close() error
}

// KafkaConsumer wraps segmentio/kafka-go Reader with explicit FetchMessage + CommitMessages
// for at-least-once delivery semantics.
type KafkaConsumer struct {
	reader *kafka.Reader
}

// NewKafkaConsumer constructs a KafkaConsumer configured for manual commits.
func NewKafkaConsumer(brokers []string, topic, groupID string) *KafkaConsumer {
	reader := kafka.NewReader(kafka.ReaderConfig{
		Brokers:        brokers,
		Topic:          topic,
		GroupID:        groupID,
		MinBytes:       1,
		MaxBytes:       10e6,
		CommitInterval: 0, // Manual commit only after durable processing or DLQ routing.
	})
	return &KafkaConsumer{reader: reader}
}

func (c *KafkaConsumer) FetchMessage(ctx context.Context) (Message, error) {
	msg, err := c.reader.FetchMessage(ctx)
	if err != nil {
		return Message{}, err
	}
	headers := make(map[string]string, len(msg.Headers))
	for _, h := range msg.Headers {
		headers[h.Key] = string(h.Value)
	}
	return Message{
		Topic:     msg.Topic,
		Partition: msg.Partition,
		Offset:    msg.Offset,
		Key:       string(msg.Key),
		Value:     msg.Value,
		Headers:   headers,
		Commit: func(commitCtx context.Context) error {
			return c.reader.CommitMessages(commitCtx, msg)
		},
	}, nil
}

func (c *KafkaConsumer) Close() error {
	return c.reader.Close()
}

// KafkaDLQPublisher writes DLQEnvelope records to the configured DLQ topic.
type KafkaDLQPublisher struct {
	writer *kafka.Writer
}

// NewKafkaDLQPublisher constructs a KafkaDLQPublisher targeting dlqTopic.
func NewKafkaDLQPublisher(brokers []string, dlqTopic string) *KafkaDLQPublisher {
	writer := &kafka.Writer{
		Addr:         kafka.TCP(brokers...),
		Topic:        dlqTopic,
		Balancer:     &kafka.Hash{},
		RequiredAcks: kafka.RequireAll,
	}
	return &KafkaDLQPublisher{writer: writer}
}

func (p *KafkaDLQPublisher) Publish(ctx context.Context, key string, envelope DLQEnvelope) error {
	payload, err := json.Marshal(envelope)
	if err != nil {
		return fmt.Errorf("marshal dlq envelope: %w", err)
	}
	return p.writer.WriteMessages(ctx, kafka.Message{
		Key:   []byte(key),
		Value: payload,
		Time:  time.Now().UTC(),
	})
}

func (p *KafkaDLQPublisher) Close() error {
	return p.writer.Close()
}

// InMemorySource is a thread-safe in-memory Consumer for unit tests and local demo mode
// when KAFKA_BROKERS is unset.
type InMemorySource struct {
	ch        chan Message
	mu        sync.Mutex
	closed    bool
	committed []int64
}

// NewInMemorySource creates an InMemorySource with buffer capacity.
func NewInMemorySource(capacity int) *InMemorySource {
	if capacity < 1 {
		capacity = 64
	}
	return &InMemorySource{
		ch: make(chan Message, capacity),
	}
}

// Enqueue pushes a message onto the in-memory stream.
func (s *InMemorySource) Enqueue(msg Message) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return errors.New("source closed")
	}
	if msg.Commit == nil {
		offset := msg.Offset
		msg.Commit = func(context.Context) error {
			s.mu.Lock()
			s.committed = append(s.committed, offset)
			s.mu.Unlock()
			return nil
		}
	}
	s.ch <- msg
	return nil
}

func (s *InMemorySource) FetchMessage(ctx context.Context) (Message, error) {
	select {
	case <-ctx.Done():
		return Message{}, ctx.Err()
	case msg, ok := <-s.ch:
		if !ok {
			return Message{}, io.EOF
		}
		return msg, nil
	}
}

// CommittedOffsets returns a copy of committed offsets.
func (s *InMemorySource) CommittedOffsets() []int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]int64, len(s.committed))
	copy(out, s.committed)
	return out
}

func (s *InMemorySource) Close() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.closed {
		s.closed = true
		close(s.ch)
	}
	return nil
}

// InMemoryDLQPublisher records DLQ envelopes in memory for tests and local demo mode.
type InMemoryDLQPublisher struct {
	mu        sync.Mutex
	Envelopes []DLQEnvelope
}

func NewInMemoryDLQPublisher() *InMemoryDLQPublisher {
	return &InMemoryDLQPublisher{}
}

func (p *InMemoryDLQPublisher) Publish(ctx context.Context, key string, envelope DLQEnvelope) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	p.Envelopes = append(p.Envelopes, envelope)
	return nil
}

func (p *InMemoryDLQPublisher) Snapshot() []DLQEnvelope {
	p.mu.Lock()
	defer p.mu.Unlock()
	out := make([]DLQEnvelope, len(p.Envelopes))
	copy(out, p.Envelopes)
	return out
}

func (p *InMemoryDLQPublisher) Close() error {
	return nil
}
