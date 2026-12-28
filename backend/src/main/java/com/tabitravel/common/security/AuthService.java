package com.tabitravel.common.security;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordHasher passwordHasher;
    private final SessionTokenService sessionTokenService;
    private final Clock clock;

    public AuthService(
            UserRepository userRepository,
            PasswordHasher passwordHasher,
            SessionTokenService sessionTokenService,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.sessionTokenService = sessionTokenService;
        this.clock = clock;
    }

    @Transactional
    public SessionTokenService.IssuedSession register(String email, String name, String password) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String trimmedName = name.trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DomainException(ErrorCode.EMAIL_ALREADY_EXISTS, "An account with this email already exists");
        }

        String userId = "usr-" + UUID.randomUUID();
        String passwordHash = passwordHasher.hash(password);
        UserEntity entity = new UserEntity(userId, normalizedEmail, trimmedName, passwordHash, clock.instant());

        try {
            userRepository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException ex) {
            throw new DomainException(ErrorCode.EMAIL_ALREADY_EXISTS, "An account with this email already exists");
        }

        return sessionTokenService.issueToken(entity.getId(), entity.getEmail(), entity.getName());
    }

    @Transactional(readOnly = true)
    public SessionTokenService.IssuedSession login(String email, String password) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        UserEntity user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHORIZED, "Invalid email or password"));

        if (!passwordHasher.verify(password, user.getPasswordHash())) {
            throw new DomainException(ErrorCode.UNAUTHORIZED, "Invalid email or password");
        }

        return sessionTokenService.issueToken(user.getId(), user.getEmail(), user.getName());
    }
}
