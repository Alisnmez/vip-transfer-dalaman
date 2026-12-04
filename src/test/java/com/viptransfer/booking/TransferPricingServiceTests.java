package com.viptransfer.booking;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Instant;
import java.util.Set;
import com.viptransfer.pricing.DiscountPriceRounding;
import com.viptransfer.pricing.DiscountCalculator;
import com.viptransfer.pricing.DiscountOfferSelector;
import com.viptransfer.pricing.OfferEligibility;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;

class TransferPricingServiceTests {

    private TransferPricingService pricingService;

    @BeforeEach
    void setUp() throws Exception {
        pricingService = new TransferPricingService(new ObjectMapper());
    }

    @Test
    void calculatesAirportToMarmarisPriceFromCatalog() {
        BigDecimal price = pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan", "one-way", 2);
        assertEquals(0, new BigDecimal("42.5").compareTo(price));
    }

    @Test
    void cruisePortUsesVerifiedTaxiPricesAndMarmarisZoneMinivanFare() {
        assertEquals(0, new BigDecimal("42.50").compareTo(pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris Cruise Port", "taxi", "one-way", 2)));
        assertEquals(0, new BigDecimal("85").compareTo(pricingService.calculatePrice(
                "Marmaris Cruise Port", "Dalaman Airport", "taxi", "round-trip", 2)));
        assertEquals(0, new BigDecimal("42.50").compareTo(pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris Cruise Port", "vip-minivan", "one-way", 2)));
    }

    @Test
    void separateBozburunAndSogutNamesRetainTheVerifiedCombinedFare() {
        for (String destination : java.util.List.of("Bozburun", "Sogut")) {
            for (String vehicle : java.util.List.of("taxi", "vip-minivan", "premium-vip-minivan", "maybach", "maybach-plus", "minibus", "vip-minibus", "vip-minibus-long", "minibus-long")) {
                for (String trip : java.util.List.of("one-way", "round-trip")) {
                    assertEquals(pricingService.calculatePrice("Dalaman Airport", "Bozburun / Sogut", vehicle, trip, 1),
                            pricingService.calculatePrice(destination, "Dalaman Airport", vehicle, trip, 1));
                }
            }
        }
    }

    @Test
    void everyExpandedResortCanBePricedInBothDirections() {
        var catalogue = pricingService.publishedPrices();
        assertEquals(531, catalogue.size());
        assertEquals(59, catalogue.stream().map(TransferPricingService.PublishedPrice::destination).distinct().count());
        for (var row : catalogue) {
            assertEquals(0, row.oneWay().multiply(BigDecimal.valueOf(2)).compareTo(row.roundTrip()), row.toString());
            for (boolean airportPickup : java.util.List.of(true, false)) {
                String pickup = airportPickup ? "Dalaman Airport" : row.destination();
                String destination = airportPickup ? row.destination() : "Dalaman Airport";
                assertEquals(row.oneWay(), pricingService.calculatePrice(pickup, destination, row.vehicleId(), "one-way", 1));
                assertEquals(row.roundTrip(), pricingService.calculatePrice(pickup, destination, row.vehicleId(), "round-trip", 1));
            }
        }
    }

    @Test
    void calculatesReverseJourneyUsingSameCatalogPrice() {
        BigDecimal price = pricingService.calculatePrice(
                "Marmaris(Any Hotel)", "Dalaman Airport", "vip-minivan", "one-way", 2);
        assertEquals(0, new BigDecimal("42.5").compareTo(price));
    }

    @Test
    void calculatesRoundTripPriceFromCatalog() {
        BigDecimal price = pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan", "round-trip", 2);
        assertEquals(0, new BigDecimal("85.0").compareTo(price));
    }

    @Test
    void rejectsTooManyPassengers() {
        assertThrows(IllegalArgumentException.class, () -> pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan", "one-way", 6));
    }

    @Test
    void rejectsUnsupportedRoute() {
        assertThrows(IllegalArgumentException.class, () -> pricingService.calculatePrice(
                "Marmaris(Any Hotel)", "Fethiye City Center(Any Hotel)", "vip-minivan", "one-way", 2));
    }

    @Test
    void rejectsUnknownVehicle() {
        assertThrows(IllegalArgumentException.class, () -> pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris(Any Hotel)", "unknown", "one-way", 2));
    }
    @Test
    void roundsUpToNextHalfPoundWithoutChangingExactMultiples() {
        String[][] cases = {
            {"0", "0.00"}, {"0.001", "0.50"},
            {"43.17", "43.50"}, {"43.50", "43.50"},
            {"43.5001", "44.00"}, {"43.73", "44.00"},
            {"44.00", "44.00"}, {"44.01", "44.50"}
        };
        for (String[] pair : cases) {
            assertEquals(new BigDecimal(pair[1]),
                    DiscountPriceRounding.roundUp(new BigDecimal(pair[0])));
        }
    }

    @Test
    void rejectsNegativeFare() {
        assertThrows(IllegalArgumentException.class,
                () -> DiscountPriceRounding.roundUp(new BigDecimal("-0.01")));
    }


    private static BigDecimal money(String value) { return new BigDecimal(value); }
    private static DiscountCalculator.Discount percentage(String value) {
        return new DiscountCalculator.Discount(DiscountCalculator.Type.PERCENTAGE, money(value));
    }

    @Test
    void percentageRoundsOnceAndReportsActualSavings() {
        var quote = DiscountCalculator.calculate(money("50.80"), percentage("15"));
        assertEquals(0, money("43.50").compareTo(quote.total()));
        assertEquals(0, money("7.30").compareTo(quote.discount()));
    }

    @Test
    void fixedDiscountRoundsUp() {
        var offer = new DiscountCalculator.Discount(DiscountCalculator.Type.FIXED, money("6.83"));
        assertEquals(0, money("43.50").compareTo(DiscountCalculator.calculate(money("50"), offer).total()));
    }

    @Test
    void neverRaisesOriginalFare() {
        assertEquals(0, money("43.17").compareTo(DiscountCalculator.calculate(money("43.17"), percentage("0.01")).total()));
    }

    @Test
    void noOfferPreservesExistingPrice() {
        assertEquals(money("43.17"), DiscountCalculator.calculate(money("43.17"), null).total());
    }

    @Test
    void rejectsInvalidAndFreeFares() {
        assertThrows(IllegalArgumentException.class, () -> percentage("101"));
        assertThrows(IllegalArgumentException.class, () -> percentage("-1"));
        assertThrows(IllegalArgumentException.class, () -> DiscountCalculator.calculate(money("50"), percentage("100")));
    }


    private static final BigDecimal BASE = new BigDecimal("50.00");
    private static DiscountCalculator.Discount percent(int value) {
        return new DiscountCalculator.Discount(DiscountCalculator.Type.PERCENTAGE, BigDecimal.valueOf(value));
    }
    @Test void campaignWinsWithoutStacking() {
        var result = DiscountOfferSelector.select(BASE, percent(10), percent(5));
        assertEquals(DiscountOfferSelector.Source.CAMPAIGN, result.source());
        assertEquals(0, new BigDecimal("45.00").compareTo(result.quote().total()));
    }
    @Test void couponWinsWithoutStacking() {
        var result = DiscountOfferSelector.select(BASE, percent(5), percent(10));
        assertEquals(DiscountOfferSelector.Source.PARTNER_COUPON, result.source());
        assertEquals(0, new BigDecimal("45.00").compareTo(result.quote().total()));
    }
    @Test void tieFavorsCoupon() {
        assertEquals(DiscountOfferSelector.Source.PARTNER_COUPON,
            DiscountOfferSelector.select(BASE, percent(10), percent(10)).source());
    }
    @Test void absentOrZeroOffersPreserveFare() {
        var result = DiscountOfferSelector.select(BASE, null, percent(0));
        assertEquals(DiscountOfferSelector.Source.NONE, result.source());
        assertEquals(BASE, result.quote().total());
    }
    @Test void invalidOfferUsesExistingValidation() {
        assertThrows(IllegalArgumentException.class,
            () -> DiscountOfferSelector.select(BASE, percent(100), null));
    }


    private final Instant start = Instant.parse("2027-01-01T00:00:00Z");
    private final Instant end = start.plusSeconds(3600);
    private final OfferEligibility rules = new OfferEligibility(true, start, end, 2L, Set.of("marmaris"), Set.of("vip"));

    @Test void dateBoundaries() {
        assertFalse(rules.eligible(start.minusNanos(1), 0, "marmaris", "vip"));
        assertTrue(rules.eligible(start, 0, "marmaris", "vip"));
        assertTrue(rules.eligible(end.minusNanos(1), 0, "marmaris", "vip"));
        assertFalse(rules.eligible(end, 0, "marmaris", "vip"));
    }
    @Test void usageAndScope() {
        assertTrue(rules.eligible(start, 1, "marmaris", "vip"));
        assertFalse(rules.eligible(start, 2, "marmaris", "vip"));
        assertFalse(rules.eligible(start, 0, "fethiye", "vip"));
        assertFalse(rules.eligible(start, 0, "marmaris", "taxi"));
    }
    @Test void unrestrictedAndInactive() {
        assertTrue(new OfferEligibility(true, null, null, null, null, null).eligible(start, 100, "fethiye", "taxi"));
        assertFalse(new OfferEligibility(false, null, null, null, null, null).eligible(start, 0, "fethiye", "taxi"));
    }
    @Test void invalidConfigurationAndContext() {
        assertThrows(IllegalArgumentException.class, () -> new OfferEligibility(true, end, start, null, null, null));
        assertThrows(IllegalArgumentException.class, () -> new OfferEligibility(true, start, end, 0L, null, null));
        assertThrows(IllegalArgumentException.class, () -> rules.eligible(start, -1, "marmaris", "vip"));
    }
}
