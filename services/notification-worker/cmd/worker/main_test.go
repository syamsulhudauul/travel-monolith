package main

import (
	"database/sql"
	"slices"
	"testing"
)

func TestPgxDriverRegistered(t *testing.T) {
	drivers := sql.Drivers()
	if !slices.Contains(drivers, "pgx") {
		t.Fatalf("expected 'pgx' in sql.Drivers(), got %v", drivers)
	}
}
