package com.viptransfer.partner;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.RoundingMode;
import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.OptionalLong;

/**
 * Staged one-way GBP flow. Not a bean or endpoint, and the schema is not managed by Flyway.
 * The caller must explicitly assign an already-qualified booking and supply independent
 * cost/cap evidence. There is deliberately no cost, allocation, season, or calendar default.
 */
final class PartnerPaidAccrualStore2027 {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final PartnerPaidEventStore2027 paid;

    PartnerPaidAccrualStore2027(JdbcTemplate jdbc, PlatformTransactionManager transactions, Clock clock) {
        this.jdbc = Objects.requireNonNull(jdbc);
        this.transaction = new TransactionTemplate(transactions);
        this.paid = new PartnerPaidEventStore2027(jdbc, transactions, clock);
    }

    /** Test caller resolves programme eligibility and calls this during booking creation. */
    void assignQualifiedBooking(long bookingId, long partnerId, long farePence) {
        jdbc.update("""
                INSERT INTO partner_policy_snapshot_2027 (booking_id, partner_id, policy_version, fare_pence)
                VALUES (?, ?, 'PARTNER_2027', ?)
                """, bookingId, partnerId, farePence);
    }

    /**
     * The allowance is the independently resolved capacity available to this decision,
     * not the booking price or a cost estimate. Unknown or insufficient capacity stays
     * in review rather than silently allocating a partial award.
     */
    record Evaluation(OptionalLong verifiedCapAllowancePence, RoundingMode rounding) {
        Evaluation {
            Objects.requireNonNull(verifiedCapAllowancePence);
            Objects.requireNonNull(rounding);
            if (verifiedCapAllowancePence.orElse(0) < 0) throw new IllegalArgumentException("Negative cap allowance");
        }
    }

    record Result(PartnerPaidEventStore2027.PaidEvent paid, long nominalPence, OptionalLong earnedPence) {}

    Result confirmAndAccrue(long bookingId, long partnerId, PartnerPaidEventStore2027.Receipt receipt, Evaluation evaluation) {
        Objects.requireNonNull(evaluation);
        return Objects.requireNonNull(transaction.execute(ignored -> {
            // The booking lock is held until the outer transaction commits both writes.
            var event = paid.confirm(bookingId, partnerId, receipt);
            var fares = jdbc.queryForList("""
                    SELECT fare_pence FROM partner_policy_snapshot_2027
                    WHERE booking_id = ? AND partner_id = ? AND policy_version = 'PARTNER_2027'
                    """, Long.class, bookingId, partnerId);
            if (fares.isEmpty() || fares.getFirst() != event.verifiedPence()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "No matching 2027 policy and saved fare snapshot.");
            }
            var decisions = jdbc.query("""
                    SELECT nominal_pence, earned_pence FROM partner_accrual_2027
                    WHERE booking_id = ? AND partner_id = ?
                    """, (rs, row) -> new Result(event, rs.getLong("nominal_pence"),
                    optional(rs.getObject("earned_pence", Long.class))), bookingId, partnerId);
            if (!decisions.isEmpty()) return decisions.getFirst(); // A retry never re-evaluates an immutable decision.

            var transfer = new PartnerAccrualPolicy2027.Transfer(Long.toString(bookingId),
                    PartnerAccrualPolicy2027.ProgrammeScope.ELIGIBLE,
                    PartnerAccrualPolicy2027.ServiceStatus.COMPLETED, PartnerAccrualPolicy2027.CustomerCash.PAID,
                    fares.getFirst());
            long nominal = PartnerAccrualPolicy2027.preview(List.of(transfer), evaluation.rounding()).nominalCommissionPence();
            Long allowance = evaluation.verifiedCapAllowancePence().isPresent()
                    ? evaluation.verifiedCapAllowancePence().getAsLong() : null;
            Long earned = allowance != null && nominal <= allowance ? nominal : null;
            jdbc.update("""
                    INSERT INTO partner_accrual_2027
                    (booking_id, partner_id, nominal_pence, cap_allowance_pence, earned_pence)
                    VALUES (?, ?, ?, ?, ?)
                    """, bookingId, partnerId, nominal, allowance, earned);
            return new Result(event, nominal, optional(earned));
        }));
    }

    private static OptionalLong optional(Long value) {
        return value == null ? OptionalLong.empty() : OptionalLong.of(value);
    }
}
