# syntax=docker/dockerfile:1

FROM golang:1.27-alpine AS builder
WORKDIR /src

RUN apk add --no-cache ca-certificates tzdata

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/notification-worker ./cmd/worker && \
    mkdir -p /data && chown 65532:65532 /data

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app

COPY --from=builder /out/notification-worker /app/notification-worker
COPY --from=builder --chown=65532:65532 /data /data

EXPOSE 8090
USER nonroot:nonroot

ENTRYPOINT ["/app/notification-worker"]
