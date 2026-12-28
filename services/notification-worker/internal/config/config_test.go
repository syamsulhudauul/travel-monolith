package config_test

import (
	"testing"
	"time"

	"github.com/tabitravel/notification-worker/internal/config"
)

func TestConfigRejectsMemoryStoreInProduction(t *testing.T) {
	cfg := config.Config{
		AppEnv:           "production",
		WorkerPartitions: 8,
		MaxRetries:       3,
		RetryBaseBackoff: 50 * time.Millisecond,
		ShutdownTimeout:  10 * time.Second,
		ProviderMode:     "mock",
		SMTPPort:         1025,
		DedupStoreMode:   "memory",
	}
	if err := cfg.Validate(); err == nil {
		t.Fatal("expected Validate() to reject DEDUP_STORE_MODE=memory when APP_ENV=production")
	}

	t.Setenv("APP_ENV", "production")
	t.Setenv("DEDUP_STORE_MODE", "memory")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected Load() to reject APP_ENV=production + DEDUP_STORE_MODE=memory")
	}

	t.Setenv("DEDUP_STORE_MODE", "file")
	t.Setenv("DEDUP_STORE_PATH", "/tmp/tabitravel-dedup-test.json")
	loaded, err := config.Load()
	if err != nil {
		t.Fatalf("expected Load() with APP_ENV=production + DEDUP_STORE_MODE=file to succeed, got %v", err)
	}
	if loaded.AppEnv != "production" || loaded.DedupStoreMode != "file" {
		t.Fatalf("unexpected loaded config: %+v", loaded)
	}
}
