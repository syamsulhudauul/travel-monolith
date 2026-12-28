package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds all runtime configuration for the notification edge worker.
type Config struct {
	AppEnv           string
	KafkaBrokers     []string
	KafkaTopic       string
	KafkaDLQTopic    string
	KafkaGroupID     string
	HTTPAddr         string
	SMTPHost         string
	SMTPPort         int
	SMTPFrom         string
	WorkerPartitions int
	MaxRetries       int
	RetryBaseBackoff time.Duration
	ProviderMode             string
	EmailAPIBaseURL          string
	EmailAPIToken            string
	ShutdownTimeout          time.Duration
	DedupStoreMode           string
	DedupStorePath           string
	DedupDatabaseURL         string
	AllowSingleNodeFileDedup bool
}

// Load reads configuration from environment variables with sensible defaults.
func Load() (Config, error) {
	cfg := Config{
		AppEnv:           strings.ToLower(getEnv("APP_ENV", "development")),
		KafkaBrokers:     parseCSV(os.Getenv("KAFKA_BROKERS")),
		KafkaTopic:       getEnv("KAFKA_TOPIC", "travel.booking.events.v1"),
		KafkaDLQTopic:    getEnv("KAFKA_DLQ_TOPIC", "travel.booking.events.v1.dlq"),
		KafkaGroupID:     getEnv("KAFKA_GROUP_ID", "tabitravel-notification-worker"),
		HTTPAddr:         getEnv("HTTP_ADDR", ":8090"),
		SMTPHost:         getEnv("SMTP_HOST", "localhost"),
		SMTPPort:         getEnvInt("SMTP_PORT", 1025),
		SMTPFrom:         getEnv("SMTP_FROM", "notifications@tabitravel.local"),
		WorkerPartitions: getEnvInt("WORKER_PARTITIONS", 8),
		MaxRetries:       getEnvInt("MAX_RETRIES", 3),
		RetryBaseBackoff: getEnvDuration("RETRY_BASE_BACKOFF", 50*time.Millisecond),
		ProviderMode:             strings.ToLower(getEnv("PROVIDER_MODE", "mock")),
		EmailAPIBaseURL:          strings.TrimSpace(os.Getenv("EMAIL_API_BASE_URL")),
		EmailAPIToken:            strings.TrimSpace(os.Getenv("EMAIL_API_TOKEN")),
		ShutdownTimeout:          getEnvDuration("SHUTDOWN_TIMEOUT", 10*time.Second),
		DedupStoreMode:           strings.ToLower(getEnv("DEDUP_STORE_MODE", "file")),
		DedupStorePath:           getEnv("DEDUP_STORE_PATH", "./data/dedup-state.json"),
		DedupDatabaseURL:         strings.TrimSpace(os.Getenv("DEDUP_DATABASE_URL")),
		AllowSingleNodeFileDedup: getEnvBool("ALLOW_SINGLE_NODE_FILE_DEDUP", false),
	}

	if err := cfg.Validate(); err != nil {
		return Config{}, err
	}
	return cfg, nil
}

// Validate checks that configuration values are within sane bounds.
func (c Config) Validate() error {
	appEnv := strings.ToLower(strings.TrimSpace(c.AppEnv))
	if appEnv == "" {
		appEnv = "development"
	}
	if appEnv != "development" && appEnv != "production" {
		return fmt.Errorf("APP_ENV must be 'development' or 'production', got %q", c.AppEnv)
	}
	dedupMode := strings.ToLower(strings.TrimSpace(c.DedupStoreMode))
	if dedupMode != "file" && dedupMode != "postgres" && dedupMode != "memory" {
		return fmt.Errorf("DEDUP_STORE_MODE must be 'file', 'postgres', or 'memory', got %q", c.DedupStoreMode)
	}
	if appEnv == "production" && dedupMode == "memory" {
		return fmt.Errorf("DEDUP_STORE_MODE='memory' is forbidden when APP_ENV='production'; use 'postgres' (or 'file' with ALLOW_SINGLE_NODE_FILE_DEDUP=true)")
	}
	if appEnv == "production" && dedupMode == "file" && !c.AllowSingleNodeFileDedup {
		return fmt.Errorf("DEDUP_STORE_MODE='file' in APP_ENV='production' requires ALLOW_SINGLE_NODE_FILE_DEDUP=true; use 'postgres' for multi-replica deployments")
	}
	if dedupMode == "file" && strings.TrimSpace(c.DedupStorePath) == "" {
		return fmt.Errorf("DEDUP_STORE_PATH must not be empty when DEDUP_STORE_MODE='file'")
	}
	if dedupMode == "postgres" && strings.TrimSpace(c.DedupDatabaseURL) == "" {
		return fmt.Errorf("DEDUP_DATABASE_URL must be set when DEDUP_STORE_MODE='postgres'")
	}
	if c.WorkerPartitions < 1 {
		return fmt.Errorf("WORKER_PARTITIONS must be >= 1, got %d", c.WorkerPartitions)
	}
	if c.MaxRetries < 0 {
		return fmt.Errorf("MAX_RETRIES must be >= 0, got %d", c.MaxRetries)
	}
	if c.RetryBaseBackoff <= 0 {
		return fmt.Errorf("RETRY_BASE_BACKOFF must be > 0, got %s", c.RetryBaseBackoff)
	}
	if c.ShutdownTimeout <= 0 {
		return fmt.Errorf("SHUTDOWN_TIMEOUT must be > 0, got %s", c.ShutdownTimeout)
	}
	if c.ProviderMode != "mock" && c.ProviderMode != "smtp" && c.ProviderMode != "http" {
		return fmt.Errorf("PROVIDER_MODE must be 'mock', 'smtp', or 'http', got %q", c.ProviderMode)
	}
	if c.ProviderMode == "http" && strings.TrimSpace(c.EmailAPIBaseURL) == "" {
		return fmt.Errorf("EMAIL_API_BASE_URL must be set when PROVIDER_MODE='http'")
	}
	if c.SMTPPort < 1 || c.SMTPPort > 65535 {
		return fmt.Errorf("SMTP_PORT must be in [1, 65535], got %d", c.SMTPPort)
	}
	return nil
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	return n
}

func getEnvDuration(key string, fallback time.Duration) time.Duration {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback
	}
	d, err := time.ParseDuration(v)
	if err != nil {
		return fallback
	}
	return d
}

func getEnvBool(key string, fallback bool) bool {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return fallback
	}
	return b
}

func parseCSV(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}
