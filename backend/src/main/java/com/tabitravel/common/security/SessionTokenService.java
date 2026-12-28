package com.tabitravel.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;

@Service
public class SessionTokenService {

    private static final String HMAC_ALG = "HmacSHA256";
    private static final Duration TOKEN_TTL = Duration.ofHours(24);
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final byte[] secretBytes;

    public SessionTokenService(
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${tabitravel.security.token-secret:}") String tokenSecret
    ) {
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.secretBytes = tokenSecret != null ? tokenSecret.trim().getBytes(StandardCharsets.UTF_8) : new byte[0];
    }

    public record IssuedSession(
            String token,
            AuthenticatedUser user,
            Instant expiresAt
    ) {
    }

    public record VerifiedSession(
            AuthenticatedUser user,
            Instant expiresAt
    ) {
    }

    private record TokenPayload(
            String sub,
            String email,
            String name,
            long iat,
            long exp
    ) {
    }

    public IssuedSession issueToken(String email, String name) {
        if (secretBytes.length == 0) {
            throw new IllegalStateException("tabitravel.security.token-secret must be configured");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String trimmedName = name.trim();
        String userId = deriveUserId(normalizedEmail);

        Instant now = clock.instant();
        Instant expiresAt = now.plus(TOKEN_TTL);
        TokenPayload payload = new TokenPayload(
                userId,
                normalizedEmail,
                trimmedName,
                now.getEpochSecond(),
                expiresAt.getEpochSecond()
        );

        try {
            byte[] payloadJson = objectMapper.writeValueAsBytes(payload);
            String encodedPayload = URL_ENCODER.encodeToString(payloadJson);
            byte[] signature = sign(encodedPayload.getBytes(StandardCharsets.US_ASCII));
            String encodedSig = URL_ENCODER.encodeToString(signature);
            return new IssuedSession(
                    encodedPayload + "." + encodedSig,
                    new AuthenticatedUser(userId, normalizedEmail, trimmedName),
                    expiresAt
            );
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign session token", ex);
        }
    }

    public Optional<VerifiedSession> verifyToken(String token) {
        if (secretBytes.length == 0 || token == null || token.isBlank()) {
            return Optional.empty();
        }
        int dotIdx = token.indexOf('.');
        if (dotIdx <= 0 || dotIdx == token.length() - 1 || token.indexOf('.', dotIdx + 1) != -1) {
            return Optional.empty();
        }

        String encodedPayload = token.substring(0, dotIdx);
        String encodedSig = token.substring(dotIdx + 1);

        try {
            byte[] providedSig = URL_DECODER.decode(encodedSig);
            byte[] expectedSig = sign(encodedPayload.getBytes(StandardCharsets.US_ASCII));
            if (!MessageDigest.isEqual(expectedSig, providedSig)) {
                return Optional.empty();
            }

            byte[] payloadBytes = URL_DECODER.decode(encodedPayload);
            TokenPayload payload = objectMapper.readValue(payloadBytes, TokenPayload.class);
            if (payload.sub() == null || payload.email() == null || payload.name() == null) {
                return Optional.empty();
            }

            Instant expiresAt = Instant.ofEpochSecond(payload.exp());
            if (!clock.instant().isBefore(expiresAt)) {
                return Optional.empty();
            }

            AuthenticatedUser user = new AuthenticatedUser(payload.sub(), payload.email(), payload.name());
            return Optional.of(new VerifiedSession(user, expiresAt));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    public static String deriveUserId(String email) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(email.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
            return "usr-" + HexFormat.of().formatHex(hash).substring(0, 12);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private byte[] sign(byte[] data) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALG);
        mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
        return mac.doFinal(data);
    }
}
