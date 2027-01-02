package com.viptransfer.partner;

import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.OptionalLong;

/**
 * Staged read-only projection of financial facts for one pre-authorised partner.
 * No HTTP exposure, scheduling, customer identifiers or internal cost/cap data.
 */
final class PartnerBalanceSnapshot2027 {
    // Shared by report and Bookings read-back. Callers bind s (snapshot) and c.boundary (exclusive cutoff).
    static final String CASH_OBSERVATION_AT_CUTOFF = """
                SELECT observed.cash_status, observed.observed_pence, observed.observed_at, observed.recorded_at
                FROM partner_cash_observation_2027 observed
                WHERE observed.booking_id = s.booking_id AND observed.partner_id = s.partner_id
                    AND observed.recorded_at < c.boundary
                    AND observed.cash_status IN ('NOT_COLLECTED', 'PARTIAL', 'WITH_DRIVER')
                ORDER BY observed.observed_at DESC, observed.recorded_at DESC LIMIT 1
            """;

    static final int DETAIL_LIMIT = 100;
    private final JdbcTemplate jdbc;

    PartnerBalanceSnapshot2027(JdbcTemplate jdbc) {
        this.jdbc = Objects.requireNonNull(jdbc);
    }

    record CashObservations(long notCollected, long partial, long partialPence,
                            long withDriver, long withDriverPence, long noObservation,
                            long differencesReported, long refundsReported) {
        CashObservations(long notCollected, long partial, long partialPence,
                         long withDriver, long withDriverPence, long noObservation) {
            this(notCollected, partial, partialPence, withDriver, withDriverPence, noObservation, 0, 0);
        }
    }

    record Facts(Instant before, long referrals, long customerPaidBookings, long customerPaidPence,
                 long expectedCashPence, long earnedBookings, long earnedPence, long reviewBookings,
                 CashObservations cashObservations) {
        Facts(Instant before, long referrals, long customerPaidBookings, long customerPaidPence,
              long expectedCashPence, long earnedBookings, long earnedPence, long reviewBookings) {
            this(before, referrals, customerPaidBookings, customerPaidPence, expectedCashPence, earnedBookings,
                    earnedPence, reviewBookings, new CashObservations(0, 0, 0, 0, 0, referrals - customerPaidBookings));
        }

        // This projection includes only qualified, staged one-way snapshots with a explicit accepted eligibility decision.
        // Confirmed cash awaiting a cost/cap decision is kept in review, never used to advance a counter here.
        long eligibleOneWayTransfers() { return earnedBookings; }
    }

    record ConfirmedTransfer(String maskedReference, LocalDateTime serviceAt, long farePence, Long earnedPence,
                             Instant bookedAt, Instant receivedAt, Instant confirmedAt) {}

    /** Rows explain newly confirmed cash, not all referrals or a count of the month's service dates. */
    List<ConfirmedTransfer> readConfirmedTransfers(Period period) {
        return jdbc.query("""
                SELECT coalesce(s.masked_reference, 'Not recorded') AS masked_reference,
                       p.service_at, s.fare_pence, a.earned_pence, s.booked_at, p.received_at, p.recorded_at
                FROM partner_policy_snapshot_2027 s
                JOIN partner_paid_event_2027 p ON p.booking_id = s.booking_id AND p.partner_id = s.partner_id
                LEFT JOIN partner_accrual_2027 a ON a.booking_id = p.booking_id AND a.partner_id = p.partner_id
                WHERE s.partner_id = ? AND s.booked_at < ? AND p.recorded_at >= ? AND p.recorded_at < ?
                ORDER BY p.recorded_at, p.booking_id LIMIT ?
                """, (rs, row) -> new ConfirmedTransfer(rs.getString("masked_reference"),
                rs.getObject("service_at", LocalDateTime.class), rs.getLong("fare_pence"),
                rs.getObject("earned_pence", Long.class), rs.getObject("booked_at", OffsetDateTime.class).toInstant(),
                rs.getObject("received_at", OffsetDateTime.class).toInstant(),
                rs.getObject("recorded_at", OffsetDateTime.class).toInstant()), period.partnerId(), exactCutoff(period.closing().before()),
                exactCutoff(period.opening().before()), exactCutoff(period.closing().before()), DETAIL_LIMIT);
    }

    record PendingTransfer(String maskedReference, LocalDateTime scheduledAt, long farePence,
                           String cashStatus, Long observedPence, Instant bookedAt, Instant observedAt, Instant recordedAt) {}

    /** Detail of the same closing balance: includes earlier referrals still unconfirmed at close. */
    List<PendingTransfer> readPendingTransfers(Period period) {
        return jdbc.query("""
                WITH cutoff AS (SELECT ?::timestamptz AS boundary)
                SELECT s.masked_reference, s.scheduled_service_at, s.fare_pence, o.cash_status, o.observed_pence,
                       s.booked_at, o.observed_at, o.recorded_at
                FROM cutoff c
                JOIN partner_policy_snapshot_2027 s ON s.partner_id = ? AND s.booked_at < c.boundary
                LEFT JOIN partner_paid_event_2027 p ON p.booking_id = s.booking_id AND p.partner_id = s.partner_id
                    AND p.recorded_at < c.boundary
                LEFT JOIN LATERAL (%s) o ON true
                WHERE p.booking_id IS NULL ORDER BY s.booked_at, s.booking_id LIMIT ?
                """.formatted(CASH_OBSERVATION_AT_CUTOFF), (rs, row) -> new PendingTransfer(
                rs.getString("masked_reference"), rs.getObject("scheduled_service_at", LocalDateTime.class),
                rs.getLong("fare_pence"), rs.getString("cash_status"), rs.getObject("observed_pence", Long.class),
                rs.getObject("booked_at", OffsetDateTime.class).toInstant(),
                instantOrNull(rs.getObject("observed_at", OffsetDateTime.class)),
                instantOrNull(rs.getObject("recorded_at", OffsetDateTime.class))),
                exactCutoff(period.closing().before()), period.partnerId(), DETAIL_LIMIT);
    }

    enum CashExceptionKind { DIFFERENCE_REPORTED, REFUND_REPORTED }

    record CashException(String maskedReference, CashExceptionKind kind, Instant observedAt, Instant recordedAt) {}

    /** Notices recorded in this period, including those for previously confirmed bookings. */
    List<CashException> readCashExceptions(Period period) {
        return jdbc.query("""
                SELECT coalesce(s.masked_reference, 'Not recorded') AS masked_reference,
                       n.cash_status, n.observed_at, n.recorded_at
                FROM partner_policy_snapshot_2027 s
                JOIN partner_cash_observation_2027 n ON n.booking_id = s.booking_id AND n.partner_id = s.partner_id
                WHERE s.partner_id = ? AND n.recorded_at >= ? AND n.recorded_at < ?
                    AND n.cash_status IN ('DIFFERENCE_REPORTED', 'REFUND_REPORTED')
                ORDER BY n.recorded_at, n.booking_id, n.observed_at LIMIT ?
                """, (rs, row) -> new CashException(rs.getString("masked_reference"),
                CashExceptionKind.valueOf(rs.getString("cash_status")),
                rs.getObject("observed_at", OffsetDateTime.class).toInstant(),
                rs.getObject("recorded_at", OffsetDateTime.class).toInstant()),
                period.partnerId(), exactCutoff(period.opening().before()), exactCutoff(period.closing().before()),
                DETAIL_LIMIT + 1);
    }

    private static Instant instantOrNull(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }

    record Preview(Facts facts, PartnerAccrualPolicy2027.PayoutCandidate candidate, OptionalLong availablePence) {}

    record Period(long partnerId, Facts opening, Facts closing) {
        Period {
            if (partnerId <= 0) throw new IllegalArgumentException("Positive partner identity is required");
            Objects.requireNonNull(opening);
            Objects.requireNonNull(closing);
            if (!opening.before().isBefore(closing.before())) throw new IllegalArgumentException("Invalid period window");
        }
    }

    /** The caller supplies an explicit exclusive cutoff. No week, timezone or due date is inferred. */
    Facts read(long partnerId, Instant before) {
        return readCutoffs(partnerId, before, before).getFirst();
    }

    /** Both bounds are read in one SQL snapshot. The difference covers [fromInclusive, toExclusive). */
    Period readPeriod(long partnerId, Instant fromInclusive, Instant toExclusive) {
        if (!fromInclusive.isBefore(toExclusive)) throw new IllegalArgumentException("Invalid period window");
        var facts = readCutoffs(partnerId, fromInclusive, toExclusive);
        return new Period(partnerId, facts.getFirst(), facts.getLast());
    }

    private List<Facts> readCutoffs(long partnerId, Instant first, Instant last) {
        if (partnerId <= 0) throw new IllegalArgumentException("Positive partner identity is required");
        var lower = exactCutoff(first);
        var upper = exactCutoff(last);
        return jdbc.query("""
                WITH cutoffs AS (
                    SELECT DISTINCT unnest(ARRAY[?::timestamptz, ?::timestamptz]) AS boundary
                )
                SELECT c.boundary, count(s.booking_id) AS referrals, count(p.booking_id) AS paid_count,
                       coalesce(sum(p.verified_pence), 0) AS paid_pence,
                       coalesce(sum(s.fare_pence), 0) AS expected_pence,
                       count(a.earned_pence) AS earned_count,
                       coalesce(sum(a.earned_pence), 0) AS earned_pence,
                       count(*) FILTER (WHERE p.booking_id IS NOT NULL AND a.earned_pence IS NULL) AS review_count,
                       count(*) FILTER (WHERE o.cash_status = 'NOT_COLLECTED') AS not_collected,
                       count(*) FILTER (WHERE o.cash_status = 'PARTIAL') AS partial,
                       coalesce(sum(o.observed_pence) FILTER (WHERE o.cash_status = 'PARTIAL'), 0) AS partial_pence,
                       count(*) FILTER (WHERE o.cash_status = 'WITH_DRIVER') AS with_driver,
                       coalesce(sum(o.observed_pence) FILTER (WHERE o.cash_status = 'WITH_DRIVER'), 0) AS with_driver_pence,
                       count(*) FILTER (WHERE s.booking_id IS NOT NULL AND p.booking_id IS NULL
                           AND o.cash_status IS NULL) AS no_observation,
                       count(*) FILTER (WHERE exceptions.difference_reported) AS differences_reported,
                       count(*) FILTER (WHERE exceptions.refund_reported) AS refunds_reported
                FROM cutoffs c
                LEFT JOIN partner_policy_snapshot_2027 s ON s.partner_id = ? AND s.booked_at < c.boundary
                LEFT JOIN partner_paid_event_2027 p ON p.booking_id = s.booking_id
                    AND p.partner_id = s.partner_id AND p.recorded_at < c.boundary
                LEFT JOIN partner_accrual_2027 a ON a.booking_id = p.booking_id AND a.partner_id = p.partner_id
                LEFT JOIN LATERAL (%s) o ON p.booking_id IS NULL
                LEFT JOIN LATERAL (
                    SELECT bool_or(cash_status = 'DIFFERENCE_REPORTED') AS difference_reported,
                           bool_or(cash_status = 'REFUND_REPORTED') AS refund_reported
                    FROM partner_cash_observation_2027 notice
                    WHERE notice.booking_id = s.booking_id AND notice.partner_id = s.partner_id
                        AND notice.recorded_at < c.boundary
                        AND notice.cash_status IN ('DIFFERENCE_REPORTED', 'REFUND_REPORTED')
                ) exceptions ON true
                GROUP BY c.boundary ORDER BY c.boundary
                """.formatted(CASH_OBSERVATION_AT_CUTOFF), (rs, row) -> new Facts(rs.getObject("boundary", OffsetDateTime.class).toInstant(),
                rs.getLong("referrals"), rs.getLong("paid_count"),
                rs.getBigDecimal("paid_pence").longValueExact(), rs.getBigDecimal("expected_pence").longValueExact(),
                rs.getLong("earned_count"), rs.getBigDecimal("earned_pence").longValueExact(),
                rs.getLong("review_count"), new CashObservations(rs.getLong("not_collected"), rs.getLong("partial"),
                rs.getBigDecimal("partial_pence").longValueExact(), rs.getLong("with_driver"),
                rs.getBigDecimal("with_driver_pence").longValueExact(), rs.getLong("no_observation"),
                rs.getLong("differences_reported"), rs.getLong("refunds_reported"))), lower, upper, partnerId);
    }

    private static OffsetDateTime exactCutoff(Instant time) {
        if (Objects.requireNonNull(time).getNano() % 1_000 != 0) {
            throw new IllegalArgumentException("Cutoff must have PostgreSQL microsecond precision");
        }
        return time.atOffset(ZoneOffset.UTC);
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
