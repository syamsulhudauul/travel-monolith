package com.tabitravel.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public static final String SESSION_COOKIE_NAME = "tabitravel_session";
    private static final Duration SESSION_MAX_AGE = Duration.ofHours(24);

    private final AuthService authService;
    private final boolean cookieSecure;

    public AuthController(
            AuthService authService,
            @Value("${tabitravel.security.cookie-secure:true}") boolean cookieSecure
    ) {
        this.authService = authService;
        this.cookieSecure = cookieSecure;
    }

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(min = 8, max = 128) String password
    ) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {
    }

    public record AuthSessionResponse(
            String userId,
            String email,
            String name,
            Instant expiresAt
    ) {
    }

    @PostMapping("/register")
    public ResponseEntity<AuthSessionResponse> register(
            @Valid @RequestBody RegisterRequest request
    ) {
        SessionTokenService.IssuedSession issued =
                authService.register(request.email(), request.name(), request.password());
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, buildSessionCookie(issued.token(), SESSION_MAX_AGE).toString())
                .body(toResponse(issued.user(), issued.expiresAt()));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthSessionResponse> login(
            @Valid @RequestBody LoginRequest request
    ) {
        SessionTokenService.IssuedSession issued =
                authService.login(request.email(), request.password());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, buildSessionCookie(issued.token(), SESSION_MAX_AGE).toString())
                .body(toResponse(issued.user(), issued.expiresAt()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, buildSessionCookie("", Duration.ZERO).toString())
                .build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthSessionResponse> me(HttpServletRequest request) {
        AuthenticatedUser user = AuthContext.requireUser(request);
        Instant expiresAt = AuthContext.requireExpiresAt(request);
        return ResponseEntity.ok(toResponse(user, expiresAt));
    }

    private ResponseCookie buildSessionCookie(String value, Duration maxAge) {
        return ResponseCookie.from(SESSION_COOKIE_NAME, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
    }

    private AuthSessionResponse toResponse(AuthenticatedUser user, Instant expiresAt) {
        return new AuthSessionResponse(
                user.userId(),
                user.email(),
                user.name(),
                expiresAt
        );
    }
}
