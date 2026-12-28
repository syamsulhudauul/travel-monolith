SHELL := /bin/zsh
JAVA25_HOME := /opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
COMPOSE_CMD := $(shell command -v podman-compose 2>/dev/null || echo "docker compose")

.PHONY: help verify verify-be verify-go verify-fe up down run-be-standalone run-be run-go run-fe test-race loadtest-search loadtest-race loadtest-checkout

help:
	@echo "TabiTravel Makefile Targets:"
	@echo "  make verify            - Run all available verification suites (BE, Go, FE)"
	@echo "  make verify-be         - Run backend Java 25 Maven tests"
	@echo "  make verify-go         - Run Go notification-worker race tests & build"
	@echo "  make verify-fe         - Run Next.js typecheck, tests, and build"
	@echo "  make up                - Start infra stack (Postgres, Redis, Redpanda, Prometheus, Grafana, Mailpit)"
	@echo "  make down              - Stop infra stack"
	@echo "  make run-be-standalone - Run backend on H2 PostgreSQL mode (no Docker needed)"
	@echo "  make run-be            - Run backend against Compose Postgres/Redis/Redpanda"
	@echo "  make run-go            - Run Go notification worker"
	@echo "  make run-fe            - Run Next.js dev server"
	@echo "  make test-race         - Trigger last-room race simulation against running backend"
	@echo "  make loadtest-search   - Run k6 search hot-key load test"
	@echo "  make loadtest-race     - Run k6 last-room race test"
	@echo "  make loadtest-checkout - Run k6 checkout mix load test"

verify:
	./scripts/verify.sh

verify-be:
	export JAVA_HOME=$(JAVA25_HOME) && export PATH="$$JAVA_HOME/bin:$$PATH" && cd backend && ./mvnw test

verify-go:
	cd services/notification-worker && go test -race ./... && go build ./...

verify-fe:
	cd apps/web && pnpm exec tsc --noEmit && pnpm test && pnpm build

up:
	$(COMPOSE_CMD) -f infra/compose.yml up -d

down:
	$(COMPOSE_CMD) -f infra/compose.yml down

run-be-standalone:
	export JAVA_HOME=$(JAVA25_HOME) && export PATH="$$JAVA_HOME/bin:$$PATH" && cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=standalone

run-be:
	export JAVA_HOME=$(JAVA25_HOME) && export PATH="$$JAVA_HOME/bin:$$PATH" && cd backend && ./mvnw spring-boot:run

run-go:
	cd services/notification-worker && go run ./cmd/worker

run-fe:
	cd apps/web && pnpm dev

test-race:
	curl -sS -X POST http://localhost:8080/api/v1/ops/simulate-last-room-race \
		-H 'Content-Type: application/json' \
		-d '{"concurrentRequests":10,"lockStrategy":"CONDITIONAL"}' | jq .

loadtest-search:
	k6 run loadtest/k6/search-hot-key.js

loadtest-race:
	k6 run loadtest/k6/last-room-race.js

loadtest-checkout:
	k6 run loadtest/k6/checkout-mix.js
