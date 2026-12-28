package com.tabitravel.common.security;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.UUID;

@Component
@Profile({"standalone", "test"})
public class DemoUserSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordHasher passwordHasher;
    private final Clock clock;

    public DemoUserSeeder(
            UserRepository userRepository,
            PasswordHasher passwordHasher,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedIfAbsent("ari@example.com", "Ari Pratama", "TabiDemo2026!");
        seedIfAbsent("bima@example.com", "Bima Sakti", "TabiDemo2026!");
    }

    private void seedIfAbsent(String email, String name, String rawPassword) {
        if (!userRepository.existsByEmailIgnoreCase(email)) {
            userRepository.save(new UserEntity(
                    "usr-" + UUID.randomUUID(),
                    email,
                    name,
                    passwordHasher.hash(rawPassword),
                    clock.instant()
            ));
        }
    }
}
