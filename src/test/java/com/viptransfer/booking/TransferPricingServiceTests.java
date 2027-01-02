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
        assertEquals(0, new BigDecimal("44.5").compareTo(price));
    }

    @Test
    void cruisePortUsesVerifiedTaxiPricesAndMarmarisZoneMinivanFare() {
        assertEquals(0, new BigDecimal("44.50").compareTo(pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris Cruise Port", "taxi", "one-way", 2)));
        assertEquals(0, new BigDecimal("89").compareTo(pricingService.calculatePrice(
                "Marmaris Cruise Port", "Dalaman Airport", "taxi", "round-trip", 2)));
        assertEquals(0, new BigDecimal("44.50").compareTo(pricingService.calculatePrice(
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
    void everyExpandedResortCanBePricedInBothDirections() throws Exception {
        var catalogue = pricingService.publishedPrices();
        assertEquals(531, catalogue.size());
        assertEquals(59, catalogue.stream().map(TransferPricingService.PublishedPrice::destination).distinct().count());
        String migration;
        try (var input = new org.springframework.core.io.ClassPathResource("db/migration/V19__owner_approved_normal_tariffs.sql").getInputStream()) {
            migration = new String(input.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        }
        var approved = new java.util.HashMap<String, BigDecimal>();
        var matcher = java.util.regex.Pattern.compile("\\('((?:''|[^'])*)','((?:''|[^'])*)',(\\d+\\.\\d{2}),(\\d+\\.\\d{2}),-?\\d+\\)").matcher(migration);
        while (matcher.find()) approved.put(matcher.group(1).replace("''", "'") + "\u0000" + matcher.group(2).replace("''", "'"), new BigDecimal(matcher.group(3)));
        assertEquals(531, approved.size());
        var campaign = new com.viptransfer.pricing.PricingOffer(); campaign.id = 1L; campaign.active = true;
        campaign.discountType = DiscountCalculator.Type.PERCENTAGE; campaign.discountValue = money("5");
        campaign.startsAt = Instant.parse("2026-12-01T00:00:00Z"); campaign.endsAt = Instant.parse("2027-01-01T00:00:00Z");
        var quotes = new com.viptransfer.pricing.OfferQuoteService(pricingService,
            org.mockito.Mockito.mock(com.viptransfer.pricing.PricingOfferRepository.class), org.mockito.Mockito.mock(com.viptransfer.pricing.PartnerRepository.class));
        int changedReturns = 0;
        for (var row : catalogue) {
            assertEquals(0, row.oneWay().multiply(BigDecimal.valueOf(2)).compareTo(row.roundTrip()), row.toString());
            var oldSale = approved.get(row.destination() + "\u0000" + row.vehicleId());
            var normal = oldSale.divide(money("0.95"), 12, java.math.RoundingMode.FLOOR).multiply(money("2"))
                .setScale(0, java.math.RoundingMode.FLOOR).divide(money("2"));
            assertEquals(0, normal.compareTo(row.oneWay()));
            var one = quotes.quote(row, "one-way", Instant.parse("2026-12-06T00:00:00Z"), java.util.List.of(campaign));
            assertEquals(0, oldSale.compareTo(one.total()));
            assertEquals(0, row.oneWay().subtract(oldSale).compareTo(one.discount()));
            var round = quotes.quote(row, "round-trip", Instant.parse("2026-12-06T00:00:00Z"), java.util.List.of(campaign));
            var oldReturn = TransferPricingService.roundTripPrice(oldSale);
            if (round.total().compareTo(oldReturn) != 0) {
                changedReturns++; assertEquals(0, oldReturn.subtract(money("0.50")).compareTo(round.total()));
            }
            var expired = quotes.quote(row, "one-way", campaign.endsAt, java.util.List.of(campaign));
            assertEquals(0, row.oneWay().compareTo(expired.total())); assertEquals(0, expired.discount().signum());
            for (boolean airportPickup : java.util.List.of(true, false)) {
                String pickup = airportPickup ? "Dalaman Airport" : row.destination();
                String destination = airportPickup ? row.destination() : "Dalaman Airport";
                assertEquals(row.oneWay(), pricingService.calculatePrice(pickup, destination, row.vehicleId(), "one-way", 1));
                assertEquals(row.roundTrip(), pricingService.calculatePrice(pickup, destination, row.vehicleId(), "round-trip", 1));
            }
        }
        assertEquals(176, changedReturns);
    }

    @Test
    void calculatesReverseJourneyUsingSameCatalogPrice() {
        BigDecimal price = pricingService.calculatePrice(
                "Marmaris(Any Hotel)", "Dalaman Airport", "vip-minivan", "one-way", 2);
        assertEquals(0, new BigDecimal("44.5").compareTo(price));
    }

    @Test
    void calculatesRoundTripPriceFromCatalog() {
        BigDecimal price = pricingService.calculatePrice(
                "Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan", "round-trip", 2);
        assertEquals(0, new BigDecimal("89.0").compareTo(price));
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
            {"42.13", "42.50"}, {"42.71", "43.00"}, {"42.50", "42.50"}, {"43.00", "43.00"},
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
    void torbaKeepsAnUnroundedOfferBaseAndAPublishedSingle() {
        var row = pricingService.resolvePrice("Milas-Bodrum Airport", "Torba", "vip-minivan", "one-way", 1);
        assertEquals(0, money("24.06").compareTo(row.discountBase()));
        assertEquals(0, money("24.50").compareTo(row.oneWay()));
        assertEquals(0, money("49.00").compareTo(row.roundTrip()));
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
        var returnQuote = DiscountCalculator.calculate(money("42.50"), percentage("10"), null, money("2"));
        assertEquals(0, money("76.50").compareTo(returnQuote.total()));
        var combined = DiscountCalculator.calculate(money("50"), percentage("5"), percentage("10"), money("1"));
        assertEquals(0, money("43.00").compareTo(combined.total()));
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
    @Test void campaignAndCouponStackSequentiallyWithoutAddingPercentages() {
        var result = DiscountOfferSelector.select(BASE, percent(10), percent(5));
        assertEquals(DiscountOfferSelector.Source.COMBINED, result.source());
        assertEquals(0, new BigDecimal("43.00").compareTo(result.quote().total()));
    }
    @Test void couponUsesTheRemainingCampaignPrice() {
        var result = DiscountOfferSelector.select(BASE, percent(5), percent(10));
        assertEquals(DiscountOfferSelector.Source.COMBINED, result.source());
        assertEquals(0, new BigDecimal("43.00").compareTo(result.quote().total()));
    }
    @Test void twoSequentialTenPercentDiscountsAreNotTwentyPercent() {
        var selection = DiscountOfferSelector.select(BASE, percent(10), percent(10));
        assertEquals(DiscountOfferSelector.Source.COMBINED,selection.source());
        assertEquals(0,money("40.50").compareTo(selection.quote().total()));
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
