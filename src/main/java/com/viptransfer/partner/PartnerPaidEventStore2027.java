package com.viptransfer.partner;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

/**
 * Staged audit writer for the one-way GBP case. No Spring bean, endpoint or legacy hooks.
 * A subsequent caller must explicitly route an eligible 2027 booking here and consume
 * the event exactly once for accrual; this writer does not determine commercial eligibility.
 */
final class PartnerPaidEventStore2027 {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final Clock clock;

    PartnerPaidEventStore2027(JdbcTemplate jdbc, PlatformTransactionManager transactions, Clock clock) {
        this.jdbc = Objects.requireNonNull(jdbc);
        this.transaction = new TransactionTemplate(transactions);
        this.clock = Objects.requireNonNull(clock);
    }

    record Receipt(long amountPence, String currency, Instant receivedAt) {}
    record PaidEvent(long bookingId, long partnerId, long verifiedPence, String currency,
                     Instant bookedAt, LocalDateTime serviceAt, Instant receivedAt, Instant recordedAt,
                     String recordedBy) {}

    PaidEvent confirm(long bookingId, long expectedPartnerId, Receipt receipt) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getAuthorities().stream().noneMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only an admin can confirm DalamanWay cash.");
        }
        String actor = authentication.getName();
        if (actor == null || actor.isBlank() || actor.length() > 255) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "An authenticated admin identity is required.");
        }
        if (receipt == null || receipt.amountPence() <= 0 || receipt.receivedAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Positive cash and its actual receipt time are required.");
        }
        if (!"GBP".equals(receipt.currency())) {
            throw review("Non-GBP receipt requires review.");
        }
        Instant received = receipt.receivedAt().truncatedTo(ChronoUnit.MICROS);
        return Objects.requireNonNull(transaction.execute(ignored -> {
            var bookings = jdbc.query("""
                    SELECT status, trip_type, price, pricing_partner_id, created_at, transfer_date_time, commission_per_leg
                    FROM booking WHERE id = ? FOR UPDATE
                    """, (rs, row) -> new BookingSnapshot(rs.getString("status"), rs.getString("trip_type"),
                    rs.getBigDecimal("price"), rs.getObject("pricing_partner_id", Long.class),
                    rs.getObject("created_at", OffsetDateTime.class),
                    rs.getObject("transfer_date_time", LocalDateTime.class), rs.getBigDecimal("commission_per_leg")), bookingId);
            if (bookings.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
            var booking = bookings.getFirst();
            if (!Objects.equals(booking.partnerId(), expectedPartnerId)) {
                throw review("Booking partner does not match the attributed partner.");
            }
            // No booking already allocated to either legacy ledger may enter this flow.
            // When wired, routing must also prevent new legacy registration for 2027 bookings.
            if (booking.legacyCommission() != null || Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (
                        SELECT 1 FROM partner_booking_accounts WHERE booking_id = ?
                        UNION ALL
                        SELECT 1 FROM partner_commission_legs WHERE booking_id = ?
                    )
                    """, Boolean.class, bookingId, bookingId))) {
                throw review("Booking already belongs to legacy partner accounting.");
            }
            var existing = jdbc.query("""
                    SELECT * FROM partner_paid_event_2027 WHERE booking_id = ?
                    """, (rs, row) -> new PaidEvent(bookingId, rs.getLong("partner_id"),
                    rs.getLong("verified_pence"), rs.getString("currency"),
                    rs.getObject("booked_at", OffsetDateTime.class).toInstant(),
                    rs.getObject("service_at", LocalDateTime.class),
                    rs.getObject("received_at", OffsetDateTime.class).toInstant(),
                    rs.getObject("recorded_at", OffsetDateTime.class).toInstant(), rs.getString("recorded_by")), bookingId);
            if (!existing.isEmpty()) {
                var event = existing.getFirst();
                if (event.partnerId() != expectedPartnerId || event.verifiedPence() != receipt.amountPence()
                        || !event.receivedAt().equals(received)) {
                    throw review("Paid is already recorded with different cash evidence; use a correction.");
                }
                return event;
            }
            if (!"COMPLETED".equals(booking.status()) || !"one-way".equals(booking.tripType())
                    || booking.bookedAt() == null || booking.serviceAt() == null) {
                throw review("Paid requires a completed one-way booking in this staged flow.");
            }
            if (booking.fare() == null || booking.fare().compareTo(BigDecimal.valueOf(receipt.amountPence(), 2)) != 0) {
                throw review("Cash does not match the saved GBP fare.");
            }
            Instant recorded = clock.instant().truncatedTo(ChronoUnit.MICROS);
            if (received.isAfter(recorded) || received.isBefore(booking.bookedAt().toInstant())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cash receipt time must be between booking and confirmation.");
            }
            jdbc.update("""
                    INSERT INTO partner_paid_event_2027
                    (booking_id, partner_id, verified_pence, currency, booked_at, service_at, received_at, recorded_at, recorded_by)
                    VALUES (?, ?, ?, 'GBP', ?, ?, ?, ?, ?)
                    """, bookingId, expectedPartnerId, receipt.amountPence(), booking.bookedAt(), booking.serviceAt(),
                    received.atOffset(ZoneOffset.UTC), recorded.atOffset(ZoneOffset.UTC), actor);
            return new PaidEvent(bookingId, expectedPartnerId, receipt.amountPence(), "GBP",
                    booking.bookedAt().toInstant(), booking.serviceAt(), received, recorded, actor);
        }));
    }

    private record BookingSnapshot(String status, String tripType, BigDecimal fare, Long partnerId,
                                   OffsetDateTime bookedAt, LocalDateTime serviceAt, BigDecimal legacyCommission) {}

    private static ResponseStatusException review(String reason) {
        return new ResponseStatusException(HttpStatus.CONFLICT, reason);
    }
}
