package com.tabitravel.common.security;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Set;

@Component
public class SecurityConfigValidator {

    private static final int MIN_SECRET_LENGTH = 32;
    private static final Set<String> DEV_PROFILES = Set.of("standalone", "test");

    private final Environment environment;
    private final String tokenSecret;
    private final String webhookSecret;

    public SecurityConfigValidator(
            Environment environment,
            @Value("${tabitravel.security.token-secret:}") String tokenSecret,
            @Value("${tabitravel.payment.webhook-secret:}") String webhookSecret
    ) {
        this.environment = environment;
        this.tokenSecret = tokenSecret;
        this.webhookSecret = webhookSecret;
    }

    @PostConstruct
    public void validateSecrets() {
        boolean isDevProfile = Arrays.stream(environment.getActiveProfiles())
                .anyMatch(DEV_PROFILES::contains);
        if (isDevProfile) {
            return;
        }

        if (isWeakSecret(tokenSecret)) {
            throw new IllegalStateException(
                    "tabitravel.security.token-secret must be at least " + MIN_SECRET_LENGTH
                            + " characters outside standalone/test profiles");
        }
        if (isWeakSecret(webhookSecret)) {
            throw new IllegalStateException(
                    "tabitravel.payment.webhook-secret must be at least " + MIN_SECRET_LENGTH
                            + " characters outside standalone/test profiles");
        }
    }

    private boolean isWeakSecret(String value) {
        return value == null || value.trim().length() < MIN_SECRET_LENGTH;
    }
}
