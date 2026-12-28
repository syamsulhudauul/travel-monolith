package com.tabitravel.booking;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class IdempotencyService {

    private final IdempotencyRecordRepository repository;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public IdempotencyService(
            IdempotencyRecordRepository repository,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public record IdempotencyReplay(int status, String body) {
    }

    public String hashPayload(Object payload) {
        try {
            String canonical = objectMapper.writeValueAsString(payload);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (JsonProcessingException | NoSuchAlgorithmException e) {
            throw new IllegalStateException("Failed to compute request fingerprint", e);
        }
    }

    @Transactional(readOnly = true)
    public Optional<IdempotencyReplay> findReplay(
            String callerId,
            String operation,
            String idempotencyKey,
            String requestHash
    ) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Idempotency-Key header is required");
        }
        String effectiveCaller = normalizeCaller(callerId);
        return repository.findByCallerIdAndOperationAndIdempotencyKey(effectiveCaller, operation, idempotencyKey)
                .map(existing -> {
                    if (!existing.getRequestHash().equals(requestHash)) {
                        throw new DomainException(
                                ErrorCode.IDEMPOTENCY_CONFLICT,
                                "Idempotency-Key reused with different request payload",
                                Map.of("operation", operation, "idempotencyKey", idempotencyKey)
                        );
                    }
                    return new IdempotencyReplay(existing.getResponseStatus(), existing.getResponseBody());
                });
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void store(
            String callerId,
            String operation,
            String idempotencyKey,
            String requestHash,
            int responseStatus,
            Object responseObject
    ) {
        String effectiveCaller = normalizeCaller(callerId);
        String body = serialize(responseObject);
        Instant now = clock.instant();
        IdempotencyRecordEntity entity = new IdempotencyRecordEntity(
                UUID.randomUUID().toString(),
                effectiveCaller,
                operation,
                idempotencyKey,
                requestHash,
                responseStatus,
                body,
                now,
                now.plus(24, ChronoUnit.HOURS)
        );
        try {
            repository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException ex) {
            // Race condition with a concurrent request carrying the same key: verify hash match
            IdempotencyRecordEntity winner = repository
                    .findByCallerIdAndOperationAndIdempotencyKey(effectiveCaller, operation, idempotencyKey)
                    .orElseThrow(() -> ex);
            if (!winner.getRequestHash().equals(requestHash)) {
                throw new DomainException(
                        ErrorCode.IDEMPOTENCY_CONFLICT,
                        "Idempotency-Key reused with different request payload",
                        Map.of("operation", operation, "idempotencyKey", idempotencyKey)
                );
            }
        }
    }

    public <T> T deserialize(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to deserialize stored idempotency response", e);
        }
    }

    private String serialize(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize idempotency response", e);
        }
    }

    private String normalizeCaller(String callerId) {
        return (callerId == null || callerId.isBlank()) ? "anonymous" : callerId;
    }
}
