package com.viptransfer.pricing;
import java.util.*;
import java.math.BigDecimal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class LegacyCommissionRepository {
 private final JdbcTemplate jdbc;
 public LegacyCommissionRepository(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private boolean ready(){return Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.partner_commission_legs') IS NOT NULL AND to_regclass('public.partner_commission_payments') IS NOT NULL",Boolean.class));}
    public List<Map<String,Object>> list(Long partnerId) {
        if (!ready()) return List.of();
        return jdbc.queryForList("""
            SELECT b.id AS booking_id, b.reference, b.status, b.trip_type, b.commission_per_leg,
                   l.leg, l.amount, l.earned_at, l.reversed_at,
                   COALESCE(p.paid,0) AS paid,
                   CASE WHEN l.reversed_at IS NULL AND b.status <> 'CANCELLED' THEN COALESCE(l.amount,0) ELSE 0 END - COALESCE(p.paid,0) AS balance
            FROM booking b LEFT JOIN partner_commission_legs l ON l.booking_id=b.id
            LEFT JOIN (SELECT booking_id,leg,SUM(amount) paid FROM partner_commission_payments GROUP BY booking_id,leg) p
            ON p.booking_id=l.booking_id AND p.leg=l.leg
            WHERE b.pricing_partner_id=? ORDER BY b.id DESC,l.leg
            """, partnerId);
    }

    public Map<String,Object> summary() {
        if (!ready()) return Map.of("outstanding", BigDecimal.ZERO, "paid", BigDecimal.ZERO, "credit", BigDecimal.ZERO);
        return jdbc.queryForMap("""
            SELECT COALESCE(SUM(GREATEST(balance,0)),0) AS outstanding,
                   COALESCE(SUM(paid),0) AS paid,
                   COALESCE(SUM(GREATEST(-balance,0)),0) AS credit
            FROM (
                SELECT COALESCE(p.paid,0) AS paid,
                       CASE WHEN l.reversed_at IS NULL AND b.status <> 'CANCELLED' THEN l.amount ELSE 0 END
                           - COALESCE(p.paid,0) AS balance
                FROM partner_commission_legs l JOIN booking b ON b.id=l.booking_id
                LEFT JOIN (SELECT booking_id,leg,SUM(amount) paid
                           FROM partner_commission_payments GROUP BY booking_id,leg) p
                ON p.booking_id=l.booking_id AND p.leg=l.leg
            ) ledger
            """);
    }

    public List<Map<String,Object>> payments(Long partnerId) {
        if (!ready()) return List.of();
        return jdbc.queryForList("""
            SELECT p.id,p.booking_id,b.reference,p.leg,p.amount,p.paid_at
            FROM partner_commission_payments p JOIN booking b ON b.id=p.booking_id
            WHERE b.pricing_partner_id=? ORDER BY p.paid_at DESC,p.id DESC
            """,partnerId);
    }

}
