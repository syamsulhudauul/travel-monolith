package com.tabitravel.common.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.Arrays;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthController {

    private final DataSource dataSource;
    private final Environment environment;
    private final String version;
    private final String cacheMode;
    private final boolean kafkaEnabled;

    public HealthController(
            DataSource dataSource,
            Environment environment,
            @Value("${tabitravel.version:0.1.0-SNAPSHOT}") String version,
            @Value("${tabitravel.cache.mode:memory}") String cacheMode,
            @Value("${tabitravel.kafka.enabled:false}") boolean kafkaEnabled
    ) {
        this.dataSource = dataSource;
        this.environment = environment;
        this.version = version;
        this.cacheMode = cacheMode;
        this.kafkaEnabled = kafkaEnabled;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        String dbStatus = checkDatabase();
        String activeProfile = Arrays.stream(environment.getActiveProfiles()).findFirst().orElse("default");
        String overall = "UP".equals(dbStatus) ? "UP" : "DEGRADED";
        return new HealthResponse(
                overall,
                version,
                activeProfile,
                Map.of(
                        "database", dbStatus,
                        "cache", cacheMode,
                        "broker", kafkaEnabled ? "kafka" : "disabled"
                )
        );
    }

    private String checkDatabase() {
        try (Connection conn = dataSource.getConnection()) {
            return conn.isValid(2) ? "UP" : "DOWN";
        } catch (Exception ex) {
            return "DOWN";
        }
    }

    public record HealthResponse(
            String status,
            String version,
            String profile,
            Map<String, String> dependencies
    ) {
    }
}
