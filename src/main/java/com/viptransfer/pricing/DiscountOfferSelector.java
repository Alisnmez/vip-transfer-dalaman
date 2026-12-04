package com.viptransfer.pricing;

import java.math.BigDecimal;

public final class DiscountOfferSelector {
    private DiscountOfferSelector() {}

    public enum Source { NONE, CAMPAIGN, PARTNER_COUPON }
    public record Selection(Source source, DiscountCalculator.Quote quote) {}

    /** Inputs must already be eligible. Never stacks offers; ties favor the explicit coupon. */
    public static Selection select(BigDecimal base, DiscountCalculator.Discount campaign,
                                   DiscountCalculator.Discount coupon) {
        var original = DiscountCalculator.calculate(base, null);
        var campaignQuote = DiscountCalculator.calculate(base, campaign);
        var couponQuote = DiscountCalculator.calculate(base, coupon);
        if (couponQuote.discount().signum() > 0 && couponQuote.total().compareTo(campaignQuote.total()) <= 0) {
            return new Selection(Source.PARTNER_COUPON, couponQuote);
        }
        if (campaignQuote.discount().signum() > 0) {
            return new Selection(Source.CAMPAIGN, campaignQuote);
        }
        return new Selection(Source.NONE, original);
    }
}
