package com.viptransfer.partner;

import java.math.RoundingMode;
import java.util.List;
import java.util.OptionalLong;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

import static com.viptransfer.partner.PartnerAccrualPolicy2027.*;
import static org.junit.jupiter.api.Assertions.*;

class PartnerAccrualPolicy2027Test {
    private Transfer transfer(String key, CustomerCash customerCash, long farePence) {
        return new Transfer(key, ProgrammeScope.ELIGIBLE, ServiceStatus.COMPLETED, customerCash, farePence);
    }

    private AccrualPreview paidTransfers(int count, long farePence) {
        return preview(IntStream.range(0, count).mapToObj(i -> transfer("transfer-" + i, CustomerCash.PAID, farePence)).toList(), RoundingMode.HALF_UP);
    }

    private MonthlyBalance balance(AccrualPreview earned, long contribution, long paid, long reserved) {
        return monthlyPreview(earned, OptionalLong.of(contribution), paid, reserved, false);
    }

    @Test void onlyDalamanWayPaidCashEarnsInThreeCompletedTransfers() {
        var earned = preview(List.of(transfer("A", CustomerCash.PAID, 5_000),
                transfer("B", CustomerCash.UNCOLLECTED, 5_000), transfer("C", CustomerCash.WITH_DRIVER, 5_000)), RoundingMode.HALF_UP);
        assertEquals(1, earned.confirmedUnits());
        assertEquals(2, earned.waitingForCustomerCashUnits());
        assertEquals(400, earned.nominalCommissionPence());
        assertEquals(0, earned.nominalBonusPence());
        var settlement = balance(earned, 1_000, 0, 0);
        assertEquals(PayoutStatus.BELOW_MINIMUM, settlement.status());
        assertEquals(400, settlement.availablePence().orElseThrow());
        assertEquals(1_600, settlement.remainingToMinimumPence());
        assertEquals(0, settlement.monthlyGroupCandidatePence());
    }

    @Test void partialCashAndCompletedAloneAreNotPaid() {
        var earned = preview(List.of(transfer("A", CustomerCash.PARTIAL, 5_000),
                transfer("B", CustomerCash.UNCOLLECTED, 5_000)), RoundingMode.HALF_UP);
        assertEquals(0, earned.confirmedUnits());
        assertEquals(2, earned.waitingForCustomerCashUnits());
        assertEquals(0, earned.nominalCommissionPence());
        assertEquals(PayoutStatus.NO_BALANCE, balance(earned, 0, 0, 0).status());
    }

    @Test void cancellationsPrematurePaidAndUnresolvedAttributionDoNotEarn() {
        var earned = preview(List.of(
                new Transfer("early", ProgrammeScope.ELIGIBLE, ServiceStatus.NOT_COMPLETED, CustomerCash.PAID, 5_000),
                new Transfer("cancelled", ProgrammeScope.ELIGIBLE, ServiceStatus.CANCELLED, CustomerCash.PAID, 5_000),
                new Transfer("no-show", ProgrammeScope.ELIGIBLE, ServiceStatus.NO_SHOW, CustomerCash.PAID, 5_000),
                new Transfer("conflict", ProgrammeScope.REVIEW, ServiceStatus.COMPLETED, CustomerCash.PAID, 5_000),
                new Transfer("another-programme", ProgrammeScope.OUTSIDE_PROGRAMME, ServiceStatus.COMPLETED, CustomerCash.PAID, 5_000)), RoundingMode.HALF_UP);
        assertEquals(0, earned.confirmedUnits());
        assertEquals(4, earned.reviewUnits());
        assertEquals(0, earned.nominalTotalPence());
        assertEquals(PayoutStatus.REVIEW_REQUIRED, balance(earned, 1_000, 0, 0).status());
    }

    @Test void sameSnapshotIsNotCountedTwiceButConflictCannotBeSilentlyMerged() {
        Transfer repeated = transfer("same", CustomerCash.PAID, 5_000);
        assertEquals(400, preview(List.of(repeated, repeated), RoundingMode.HALF_UP).nominalTotalPence());
        assertThrows(IllegalArgumentException.class,
                () -> preview(List.of(repeated, transfer("same", CustomerCash.PAID, 8_000)), RoundingMode.HALF_UP));
    }

    @Test void fourTransfersCarryBalanceAndFifthReachesMonthlyMinimum() {
        var firstMonth = balance(paidTransfers(4, 5_000), 4_000, 0, 0);
        assertEquals(1_600, firstMonth.availablePence().orElseThrow());
        assertEquals(0, firstMonth.monthlyGroupCandidatePence());
        var nextMonth = balance(paidTransfers(5, 5_000), 5_000, 0, 0);
        assertEquals(PayoutStatus.ELIGIBLE_FOR_MONTHLY_PAYOUT, nextMonth.status());
        assertEquals(2_000, nextMonth.monthlyGroupCandidatePence());
    }

    @Test void firstReservationAloneCanReachMinimumAndFullEligibleBalanceIsProposed() {
        assertEquals(2_000, balance(paidTransfers(1, 25_000), 5_000, 0, 0).monthlyGroupCandidatePence());
        assertEquals(2_350, balance(paidTransfers(1, 29_375), 6_000, 0, 0).monthlyGroupCandidatePence());
    }

    @Test void thresholdUsesCappedBalanceAndNotNominalCommission() {
        var below = balance(paidTransfers(1, 25_000), 3_999, 0, 0);
        assertEquals(1_999, below.capPence().orElseThrow());
        assertEquals(1_999, below.availablePence().orElseThrow());
        assertEquals(1, below.remainingToMinimumPence());
        assertEquals(PayoutStatus.BELOW_MINIMUM, below.status());
        assertEquals(0, below.monthlyGroupCandidatePence());
        assertEquals(2_000, balance(paidTransfers(1, 25_000), 4_000, 0, 0).monthlyGroupCandidatePence());
    }

    @Test void existingGroupBlocksSecondMonthlyProposalAndPriorPaymentsAreSubtracted() {
        var earned = paidTransfers(3, 25_000);
        var sameMonth = monthlyPreview(earned, OptionalLong.of(15_000), 2_000, 2_000, true);
        assertEquals(PayoutStatus.ALREADY_GROUPED_THIS_MONTH, sameMonth.status());
        assertEquals(2_000, sameMonth.availablePence().orElseThrow());
        assertEquals(0, sameMonth.monthlyGroupCandidatePence());
        assertEquals(2_000, balance(earned, 15_000, 2_000, 2_000).monthlyGroupCandidatePence());
    }

    @Test void missingCostsAndLowerCapAfterCommitmentCannotProposeAnotherPayout() {
        var earned = paidTransfers(1, 25_000);
        var missing = monthlyPreview(earned, OptionalLong.empty(), 0, 0, false);
        assertEquals(PayoutStatus.REVIEW_REQUIRED, missing.status());
        assertTrue(missing.availablePence().isEmpty());
        assertTrue(missing.capPence().isEmpty());
        assertEquals(0, missing.monthlyGroupCandidatePence());
        var overCommitted = balance(earned, 3_000, 2_000, 0);
        assertEquals(PayoutStatus.REVIEW_REQUIRED, overCommitted.status());
        assertEquals(1_500, overCommitted.capPence().orElseThrow());
        assertTrue(overCommitted.availablePence().isEmpty());
        assertEquals(0, overCommitted.monthlyGroupCandidatePence());
    }

    @Test void capRoundsDownToThePennyAndNonPositiveContributionHasNoPayable() {
        var earned = paidTransfers(1, 5_000);
        assertEquals(350, balance(earned, 701, 0, 0).availablePence().orElseThrow());
        assertEquals(250, balance(earned, 500, 0, 0).availablePence().orElseThrow());
        assertEquals(0, balance(earned, -100, 0, 0).availablePence().orElseThrow());
    }

    @Test void programmeBonusBoundariesAreCumulative() {
        int[] counts = {0, 24, 25, 49, 50, 99, 100, 125, 149, 150, 199, 200, 250};
        long[] totals = {0, 0, 1_500, 1_500, 3_500, 3_500, 8_000, 8_000, 8_000, 13_000, 13_000, 18_000, 23_000};
        for (int i = 0; i < counts.length; i++) assertEquals(totals[i], nominalBonusPence(counts[i]), "count " + counts[i]);
        assertThrows(IllegalArgumentException.class, () -> nominalBonusPence(-1));
    }

    @Test void cumulativeBonusAndCommissionAreCappedTogetherAndOnlyUnpaidDifferenceRemains() {
        var earned = paidTransfers(100, 5_400);
        assertEquals(43_200, earned.nominalCommissionPence());
        assertEquals(8_000, earned.nominalBonusPence());
        assertEquals(50_000, balance(earned, 100_000, 0, 0).monthlyGroupCandidatePence());
        assertEquals(7_500, balance(earned, 100_000, 42_500, 0).monthlyGroupCandidatePence());
    }

    @Test void roundingTestConventionIsNotAnImplicitRule() {
        var snapshot = List.of(transfer("A", CustomerCash.PAID, 5_007));
        assertEquals(400, preview(snapshot, RoundingMode.DOWN).nominalCommissionPence());
        assertEquals(401, preview(snapshot, RoundingMode.HALF_UP).nominalCommissionPence());
    }
}
