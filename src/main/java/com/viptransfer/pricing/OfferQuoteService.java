package com.viptransfer.pricing;

import com.viptransfer.booking.TransferPricingService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@Service
public class OfferQuoteService {
    private final TransferPricingService prices;
    private final PricingOfferRepository offers;
    private final PartnerRepository partners;
    @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager entityManager;

    public OfferQuoteService(TransferPricingService prices, PricingOfferRepository offers, PartnerRepository partners) {
        this.prices = prices; this.offers = offers; this.partners = partners;
    }
    public record Quote(BigDecimal original, BigDecimal discount, BigDecimal total, Long offerId,
                        Long partnerId, BigDecimal commissionPerLeg, Long campaignId) {}

    @Transactional(readOnly = true)
    public Quote quote(String pickup, String destination, String vehicle, String trip, int passengers,
                       Instant bookedAt, Instant travelAt, String coupon) {
        BigDecimal base = prices.calculatePrice(pickup, destination, vehicle, "one-way", passengers);
        // Keep the existing trip validation and source-of-truth fare path.
        prices.calculatePrice(pickup, destination, vehicle, trip, passengers);
        String route = com.viptransfer.booking.RegionalFares.campaignRoute(pickup, destination);
        return quote(base, route, vehicle, trip, bookedAt, travelAt, coupon, offers.findByPartnerIdIsNullAndActiveTrue());
    }

    /** Public catalogue reuses the same quote calculation with one prefetched campaign list: no per-row DB reads. */
    public Quote quote(TransferPricingService.PublishedPrice row, String trip, Instant bookedAt, List<PricingOffer> campaigns) {
        return quote(row.oneWay(), row.destination(), row.vehicleId(), trip, bookedAt, null, null, campaigns);
    }

    private Quote quote(BigDecimal base, String route, String vehicle, String trip, Instant bookedAt,
                        Instant travelAt, String coupon, List<PricingOffer> campaigns) {
        BigDecimal legs = "round-trip".equals(trip) ? BigDecimal.valueOf(2) : BigDecimal.ONE;
        BigDecimal original = base.multiply(legs);
        Quote best = new Quote(original, BigDecimal.ZERO, original, null, null, null, null);
        PricingOffer selectedCampaign = null;
        // Legacy overlaps still select exactly one campaign, never stack two general discounts.
        for (PricingOffer offer : campaigns) {
            if (!eligible(offer, bookedAt, travelAt, route, vehicle)) continue;
            DiscountCalculator.Quote calculated;
            try { calculated = DiscountOfferSelector.select(base, discount(offer), null, legs).quote(); }
            catch (IllegalArgumentException invalidForFare) { continue; }
            if (!offer.priceIncludesDiscount && calculated.discount().signum() == 0) continue;
            if (calculated.total().compareTo(best.total()) < 0 || (calculated.total().compareTo(best.total()) == 0
                    && (best.offerId() == null || offer.id < best.offerId()))) {
                best = new Quote(original, calculated.discount(), calculated.total(), offer.id, null, null, offer.id);
                selectedCampaign = offer;
            }
        }
        if (coupon != null && !coupon.isBlank()) {
            PricingOffer offer = offers.findByCode(coupon.strip().toUpperCase(Locale.ROOT))
                    .orElseThrow(() -> new IllegalArgumentException("Invalid coupon code."));
            if (offer.partnerId == null || offer.priceIncludesDiscount
                    || !partners.findById(offer.partnerId).map(p -> p.active && !p.archived).orElse(false)
                    || !eligible(offer, bookedAt, travelAt, route, vehicle))
                throw new IllegalArgumentException("Coupon is unavailable for this transfer.");
            var calculated = DiscountOfferSelector.select(base, discount(selectedCampaign), discount(offer), legs).quote();
            if (calculated.discount().signum() == 0) throw new IllegalArgumentException("Coupon is unavailable for this fare.");
            best = new Quote(original, calculated.discount(), calculated.total(), offer.id, offer.partnerId,
                    com.viptransfer.partner.PartnerProgramService.commission(calculated.total()),
                    selectedCampaign == null ? null : selectedCampaign.id);
        }
        return best;
    }

    /** Reserve both applied offer usages in canonical lock order within the booking transaction. */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Quote reserve(String pickup, String destination, String vehicle, String trip, int passengers,
                         Instant bookedAt, Instant travelAt, String coupon) {
        Quote selected = quote(pickup, destination, vehicle, trip, passengers, bookedAt, travelAt, coupon);
        var ids = new TreeSet<Long>();
        if (selected.offerId() != null) ids.add(selected.offerId());
        if (selected.campaignId() != null) ids.add(selected.campaignId());
        if (ids.isEmpty()) return selected;
        var locked = new ArrayList<PricingOffer>();
        for (Long id : ids) {
            PricingOffer offer = offers.findForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Offer is no longer available."));
            entityManager.refresh(offer, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
            locked.add(offer);
        }
        Quote current = quote(pickup, destination, vehicle, trip, passengers, bookedAt, travelAt, coupon);
        if (!selected.equals(current)) throw new IllegalArgumentException("Offer has changed. Please request a new quote.");
        for (PricingOffer offer : locked) { offer.usedCount = Math.addExact(offer.usedCount, 1L); offers.saveAndFlush(offer); }
        return current;
    }
    private static DiscountCalculator.Discount discount(PricingOffer offer) {
        // Current tariff metadata is never a second discount, and has no fabricated normal-price savings.
        return offer == null || offer.priceIncludesDiscount ? null : new DiscountCalculator.Discount(offer.discountType, offer.discountValue);
    }
    private boolean eligible(PricingOffer offer, Instant bookedAt, Instant travelAt, String route, String vehicle) {
        Instant at = "TRAVEL".equals(offer.dateBasis) ? travelAt : bookedAt;
        return at != null && offer.eligibility().eligible(at, offer.usedCount, route, vehicle);
    }
}
