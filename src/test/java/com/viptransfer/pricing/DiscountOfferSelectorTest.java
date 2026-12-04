package com.viptransfer.pricing;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class DiscountOfferSelectorTest {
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
}
