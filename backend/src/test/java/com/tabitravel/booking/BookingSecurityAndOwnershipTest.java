package com.tabitravel.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tabitravel.inventory.InventoryService;
import com.tabitravel.inventory.LockStrategy;
import com.tabitravel.payment.ConfirmBookingRequest;
import com.tabitravel.payment.SimulatePaymentOutcome;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookingSecurityAndOwnershipTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private InventoryService inventoryService;

    @Test
    void unauthenticatedOrInvalidTokenReturns401OnProtectedEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer invalid.token.value"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/bookings"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/bookings/bkg-nonexistent"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(post("/api/v1/bookings/holds")
                        .header("Idempotency-Key", "k1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(post("/api/v1/bookings/bkg-1/confirm")
                        .header("Idempotency-Key", "k2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedVersion\":0,\"paymentMethodToken\":\"tok_visa\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(post("/api/v1/bookings/bkg-1/cancel")
                        .header("Idempotency-Key", "k3"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    void ownerCanManageBookingsWhileCrossUserAccessReturns403AndXCallerIdIsIgnored() throws Exception {
        LocalDate stayDate = LocalDate.of(2027, 8, 10);
        inventoryService.ensureLabInventoryAvailable("htl-tokyo-shinjuku", "rt-lab-last-room", stayDate, 5);

        String aliceToken = createSession("alice@example.com", "Alice Sato");
        String bobToken = createSession("bob@example.com", "Bob Tanaka");

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.userId").isNotEmpty());

        CreateHoldRequest holdReq = new CreateHoldRequest(
                "htl-tokyo-shinjuku",
                "rt-lab-last-room",
                "rp-lab-last-room-flex",
                stayDate,
                stayDate.plusDays(1),
                1,
                1,
                "JPY",
                null,
                "35200.00",
                "Alice Sato",
                "alice@example.com",
                LockStrategy.CONDITIONAL
        );

        String holdKey = "sec-hold-" + UUID.randomUUID();
        MvcResult createResult = mockMvc.perform(post("/api/v1/bookings/holds")
                        .header("Authorization", "Bearer " + aliceToken)
                        .header("Idempotency-Key", holdKey)
                        .header("X-Caller-Id", "spoofed-bob-caller")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(holdReq)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        String bookingId = created.get("bookingId").asText();
        long version = created.get("version").asLong();

        // Bob cannot read, confirm, or cancel Alice's booking (even if spoofing X-Caller-Id)
        mockMvc.perform(get("/api/v1/bookings/" + bookingId)
                        .header("Authorization", "Bearer " + bobToken)
                        .header("X-Caller-Id", "spoofed-alice"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        ConfirmBookingRequest confirmReq = new ConfirmBookingRequest(
                version, "tok_visa", SimulatePaymentOutcome.SUCCESS);
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + bobToken)
                        .header("Idempotency-Key", "bob-confirm-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(confirmReq)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + bobToken)
                        .header("Idempotency-Key", "bob-cancel-" + UUID.randomUUID()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        // Bob listing with Alice's email -> 403; Bob listing own -> does not include Alice's booking
        mockMvc.perform(get("/api/v1/bookings")
                        .param("guestEmail", "alice@example.com")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        MvcResult bobList = mockMvc.perform(get("/api/v1/bookings")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(bobList.getResponse().getContentAsString()).doesNotContain(bookingId);

        // Alice can read, list, confirm, and cancel her own booking
        mockMvc.perform(get("/api/v1/bookings/" + bookingId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingId").value(bookingId));

        MvcResult aliceList = mockMvc.perform(get("/api/v1/bookings")
                        .param("guestEmail", "ALICE@EXAMPLE.COM")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(aliceList.getResponse().getContentAsString()).contains(bookingId);

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + aliceToken)
                        .header("Idempotency-Key", "alice-confirm-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(confirmReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + aliceToken)
                        .header("Idempotency-Key", "alice-cancel-" + UUID.randomUUID()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.booking.status").value("CANCELLED"));
    }

    private String createSession(String email, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "name", name))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }
}
