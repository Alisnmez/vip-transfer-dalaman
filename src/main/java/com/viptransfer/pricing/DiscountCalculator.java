package com.viptransfer.pricing;

import java.math.BigDecimal;
import java.util.Objects;

public final class DiscountCalculator {
    private DiscountCalculator() {}

    public enum Type { PERCENTAGE, FIXED }

    public record Discount(Type type, BigDecimal value) {
        public Discount {
            Objects.requireNonNull(type);
            Objects.requireNonNull(value);
            if (value.signum() < 0 || (type == Type.PERCENTAGE && value.compareTo(BigDecimal.valueOf(100)) > 0)) {
                throw new IllegalArgumentException("Invalid discount value.");
            }
        }
    }

    public record Quote(BigDecimal original, BigDecimal discount, BigDecimal total) {}

    /** Calculates one leg. Fixed discounts are per leg; competing offers must be resolved upstream. */
    public static Quote calculate(BigDecimal base, Discount offer) {
        Objects.requireNonNull(base);
        if (base.signum() < 0 || base.stripTrailingZeros().scale() > 2) {
            throw new IllegalArgumentException("Invalid base fare.");
        }
        if (offer == null || offer.value().signum() == 0) {
            return new Quote(base, BigDecimal.ZERO, base);
        }
        BigDecimal reduction = switch (offer.type()) {
            case PERCENTAGE -> base.multiply(offer.value()).movePointLeft(2);
            case FIXED -> offer.value();
        };
        if (reduction.compareTo(base) >= 0) {
            throw new IllegalArgumentException("Discount must leave a positive fare.");
        }
        BigDecimal total = DiscountPriceRounding.roundUp(base.subtract(reduction)).min(base);
        return new Quote(base, base.subtract(total), total);
    }
}
