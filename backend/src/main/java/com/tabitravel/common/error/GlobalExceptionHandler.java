package com.tabitravel.common.error;

import com.tabitravel.common.web.CorrelationIdFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(DomainException.class)
    public ProblemDetail handleDomainException(DomainException ex, HttpServletRequest request) {
        ErrorCode code = ex.errorCode();
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(code.status(), ex.getMessage());
        pd.setTitle(code.defaultTitle());
        pd.setType(URI.create("https://tabitravel.dev/errors/" + code.name().toLowerCase()));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", code.name());
        pd.setProperty("correlationId", currentCorrelationId());
        if (!ex.details().isEmpty()) {
            pd.setProperty("details", ex.details());
        }
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, Object> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(fe -> fieldErrors.put(fe.getField(), fe.getDefaultMessage()));
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request validation failed");
        pd.setTitle(ErrorCode.VALIDATION_ERROR.defaultTitle());
        pd.setType(URI.create("https://tabitravel.dev/errors/validation_error"));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", ErrorCode.VALIDATION_ERROR.name());
        pd.setProperty("correlationId", currentCorrelationId());
        pd.setProperty("details", fieldErrors);
        return pd;
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public ProblemDetail handleMissingHeader(MissingRequestHeaderException ex, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        pd.setTitle(ErrorCode.VALIDATION_ERROR.defaultTitle());
        pd.setType(URI.create("https://tabitravel.dev/errors/validation_error"));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", ErrorCode.VALIDATION_ERROR.name());
        pd.setProperty("correlationId", currentCorrelationId());
        return pd;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException ex, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        pd.setTitle(ErrorCode.VALIDATION_ERROR.defaultTitle());
        pd.setType(URI.create("https://tabitravel.dev/errors/validation_error"));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", ErrorCode.VALIDATION_ERROR.name());
        pd.setProperty("correlationId", currentCorrelationId());
        return pd;
    }

    private String currentCorrelationId() {
        String id = MDC.get(CorrelationIdFilter.MDC_KEY);
        return id != null ? id : "none";
    }
}
