package com.viptransfer.email;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import java.util.concurrent.TimeUnit;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.UUID;

/** Claim and commit before delivery. Interrupted SENDING entries require review, never blind resend. */
@Service
@ConditionalOnProperty(name = "app.email.enabled", havingValue = "true")
public class EmailDispatcher {
    private static final Logger log = LoggerFactory.getLogger(EmailDispatcher.class);
    private final JdbcTemplate jdbc;
    private final EmailGateway gateway;
    private final TransactionTemplate transactions;
    private final int batchSize;
    private final long maxRunNanos;

    public EmailDispatcher(JdbcTemplate jdbc, EmailGateway gateway, PlatformTransactionManager manager,
                           @Value("${app.email.batch-size:5}") int batchSize,
                           @Value("${app.email.max-run-ms:5000}") long maxRunMs) {
        if (batchSize < 1 || batchSize > 100) throw new IllegalArgumentException("Email batch size must be between 1 and 100.");
        if (maxRunMs < 1 || maxRunMs > 30000) throw new IllegalArgumentException("Email dispatch budget must be between 1 and 30000 ms.");
        this.jdbc = jdbc; this.gateway = gateway; this.transactions = new TransactionTemplate(manager);
        this.batchSize = batchSize; this.maxRunNanos = TimeUnit.MILLISECONDS.toNanos(maxRunMs);
        log.info("Email dispatcher configured: batch={}, work budget={}ms", batchSize, maxRunMs);
    }

    @Scheduled(fixedDelayString = "${app.email.poll-ms:2000}", initialDelayString = "${app.email.initial-delay-ms:15000}")
    public synchronized void dispatch() {
        // One local worker, bounded work and one committed claim at a time.
        // Finish an in-flight send even if the budget expires; never abandon an uncertain SMTP outcome.
        long started = System.nanoTime();
        for (int i = 0; i < batchSize && System.nanoTime() - started < maxRunNanos; i++) {
            if (Thread.currentThread().isInterrupted()) break;
            Pending pending = transactions.execute(transaction -> claimOne());
            if (pending == null) break;
            if (!pending.expires().isAfter(Instant.now())) { fail(pending, "EXPIRED"); continue; }
            try {
                String providerId = gateway.send(pending.id().toString(), pending.payload());
                jdbc.update("UPDATE booking_email_outbox SET status='ACCEPTED', provider_message_id=?, last_error=null WHERE id=?", providerId, pending.id());
                log.info("Booking email event {} accepted by email provider", pending.id());
            } catch (EmailGateway.DeliveryFailure failure) {
                int attempt = pending.attempts() + 1;
                if (!failure.retryable || attempt >= 6) fail(pending, failure.getMessage());
                else {
                    jdbc.update("UPDATE booking_email_outbox SET status='PENDING', next_attempt_at=?, last_error=? WHERE id=?",
                            Timestamp.from(Instant.now().plusSeconds(60L << (attempt - 1))), failure.getMessage(), pending.id());
                    log.warn("Booking email event {} will retry ({})", pending.id(), failure.getMessage());
                }
            } catch (RuntimeException unexpected) {
                // The SMTP send outcome may be unknown; never retry automatically.
                fail(pending, "DISPATCH_UNEXPECTED");
                log.error("Booking email event {} encountered unexpected delivery error", pending.id(), unexpected);
            }
        }
    }

    private Pending claimOne() {
        var rows = jdbc.query("""
                SELECT id, payload, attempts, expires_at, event_type FROM booking_email_outbox
                WHERE status = 'PENDING' AND next_attempt_at <= now()
                ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
                """, (rs, row) -> new Pending(rs.getObject("id", UUID.class), rs.getString("payload"),
                rs.getInt("attempts"), rs.getTimestamp("expires_at").toInstant(), rs.getString("event_type")));
        if (rows.isEmpty()) return null;
        Pending pending = rows.getFirst();
        if (("PICKUP_OUTBOUND".equals(pending.event()) || "PICKUP_RETURN".equals(pending.event()))
                && !pickupStillCurrent(pending)) {
            fail(pending, "PICKUP_CHANGED");
            return null;
        }
        jdbc.update("UPDATE booking_email_outbox SET status='SENDING', attempts=attempts+1 WHERE id=?", pending.id());
        return pending;
    }
    private void fail(Pending pending, String code) {
        jdbc.update("UPDATE booking_email_outbox SET status='FAILED', last_error=? WHERE id=?", code, pending.id());
        log.error("Booking email event {} requires operator review ({})", pending.id(), code);
    }
    // Recheck before each attempt, including delayed retries. A changed assignment,
    // revoked confirmation, reschedule or cancellation invalidates the saved message.
    private boolean pickupStillCurrent(Pending pending) {
        String leg = "PICKUP_RETURN".equals(pending.event()) ? "return" : "outbound";
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM booking_email_outbox o
                    JOIN booking b ON b.id = o.booking_id
                    JOIN dispatch_leg d ON d.booking_id = b.id AND d.leg = ?
                    WHERE o.id = ? AND b.status = 'CONFIRMED' AND d.stage IN ('Assigned', 'Notified')
                      AND b.email = (o.payload::jsonb -> 'to' ->> 0)
                      AND o.expires_at = ((CASE WHEN d.leg = 'return' THEN b.return_date_time
                                                 ELSE b.transfer_date_time END) AT TIME ZONE 'Europe/Istanbul')
                      AND (SELECT description FROM dispatch_activity a
                           WHERE a.booking_id = b.id AND a.leg = d.leg
                             AND a.description NOT IN ('Customer information verified', 'Notice reviewed')
                           ORDER BY a.id DESC LIMIT 1) = ?
                )
                """, Boolean.class, leg, pending.id(), BookingEmails.PICKUP_QUEUED));
    }

    private record Pending(UUID id, String payload, int attempts, Instant expires, String event) { }
}
