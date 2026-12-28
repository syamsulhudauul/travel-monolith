package com.tabitravel.common.security;

public record AuthenticatedUser(
        String userId,
        String email,
        String name
) {
}
