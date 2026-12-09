package com.viptransfer.partner;

import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Objects;
import java.util.OptionalLong;

/**
 * Staged read-only projection of financial facts for one pre-authorised partner.
 * No HTTP exposure, scheduling, customer identifiers or internal cost/cap data.
 */
final class PartnerBalanceSnapshot2027 {
    private final JdbcTemplate jdbc;

    PartnerBalanceSnapshot2027(JdbcTemplate jdbc) {
        this.jdbc = Objects.requireNonNull(jdbc);
    }

    record Facts(Instant before, long referrals, long customerPaidBookings, long customerPaidPence,
                 long expectedCashPence, long earnedBookings, long earnedPence, long reviewBookings) {}

    record Preview(Facts facts, PartnerAccrualPolicy2027.PayoutCandidate candidate, OptionalLong availablePence) {}

    /** The caller supplies an explicit exclusive cutoff. No week, timezone or due date is inferred. */
    Facts read(long partnerId, Instant before) {
        if (partnerId <= 0) throw new IllegalArgumentException("Positive partner identity is required");
        var cutoff = Objects.requireNonNull(before).atOffset(ZoneOffset.UTC);
        return Objects.requireNonNull(jdbc.queryForObject("""
                SELECT count(*) AS referrals, count(p.booking_id) AS paid_count,
                       coalesce(sum(p.verified_pence), 0) AS paid_pence,
                       coalesce(sum(s.fare_pence), 0) AS expected_pence,
                       count(a.earned_pence) AS earned_count,
                       coalesce(sum(a.earned_pence), 0) AS earned_pence,
                       count(*) FILTER (WHERE p.booking_id IS NOT NULL AND a.earned_pence IS NULL) AS review_count
                FROM partner_policy_snapshot_2027 s
                LEFT JOIN partner_paid_event_2027 p ON p.booking_id = s.booking_id
                    AND p.partner_id = s.partner_id AND p.recorded_at < ?
                LEFT JOIN partner_accrual_2027 a ON a.booking_id = p.booking_id AND a.partner_id = p.partner_id
                WHERE s.partner_id = ? AND s.booked_at < ?
                """, (rs, row) -> new Facts(before, rs.getLong("referrals"), rs.getLong("paid_count"),
                rs.getBigDecimal("paid_pence").longValueExact(), rs.getBigDecimal("expected_pence").longValueExact(),
                rs.getLong("earned_count"), rs.getBigDecimal("earned_pence").longValueExact(),
                rs.getLong("review_count")), cutoff, partnerId, cutoff));
    }

    /** Settlement inputs must be from the same partner and cutoff. No payment or group is created. */
    static Preview preview(Facts facts, long alreadyPaidPence, long reservedPence, boolean alreadyGrouped) {
        if (alreadyPaidPence < 0 || reservedPence < 0) throw new IllegalArgumentException("Negative settlement");
        long committed = Math.addExact(alreadyPaidPence, reservedPence);
        if (facts.reviewBookings() > 0 || committed > facts.earnedPence()) {
            return new Preview(facts, new PartnerAccrualPolicy2027.PayoutCandidate(
                    PartnerAccrualPolicy2027.PayoutStatus.REVIEW_REQUIRED, 0, 0), OptionalLong.empty());
        }
        long available = facts.earnedPence() - committed;
        return new Preview(facts, PartnerAccrualPolicy2027.payoutCandidate(available, alreadyGrouped),
                OptionalLong.of(available));
    }
}
