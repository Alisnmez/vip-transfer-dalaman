package com.viptransfer.pricing;

import com.viptransfer.booking.BookingRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/partners")
public class PartnerCommissionController {
    private final JdbcTemplate jdbc;
    private final BookingRepository bookings;
    public PartnerCommissionController(JdbcTemplate jdbc, BookingRepository bookings) {
        this.jdbc = jdbc;
        this.bookings = bookings;
    }

    @GetMapping("/{partnerId}/commissions")
    public List<Map<String,Object>> list(@PathVariable Long partnerId) {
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

    @GetMapping("/commissions/summary")
    public Map<String,Object> summary() {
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

    @GetMapping("/{partnerId}/commissions/payments")
    public List<Map<String,Object>> payments(@PathVariable Long partnerId) {
        return jdbc.queryForList("""
            SELECT p.id,p.booking_id,b.reference,p.leg,p.amount,p.paid_at
            FROM partner_commission_payments p JOIN booking b ON b.id=p.booking_id
            WHERE b.pricing_partner_id=? ORDER BY p.paid_at DESC,p.id DESC
            """,partnerId);
    }

    public record LegChange(String leg) {}
    public record Payment(String leg, BigDecimal amount, String requestKey) {}

    @PostMapping("/{partnerId}/commissions/{bookingId}/earn")
    @Transactional
    public void earn(@PathVariable Long partnerId,@PathVariable Long bookingId,@RequestBody LegChange change) {
        var b = locked(partnerId,bookingId);
        validateLeg(change.leg(), b.getTripType());
        var date = "return".equals(change.leg()) ? b.getReturnDateTime() : b.getTransferDateTime();
        if (date == null || date.isAfter(LocalDateTime.now(ZoneId.of("Europe/Istanbul"))) || !"COMPLETED".equals(b.getStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Transfer is not eligible for settlement.");
        jdbc.update("INSERT INTO partner_commission_legs(booking_id,leg,amount) VALUES (?,?,?) ON CONFLICT (booking_id,leg) DO NOTHING",
            bookingId,change.leg(),b.getCommissionPerLeg());
    }

    @PostMapping("/{partnerId}/commissions/{bookingId}/reverse")
    @Transactional
    public void reverse(@PathVariable Long partnerId,@PathVariable Long bookingId,@RequestBody LegChange change) {
        var b = locked(partnerId,bookingId);
        validateLeg(change.leg(),b.getTripType());
        jdbc.update("UPDATE partner_commission_legs SET reversed_at=now() WHERE booking_id=? AND leg=? AND reversed_at IS NULL",bookingId,change.leg());
    }

    @PostMapping("/{partnerId}/commissions/{bookingId}/pay")
    @Transactional
    public void pay(@PathVariable Long partnerId,@PathVariable Long bookingId,@RequestBody Payment payment) {
        var b = locked(partnerId,bookingId);
        validateLeg(payment.leg(),b.getTripType());
        if (!"COMPLETED".equals(b.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Booking is not completed.");
        if(payment.amount()==null || payment.amount().signum()<=0 || payment.amount().scale()>2 || payment.requestKey()==null || !payment.requestKey().matches("[A-Za-z0-9_-]{1,64}"))
            throw new IllegalArgumentException("Invalid payment.");
        var previous=jdbc.queryForList("SELECT booking_id,leg,amount FROM partner_commission_payments WHERE request_key=?",payment.requestKey());
        if(!previous.isEmpty()){
            var p=previous.getFirst();
            if(bookingId.equals(p.get("booking_id")) && payment.leg().equals(p.get("leg")) && payment.amount().compareTo((BigDecimal)p.get("amount"))==0) return;
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Payment key already used.");
        }
        var rows=jdbc.queryForList("""
            SELECT l.amount-COALESCE((SELECT SUM(p.amount) FROM partner_commission_payments p WHERE p.booking_id=l.booking_id AND p.leg=l.leg),0) AS balance
            FROM partner_commission_legs l WHERE l.booking_id=? AND l.leg=? AND l.reversed_at IS NULL
            """,bookingId,payment.leg());
        if(rows.isEmpty() || payment.amount().compareTo((BigDecimal)rows.getFirst().get("balance"))>0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Payment exceeds outstanding commission.");
        jdbc.update("INSERT INTO partner_commission_payments(booking_id,leg,amount,request_key) VALUES (?,?,?,?)",bookingId,payment.leg(),payment.amount(),payment.requestKey());
    }

    private com.viptransfer.booking.Booking locked(Long partnerId,Long bookingId) {
        var b=bookings.findByIdForUpdate(bookingId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        if(!partnerId.equals(b.getPricingPartnerId()) || b.getCommissionPerLeg()==null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return b;
    }
    private void validateLeg(String leg,String trip) {
        if(!"outbound".equals(leg) && !("return".equals(leg) && "round-trip".equals(trip)))
            throw new IllegalArgumentException("Invalid transfer leg.");
    }
}
