package provider

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
)

// HTTPProvider delivers notifications via an idempotent HTTP email API that supports
// X-Idempotency-Key on POST /messages and reconciliation via GET /messages/<idempotencyKey>.
type HTTPProvider struct {
	baseURL string
	token   string
	client  *http.Client
}

type httpSendRequest struct {
	IdempotencyKey string                `json:"idempotencyKey"`
	BookingID      string                `json:"bookingId"`
	CorrelationID  string                `json:"correlationId"`
	EventType      domain.EventType      `json:"eventType"`
	RecipientEmail string                `json:"recipientEmail"`
	GuestName      string                `json:"guestName,omitempty"`
	Subject        string                `json:"subject"`
	Payload        domain.BookingPayload `json:"payload"`
}

type httpMessageResponse struct {
	MessageID string `json:"messageId"`
	ID        string `json:"id"`
}

// NewHTTPProvider constructs an HTTPProvider targeting baseURL with optional bearer token.
func NewHTTPProvider(baseURL, token string, client *http.Client) *HTTPProvider {
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}
	return &HTTPProvider{
		baseURL: strings.TrimRight(strings.TrimSpace(baseURL), "/"),
		token:   strings.TrimSpace(token),
		client:  client,
	}
}

// Send dispatches the notification to POST <baseURL>/messages with X-Idempotency-Key.
// Timeouts, transport errors, and 5xx responses return ErrUncertainDelivery so the pipeline
// calls Reconcile before retrying.
func (p *HTTPProvider) Send(ctx context.Context, intent domain.NotificationIntent) (string, error) {
	reqBody := httpSendRequest{
		IdempotencyKey: intent.IdempotencyKey,
		BookingID:      intent.BookingID,
		CorrelationID:  intent.CorrelationID,
		EventType:      intent.EventType,
		RecipientEmail: intent.RecipientEmail,
		GuestName:      intent.GuestName,
		Subject:        intent.Subject,
		Payload:        intent.Payload,
	}
	raw, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("%w: marshal http payload: %v", ErrPermanentFailure, err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.baseURL+"/messages", bytes.NewReader(raw))
	if err != nil {
		return "", fmt.Errorf("%w: build http request: %v", ErrPermanentFailure, err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Idempotency-Key", intent.IdempotencyKey)
	if p.token != "" {
		req.Header.Set("Authorization", "Bearer "+p.token)
	}

	resp, err := p.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("%w: http send error: %v", ErrUncertainDelivery, err)
	}
	defer func() { _ = resp.Body.Close() }()

	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))

	switch {
	case resp.StatusCode >= 200 && resp.StatusCode < 300:
		msgID := extractMessageID(bodyBytes)
		if msgID == "" {
			msgID = "http-" + intent.IdempotencyKey
		}
		return msgID, nil
	case resp.StatusCode >= 500:
		return "", fmt.Errorf("%w: http provider returned %d", ErrUncertainDelivery, resp.StatusCode)
	case resp.StatusCode == http.StatusTooManyRequests:
		return "", fmt.Errorf("http provider rate limited: status %d", resp.StatusCode)
	case resp.StatusCode >= 400 && resp.StatusCode < 500:
		return "", fmt.Errorf("%w: http provider rejected with status %d", ErrPermanentFailure, resp.StatusCode)
	default:
		return "", fmt.Errorf("http provider unexpected status %d", resp.StatusCode)
	}
}

// Reconcile queries GET <baseURL>/messages/<idempotencyKey> to determine whether the provider
// already accepted the send (200 -> sent=true, 404 -> sent=false).
func (p *HTTPProvider) Reconcile(ctx context.Context, idempotencyKey string) (bool, string, error) {
	endpoint := p.baseURL + "/messages/" + url.PathEscape(idempotencyKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return false, "", fmt.Errorf("build reconcile request: %w", err)
	}
	if p.token != "" {
		req.Header.Set("Authorization", "Bearer "+p.token)
	}

	resp, err := p.client.Do(req)
	if err != nil {
		return false, "", err
	}
	defer func() { _ = resp.Body.Close() }()

	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))

	switch resp.StatusCode {
	case http.StatusOK:
		msgID := extractMessageID(bodyBytes)
		if msgID == "" {
			msgID = "http-" + idempotencyKey
		}
		return true, msgID, nil
	case http.StatusNotFound:
		return false, "", nil
	default:
		return false, "", fmt.Errorf("http reconcile unexpected status %d", resp.StatusCode)
	}
}

func extractMessageID(raw []byte) string {
	if len(bytes.TrimSpace(raw)) == 0 {
		return ""
	}
	var parsed httpMessageResponse
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return ""
	}
	if parsed.MessageID != "" {
		return parsed.MessageID
	}
	return parsed.ID
}
