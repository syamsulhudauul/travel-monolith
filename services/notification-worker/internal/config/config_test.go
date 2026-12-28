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
}

func TestConfigProdRequiresPostgresOrExplicitSingleNodeFlag(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("DEDUP_STORE_MODE", "memory")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected Load() to reject DEDUP_STORE_MODE=memory in production")
	}

	t.Setenv("DEDUP_STORE_MODE", "file")
	t.Setenv("DEDUP_STORE_PATH", "/tmp/tabitravel-dedup-test.json")
	t.Setenv("ALLOW_SINGLE_NODE_FILE_DEDUP", "false")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected Load() to reject DEDUP_STORE_MODE=file in production without ALLOW_SINGLE_NODE_FILE_DEDUP=true")
	}

	t.Setenv("ALLOW_SINGLE_NODE_FILE_DEDUP", "true")
	loaded, err := config.Load()
	if err != nil {
		t.Fatalf("expected Load() with ALLOW_SINGLE_NODE_FILE_DEDUP=true to succeed, got %v", err)
	}
	if !loaded.AllowSingleNodeFileDedup || loaded.DedupStoreMode != "file" {
		t.Fatalf("unexpected loaded config: %+v", loaded)
	}

	t.Setenv("DEDUP_STORE_MODE", "postgres")
	t.Setenv("ALLOW_SINGLE_NODE_FILE_DEDUP", "false")
	t.Setenv("DEDUP_DATABASE_URL", "")
	if _, err := config.Load(); err == nil {
		t.Fatal("expected Load() to reject DEDUP_STORE_MODE=postgres with empty DEDUP_DATABASE_URL")
	}

	t.Setenv("DEDUP_DATABASE_URL", "postgres://tabitravel:secret@postgres:5432/tabitravel?sslmode=disable")
	pgCfg, err := config.Load()
	if err != nil {
		t.Fatalf("expected Load() with postgres and DEDUP_DATABASE_URL to succeed, got %v", err)
	}
	if pgCfg.DedupStoreMode != "postgres" {
		t.Fatalf("expected DedupStoreMode=postgres, got %q", pgCfg.DedupStoreMode)
	}
}
