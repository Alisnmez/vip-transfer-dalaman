package com.viptransfer.pricing;

import java.math.BigDecimal;
import java.util.Objects;

public final class DiscountCalculator {
    private DiscountCalculator() {}
    public enum Type { PERCENTAGE, FIXED }
    public record Discount(Type type, BigDecimal value) {
        public Discount {
            Objects.requireNonNull(type); Objects.requireNonNull(value);
            if (value.signum() < 0 || (type == Type.PERCENTAGE && value.compareTo(BigDecimal.valueOf(100)) > 0))
                throw new IllegalArgumentException("Invalid discount value.");
        }
    }
    public record Quote(BigDecimal original, BigDecimal discount, BigDecimal total) {}

    public static Quote calculate(BigDecimal base, Discount offer) {
        return calculate(base, offer, null, BigDecimal.ONE);
    }

    /** Existing calculator extended: fixed discounts remain per transfer; round the final reservation once. */
    public static Quote calculate(BigDecimal base, Discount campaign, Discount coupon, BigDecimal legs) {
        return calculate(base, campaign, coupon, legs, base.multiply(legs));
    }

    // Only the published total caps a discount. Never feed an already rounded import into the calculation.
    static Quote calculate(BigDecimal base, Discount campaign, Discount coupon, BigDecimal legs, BigDecimal original) {
        Objects.requireNonNull(base); Objects.requireNonNull(legs);
        if (base.signum() < 0 || base.stripTrailingZeros().scale() > 2
                || !(legs.compareTo(BigDecimal.ONE) == 0 || legs.compareTo(BigDecimal.valueOf(2)) == 0))
            throw new IllegalArgumentException("Invalid base fare.");
        BigDecimal remaining = base;
        boolean discounted = false;
        for (Discount offer : new Discount[]{campaign, coupon}) {
            if (offer == null || offer.value().signum() == 0) continue;
            BigDecimal reduction = switch (offer.type()) {
                case PERCENTAGE -> remaining.multiply(offer.value()).movePointLeft(2);
                case FIXED -> offer.value();
            };
            if (reduction.compareTo(remaining) >= 0) throw new IllegalArgumentException("Discount must leave a positive fare.");
            remaining = remaining.subtract(reduction); discounted = true;
        }
        BigDecimal total = discounted ? DiscountPriceRounding.roundUp(remaining.multiply(legs)).min(original) : original;
        return new Quote(original, original.subtract(total), total);
    }
}
