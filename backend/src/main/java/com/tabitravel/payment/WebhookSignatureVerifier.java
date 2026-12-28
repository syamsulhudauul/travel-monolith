package com.tabitravel.payment;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.HexFormat;

@Component
public class WebhookSignatureVerifier {

    private static final String HMAC_ALG = "HmacSHA256";
    private static final String SIGNATURE_PREFIX = "v1=";
    private static final long MAX_CLOCK_SKEW_SECONDS = 300L;

    private final Clock clock;
    private final byte[] secretBytes;

    public WebhookSignatureVerifier(
            Clock clock,
            @Value("${tabitravel.payment.webhook-secret:}") String webhookSecret
    ) {
        this.clock = clock;
        this.secretBytes = webhookSecret != null ? webhookSecret.trim().getBytes(StandardCharsets.UTF_8) : new byte[0];
    }

    public void verify(String timestampHeader, String signatureHeader, String rawBody) {
        if (secretBytes.length == 0) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Webhook secret is not configured");
        }
        if (timestampHeader == null || timestampHeader.isBlank()
                || signatureHeader == null || signatureHeader.isBlank()) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Missing webhook signature headers");
        }

        long timestampSeconds;
        try {
            timestampSeconds = Long.parseLong(timestampHeader.trim());
        } catch (NumberFormatException ex) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Invalid webhook timestamp");
        }

        long nowSeconds = clock.instant().getEpochSecond();
        if (Math.abs(nowSeconds - timestampSeconds) > MAX_CLOCK_SKEW_SECONDS) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Webhook timestamp outside allowed replay window");
        }

        String trimmedSig = signatureHeader.trim();
        if (!trimmedSig.startsWith(SIGNATURE_PREFIX)) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Invalid webhook signature format");
        }

        String expectedHex = computeHmacHex(timestampHeader.trim() + "." + (rawBody != null ? rawBody : ""));
        String providedHex = trimmedSig.substring(SIGNATURE_PREFIX.length());
        if (!MessageDigest.isEqual(
                expectedHex.getBytes(StandardCharsets.US_ASCII),
                providedHex.getBytes(StandardCharsets.US_ASCII))) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Invalid webhook signature");
        }
    }

    public String sign(long timestampSeconds, String rawBody) {
        if (secretBytes.length == 0) {
            throw new IllegalStateException("Webhook secret is not configured");
        }
        return SIGNATURE_PREFIX + computeHmacHex(timestampSeconds + "." + (rawBody != null ? rawBody : ""));
    }

    private String computeHmacHex(String payload) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALG);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
            byte[] rawHmac = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(rawHmac);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute webhook HMAC", ex);
        }
    }
}
