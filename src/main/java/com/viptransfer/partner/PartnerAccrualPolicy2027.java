package com.viptransfer.partner;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.OptionalLong;

/**
 * GBP-only calculation for a 2027 programme preview. No writes or scheduling.
 * The caller resolves the programme, qualifying vehicle, attribution and the
 * booking/leg unit before calculation. The legacy ledger does not call this.
 */
public final class PartnerAccrualPolicy2027 {
    private static final BigDecimal COMMISSION_RATE = new BigDecimal("0.08");
    public static final long PAYOUT_MINIMUM_PENCE = 2_000;

    private PartnerAccrualPolicy2027() {}

    public enum ProgrammeScope { ELIGIBLE, OUTSIDE_PROGRAMME, REVIEW }
    public enum ServiceStatus { NOT_COMPLETED, COMPLETED, CANCELLED, NO_SHOW }
    public enum CustomerCash { UNCOLLECTED, PARTIAL, WITH_DRIVER, PAID, REVIEW }
    public enum PayoutStatus { NO_BALANCE, BELOW_MINIMUM, ELIGIBLE_FOR_MONTHLY_PAYOUT, ALREADY_GROUPED_THIS_MONTH, REVIEW_REQUIRED }

    /** PAID means the authorised Bookings action, not driver collection or a partner payout. */
    public record Transfer(String unitKey, ProgrammeScope scope, ServiceStatus service,
                           CustomerCash customerCash, long bookedFarePence) {
        public Transfer {
            if (unitKey == null || unitKey.isBlank()) throw new IllegalArgumentException("Transfer unit key is required");
            Objects.requireNonNull(scope, "scope");
            Objects.requireNonNull(service, "service");
            Objects.requireNonNull(customerCash, "customerCash");
            if (bookedFarePence <= 0) throw new IllegalArgumentException("Positive booked fare is required");
        }
    }

    public record AccrualPreview(int confirmedUnits, int waitingForCustomerCashUnits, int reviewUnits,
                                 long nominalCommissionPence, long nominalBonusPence) {
        public AccrualPreview {
            if (confirmedUnits < 0 || waitingForCustomerCashUnits < 0 || reviewUnits < 0) {
                throw new IllegalArgumentException("Negative accrual counts");
            }
            nonNegative(nominalCommissionPence);
            if (nominalBonusPence != PartnerAccrualPolicy2027.nominalBonusPence(confirmedUnits)) {
                throw new IllegalArgumentException("Bonus must match the confirmed programme counter");
            }
        }
        public long nominalTotalPence() { return Math.addExact(nominalCommissionPence, nominalBonusPence); }
    }

    public record MonthlyBalance(PayoutStatus status, OptionalLong capPence, OptionalLong availablePence,
                                 long remainingToMinimumPence, long monthlyGroupCandidatePence) {}

    /** Caller passes the rounding rule explicitly; do not make a TEST convention a live default. */
    public static AccrualPreview preview(List<Transfer> transfers, RoundingMode commissionRounding) {
        Objects.requireNonNull(commissionRounding, "commissionRounding");
        var units = new LinkedHashMap<String, Transfer>();
        for (Transfer candidate : transfers) {
            Transfer previous = units.putIfAbsent(candidate.unitKey(), candidate);
            if (previous != null && !previous.equals(candidate)) {
                throw new IllegalArgumentException("Conflicting snapshots for one transfer unit");
            }
        }

        int confirmed = 0;
        int waiting = 0;
        int review = 0;
        long commission = 0;
        for (Transfer unit : units.values()) {
            if (unit.scope() == ProgrammeScope.OUTSIDE_PROGRAMME) continue;
            if (unit.scope() == ProgrammeScope.REVIEW || unit.customerCash() == CustomerCash.REVIEW
                    || (unit.customerCash() == CustomerCash.PAID && unit.service() != ServiceStatus.COMPLETED)) {
                review++;
                continue;
            }
            if (unit.service() != ServiceStatus.COMPLETED) continue;
            if (unit.customerCash() != CustomerCash.PAID) {
                waiting++;
                continue;
            }
            confirmed++;
            long unitCommission = BigDecimal.valueOf(unit.bookedFarePence()).multiply(COMMISSION_RATE)
                    .setScale(0, commissionRounding).longValueExact();
            commission = Math.addExact(commission, unitCommission);
        }
        return new AccrualPreview(confirmed, waiting, review, commission, nominalBonusPence(confirmed));
    }

    /** Cumulative bonus for the programme counter, not a payment to repeat at each month end. */
    public static long nominalBonusPence(int confirmedUnits) {
        if (confirmedUnits < 0) throw new IllegalArgumentException("Negative confirmed units");
        if (confirmedUnits < 25) return 0;
        if (confirmedUnits < 50) return 1_500;
        if (confirmedUnits < 100) return 3_500;
        return 8_000L + 5_000L * ((confirmedUnits - 100) / 50);
    }

    /**
     * All figures are for one partner and the same approved programme window.
     * The caller supplies verified pre-partner-payment contribution and immutable
     * prior payouts/reservations, excluding report duplicates and failed groups.
     * The caller resolves the period and whether its one group already exists.
     * The candidate is not a payment or a due date. No assumed day/calendar here.
     */
    public static MonthlyBalance monthlyPreview(AccrualPreview earned, OptionalLong verifiedContributionPence,
                                                long paidPence, long reservedPence, boolean monthlyGroupAlreadyOpened) {
        long committed = Math.addExact(nonNegative(paidPence), nonNegative(reservedPence));
        if (verifiedContributionPence.isEmpty() || earned.reviewUnits() > 0) {
            return new MonthlyBalance(PayoutStatus.REVIEW_REQUIRED, OptionalLong.empty(), OptionalLong.empty(), 0, 0);
        }
        long cap = Math.max(0, verifiedContributionPence.getAsLong()) / 2;
        long maximumEarned = Math.min(cap, earned.nominalTotalPence());
        if (committed > maximumEarned) {
            return new MonthlyBalance(PayoutStatus.REVIEW_REQUIRED, OptionalLong.of(cap), OptionalLong.empty(), 0, 0);
        }
        long available = maximumEarned - committed;
        var candidate = payoutCandidate(available, monthlyGroupAlreadyOpened);
        return new MonthlyBalance(candidate.status(), OptionalLong.of(cap), OptionalLong.of(available),
                candidate.remainingToMinimumPence(), candidate.amountPence());
    }

    record PayoutCandidate(PayoutStatus status, long remainingToMinimumPence, long amountPence) {}

    /** Eligibility only, with the current period's already-grouped flag supplied by the caller. */
    static PayoutCandidate payoutCandidate(long available, boolean alreadyGrouped) {
        nonNegative(available);
        if (available == 0) return new PayoutCandidate(PayoutStatus.NO_BALANCE, 0, 0);
        if (available < PAYOUT_MINIMUM_PENCE) {
            return new PayoutCandidate(PayoutStatus.BELOW_MINIMUM, PAYOUT_MINIMUM_PENCE - available, 0);
        }
        if (alreadyGrouped) return new PayoutCandidate(PayoutStatus.ALREADY_GROUPED_THIS_MONTH, 0, 0);
        return new PayoutCandidate(PayoutStatus.ELIGIBLE_FOR_MONTHLY_PAYOUT, 0, available);
    }

    private static long nonNegative(long pence) {
        if (pence < 0) throw new IllegalArgumentException("Negative payment or reservation");
        return pence;
    }
}
