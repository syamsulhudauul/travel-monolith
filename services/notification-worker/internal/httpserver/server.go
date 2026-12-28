package httpserver

import (
	"context"
	"encoding/json"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Metrics holds Prometheus collectors for the notification worker.
type Metrics struct {
	Registry           *prometheus.Registry
	ProcessedTotal     *prometheus.CounterVec
	DeduplicatedTotal  prometheus.Counter
	DLQTotal           prometheus.Counter
	SuppressedTotal    prometheus.Counter
	StoreErrorsTotal   prometheus.Counter
	ProcessingDuration prometheus.Histogram
}

// NewMetrics creates an isolated Prometheus registry and registers all worker metrics.
func NewMetrics() *Metrics {
	reg := prometheus.NewRegistry()
	m := &Metrics{
		Registry: reg,
		ProcessedTotal: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "tabitravel_notifications_processed_total",
			Help: "Total booking notification events processed by event_type and status.",
		}, []string{"event_type", "status"}),
		DeduplicatedTotal: prometheus.NewCounter(prometheus.CounterOpts{
			Name: "tabitravel_notifications_deduplicated_total",
			Help: "Total duplicate notification events skipped via idempotency store.",
		}),
		DLQTotal: prometheus.NewCounter(prometheus.CounterOpts{
			Name: "tabitravel_notifications_dlq_total",
			Help: "Total notification events routed to the dead-letter queue.",
		}),
		SuppressedTotal: prometheus.NewCounter(prometheus.CounterOpts{
			Name: "tabitravel_notifications_suppressed_total",
			Help: "Total stale BOOKING_CONFIRMED events suppressed after BOOKING_CANCELLED.",
		}),
		StoreErrorsTotal: prometheus.NewCounter(prometheus.CounterOpts{
			Name: "tabitravel_notifications_store_errors_total",
			Help: "Total fatal deduplication store errors after exhausting retries.",
		}),
		ProcessingDuration: prometheus.NewHistogram(prometheus.HistogramOpts{
			Name:    "tabitravel_consumer_processing_duration_seconds",
			Help:    "End-to-end processing duration per consumed notification event.",
			Buckets: prometheus.DefBuckets,
		}),
	}
	reg.MustRegister(
		m.ProcessedTotal,
		m.DeduplicatedTotal,
		m.DLQTotal,
		m.SuppressedTotal,
		m.StoreErrorsTotal,
		m.ProcessingDuration,
	)
	return m
}

// Server serves /healthz, /readyz, and /metrics for Kubernetes and Prometheus.
type Server struct {
	httpServer *http.Server
	ready      atomic.Bool
}

// New creates the observability HTTP server.
func New(addr string, metrics *Metrics) *Server {
	s := &Server{}
	s.ready.Store(false)

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, _ *http.Request) {
		if !s.ready.Load() {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "not_ready"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})
	mux.Handle("/metrics", promhttp.HandlerFor(metrics.Registry, promhttp.HandlerOpts{}))

	s.httpServer = &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	return s
}

// SetReady updates readiness state for /readyz.
func (s *Server) SetReady(ready bool) {
	s.ready.Store(ready)
}

// ListenAndServe starts the HTTP server.
func (s *Server) ListenAndServe() error {
	return s.httpServer.ListenAndServe()
}

// Shutdown gracefully stops the HTTP server.
func (s *Server) Shutdown(ctx context.Context) error {
	s.SetReady(false)
	return s.httpServer.Shutdown(ctx)
}

func writeJSON(w http.ResponseWriter, code int, body map[string]string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(body)
}
