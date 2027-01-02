package com.viptransfer.pricing;

import java.math.BigDecimal;

public final class DiscountOfferSelector {
    private DiscountOfferSelector() {}
    public enum Source { NONE, CAMPAIGN, PARTNER_COUPON, COMBINED }
    public record Selection(Source source, DiscountCalculator.Quote quote) {}

    /** Inputs are already eligible: one general campaign, then one explicit partner coupon. */
    public static Selection select(BigDecimal base, DiscountCalculator.Discount campaign, DiscountCalculator.Discount coupon) {
        return select(base, campaign, coupon, BigDecimal.ONE);
    }
    public static Selection select(BigDecimal base, DiscountCalculator.Discount campaign,
                                   DiscountCalculator.Discount coupon, BigDecimal legs) {
        return select(base, campaign, coupon, legs, base.multiply(legs));
    }
    static Selection select(BigDecimal base, DiscountCalculator.Discount campaign,
                            DiscountCalculator.Discount coupon, BigDecimal legs, BigDecimal original) {
        var quote = DiscountCalculator.calculate(base, campaign, coupon, legs, original);
        boolean general = campaign != null && campaign.value().signum() > 0;
        boolean partner = coupon != null && coupon.value().signum() > 0;
        Source source = quote.discount().signum() == 0 ? Source.NONE
                : general && partner ? Source.COMBINED : partner ? Source.PARTNER_COUPON : Source.CAMPAIGN;
        return new Selection(source, quote);
    }
}
