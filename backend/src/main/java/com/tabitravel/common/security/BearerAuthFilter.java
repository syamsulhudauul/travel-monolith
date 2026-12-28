package com.tabitravel.common.security;

import com.tabitravel.common.error.DomainException;
import com.tabitravel.common.error.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class BearerAuthFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final SessionTokenService sessionTokenService;
    private final HandlerExceptionResolver handlerExceptionResolver;

    public BearerAuthFilter(
            SessionTokenService sessionTokenService,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver handlerExceptionResolver
    ) {
        this.sessionTokenService = sessionTokenService;
        this.handlerExceptionResolver = handlerExceptionResolver;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            sessionTokenService.verifyToken(token).ifPresent(verified -> {
                request.setAttribute(AuthContext.ATTR_USER, verified.user());
                request.setAttribute(AuthContext.ATTR_EXPIRES_AT, verified.expiresAt());
            });
        }

        if (requiresAuthentication(request) && request.getAttribute(AuthContext.ATTR_USER) == null) {
            handlerExceptionResolver.resolveException(
                    request,
                    response,
                    null,
                    new DomainException(ErrorCode.UNAUTHORIZED, "Valid Bearer token is required")
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private boolean requiresAuthentication(HttpServletRequest request) {
        if (HttpMethod.OPTIONS.matches(request.getMethod())) {
            return false;
        }
        String path = request.getRequestURI();
        return path.equals("/api/v1/auth/me")
                || path.equals("/api/v1/bookings")
                || path.startsWith("/api/v1/bookings/");
    }
}
