package com.tabitravel.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final SessionTokenService sessionTokenService;

    public AuthController(SessionTokenService sessionTokenService) {
        this.sessionTokenService = sessionTokenService;
    }

    public record CreateSessionRequest(
            @NotBlank @Email String email,
            @NotBlank String name
    ) {
    }

    public record CreateSessionResponse(
            String token,
            String userId,
            String email,
            String name,
            Instant expiresAt
    ) {
    }

    public record MeResponse(
            String userId,
            String email,
            String name,
            Instant expiresAt
    ) {
    }

    @PostMapping("/session")
    public ResponseEntity<CreateSessionResponse> createSession(
            @Valid @RequestBody CreateSessionRequest request
    ) {
        SessionTokenService.IssuedSession issued =
                sessionTokenService.issueToken(request.email(), request.name());
        return ResponseEntity.ok(new CreateSessionResponse(
                issued.token(),
                issued.user().userId(),
                issued.user().email(),
                issued.user().name(),
                issued.expiresAt()
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<MeResponse> me(HttpServletRequest request) {
        AuthenticatedUser user = AuthContext.requireUser(request);
        Instant expiresAt = AuthContext.requireExpiresAt(request);
        return ResponseEntity.ok(new MeResponse(
                user.userId(),
                user.email(),
                user.name(),
                expiresAt
        ));
    }
}
