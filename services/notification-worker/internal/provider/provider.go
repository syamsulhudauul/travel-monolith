package provider

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net"
	"net/smtp"
	"strings"
	"sync"
	"text/template"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
)

var (
	// ErrUncertainDelivery indicates a provider timeout or network drop where the
	// remote provider may have already accepted and sent the notification.
	// The pipeline must call Reconcile before retrying.
	ErrUncertainDelivery = errors.New("uncertain delivery outcome")

	// ErrPermanentFailure indicates a non-retryable provider rejection (e.g. invalid recipient).
	ErrPermanentFailure = errors.New("permanent delivery failure")
)

// NotificationProvider sends outbound notifications and supports idempotency reconciliation.
type NotificationProvider interface {
	Send(ctx context.Context, intent domain.NotificationIntent) (messageID string, err error)
	Reconcile(ctx context.Context, idempotencyKey string) (sent bool, messageID string, err error)
}

// MockMode controls deterministic behavior for MockProvider in tests and local demos.
type MockMode string

const (
	MockModeSuccess            MockMode = "success"
	MockModeTransientThenOK    MockMode = "transient_then_ok"
	MockModeUncertainAlreadyOK MockMode = "uncertain_already_ok"
	MockModePermanentFail      MockMode = "permanent_fail"
)

// MockRule configures deterministic behavior for a specific IdempotencyKey (eventId).
type MockRule struct {
	Mode              MockMode
	TransientFailures int
	Delay             time.Duration
}

// MockProvider is a thread-safe provider for deterministic testing and local mock mode.
type MockProvider struct {
	mu           sync.Mutex
	rules        map[string]MockRule
	attempts     map[string]int
	sent         map[string]string
	sendCalls    []domain.NotificationIntent
	reconcileLog []string
}

// NewMockProvider creates a MockProvider with optional per-eventId rules.
func NewMockProvider() *MockProvider {
	return &MockProvider{
		rules:    make(map[string]MockRule),
		attempts: make(map[string]int),
		sent:     make(map[string]string),
	}
}

// SetRule configures deterministic behavior for a given eventId.
func (m *MockProvider) SetRule(eventID string, rule MockRule) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.rules[eventID] = rule
}

func (m *MockProvider) Send(ctx context.Context, intent domain.NotificationIntent) (string, error) {
	m.mu.Lock()
	rule := m.rules[intent.IdempotencyKey]
	m.attempts[intent.IdempotencyKey]++
	attempt := m.attempts[intent.IdempotencyKey]
	m.sendCalls = append(m.sendCalls, intent)
	m.mu.Unlock()

	if rule.Delay > 0 {
		select {
		case <-time.After(rule.Delay):
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}

	switch rule.Mode {
	case MockModePermanentFail:
		return "", fmt.Errorf("%w: rejected by mock provider", ErrPermanentFailure)
	case MockModeTransientThenOK:
		if attempt <= rule.TransientFailures {
			return "", fmt.Errorf("transient upstream 503 on attempt %d", attempt)
		}
	case MockModeUncertainAlreadyOK:
		// Simulate provider having actually sent the email before the response timed out.
		m.mu.Lock()
		if _, exists := m.sent[intent.IdempotencyKey]; !exists {
			m.sent[intent.IdempotencyKey] = "mock-msg-" + intent.IdempotencyKey
		}
		m.mu.Unlock()
		return "", fmt.Errorf("%w: gateway timeout after dispatch", ErrUncertainDelivery)
	}

	msgID := "mock-msg-" + intent.IdempotencyKey
	m.mu.Lock()
	m.sent[intent.IdempotencyKey] = msgID
	m.mu.Unlock()
	return msgID, nil
}

func (m *MockProvider) Reconcile(ctx context.Context, idempotencyKey string) (bool, string, error) {
	if err := ctx.Err(); err != nil {
		return false, "", err
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	m.reconcileLog = append(m.reconcileLog, idempotencyKey)
	msgID, ok := m.sent[idempotencyKey]
	return ok, msgID, nil
}

// SendCount returns total Send() invocations recorded.
func (m *MockProvider) SendCount() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.sendCalls)
}

// SentCalls returns a copy of all recorded Send() intents.
func (m *MockProvider) SentCalls() []domain.NotificationIntent {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]domain.NotificationIntent, len(m.sendCalls))
	copy(out, m.sendCalls)
	return out
}

// ReconcileCount returns total Reconcile() invocations recorded.
func (m *MockProvider) ReconcileCount() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.reconcileLog)
}

// SMTPProvider delivers real emails over SMTP (e.g. Mailpit on localhost:1025).
//
// Delivery Guarantee Boundary:
// Raw SMTP has no protocol-level idempotency key enforcement or delivery reconciliation API.
// While SMTPProvider emits an X-Idempotency-Key header for downstream visibility, a crash or
// timeout after DATA transmission (ErrUncertainDelivery) cannot be reconciled via SMTP and
// will result in at-least-once delivery on retry. For strict exactly-once provider reconciliation,
// use PROVIDER_MODE=http with an idempotent HTTP email API.
type SMTPProvider struct {
	addr string
	from string
	tmpl *template.Template
}

const emailBodyTemplate = `From: {{.From}}
To: {{.Intent.RecipientEmail}}
Subject: {{.Intent.Subject}}
X-Idempotency-Key: {{.Intent.IdempotencyKey}}
X-Correlation-Id: {{.Intent.CorrelationID}}
MIME-Version: 1.0
Content-Type: text/plain; charset="UTF-8"

Hello {{if .Intent.GuestName}}{{.Intent.GuestName}}{{else}}Guest{{end}},

Event: {{.Intent.EventType}}
Booking Reference: {{.Intent.Payload.BookingReference}}
Hotel: {{.Intent.Payload.HotelName}}
Room: {{.Intent.Payload.RoomTypeName}}
Check-in: {{.Intent.Payload.CheckIn}}
Check-out: {{.Intent.Payload.CheckOut}}
Total: {{.Intent.Payload.TotalAmount}} {{.Intent.Payload.Currency}}
{{if .Intent.Payload.RefundAmount}}Refund Amount: {{.Intent.Payload.RefundAmount}} {{.Intent.Payload.Currency}}
{{end}}
Thank you for choosing TabiTravel.
`

// NewSMTPProvider creates an SMTPProvider targeting host:port.
func NewSMTPProvider(host string, port int, from string) *SMTPProvider {
	tmpl := template.Must(template.New("email").Parse(emailBodyTemplate))
	return &SMTPProvider{
		addr: net.JoinHostPort(host, fmt.Sprintf("%d", port)),
		from: from,
		tmpl: tmpl,
	}
}

func (p *SMTPProvider) Send(ctx context.Context, intent domain.NotificationIntent) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}

	var buf bytes.Buffer
	err := p.tmpl.Execute(&buf, struct {
		From   string
		Intent domain.NotificationIntent
	}{
		From:   p.from,
		Intent: intent,
	})
	if err != nil {
		return "", fmt.Errorf("%w: template render: %v", ErrPermanentFailure, err)
	}

	// Standard net/smtp does not accept context directly; dial with context first.
	dialer := &net.Dialer{Timeout: 5 * time.Second}
	conn, err := dialer.DialContext(ctx, "tcp", p.addr)
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			return "", fmt.Errorf("%w: smtp dial timeout: %v", ErrUncertainDelivery, err)
		}
		return "", fmt.Errorf("smtp dial %s: %w", p.addr, err)
	}

	client, err := smtp.NewClient(conn, strings.Split(p.addr, ":")[0])
	if err != nil {
		_ = conn.Close()
		return "", fmt.Errorf("smtp client: %w", err)
	}
	defer func() { _ = client.Close() }()

	if err := client.Mail(p.from); err != nil {
		return "", fmt.Errorf("smtp MAIL FROM: %w", err)
	}
	if err := client.Rcpt(intent.RecipientEmail); err != nil {
		return "", fmt.Errorf("smtp RCPT TO: %w", err)
	}
	wc, err := client.Data()
	if err != nil {
		return "", fmt.Errorf("smtp DATA: %w", err)
	}
	if _, err := wc.Write(buf.Bytes()); err != nil {
		_ = wc.Close()
		return "", fmt.Errorf("%w: smtp write body: %v", ErrUncertainDelivery, err)
	}
	if err := wc.Close(); err != nil {
		return "", fmt.Errorf("%w: smtp close data: %v", ErrUncertainDelivery, err)
	}
	_ = client.Quit()

	return "smtp-" + intent.IdempotencyKey, nil
}

// Reconcile is not supported by the raw SMTP protocol (at-least-once boundary only).
// It always returns false so bounded retry proceeds; use PROVIDER_MODE=http when provider-side
// idempotency reconciliation is required.
func (p *SMTPProvider) Reconcile(ctx context.Context, idempotencyKey string) (bool, string, error) {
	return false, "", ctx.Err()
}
