package com.viptransfer.pricing;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class DiscountCalculatorTest {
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
}
