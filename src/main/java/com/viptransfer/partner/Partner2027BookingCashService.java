package com.viptransfer.partner;

import java.time.Clock;
import java.time.Instant;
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

    private record AssignedBooking(long partnerId, String serviceStatus) {}

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final ObjectProvider<FixtureEvidence> evidence;
    private final PartnerPaidAccrualStore2027 accrual;

    Partner2027BookingCashService(DataSource dataSource, JdbcTemplate jdbc, PlatformTransactionManager transactions,
            ObjectProvider<FixtureEvidence> evidence,
            @Qualifier("partner2027CashClock") ObjectProvider<Clock> clock) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
        this.evidence = evidence;
        this.accrual = new PartnerPaidAccrualStore2027(jdbc, transactions, clock.getIfAvailable(Clock::systemUTC));
    }

    Confirmation confirm(long bookingId, PartnerPaidEventStore2027.Receipt receipt) {
        var fixture = evidence.getIfAvailable();
        if (bookingId <= 0 || fixture == null || !Partner2027PreviewService.stagedTablesAvailable(dataSource)) {
            throw notFound();
        }
        var evaluation = fixture.evaluation(bookingId).orElseThrow(Partner2027BookingCashService::notFound);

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

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
