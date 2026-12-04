package com.viptransfer.pricing;

import com.viptransfer.booking.TransferPricingService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;

@Service
public class OfferQuoteService {
    private final TransferPricingService prices;
    private final PricingOfferRepository offers;
    private final PartnerRepository partners;
    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    public OfferQuoteService(TransferPricingService prices, PricingOfferRepository offers, PartnerRepository partners) {
        this.prices = prices;
        this.offers = offers;
        this.partners = partners;
    }

    public record Quote(BigDecimal original, BigDecimal discount, BigDecimal total, Long offerId, Long partnerId, BigDecimal commissionPerLeg) {}

    @Transactional(readOnly = true)
    public Quote quote(String pickup, String destination, String vehicle, String trip, int passengers,
                       Instant bookedAt, Instant travelAt, String coupon) {
        BigDecimal original = prices.calculatePrice(pickup, destination, vehicle, trip, passengers);
        BigDecimal base = prices.calculatePrice(pickup, destination, vehicle, "one-way", passengers);
        String route = "Dalaman Airport".equals(pickup) ? destination : pickup;
        BigDecimal multiplier = "round-trip".equals(trip) ? BigDecimal.valueOf(2) : BigDecimal.ONE;
        Quote best = new Quote(original, BigDecimal.ZERO, original, null, null, null);
        for (PricingOffer offer : offers.findByPartnerIdIsNullAndActiveTrue()) {
            if (!eligible(offer, bookedAt, travelAt, route, vehicle)) continue;
            Quote candidate = candidate(offer, original, base, multiplier);
            if (candidate != null && (candidate.total().compareTo(best.total()) < 0 ||
                (candidate.total().compareTo(best.total()) == 0 && best.offerId() != null && offer.id < best.offerId()))) best = candidate;
        }
        if (coupon != null && !coupon.isBlank()) {
            PricingOffer offer = offers.findByCode(coupon.strip().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new IllegalArgumentException("Invalid coupon code."));
            if (offer.partnerId == null || !partners.findById(offer.partnerId).map(p -> p.active && !p.archived).orElse(false)
                || !eligible(offer, bookedAt, travelAt, route, vehicle)) throw new IllegalArgumentException("Coupon is unavailable for this transfer.");
            Quote candidate = candidate(offer, original, base, multiplier);
            if (candidate == null) throw new IllegalArgumentException("Coupon is unavailable for this fare.");
            if (candidate.total().compareTo(best.total()) <= 0) best = candidate;
        }
        return best;
    }

    /**
     * Reserve the selected offer within the caller's booking transaction.
     * A changed or exhausted offer requires a fresh quote rather than silently
     * charging a different fare.
     */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Quote reserve(String pickup, String destination, String vehicle, String trip, int passengers,
                         Instant bookedAt, Instant travelAt, String coupon) {
        Quote selected = quote(pickup, destination, vehicle, trip, passengers, bookedAt, travelAt, coupon);
        if (selected.offerId() == null) return selected;
        PricingOffer locked = offers.findForUpdate(selected.offerId())
            .orElseThrow(() -> new IllegalArgumentException("Offer is no longer available."));
        // Refresh the managed entity after acquiring the database lock.
        entityManager.refresh(locked, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        Quote current = quote(pickup, destination, vehicle, trip, passengers, bookedAt, travelAt, coupon);
        if (!selected.equals(current)) {
            throw new IllegalArgumentException("Offer has changed. Please request a new quote.");
        }
        locked.usedCount = Math.addExact(locked.usedCount, 1L);
        offers.saveAndFlush(locked);
        return current;
    }

    private boolean eligible(PricingOffer offer, Instant bookedAt, Instant travelAt, String route, String vehicle) {
        Instant at = "TRAVEL".equals(offer.dateBasis) ? travelAt : bookedAt;
        return at != null && offer.eligibility().eligible(at, offer.usedCount, route, vehicle);
    }

    private Quote candidate(PricingOffer offer, BigDecimal original, BigDecimal base, BigDecimal multiplier) {
        BigDecimal total;
        try {
            total = DiscountCalculator.calculate(base, new DiscountCalculator.Discount(offer.discountType, offer.discountValue)).total().multiply(multiplier);
        } catch (IllegalArgumentException invalidForFare) {
            return null;
        }
        if (total.compareTo(original) >= 0) return null;
        BigDecimal commission = null;
        if (offer.partnerId != null) {
            BigDecimal legFare = total.divide(multiplier);
            commission = (offer.commissionType == DiscountCalculator.Type.PERCENTAGE
                ? legFare.multiply(offer.commissionValue).movePointLeft(2)
                : offer.commissionValue).setScale(2, java.math.RoundingMode.HALF_UP);
        }
        return new Quote(original, original.subtract(total), total, offer.id, offer.partnerId, commission);
    }
}
