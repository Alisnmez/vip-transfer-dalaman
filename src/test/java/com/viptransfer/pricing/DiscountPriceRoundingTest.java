package com.viptransfer.pricing;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DiscountPriceRoundingTest {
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
}
