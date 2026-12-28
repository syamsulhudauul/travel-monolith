package com.tabitravel.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthRegistrationAndImpersonationPreventionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void legacySessionEndpointIsRemovedAndBadLoginOrDuplicateRegisterAreRejected() throws Exception {
        // Legacy unauthenticated email-only session endpoint must be completely removed
        mockMvc.perform(post("/api/v1/auth/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ari@example.com\",\"name\":\"Ari\"}"))
                .andExpect(status().is(anyOf(is(404), is(405))));

        // Seeded demo user exists in test profile; wrong password returns 401
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "ari@example.com",
                                "password", "WrongPassword!"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        // Unknown user returns 401
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "nobody-" + UUID.randomUUID() + "@example.com",
                                "password", "SomePassword123!"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        // Register sets HttpOnly cookie and never exposes raw token in JSON body
        String uniqueEmail = "user-" + UUID.randomUUID() + "@example.com";
        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", uniqueEmail,
                                "name", "Hana Kobayashi",
                                "password", "StrongPass2026!"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(org.hamcrest.Matchers.startsWith("usr-")))
                .andExpect(jsonPath("$.email").value(uniqueEmail))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();

        String setCookie = regResult.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie).contains("tabitravel_session=").contains("HttpOnly");

        Cookie sessionCookie = regResult.getResponse().getCookie("tabitravel_session");
        assertThat(sessionCookie).isNotNull();

        // Duplicate registration returns 409 Conflict
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", uniqueEmail.toUpperCase(),
                                "name", "Hana Duplicate",
                                "password", "StrongPass2026!"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("EMAIL_ALREADY_EXISTS"));

        // HttpOnly cookie authenticates /auth/me and /bookings
        mockMvc.perform(get("/api/v1/auth/me").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(uniqueEmail));

        mockMvc.perform(get("/api/v1/bookings").cookie(sessionCookie))
                .andExpect(status().isOk());

        // Cross-user bookings query returns 403
        mockMvc.perform(get("/api/v1/bookings")
                        .param("guestEmail", "ari@example.com")
                        .cookie(sessionCookie))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        // Login with valid credentials sets HttpOnly cookie and omits token from body
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "ari@example.com",
                                "password", "TabiDemo2026!"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ari@example.com"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();
        assertThat(loginResult.getResponse().getCookie("tabitravel_session")).isNotNull();

        // Logout clears cookie
        MvcResult logoutResult = mockMvc.perform(post("/api/v1/auth/logout"))
                .andExpect(status().isNoContent())
                .andReturn();
        assertThat(logoutResult.getResponse().getHeader(HttpHeaders.SET_COOKIE))
                .contains("tabitravel_session=")
                .contains("Max-Age=0");
    }

    @Test
    void securityConfigValidatorRejectsWeakSecretsOutsideStandaloneAndTestProfiles() {
        MockEnvironment prodEnv = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        prodEnv.setActiveProfiles("prod");

        SecurityConfigValidator blankTokenValidator = new SecurityConfigValidator(
                prodEnv, "", "valid-webhook-secret-with-at-least-32-chars");
        assertThatThrownBy(blankTokenValidator::validateSecrets)
                .isInstanceOf(IllegalStateException.class);

        SecurityConfigValidator shortWebhookValidator = new SecurityConfigValidator(
                prodEnv, "valid-token-secret-with-at-least-32-characters", "short-secret");
        assertThatThrownBy(shortWebhookValidator::validateSecrets)
                .isInstanceOf(IllegalStateException.class);

        SecurityConfigValidator strongProdValidator = new SecurityConfigValidator(
                prodEnv,
                "valid-token-secret-with-at-least-32-characters",
                "valid-webhook-secret-with-at-least-32-chars"
        );
        strongProdValidator.validateSecrets();

        MockEnvironment testEnv = new MockEnvironment();
        testEnv.setActiveProfiles("test");
        new SecurityConfigValidator(testEnv, "short", "short").validateSecrets();
    }
}
