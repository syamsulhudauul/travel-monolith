package provider_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/tabitravel/notification-worker/internal/domain"
	"github.com/tabitravel/notification-worker/internal/provider"
)

func TestHTTPProviderReconcilesOnTimeout(t *testing.T) {
	var mu sync.Mutex
	accepted := make(map[string]string)
	var postCount atomic.Int32
	var getCount atomic.Int32

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/messages":
			postCount.Add(1)
			idemKey := r.Header.Get("X-Idempotency-Key")
			if idemKey == "" {
				t.Errorf("missing X-Idempotency-Key header")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			// Simulate provider accepting the send before response times out at the client.
			mu.Lock()
			accepted[idemKey] = "http-msg-" + idemKey
			mu.Unlock()
			time.Sleep(120 * time.Millisecond)
			w.WriteHeader(http.StatusOK)
			_ = json.NewEncoder(w).Encode(map[string]string{"messageId": "http-msg-" + idemKey})

		case r.Method == http.MethodGet && r.URL.Path == "/messages/evt-http-timeout-1":
			getCount.Add(1)
			mu.Lock()
			msgID, ok := accepted["evt-http-timeout-1"]
			mu.Unlock()
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.WriteHeader(http.StatusOK)
			_ = json.NewEncoder(w).Encode(map[string]string{"messageId": msgID})

		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	client := &http.Client{Timeout: 40 * time.Millisecond}
	prov := provider.NewHTTPProvider(srv.URL, "secret-token", client)

	intent := domain.NotificationIntent{
		IdempotencyKey: "evt-http-timeout-1",
		BookingID:      "bkg-http-1",
		CorrelationID:  "corr-http-1",
		EventType:      domain.EventBookingConfirmed,
		RecipientEmail: "guest@example.com",
		GuestName:      "Ari",
		Subject:        "Booking Confirmed",
	}

	_, err := prov.Send(context.Background(), intent)
	if !errors.Is(err, provider.ErrUncertainDelivery) {
		t.Fatalf("expected ErrUncertainDelivery on timeout, got %v", err)
	}

	// Reconcile checks GET /messages/<idempotencyKey> and discovers the provider already accepted it,
	// preventing a duplicate POST /messages retry.
	sent, msgID, recErr := prov.Reconcile(context.Background(), intent.IdempotencyKey)
	if recErr != nil {
		t.Fatalf("expected Reconcile to succeed, got %v", recErr)
	}
	if !sent || msgID != "http-msg-evt-http-timeout-1" {
		t.Fatalf("expected sent=true and msgID=http-msg-evt-http-timeout-1, got sent=%v msgID=%q", sent, msgID)
	}
	if got := postCount.Load(); got != 1 {
		t.Fatalf("expected exactly 1 POST /messages, got %d", got)
	}
	if got := getCount.Load(); got != 1 {
		t.Fatalf("expected exactly 1 GET /messages/{id}, got %d", got)
	}
}
