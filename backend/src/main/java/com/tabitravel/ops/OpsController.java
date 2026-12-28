package com.tabitravel.ops;

import jakarta.validation.Valid;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ops")
@ConditionalOnProperty(name = "tabitravel.ops.lab-enabled", havingValue = "true")
public class OpsController {

    private final OpsService opsService;

    public OpsController(OpsService opsService) {
        this.opsService = opsService;
    }

    public record ReplayOutboxResponse(int replayedCount) {
    }

    @GetMapping("/metrics-summary")
    public ResponseEntity<OpsMetricsSummary> getMetricsSummary() {
        return ResponseEntity.ok(opsService.getMetricsSummary());
    }

    @PostMapping("/outbox/replay-failed")
    public ResponseEntity<ReplayOutboxResponse> replayFailedOutbox() {
        return ResponseEntity.ok(new ReplayOutboxResponse(opsService.replayFailedOutbox()));
    }

    @PostMapping("/simulate-last-room-race")
    public ResponseEntity<SimulateRaceResponse> simulateLastRoomRace(
            @Valid @RequestBody SimulateRaceRequest request
    ) {
        return ResponseEntity.ok(opsService.simulateLastRoomRace(request));
    }
}
