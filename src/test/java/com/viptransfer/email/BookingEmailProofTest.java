package com.viptransfer.email;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.BookingService;
import com.viptransfer.booking.dto.BookingRequestDto;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;
import org.mockito.ArgumentCaptor;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"app.email.verify-bookings=true","app.email.enabled=true","app.email.provider=resend",
        "app.email.api-key=mock","app.email.from=team@example.org","app.email.reply-to=team@example.org",
        "app.email.operator=ops@example.org","app.email.initial-delay-ms=86400000"})
class BookingEmailProofTest {
    @Autowired BookingService bookings;
    @Autowired BookingEmailProof proof;
    @Autowired BookingEmailDiagnosticsController diagnostics;
    @Autowired JdbcTemplate db;
    @Autowired EmailDispatcher dispatcher;
    @MockitoBean MailDomain domains;
    @MockitoBean ResendGateway gateway;

    @Test void verificationAndConfirmedBounceProtectTheSameRecipient() throws Exception {
        db.update("DELETE FROM booking_email_outbox"); // disposable integration database only
        String key=UUID.randomUUID().toString();
        String email=key+"@customer.example";
        BookingRequestDto dto=new BookingRequestDto();
        dto.setCustomerName("Synthetic traveller"); dto.setEmail(email); dto.setPhoneNumber("+447700900123");
        dto.setPassengerCount(2); dto.setPickUpLocation("Dalaman Airport"); dto.setDropOffLocation("Marmaris(Any Hotel)");
        dto.setVehicleId("vip-minivan"); dto.setTripType("one-way");
        dto.setTransferDateTime(LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(3));
        when(domains.lookup("customer.example")).thenReturn(MailDomain.Result.INVALID,MailDomain.Result.TEMPORARY,MailDomain.Result.ROUTABLE);
        assertEquals(422,assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,key)).getStatusCode().value());
        assertEquals(503,assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,key)).getStatusCode().value());
        verifyNoInteractions(gateway);
        assertEquals(428,assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,key)).getStatusCode().value());
        assertEquals(428,assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,key)).getStatusCode().value());
        var payload=ArgumentCaptor.forClass(String.class);
        verify(gateway).send(anyString(),payload.capture());
        var body=new ObjectMapper().readTree(payload.getValue()).path("text").asText();
        var match=java.util.regex.Pattern.compile("code is ([0-9a-f]{16})").matcher(body);
        assertTrue(match.find());
        String code=match.group(1);
        assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,key,"wrong"));
        assertEquals(0,db.queryForObject("SELECT count(*) FROM booking WHERE email=?",Integer.class,email));
        var booking=bookings.createBooking(dto,key,code);
        assertEquals(booking.getId(),bookings.createBooking(dto,key,code).getId());
        var otherKey=UUID.randomUUID().toString();
        assertThrows(ResponseStatusException.class,()->bookings.createBooking(dto,otherKey,code));
        var first=db.queryForObject("SELECT id FROM booking_email_outbox WHERE booking_id=? AND payload::jsonb -> 'to' ->> 0=?",UUID.class,booking.getId(),email);
        db.update("UPDATE booking_email_outbox SET status='ACCEPTED' WHERE id=?",first);
        diagnostics.recordBounce(booking.getId(),first);
        bookings.updateStatus(booking.getId(),"CANCELLED");
        dispatcher.dispatch();
        verify(gateway).send(anyString(),contains(email)); // only the verification email
        assertEquals("FAILED",db.queryForObject("SELECT status FROM booking_email_outbox WHERE booking_id=? AND event_type='CANCELLED' AND payload::jsonb -> 'to' ->> 0=?",String.class,booking.getId(),email));
        assertEquals(422,assertThrows(ResponseStatusException.class,()->proof.challenge(email,otherKey,null)).getStatusCode().value());
    }
}
