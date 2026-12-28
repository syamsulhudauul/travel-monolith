package com.tabitravel.payment;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/payments/webhooks")
public class PaymentWebhookController {

    private static final String HEADER_TIMESTAMP = "X-Webhook-Timestamp";
    private static final String HEADER_SIGNATURE = "X-Webhook-Signature";

    private final PaymentWebhookService webhookService;
    private final WebhookSignatureVerifier signatureVerifier;
    private final ObjectMapper objectMapper;
    private final Validator validator;

    public PaymentWebhookController(
            PaymentWebhookService webhookService,
            WebhookSignatureVerifier signatureVerifier,
            ObjectMapper objectMapper,
            Validator validator
    ) {
        this.webhookService = webhookService;
        this.signatureVerifier = signatureVerifier;
        this.objectMapper = objectMapper;
        this.validator = validator;
    }

    @PostMapping
    public ResponseEntity<Void> handlePaymentWebhook(
            @RequestBody(required = false) String rawBody,
            @RequestHeader(value = HEADER_TIMESTAMP, required = false) String timestamp,
            @RequestHeader(value = HEADER_SIGNATURE, required = false) String signature,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        signatureVerifier.verify(timestamp, signature, rawBody);

        if (rawBody == null || rawBody.isBlank()) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Webhook request body is required");
        }

        PaymentWebhookRequest request;
        try {
            request = objectMapper.readValue(rawBody, PaymentWebhookRequest.class);
        } catch (JsonProcessingException ex) {
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Invalid webhook JSON payload");
        }

        Set<ConstraintViolation<PaymentWebhookRequest>> violations = validator.validate(request);
        if (!violations.isEmpty()) {
            Map<String, Object> details = new LinkedHashMap<>();
            for (ConstraintViolation<PaymentWebhookRequest> v : violations) {
                details.put(v.getPropertyPath().toString(), v.getMessage());
            }
            throw new DomainException(ErrorCode.VALIDATION_ERROR, "Request validation failed", details);
        }

        webhookService.handleWebhook(request, correlationId);
        return ResponseEntity.ok().build();
    }
}
