package com.viptransfer.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/** Customer fare rounding, applied once after discount calculation. */
public final class DiscountPriceRounding {
    private static final BigDecimal STEP = new BigDecimal("0.50");

    private DiscountPriceRounding() {}

    public static BigDecimal roundUp(BigDecimal amount) {
        Objects.requireNonNull(amount, "amount");
        if (amount.signum() < 0) {
            throw new IllegalArgumentException("Fare cannot be negative.");
        }
        return amount.divide(STEP, 0, RoundingMode.CEILING).multiply(STEP);
    }
}
