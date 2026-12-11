package com.viptransfer.email;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Read-only operator diagnostics. Never return payloads, customer addresses,
 * or provider credentials. Protected by the existing /bookings/** ADMIN rule.
 */
@RestController
@RequestMapping("/bookings")
public class BookingEmailDiagnosticsController {
    private final JdbcTemplate jdbc;

    public BookingEmailDiagnosticsController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @org.springframework.beans.factory.annotation.Value("${app.email.verify-bookings:false}")
    private boolean verificationEnabled;

    @org.springframework.web.bind.annotation.PostMapping("/{bookingId:[0-9]+}/email-status/{eventId}/permanent-bounce")
    @org.springframework.transaction.annotation.Transactional
    public void recordBounce(@PathVariable long bookingId, @PathVariable UUID eventId) {
        if (!verificationEnabled) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var recipients = jdbc.queryForList("""
                SELECT payload::jsonb -> 'to' ->> 0 FROM booking_email_outbox
                WHERE id=? AND booking_id=? AND status='ACCEPTED'
                AND payload::jsonb ->> 'subject' LIKE 'DalamanWay | %' FOR UPDATE
                """,String.class,eventId,bookingId);
        if (recipients.size()!=1) throw new ResponseStatusException(HttpStatus.CONFLICT);
        jdbc.update("INSERT INTO booking_email_suppression(address_hash) VALUES(?) ON CONFLICT DO NOTHING",
                BookingEmailProof.addressHash(recipients.getFirst()));
        jdbc.update("UPDATE booking_email_outbox SET status='FAILED', last_error='MAILBOX_5_1_1' WHERE id=?",eventId);
    }

    public record EmailStatus(UUID id, long bookingId, String eventType,
                              String status, String recipientRole, int attempts, OffsetDateTime createdAt,
                              OffsetDateTime nextAttemptAt, OffsetDateTime expiresAt,
                              String lastError, boolean providerAccepted, boolean canRecordBounce) {}

    @GetMapping("/{bookingId:[0-9]+}/email-status")
    public List<EmailStatus> forBooking(@PathVariable long bookingId) {
        // Legacy installations may not have adopted the optional mail outbox yet.
        // Do not create it from a GET or confuse unavailable history with no messages.
        if (!Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT to_regclass('booking_email_outbox') IS NOT NULL", Boolean.class))) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Email delivery history is unavailable: mail outbox schema is not initialized.");
        }
        return jdbc.query("""
                SELECT o.id, o.booking_id, o.event_type, o.status, o.attempts, o.created_at,
                       o.next_attempt_at, o.expires_at, o.last_error,
                       (o.provider_message_id IS NOT NULL) AS provider_accepted,
                       CASE WHEN lower(o.payload::jsonb -> 'to' ->> 0) = lower(b.email)
                            THEN 'CUSTOMER' ELSE 'OPERATOR_OR_OTHER' END AS recipient_role
                FROM booking_email_outbox o
                JOIN booking b ON b.id = o.booking_id
                WHERE o.booking_id = ?
                ORDER BY o.created_at DESC, o.id DESC
                LIMIT 100
                """, (rs, index) -> new EmailStatus(
                rs.getObject("id", UUID.class),
                rs.getLong("booking_id"),
                rs.getString("event_type"),
                rs.getString("status"),
                rs.getString("recipient_role"),
                rs.getInt("attempts"),
                rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("next_attempt_at", OffsetDateTime.class),
                rs.getObject("expires_at", OffsetDateTime.class),
                rs.getString("last_error"),
                rs.getBoolean("provider_accepted"), verificationEnabled && "ACCEPTED".equals(rs.getString("status")) && "CUSTOMER".equals(rs.getString("recipient_role"))
        ), bookingId);
    }
}
