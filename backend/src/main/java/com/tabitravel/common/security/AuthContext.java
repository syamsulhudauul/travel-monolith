package com.tabitravel.common.security;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;

import java.time.Instant;

public final class AuthContext {

    static final String ATTR_USER = AuthContext.class.getName() + ".USER";
    static final String ATTR_EXPIRES_AT = AuthContext.class.getName() + ".EXPIRES_AT";

    private AuthContext() {
    }

    public static AuthenticatedUser requireUser(HttpServletRequest request) {
        Object attr = request.getAttribute(ATTR_USER);
        if (attr instanceof AuthenticatedUser user) {
            return user;
        }
        throw new DomainException(ErrorCode.UNAUTHORIZED, "Valid Bearer token is required");
    }

    public static Instant requireExpiresAt(HttpServletRequest request) {
        Object attr = request.getAttribute(ATTR_EXPIRES_AT);
        if (attr instanceof Instant expiresAt) {
            return expiresAt;
        }
        throw new DomainException(ErrorCode.UNAUTHORIZED, "Valid Bearer token is required");
    }
}
