package com.viptransfer.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.dto.BookingRequestDto;
import com.viptransfer.email.BookingEmails;
import com.viptransfer.email.EmailSettings;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** No Spring context, database connection or delivery gateway: all writes are mocked. */
class BookingCreationTest {
    private BookingRepository repository;
    private TransferPricingService pricing;
    private PlatformTransactionManager transactions;
    private JdbcTemplate jdbc;
    private ObjectMapper json;
    private BookingService service;
    private BookingRequestDto request;
    private AtomicReference<Booking> persisted;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        pricing = mock(TransferPricingService.class);
        transactions = mock(PlatformTransactionManager.class);
        jdbc = mock(JdbcTemplate.class);
        json = new ObjectMapper().findAndRegisterModules();
        var emails = new BookingEmails(jdbc, json, new EmailSettings(true, "not-a-real-key",
                "DalamanWay <bookings@example.com>", "operator@example.com", "operator@example.com", "resend"));
        service = new BookingService(repository, pricing, json, transactions, emails);
        persisted = new AtomicReference<>();
        when(transactions.getTransaction(any(TransactionDefinition.class)))
                .thenAnswer(invocation -> new SimpleTransactionStatus());
        when(repository.findByIdempotencyKey(anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(persisted.get()));
        when(repository.saveAndFlush(any(Booking.class))).thenAnswer(invocation -> {
            Booking booking = invocation.getArgument(0);
            assertEquals("CONFIRMED", booking.getStatus(), "The booking must be confirmed before persistence/email.");
            booking.setId(10L);
            persisted.set(booking);
            return booking;
        });
        when(pricing.calculatePrice(anyString(), anyString(), anyString(), anyString(), anyInt()))
                .thenReturn(new BigDecimal("42.50"));
        request = new BookingRequestDto();
        request.setCustomerName("Creation test");
        request.setEmail("customer@example.com");
        request.setPhoneNumber("+447700900123");
        request.setPassengerCount(2);
        request.setPickUpLocation("Dalaman Airport");
        request.setDropOffLocation("Fethiye City Center(Any Hotel)");
        request.setVehicleId("vip-minivan");
        request.setTripType("one-way");
        request.setTransferDateTime(LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(3));
    }

    private List<Object[]> outboxRows() {
        return mockingDetails(jdbc).getInvocations().stream()
                .filter(invocation -> invocation.getMethod().getName().equals("update"))
                .map(invocation -> invocation.getArguments()).toList();
    }

    private BookingEmails gmailOutbox(String operator) {
        return new BookingEmails(jdbc, json, new EmailSettings(true, null,
                "DalamanWay <dalamanway.booking@gmail.com>", "dalamanway.booking@gmail.com", operator, "gmail"));
    }

    @Test
    void gmailKeepsOneCustomerConfirmationAndStillQueuesActionableAlerts() throws Exception {
        var emails = gmailOutbox("dalamanway.booking@gmail.com");
        var gmailService = new BookingService(repository, pricing, json, transactions, emails);
        var key = UUID.randomUUID().toString();
        Booking booking = gmailService.createBooking(request, key);
        assertEquals(booking.getId(), gmailService.createBooking(request, key).getId());
        var rows = outboxRows();
        assertEquals(1, rows.size());
        var customer = json.readTree((String) rows.getFirst()[4]);
        assertEquals("CONFIRMED", rows.getFirst()[3]);
        assertEquals(1, customer.path("to").size());
        assertEquals(request.getEmail(), customer.path("to").path(0).asText());
        assertTrue(customer.path("html").asText().contains("Your transfer is confirmed"));
        assertFalse(customer.toString().contains("/admin/"));

        for (String kind : List.of("CHANGE", "CANCEL")) {
            var change = new BookingManagementRequest();
            change.setRequestType(kind);
            change.setMessage("Test request");
            clearInvocations(jdbc);
            emails.queueManagementRequest(booking, change);
            assertEquals(2, outboxRows().size());
            var alert = json.readTree((String) outboxRows().getLast()[4]);
            assertEquals("dalamanway.booking@gmail.com", alert.path("to").path(0).asText());
            assertTrue(alert.path("text").asText().contains("/admin/management-requests"));
        }
        clearInvocations(jdbc);
        emails.queue(booking, "CANCELLED");
        assertEquals(2, outboxRows().size());
    }

    @Test
    void gmailKeepsTheCustomerThankYouWithoutASecondCopyToTheSender() throws Exception {
        var booking = service.createBooking(request);
        clearInvocations(jdbc);
        gmailOutbox("dalamanway.booking@gmail.com").queue(booking, "COMPLETED");
        var rows = outboxRows();
        assertEquals(1, rows.size());
        assertEquals("COMPLETED", rows.getFirst()[3]);
        var message = json.readTree((String) rows.getFirst()[4]);
        assertEquals(1, message.path("to").size());
        assertEquals(request.getEmail(), message.path("to").path(0).asText());
        assertTrue(message.path("subject").asText().contains("Thank you for travelling with DalamanWay"));
        assertFalse(message.toString().contains("/admin/"));
    }

    @Test
    void gmailNotifiesAnIndependentOperatorAndRecognisesTheSenderRegardlessOfCase() throws Exception {
        var booking = service.createBooking(request);
        for (String event : List.of("CONFIRMED", "COMPLETED")) {
            clearInvocations(jdbc);
            gmailOutbox("dispatch@example.com").queue(booking, event);
            assertEquals(2, outboxRows().size());
            var alert = json.readTree((String) outboxRows().getLast()[4]);
            assertEquals("dispatch@example.com", alert.path("to").path(0).asText());
            clearInvocations(jdbc);
            gmailOutbox(" DalamanWay.Booking@Gmail.com ").queue(booking, event);
            assertEquals(1, outboxRows().size());
        }
    }

    private void assertSingleInitialConfirmation() throws Exception {
        var rows = outboxRows();
        assertEquals(2, rows.size(), "Exactly one customer and one operator outbox message.");
        for (Object[] row : rows) {
            assertTrue(((String) row[0]).contains("'PENDING'"), "Outbox delivery state remains PENDING.");
            assertEquals(10L, row[2]);
            assertEquals("CONFIRMED", row[3]);
            JsonNode payload = json.readTree((String) row[4]);
            assertEquals(1, payload.path("to").size(), "Recipients are never combined.");
            assertTrue(payload.path("text").asText().contains("Your transfer booking is confirmed"));
            assertFalse(payload.path("text").asText().contains("successfully submitted"));
            assertFalse(payload.path("text").asText().contains("Payment terms are confirmed by the operator"));
        }
        var customer = json.readTree((String) rows.getFirst()[4]);
        var operator = json.readTree((String) rows.getLast()[4]);
        assertEquals("customer@example.com", customer.path("to").path(0).asText());
        assertEquals("operator@example.com", operator.path("to").path(0).asText());
        assertTrue(customer.path("text").asText().contains("No online payment has been collected."));
        assertTrue(customer.path("subject").asText().contains("Your airport transfer is confirmed"));
        assertTrue(customer.path("html").asText().contains(">CONFIRMED<"));
        assertTrue(customer.path("html").asText().contains("Your transfer is confirmed"));
        assertFalse(customer.path("html").asText().contains("BOOKING REQUEST SUCCESSFUL"));
        assertFalse(customer.path("html").asText().contains(">PENDING<"));
        assertFalse(customer.path("html").asText().contains("Payment arrangements are confirmed by our team"));
        assertTrue(operator.path("subject").asText().endsWith("CONFIRMED"));
    }

    @Test
    void newBookingDefaultIsConfirmedAndCreationWithoutKeyQueuesOnlyInitialConfirmation() throws Exception {
        assertEquals("CONFIRMED", new Booking().getStatus());
        Booking booking = service.createBooking(request);
        assertEquals("CONFIRMED", booking.getStatus());
        assertEquals(new BigDecimal("42.50"), booking.getPrice());
        assertSingleInitialConfirmation();
        var customer = json.readTree((String) outboxRows().getFirst()[4]);
        assertTrue(customer.path("text").asText().contains("GBP 42.50 is paid in cash in GBP on the service day"));
        assertTrue(customer.path("html").asText().contains("GBP 42.50 is paid in cash in GBP on the service day"));
        verify(repository).saveAndFlush(booking);
        verify(transactions).commit(any());
    }

    @Test
    void confirmedRoundTripEmailShowsQuotedTotalAndHalfCashPaymentsOnEachServiceDay() throws Exception {
        request.setTripType("round-trip");
        request.setReturnDateTime(request.getTransferDateTime().plusDays(7));
        when(pricing.calculatePrice(anyString(), anyString(), anyString(), anyString(), anyInt()))
                .thenReturn(new BigDecimal("85.00"));
        Booking booking = service.createBooking(request, UUID.randomUUID().toString());
        assertEquals(new BigDecimal("85.00"), booking.getPrice());
        assertSingleInitialConfirmation();
        var customer = json.readTree((String) outboxRows().getFirst()[4]);
        String text = customer.path("text").asText();
        String html = customer.path("html").asText();
        for (String copy : List.of(text, html)) {
            assertTrue(copy.contains("Your quoted round-trip total is GBP 85.00"));
            assertTrue(copy.contains("Payment is in cash in GBP"));
            assertTrue(copy.contains("50% (GBP 42.50) on the outbound service day"));
            assertTrue(copy.contains("remaining 50% (GBP 42.50) on the return service day"));
            assertFalse(copy.contains("refund"));
            assertFalse(copy.contains("forfeit"));
        }
        assertTrue(text.contains("Quoted total fare: GBP 85.00"));
        assertTrue(html.contains("Quoted total fare"));
        assertTrue(html.contains("£85.00"));
        String fixture = System.getProperty("booking.email.fixture");
        if (fixture != null && !fixture.isBlank()) {
            var path = java.nio.file.Path.of(fixture);
            java.nio.file.Files.createDirectories(path.toAbsolutePath().getParent());
            java.nio.file.Files.writeString(path, html, java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    @Test
    void idempotentCreationReturnsSameConfirmedBookingAndSingleInitialEmailPair() throws Exception {
        String key = UUID.randomUUID().toString();
        Booking first = service.createBooking(request, key);
        Booking retry = service.createBooking(request, key);
        assertSame(first, retry);
        assertEquals("CONFIRMED", retry.getStatus());
        assertSingleInitialConfirmation();
        verify(repository).saveAndFlush(any());
        verify(pricing).calculatePrice(anyString(), anyString(), anyString(), anyString(), anyInt());
        verify(transactions).commit(any());
    }

    @Test
    void conflictingIdempotentRequestDoesNotQueueOrPersistAnotherBooking() throws Exception {
        String key = UUID.randomUUID().toString();
        service.createBooking(request, key);
        request.setCustomerName("Different customer");
        var error = assertThrows(ResponseStatusException.class, () -> service.createBooking(request, key));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        assertSingleInitialConfirmation();
        verify(repository).saveAndFlush(any());
    }

    @Test
    void idempotentReplayOfHistoricalPendingBookingPreservesStatusAndQuotedRoundTripFare() throws Exception {
        request.setTripType("round-trip");
        request.setReturnDateTime(request.getTransferDateTime().plusDays(7));
        when(pricing.calculatePrice(anyString(), anyString(), anyString(), anyString(), anyInt()))
                .thenReturn(new BigDecimal("85.00"));
        String key = UUID.randomUUID().toString();
        Booking historical = service.createBooking(request, key);
        historical.setStatus("PENDING");
        historical.setPrice(new BigDecimal("85.50")); // Existing quote must not adopt today's catalogue.
        clearInvocations(repository, pricing, transactions, jdbc);
        assertSame(historical, service.createBooking(request, key));
        assertEquals("PENDING", historical.getStatus());
        assertEquals(new BigDecimal("85.50"), historical.getPrice());
        assertTrue(outboxRows().isEmpty());
        verify(repository, never()).saveAndFlush(any());
        verifyNoInteractions(pricing, transactions);
    }

    @Test
    void referenceInsertCollisionRetriesFreshTransactionAndQueuesOnlyWinningConfirmation() throws Exception {
        var collision = new DataIntegrityViolationException("reference race",
                new SQLException("uq_booking_public_reference", "23505"));
        when(repository.saveAndFlush(any(Booking.class)))
                .thenThrow(collision)
                .thenAnswer(invocation -> {
                    Booking booking = invocation.getArgument(0);
                    assertEquals("CONFIRMED", booking.getStatus());
                    booking.setId(10L);
                    return booking;
                });
        assertEquals("CONFIRMED", service.createBooking(request, UUID.randomUUID().toString()).getStatus());
        assertSingleInitialConfirmation();
        verify(repository, times(2)).saveAndFlush(any());
        verify(transactions, times(2)).getTransaction(any());
        verify(transactions).rollback(any());
        verify(transactions).commit(any());
    }

    @Test
    void concurrentIdempotencyWinnerIsReturnedWithoutAnotherInitialEmail() {
        String key = UUID.randomUUID().toString();
        var collision = new DataIntegrityViolationException("idempotency race",
                new SQLException("booking_idempotency_key_key", "23505"));
        when(repository.saveAndFlush(any(Booking.class))).thenAnswer(invocation -> {
            Booking winner = invocation.getArgument(0);
            winner.setId(10L);
            persisted.set(winner); // Simulate another transaction having committed this key.
            throw collision;
        });
        Booking returned = service.createBooking(request, key);
        assertSame(persisted.get(), returned);
        assertEquals("CONFIRMED", returned.getStatus());
        assertTrue(outboxRows().isEmpty(), "The winning transaction already owns the initial outbox write.");
        verify(repository).saveAndFlush(any());
        verify(transactions).rollback(any());
        verify(transactions, never()).commit(any());
    }
}
