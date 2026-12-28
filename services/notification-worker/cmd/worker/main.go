package main

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/tabitravel/notification-worker/internal/config"
	"github.com/tabitravel/notification-worker/internal/consumer"
	"github.com/tabitravel/notification-worker/internal/dedup"
	"github.com/tabitravel/notification-worker/internal/httpserver"
	"github.com/tabitravel/notification-worker/internal/pipeline"
	"github.com/tabitravel/notification-worker/internal/provider"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(logger)

	cfg, err := config.Load()
	if err != nil {
		logger.Error("failed to load configuration", "error", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	metrics := httpserver.NewMetrics()
	srv := httpserver.New(cfg.HTTPAddr, metrics)

	go func() {
		logger.Info("starting observability http server", "addr", cfg.HTTPAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("observability server error", "error", err)
		}
	}()

	var prov provider.NotificationProvider
	switch cfg.ProviderMode {
	case "smtp":
		prov = provider.NewSMTPProvider(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPFrom)
	case "http":
		prov = provider.NewHTTPProvider(cfg.EmailAPIBaseURL, cfg.EmailAPIToken, nil)
	default:
		prov = provider.NewMockProvider()
	}

	var src consumer.Consumer
	var dlq consumer.DLQPublisher
	if len(cfg.KafkaBrokers) > 0 {
		src = consumer.NewKafkaConsumer(cfg.KafkaBrokers, cfg.KafkaTopic, cfg.KafkaGroupID)
		dlq = consumer.NewKafkaDLQPublisher(cfg.KafkaBrokers, cfg.KafkaDLQTopic)
		logger.Info("connected kafka consumer",
			"brokers", cfg.KafkaBrokers,
			"topic", cfg.KafkaTopic,
			"dlqTopic", cfg.KafkaDLQTopic,
			"groupId", cfg.KafkaGroupID,
		)
	} else {
		src = consumer.NewInMemorySource(64)
		dlq = consumer.NewInMemoryDLQPublisher()
		logger.Info("KAFKA_BROKERS empty; running in idle in-memory mode")
	}
	defer func() { _ = src.Close() }()
	defer func() { _ = dlq.Close() }()

	store, cleanupStore, err := initDedupStore(ctx, cfg, logger)
	if err != nil {
		logger.Error("failed to initialize dedup store", "mode", cfg.DedupStoreMode, "error", err)
		os.Exit(1)
	}
	defer cleanupStore()

	proc := pipeline.NewProcessor(src, dlq, store, prov, metrics, logger, pipeline.Options{
		ShardCount:      cfg.WorkerPartitions,
		MaxRetries:      cfg.MaxRetries,
		BaseBackoff:     cfg.RetryBaseBackoff,
		ShutdownTimeout: cfg.ShutdownTimeout,
	})

	srv.SetReady(true)
	if err := proc.Run(ctx); err != nil {
		logger.Error("pipeline stopped with error", "error", err)
	}

	logger.Info("shutting down observability server", "timeout", cfg.ShutdownTimeout)
	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("http server shutdown error", "error", err)
	}
	logger.Info("notification worker exited cleanly")
}

func initDedupStore(ctx context.Context, cfg config.Config, logger *slog.Logger) (dedup.Store, func(), error) {
	noop := func() {}
	switch cfg.DedupStoreMode {
	case "postgres":
		db, err := sql.Open("pgx", cfg.DedupDatabaseURL)
		if err != nil {
			return nil, noop, err
		}
		if err := db.PingContext(ctx); err != nil {
			_ = db.Close()
			return nil, noop, err
		}
		pgStore, err := dedup.NewPostgresStore(db)
		if err != nil {
			_ = db.Close()
			return nil, noop, err
		}
		if err := pgStore.EnsureSchema(ctx); err != nil {
			_ = db.Close()
			return nil, noop, err
		}
		logger.Info("initialized postgres dedup store")
		return pgStore, func() { _ = db.Close() }, nil
	case "memory":
		logger.Warn("initialized volatile in-memory dedup store; do not use in production")
		return dedup.NewMemoryStore(), noop, nil
	default:
		fileStore, err := dedup.NewFileStore(cfg.DedupStorePath)
		if err != nil {
			return nil, noop, err
		}
		logger.Info("initialized durable file dedup store", "path", cfg.DedupStorePath)
		return fileStore, noop, nil
	}
}
