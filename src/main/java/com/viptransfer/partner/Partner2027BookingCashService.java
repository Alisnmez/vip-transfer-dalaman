package com.viptransfer.partner;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Objects;
import java.util.Optional;
import javax.sql.DataSource;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/** Isolated TEST only. Never invokes legacy status, notification, payment or enrolment flows. */
@Service
@ConditionalOnProperty(name = "app.partner.cash-2027.enabled", havingValue = "true")
final class Partner2027BookingCashService {
    /** Server-side evidence injected only by the isolated integration fixture. No fallback or public inputs. */
    interface FixtureEvidence {
        Optional<PartnerPaidAccrualStore2027.Evaluation> evaluation(long bookingId);
    }

    record Confirmation(long bookingId, String serviceStatus, String customerCashStatus,
                        long receivedPence, String currency, Instant receivedAt, Instant recordedAt,
                        String partnerEarningsStatus, Long earnedPence) {}

    record Observation(String state, long observedPence, Instant observedAt, Instant recordedAt) {}

    record Status(long expectedPence, String currency, Confirmation confirmation, Observation observation) {}

    private record AssignedBooking(long partnerId, String serviceStatus) {}

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final ObjectProvider<FixtureEvidence> evidence;
    private final PartnerPaidAccrualStore2027 accrual;
    private final Clock clock;

    Partner2027BookingCashService(DataSource dataSource, JdbcTemplate jdbc, PlatformTransactionManager transactions,
            ObjectProvider<FixtureEvidence> evidence,
            @Qualifier("partner2027CashClock") ObjectProvider<Clock> clock) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
        this.evidence = evidence;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
        this.accrual = new PartnerPaidAccrualStore2027(jdbc, transactions, this.clock);
    }

    Confirmation confirm(long bookingId, PartnerPaidEventStore2027.Receipt receipt) {
        var evaluation = fixtureEvaluation(bookingId).orElseThrow(Partner2027BookingCashService::notFound);

        return Objects.requireNonNull(transaction.execute(ignored -> {
            // Derive the partner from the immutable snapshot, never from the HTTP request.
            var assignments = jdbc.query("""
                    SELECT s.partner_id, b.status FROM partner_policy_snapshot_2027 s
                    JOIN booking b ON b.id = s.booking_id
                    WHERE s.booking_id = ? AND s.policy_version = 'PARTNER_2027'
                    FOR UPDATE OF b
                    """, (row, index) -> new AssignedBooking(row.getLong("partner_id"), row.getString("status")), bookingId);
            if (assignments.isEmpty()) throw notFound();
            var assignment = assignments.getFirst();
            if (!"COMPLETED".equals(assignment.serviceStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cash confirmation is available only for completed bookings");
            }
            var result = accrual.confirmAndAccrue(bookingId, assignment.partnerId(), receipt, evaluation);
            var paid = result.paid();
            boolean earned = result.earnedPence().isPresent();
            return new Confirmation(bookingId, "COMPLETED", "DALAMANWAY_VERIFIED",
                    paid.verifiedPence(), paid.currency(), paid.receivedAt(), paid.recordedAt(),
                    earned ? "EARNED" : "UNDER_REVIEW", earned ? result.earnedPence().getAsLong() : null);
        }));
    }

    Optional<Status> status(long bookingId) {
        if (fixtureEvaluation(bookingId, true).isEmpty()) return Optional.empty();
        return jdbc.query("""
                SELECT s.fare_pence, b.status, e.verified_pence, e.received_at, e.recorded_at, a.earned_pence,
                    o.cash_status, o.observed_pence, o.observed_at, o.recorded_at AS observation_recorded_at
                FROM partner_policy_snapshot_2027 s JOIN booking b ON b.id = s.booking_id
                CROSS JOIN (SELECT ?::timestamptz AS boundary) c
                LEFT JOIN partner_paid_event_2027 e ON e.booking_id = s.booking_id AND e.partner_id = s.partner_id
                LEFT JOIN partner_accrual_2027 a ON a.booking_id = s.booking_id AND a.partner_id = s.partner_id
                LEFT JOIN LATERAL (%s) o ON e.booking_id IS NULL
                WHERE s.booking_id = ? AND s.policy_version = 'PARTNER_2027' AND b.status = 'COMPLETED'
                """.formatted(PartnerBalanceSnapshot2027.CASH_OBSERVATION_AT_CUTOFF), (row, index) -> {
            Long received = row.getObject("verified_pence", Long.class);
            Long earned = row.getObject("earned_pence", Long.class);
            var confirmation = received == null ? null : new Confirmation(bookingId, row.getString("status"),
                    "DALAMANWAY_VERIFIED", received, "GBP",
                    row.getObject("received_at", java.time.OffsetDateTime.class).toInstant(),
                    row.getObject("recorded_at", java.time.OffsetDateTime.class).toInstant(),
                    earned == null ? "UNDER_REVIEW" : "EARNED", earned);
            String cashStatus = row.getString("cash_status");
            var observation = cashStatus == null ? null : new Observation(cashStatus, row.getLong("observed_pence"),
                    row.getObject("observed_at", OffsetDateTime.class).toInstant(),
                    row.getObject("observation_recorded_at", OffsetDateTime.class).toInstant());
            return new Status(row.getLong("fare_pence"), "GBP", confirmation, observation);
        }, clock.instant().atOffset(ZoneOffset.UTC), bookingId).stream().findFirst();
    }

    private Optional<PartnerPaidAccrualStore2027.Evaluation> fixtureEvaluation(long bookingId) {
        return fixtureEvaluation(bookingId, false);
    }

    private Optional<PartnerPaidAccrualStore2027.Evaluation> fixtureEvaluation(long bookingId, boolean requiresObservations) {
        var fixture = evidence.getIfAvailable();
        if (bookingId <= 0 || fixture == null || !Partner2027PreviewService.stagedTablesAvailable(dataSource, requiresObservations)) {
            return Optional.empty();
        }
        return fixture.evaluation(bookingId);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
