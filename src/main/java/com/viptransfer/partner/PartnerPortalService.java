package com.viptransfer.partner;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PartnerPortalService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final PartnerProgramRepository ledger;

    public PartnerPortalService(JdbcTemplate jdbc, PartnerProgramRepository ledger) {
        this.jdbc = jdbc;
        this.ledger = ledger;
    }

    // Keys are generated from 256 random bits, never derived from passwords or campaign codes.
    private static byte[] digest(String key) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Transactional
    public String change(long partner, PartnerPortalController.Action action) {
        if (action == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        ledger.lockPartner(partner);
        if (action == PartnerPortalController.Action.REVOKE) {
            jdbc.update("UPDATE partner_portal_access SET key_digest=NULL, changed_at=now() WHERE partner_id=?", partner);
            return null;
        }
        if (!Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT active AND NOT archived FROM partners WHERE id=?", Boolean.class, partner))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String key = "DW-" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbc.update("""
                INSERT INTO partner_portal_access(partner_id,key_digest) VALUES(?,?)
                ON CONFLICT(partner_id) DO UPDATE SET key_digest=excluded.key_digest, changed_at=now()
                """, partner, digest(key));
        return key;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Map<String,Object> statement(String key) {
        if (key == null || !key.matches("DW-[A-Za-z0-9_-]{43}")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var partners = jdbc.queryForList("""
                SELECT p.id, p.name FROM partner_portal_access k JOIN partners p ON p.id=k.partner_id
                WHERE k.key_digest=? AND p.active AND NOT p.archived
                """, digest(key));
        if (partners.size() != 1) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        long id = ((Number)partners.getFirst().get("id")).longValue();
        var all = ledger.totals(id);
        var totals = new LinkedHashMap<String,Object>();
        for (String field : List.of("earned", "pending", "bonus", "paid", "outstanding", "credit", "eligible_bookings")) {
            totals.put(field, all.get(field));
        }
        // Explicit projections only. No passenger identity, lookup reference, operator notes or supplier costs.
        var referrals = jdbc.queryForList("""
                SELECT COALESCE(a.booked_at,b.created_at) AS booked_at, b.passenger_count, b.status, o.code,
                       CASE WHEN a.booking_id IS NULL THEN 'LEGACY'
                            WHEN a.earned_at IS NOT NULL AND a.reversed_at IS NULL THEN 'EARNED'
                            WHEN b.status='CANCELLED' OR a.refunded>=a.fare OR a.refund_review='REJECTED' THEN 'INELIGIBLE'
                            ELSE 'PENDING' END AS state,
                       CASE WHEN a.earned_at IS NOT NULL AND a.reversed_at IS NULL THEN a.commission ELSE 0 END AS amount
                FROM booking b
                LEFT JOIN partner_booking_accounts a ON a.booking_id=b.id AND a.partner_id=b.pricing_partner_id
                LEFT JOIN pricing_offers o ON o.id=b.pricing_offer_id AND o.partner_id=b.pricing_partner_id
                WHERE b.pricing_partner_id=?
                ORDER BY a.booked_at DESC NULLS LAST, b.id DESC
                """, id);
        return Map.of("name", partners.getFirst().get("name"), "totals", totals, "referrals", referrals,
                "codes", jdbc.queryForList("""
                        SELECT code,active,starts_at,ends_at FROM pricing_offers
                        WHERE partner_id=? AND code IS NOT NULL ORDER BY active DESC,code
                        """, id),
                "payments", jdbc.queryForList("""
                        SELECT payment_month,paid_at,amount FROM partner_monthly_payments
                        WHERE partner_id=? ORDER BY paid_at DESC,id DESC
                        """, id),
                "bonuses", jdbc.queryForList("""
                        SELECT c.name,a.threshold,a.amount,a.earned_at FROM partner_bonus_awards a
                        JOIN partner_campaigns c ON c.id=a.campaign_id
                        WHERE a.partner_id=? AND a.reversed_at IS NULL ORDER BY a.earned_at DESC,a.threshold DESC
                        """, id));
    }
}
