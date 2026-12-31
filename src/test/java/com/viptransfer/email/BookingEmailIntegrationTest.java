package com.viptransfer.email;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.Booking;
import com.viptransfer.booking.BookingService;
import com.viptransfer.booking.dto.BookingRequestDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = {
        "app.email.enabled=true", "app.email.provider=resend", "app.email.api-key=test-key-not-real",
        "app.email.from=DalamanWay <bookings@example.com>", "app.email.reply-to=operator@example.com",
        "app.email.operator=operator@example.com", "app.email.initial-delay-ms=86400000"
})
class BookingEmailIntegrationTest {
    @Autowired BookingService bookings;
    @Autowired BookingEmails emails;
    @Autowired JdbcTemplate jdbc;
    @Autowired EmailDispatcher dispatcher;
    @Autowired org.springframework.transaction.PlatformTransactionManager manager;
    @MockitoBean ResendGateway gateway;

    @BeforeEach void cleanQueue() { jdbc.update("DELETE FROM booking_email_outbox"); }

    private BookingRequestDto request() {
        var dto = new BookingRequestDto();
        dto.setCustomerName("Email test"); dto.setEmail("customer@example.com"); dto.setPhoneNumber("+447700900123");
        dto.setPassengerCount(2); dto.setPickUpLocation("Dalaman Airport"); dto.setDropOffLocation("Marmaris(Any Hotel)");
        dto.setVehicleId("vip-minivan"); dto.setTripType("one-way");
        dto.setTransferDateTime(LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(3));
        return dto;
    }
    private long count(String status) {
        return jdbc.queryForObject("SELECT count(*) FROM booking_email_outbox WHERE status=?", Long.class, status);
    }

    @Test void onlyCurrentPickupIsSentAndARevokedReturnStaysUnsent() throws Exception {
        var dto = request();
        var time = LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusHours(4).withNano(0);
        dto.setTransferDateTime(time);
        dto.setReturnDateTime(time.plusHours(5));
        dto.setTripType("round-trip");
        var b = bookings.createBooking(dto, UUID.randomUUID().toString());
        jdbc.update("DELETE FROM booking_email_outbox WHERE booking_id=?", b.getId());
        for (String leg : java.util.List.of("outbound", "return")) {
            jdbc.update("INSERT INTO dispatch_leg(booking_id, leg, stage, driver, phone) VALUES (?, ?, 'Assigned', 'Alex', '+447700900001')", b.getId(), leg);
            assertTrue(emails.queuePickup(b, leg, "Alex", "+447700900001", "48 ABC", "Gate A & B <east>"));
            jdbc.update("INSERT INTO dispatch_activity(booking_id, leg, description, occurred_at) VALUES (?, ?, ?, now())",
                    b.getId(), leg, BookingEmails.PICKUP_QUEUED);
            assertFalse(emails.queuePickup(b, leg, "Alex", "+447700900001", "48 ABC", "Duplicate"));
        }
        assertEquals(2, count("PENDING"));
        jdbc.update("INSERT INTO dispatch_activity(booking_id, leg, description, occurred_at) VALUES (?, 'return', 'Pickup confirmation cleared (24h)', now())", b.getId());
        when(gateway.send(anyString(), anyString())).thenReturn("fake-id");
        dispatcher.dispatch();
        dispatcher.dispatch();
        assertEquals(1, count("FAILED"));
        assertEquals(1, count("ACCEPTED"));
        var payload = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(gateway, times(1)).send(anyString(), payload.capture());
        var message = new ObjectMapper().readTree(payload.getValue());
        assertEquals(1, message.path("to").size());
        assertEquals(dto.getEmail(), message.path("to").get(0).asText());
        assertTrue(message.path("html").asText().contains("Gate A &amp; B &lt;east&gt;"));
        for (String format : java.util.List.of("text", "html")) {
            String body = message.path(format).asText();
            assertTrue(body.contains("Dalaman Airport → Marmaris(Any Hotel)"));
            assertTrue(body.contains("Alex") && body.contains("+447700900001") && body.contains("48 ABC"));
            assertTrue(body.contains("Türkiye time") && body.contains(b.getReference()));
            assertFalse(body.contains("Facebook") || body.contains("Leave a review") || body.contains("/admin/"));
        }
    }
    @Test void bookingAndStatusRetriesDoNotQueueDuplicateEmails() {
        var dto = request(); String key = UUID.randomUUID().toString();
        Booking booking = bookings.createBooking(dto, key);
        assertEquals(booking.getId(), bookings.createBooking(dto, key).getId());
        assertEquals("CONFIRMED", booking.getStatus());
        assertEquals("CONFIRMED", bookings.getBooking(booking.getId()).getStatus());
        assertEquals(2, count("PENDING")); // Customer and operator, never a shared To list.
        assertEquals(2L, jdbc.queryForObject("SELECT count(*) FROM booking_email_outbox WHERE event_type='CONFIRMED'", Long.class));
        assertEquals(0L, jdbc.queryForObject("SELECT count(*) FROM booking_email_outbox WHERE event_type='RECEIVED'", Long.class));
        var quotedFare = booking.getPrice();
        bookings.updateStatus(booking.getId(), "CONFIRMED");
        bookings.updateStatus(booking.getId(), "CONFIRMED");
        assertEquals(2, count("PENDING")); // Confirmation retries do not queue email.
        bookings.updateStatus(booking.getId(), "CANCELLED");
        bookings.updateStatus(booking.getId(), "CANCELLED");
        assertEquals(4, count("PENDING"));
        assertEquals(0, quotedFare.compareTo(bookings.getBooking(booking.getId()).getPrice()),
                "Status retries must preserve the quoted amount, regardless of database decimal scale.");
        verifyNoInteractions(gateway); // No network request in booking transaction.
    }
    @Test void bookingAndQueuedMessagesRollBackTogether() {
        long before = jdbc.queryForObject("SELECT count(*) FROM booking", Long.class);
        assertThrows(IllegalStateException.class, () -> new org.springframework.transaction.support.TransactionTemplate(manager)
                .execute(status -> {
                    bookings.createBooking(request(), UUID.randomUUID().toString());
                    throw new IllegalStateException("test rollback");
                }));
        assertEquals(before, jdbc.queryForObject("SELECT count(*) FROM booking", Long.class));
        assertEquals(0, count("PENDING"));
    }

    @Test void customerReceivesInitialConfirmationAndCompletionButNoRepeatedConfirmationEmail() throws Exception {
        when(gateway.send(anyString(), anyString())).thenReturn("provider-test-id");
        String key = UUID.randomUUID().toString();
        var dto = request();
        Booking booking = bookings.createBooking(dto, key);
        assertEquals(booking.getId(), bookings.createBooking(dto, key).getId());

        var payloads = org.mockito.ArgumentCaptor.forClass(String.class);
        dispatcher.dispatch();
        verify(gateway, times(2)).send(anyString(), payloads.capture());
        assertEquals("CONFIRMED", bookings.getBooking(booking.getId()).getStatus());
        var mapper = new ObjectMapper();
        var messages = new ArrayList<JsonNode>();
        for (String payload : payloads.getAllValues()) {
            var message = mapper.readTree(payload);
            if (message.path("to").path(0).asText().equals(dto.getEmail())) messages.add(message);
        }
        assertEquals(1, messages.size());
        assertEquals("DalamanWay | Your airport transfer is confirmed (" + booking.getReference() + ")",
                messages.getFirst().path("subject").asText());
        assertTrue(messages.getFirst().path("text").asText().contains("Your transfer booking is confirmed"));
        assertTrue(messages.getFirst().path("html").asText().contains(">CONFIRMED<"));
        assertTrue(messages.getFirst().path("html").asText().contains("Your transfer is confirmed"));
        assertFalse(messages.getFirst().path("text").asText().contains("successfully submitted"));
        assertFalse(messages.getFirst().path("html").asText().contains("BOOKING REQUEST SUCCESSFUL"));
        assertFalse(messages.getFirst().path("html").asText().contains(">PENDING<"));
        assertTrue(messages.getFirst().path("html").asText().contains("color:#2A9D8F"));

        bookings.updateStatus(booking.getId(), "CONFIRMED");
        bookings.updateStatus(booking.getId(), "CONFIRMED");
        dispatcher.dispatch();
        verify(gateway, times(2)).send(anyString(), anyString());
        assertEquals(1, messages.size()); // No extra confirmation.
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> bookings.updateStatus(booking.getId(), "COMPLETED", true));
        assertEquals("CONFIRMED", bookings.getBooking(booking.getId()).getStatus());
        assertEquals(0, count("PENDING"));
        // Move only this test fixture into the past. Normal creation requires a future pick-up.
        assertEquals(1, jdbc.update("UPDATE booking SET transfer_date_time = ? WHERE id = ?",
                LocalDateTime.now(ZoneId.of("Europe/Istanbul")).minusDays(1), booking.getId()));
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> bookings.updateStatus(booking.getId(), "COMPLETED"));
        assertEquals(0, count("PENDING"));
        bookings.updateStatus(booking.getId(), "COMPLETED", true);
        bookings.updateStatus(booking.getId(), "COMPLETED", true);
        assertEquals(2, count("PENDING"));
        dispatcher.dispatch();
        var completedPayloads = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(gateway, times(4)).send(anyString(), completedPayloads.capture());
        // Queue order is not guaranteed when the two messages share a timestamp.
        var completions = new java.util.HashMap<String, JsonNode>();
        for (String payload : completedPayloads.getAllValues().subList(2, 4)) {
            var message = mapper.readTree(payload);
            completions.put(message.path("to").path(0).asText(), message);
        }
        assertEquals(java.util.Set.of(dto.getEmail(), "operator@example.com"), completions.keySet());
        var completed = completions.get(dto.getEmail());
        assertEquals("DalamanWay | Thank you for travelling with DalamanWay (" + booking.getReference() + ")",
                completed.path("subject").asText());
        assertTrue(completed.path("text").asText().contains("Thank you for choosing DalamanWay"));
        for (String format : java.util.List.of("text", "html")) {
            String body = completed.path(format).asText();
            assertTrue(body.contains("https://dalamanway.com/reviews#share-review"));
            assertTrue(body.contains("https://www.facebook.com/DalamanWay/"));
            assertTrue(body.contains("Leave a review") && body.contains("Follow us on Facebook"));
            assertTrue(body.contains(booking.getReference()));
            assertFalse(body.contains("Payment is in cash") || body.contains("DETAIL_CHANGES") || body.contains("/admin/"));
        }
        assertEquals(4, count("ACCEPTED"));

        bookings.updateStatus(booking.getId(), "CONFIRMED");
        assertEquals("COMPLETED", bookings.updateStatus(booking.getId(), "COMPLETED", true).getStatus());
        assertEquals(0, count("PENDING"));
        dispatcher.dispatch();
        verify(gateway, times(4)).send(anyString(), anyString());
        assertEquals(2L, jdbc.queryForObject(
                "SELECT count(*) FROM booking_email_outbox WHERE booking_id = ? AND event_type = 'COMPLETED'",
                Long.class, booking.getId()));
    }

    @Test void interruptedDeliveryStaysClaimedAndIsNotBlindlyResent() {
        bookings.createBooking(request(), UUID.randomUUID().toString());
        when(gateway.send(anyString(), anyString())).thenThrow(new IllegalStateException("simulated interruption"));
        dispatcher.dispatch();
        assertEquals(2, count("FAILED"));
        doReturn("provider-id").when(gateway).send(anyString(), anyString());
        dispatcher.dispatch();
        assertEquals(0, count("SENDING")); assertEquals(2, count("FAILED")); assertEquals(0, count("ACCEPTED"));
        verify(gateway, times(2)).send(anyString(), anyString());
    }

    @Test void syntheticInvalidAddressNeverQueuesMailOrOperatorNotification() {
        var dto = request(); dto.setEmail("test@example.invalid");
        bookings.createBooking(dto, UUID.randomUUID().toString());
        assertEquals(0, count("PENDING"));
    }
    @Test void rollbackOfInvalidBookingLeavesNoEmail() {
        var dto = request(); dto.setTransferDateTime(LocalDateTime.now().minusDays(2));
        assertThrows(IllegalArgumentException.class, () -> bookings.createBooking(dto, UUID.randomUUID().toString()));
        assertEquals(0, count("PENDING"));
    }
    @Test void temporaryProviderFailurePreservesBookingAndRetriesSamePayloadAndKey() {
        Booking booking = bookings.createBooking(request(), UUID.randomUUID().toString());
        when(gateway.send(anyString(), anyString())).thenThrow(new ResendGateway.DeliveryFailure("HTTP_429", true));
        dispatcher.dispatch();
        assertEquals(2, count("PENDING")); assertEquals("CONFIRMED", bookings.getBooking(booking.getId()).getStatus());
        var first = org.mockito.ArgumentCaptor.forClass(String.class);
        var payload = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(gateway, times(2)).send(first.capture(), payload.capture());
        doReturn("provider-test-id").when(gateway).send(anyString(), anyString());
        jdbc.update("UPDATE booking_email_outbox SET next_attempt_at=now() - interval '1 second'");
        dispatcher.dispatch();
        assertEquals(2, count("ACCEPTED"));
        verify(gateway, times(2)).send(first.getAllValues().getFirst(), payload.getAllValues().getFirst());
    }
    @Test void permanentFailureAndExpiredEventsStopWithoutRetryingForever() {
        bookings.createBooking(request(), UUID.randomUUID().toString());
        when(gateway.send(anyString(), anyString())).thenThrow(new ResendGateway.DeliveryFailure("HTTP_403", false));
        dispatcher.dispatch(); assertEquals(2, count("FAILED"));
        dispatcher.dispatch(); verify(gateway, times(2)).send(anyString(), anyString());
        jdbc.update("UPDATE booking_email_outbox SET status='PENDING', next_attempt_at=now(), expires_at=now() - interval '1 second'");
        dispatcher.dispatch(); assertEquals(2, count("FAILED"));
        verify(gateway, times(2)).send(anyString(), anyString());
    }
    @Test void transientFailuresStopAfterSixAttempts() {
        bookings.createBooking(request(), UUID.randomUUID().toString());
        when(gateway.send(anyString(), anyString())).thenThrow(new ResendGateway.DeliveryFailure("NETWORK", true));
        jdbc.update("UPDATE booking_email_outbox SET attempts=5");
        dispatcher.dispatch(); assertEquals(2, count("FAILED"));
    }
}
