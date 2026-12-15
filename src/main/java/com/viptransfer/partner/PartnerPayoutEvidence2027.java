package com.viptransfer.partner;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Objects;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;

/** Read-only reconciliation of synthetic GBP evidence. No period calendar, due date or writer. */
final class PartnerPayoutEvidence2027 {
    private final JdbcTemplate jdbc;

    PartnerPayoutEvidence2027(JdbcTemplate jdbc) {
        this.jdbc = Objects.requireNonNull(jdbc);
    }

    Optional<PartnerWeeklyReport2027.Settlement> read(long partnerId, Instant from, Instant before) {
        return jdbc.query("""
                WITH scope AS (
                    SELECT partner_id, cutoff, cycle_key FROM partner_payout_cutoff_2027
                    WHERE partner_id = ? AND cutoff = ?
                ), observed_receipts AS (
                    SELECT r.cycle_key, r.paid_pence, r.paid_at, r.recorded_at
                    FROM scope s JOIN partner_payout_receipt_2027 r ON r.partner_id = s.partner_id
                        AND r.recorded_at < s.cutoff
                ), observed_groups AS (
                    SELECT g.cycle_key, g.planned_pence, coalesce(sum(r.paid_pence), 0) AS linked_pence
                    FROM scope s JOIN partner_payout_group_2027 g ON g.partner_id = s.partner_id AND g.recorded_at < s.cutoff
                    LEFT JOIN observed_receipts r ON r.cycle_key = g.cycle_key
                    GROUP BY g.cycle_key, g.planned_pence
                ), payouts AS (
                    SELECT coalesce(sum(paid_pence), 0) AS paid_pence, max(paid_at) AS latest_paid_at,
                        coalesce(sum(paid_pence) FILTER (WHERE recorded_at >= ?), 0) AS paid_recorded_in_period
                    FROM observed_receipts
                ), reservations AS (
                    SELECT coalesce(sum(greatest(planned_pence - linked_pence, 0)), 0) AS reserved_pence,
                        coalesce(bool_or(linked_pence > planned_pence), false) AS inconsistent
                    FROM observed_groups
                )
                SELECT s.partner_id, s.cutoff, p.paid_pence, p.latest_paid_at, p.paid_recorded_in_period, r.reserved_pence, r.inconsistent,
                    current_group.cycle_key IS NOT NULL AS grouped,
                    CASE
                        WHEN current_group.cycle_key IS NULL THEN 'NOT_RECORDED'
                        WHEN current_group.linked_pence > current_group.planned_pence THEN 'UNDER_REVIEW'
                        WHEN current_group.linked_pence = current_group.planned_pence THEN 'PAID'
                        WHEN current_group.linked_pence > 0 THEN 'PARTLY_PAID'
                        ELSE 'PLAN_RECORDED'
                    END AS cycle_state
                FROM scope s CROSS JOIN payouts p CROSS JOIN reservations r
                LEFT JOIN observed_groups current_group ON current_group.cycle_key = s.cycle_key
                """, (rs, row) -> {
            var paidAt = rs.getObject("latest_paid_at", OffsetDateTime.class);
            return new PartnerWeeklyReport2027.Settlement(rs.getLong("partner_id"),
                    rs.getObject("cutoff", OffsetDateTime.class).toInstant(),
                    rs.getBigDecimal("paid_pence").longValueExact(), rs.getBigDecimal("reserved_pence").longValueExact(),
                    rs.getBoolean("grouped"), paidAt == null ? null : paidAt.toInstant(),
                    PartnerWeeklyReport2027.GroupState.valueOf(rs.getString("cycle_state")), rs.getBoolean("inconsistent"),
                    rs.getBigDecimal("paid_recorded_in_period").longValueExact());
        }, partnerId, before.atOffset(ZoneOffset.UTC), from.atOffset(ZoneOffset.UTC)).stream().findFirst();
    }
}
