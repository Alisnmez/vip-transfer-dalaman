package com.viptransfer.partner;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.temporal.ChronoField;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.util.HtmlUtils;
import java.util.Objects;
import java.util.StringJoiner;

/** Staged, allow-listed output. There is no mail recipient, delivery action or payment instruction. */
final class PartnerWeeklyReport2027 {
    private static final DateTimeFormatter UK_UTC = new DateTimeFormatterBuilder()
            .appendPattern("d MMM uuuu HH:mm:ss")
            .appendFraction(ChronoField.NANO_OF_SECOND, 0, 6, true)
            .appendLiteral(" UTC")
            .toFormatter(Locale.UK).withZone(ZoneOffset.UTC);
    private static final String TITLE = "DalamanWay weekly partner report";
    private static final DateTimeFormatter UK_SERVICE_DATE = DateTimeFormatter.ofPattern("d MMM uuuu", Locale.UK);
    private static final String CONFIRMED_TRANSFERS = "Customer cash confirmed in this period";
    private static final String CASH_EXCEPTIONS = "Cash exceptions (reported only)";
    private static final String PENDING_TRANSFERS = "Customer cash not yet confirmed at close";
    private static final String COMMISSION = "New commission recorded (GBP)";
    private static final String BONUS = "2027 bonus for this period";
    private static final String BONUS_MILESTONE = "Next 2027 bonus milestone";
    private static final String COMMISSION_REVIEW = "Why some commission is still under review";

    record Row(String item, String value) {}
    record Draft(String subject, String body, String html) {}
    record Section(String heading, int fromInclusive, int toExclusive) {}
    record Output(List<Row> preview, String csv, Draft draft, List<Section> sections) {}
    enum GroupState { NOT_RECORDED, PLAN_RECORDED, PARTLY_PAID, PAID, UNDER_REVIEW }

    record Settlement(long partnerId, Instant before, long paidPence, long reservedPence, boolean alreadyGrouped,
                      Instant latestPaidAt, GroupState groupState, boolean inconsistent, Long paidRecordedInPeriodPence) {
        Settlement(long partnerId, Instant before, long paidPence, long reservedPence, boolean alreadyGrouped) {
            this(partnerId, before, paidPence, reservedPence, alreadyGrouped, null,
                    alreadyGrouped ? GroupState.PLAN_RECORDED : GroupState.NOT_RECORDED, false, null);
        }
    }

    private PartnerWeeklyReport2027() {}

    static Output render(PartnerBalanceSnapshot2027.Period period, Instant generatedAt) {
        return render(period, generatedAt, null);
    }

    /** Settlement evidence is optional and must be bound to the exact partner and closing snapshot. */
    static Output render(PartnerBalanceSnapshot2027.Period period, Instant generatedAt, Settlement settlement) {
        return render(period, generatedAt, null, settlement);
    }

    /** The net balance movement needs separate evidence at both exact cutoffs. */
    static Output render(PartnerBalanceSnapshot2027.Period period, Instant generatedAt,
                         Settlement openingSettlement, Settlement settlement) {
        return render(period, generatedAt, openingSettlement, settlement, List.of());
    }

    static Output render(PartnerBalanceSnapshot2027.Period period, Instant generatedAt,
                         Settlement openingSettlement, Settlement settlement,
                         List<PartnerBalanceSnapshot2027.ConfirmedTransfer> confirmed) {
        return render(period, generatedAt, openingSettlement, settlement, confirmed, List.of(), List.of());
    }

    static Output render(PartnerBalanceSnapshot2027.Period period, Instant generatedAt,
                         Settlement openingSettlement, Settlement settlement,
                         List<PartnerBalanceSnapshot2027.ConfirmedTransfer> confirmed,
                         List<PartnerBalanceSnapshot2027.PendingTransfer> pending,
                         List<PartnerBalanceSnapshot2027.CashException> exceptions) {
        var before = period.opening();
        var end = period.closing();
        var cash = end.cashObservations();
        if (Objects.requireNonNull(generatedAt).isBefore(end.before())) {
            throw new IllegalArgumentException("A completed reporting period is required");
        }
        validateSettlement(period.partnerId(), before.before(), openingSettlement);
        validateSettlement(period.partnerId(), end.before(), settlement);
        // One allow-listed row set. No customer fields, actor, internal costs, or raw booking records.
        var rows = new ArrayList<Row>();
        var sections = new ArrayList<Section>();
        rows.addAll(List.of(
                new Row("Reporting period starts (inclusive)", UK_UTC.format(before.before())),
                new Row("Reporting period ends (exclusive)", UK_UTC.format(end.before())),
                new Row("Generated at", UK_UTC.format(generatedAt))));
        sections.add(new Section("Reporting period", 0, rows.size()));
        int referralStart = rows.size();
        rows.addAll(List.of(
                new Row("New referred bookings", count(end.referrals(), before.referrals())),
                new Row("New referred fares (GBP)", money(delta(end.expectedCashPence(), before.expectedCashPence()))),
                new Row("Bookings with customer cash confirmed", count(end.customerPaidBookings(), before.customerPaidBookings())),
                new Row("Customer cash confirmed (GBP)", money(delta(end.customerPaidPence(), before.customerPaidPence()))),
                new Row("Referred cash not yet confirmed at close (GBP)", money(delta(end.expectedCashPence(), end.customerPaidPence()))),
                new Row("No cash collected — recorded at close", Long.toString(cash.notCollected())),
                new Row("Partial cash recorded at close", Long.toString(cash.partial())),
                new Row("Partial cash recorded at close (GBP)", money(cash.partialPence())),
                new Row("Cash with driver — recorded at close", Long.toString(cash.withDriver())),
                new Row("Cash with driver — recorded at close (GBP)", money(cash.withDriverPence())),
                new Row("No cash observation recorded at close", Long.toString(cash.noObservation()))));
        sections.add(new Section("Referrals and customer cash", referralStart, rows.size()));
        int detailStart = rows.size();
        if (!confirmed.isEmpty()) {
            for (var transfer : confirmed) {
                rows.add(new Row("Booking reference " + transfer.maskedReference(),
                        UK_SERVICE_DATE.format(transfer.serviceAt()) + " · Fare " + money(transfer.farePence())
                        + " · Customer cash confirmed · "
                        + (transfer.earnedPence() == null ? "Commission under review"
                                : "Commission earned " + money(transfer.earnedPence()))
                        + " · Booked at " + UK_UTC.format(transfer.bookedAt())
                        + " · Cash received at " + UK_UTC.format(transfer.receivedAt())
                        + " · DalamanWay confirmed at " + UK_UTC.format(transfer.confirmedAt())));
            }
            long total = delta(end.customerPaidBookings(), before.customerPaidBookings());
            if (total > confirmed.size()) {
                rows.add(new Row("Details shown", confirmed.size() + " of " + total + " confirmed bookings. Totals include all."));
            }
            sections.add(new Section(CONFIRMED_TRANSFERS, detailStart, rows.size()));
        }
        int pendingStart = rows.size();
        if (!pending.isEmpty()) {
            for (var transfer : pending) {
                String date = transfer.scheduledAt() == null ? "Not recorded" : UK_SERVICE_DATE.format(transfer.scheduledAt());
                rows.add(new Row("Pending booking reference " + Objects.requireNonNullElse(transfer.maskedReference(), "Not recorded"),
                        "Originally scheduled " + date + " · Expected fare " + money(transfer.farePence()) + " · "
                        + pendingCash(transfer) + " · No commission earned yet"
                        + " · Booked at " + UK_UTC.format(transfer.bookedAt())
                        + (transfer.observedAt() == null ? "" : " · Cash observed at " + UK_UTC.format(transfer.observedAt())
                        + " · Observation recorded at " + UK_UTC.format(transfer.recordedAt()))));
            }
            long total = delta(end.referrals(), end.customerPaidBookings());
            if (total > pending.size()) {
                rows.add(new Row("Pending details shown", pending.size() + " of " + total
                        + " unconfirmed bookings. Totals include all."));
            }
            sections.add(new Section(PENDING_TRANSFERS, pendingStart, rows.size()));
        }
        int exceptionStart = rows.size();
        rows.add(new Row("Bookings with a reported cash difference at close", Long.toString(cash.differencesReported())));
        rows.add(new Row("Bookings with a reported refund at close", Long.toString(cash.refundsReported())));
        rows.add(new Row("Cash exception treatment", "Reported only — no financial adjustment applied"));
        for (var notice : exceptions.stream().limit(PartnerBalanceSnapshot2027.DETAIL_LIMIT).toList()) {
            String description = switch (notice.kind()) {
                case DIFFERENCE_REPORTED -> "Cash difference reported";
                case REFUND_REPORTED -> "Refund reported";
            };
            rows.add(new Row("Cash exception for booking reference " + notice.maskedReference(),
                    description + " · Observed at " + UK_UTC.format(notice.observedAt())
                    + " · Recorded at " + UK_UTC.format(notice.recordedAt())));
        }
        if (exceptions.size() > PartnerBalanceSnapshot2027.DETAIL_LIMIT) {
            rows.add(new Row("Cash exception details shown", "First " + PartnerBalanceSnapshot2027.DETAIL_LIMIT
                    + " notices recorded in this period. Counts at close include all bookings."));
        }
        sections.add(new Section(CASH_EXCEPTIONS, exceptionStart, rows.size()));
        int earningStart = rows.size();
        rows.addAll(List.of(
                new Row("New eligible paid transfers (one-way TEST scope)",
                        count(end.eligibleOneWayTransfers(), before.eligibleOneWayTransfers())),
                // The staged ledger records booking commission only. Do not derive bonus from the cash counter.
                new Row("Bookings with new commission recorded", count(end.earnedBookings(), before.earnedBookings())),
                new Row("Opening recorded commission before payouts (GBP)", money(before.earnedPence())),
                new Row(COMMISSION, money(delta(end.earnedPence(), before.earnedPence()))),
                new Row("Closing recorded commission before payouts (GBP)", money(end.earnedPence())),
                new Row("Cash confirmed, commission under review at close", Long.toString(end.reviewBookings())),
                new Row(BONUS, "Not included in this preview"),
                new Row(BONUS_MILESTONE, "Not calculated in this preview")));
        if (end.reviewBookings() > 0) {
            rows.add(new Row(COMMISSION_REVIEW,
                    "Customer cash is confirmed, but the commission limit checks are not complete."));
        }
        sections.add(new Section("Partner earnings", earningStart, rows.size()));
        int payoutStart = rows.size();
        if (settlement == null) {
            rows.add(new Row("Payout reconciliation", "Not included"));
        } else {
            var preview = PartnerBalanceSnapshot2027.preview(end, settlement.paidPence(),
                    settlement.reservedPence(), settlement.alreadyGrouped());
            boolean reconciled = !settlement.inconsistent() && preview.availablePence().isPresent();
            rows.add(new Row("Unpaid earned balance before reservations (GBP)",
                    reconciled ? money(end.earnedPence() - settlement.paidPence()) : "Under review"));
            rows.add(new Row("Recorded payouts (GBP)", money(settlement.paidPence())));
            if (settlement.paidRecordedInPeriodPence() != null) {
                rows.add(new Row("Payouts recorded in the reporting period (GBP)", money(settlement.paidRecordedInPeriodPence())));
            }
            rows.add(new Row("Most recent actual payout at close",
                    settlement.latestPaidAt() == null ? "Not recorded" : UK_UTC.format(settlement.latestPaidAt())));
            rows.add(new Row("Payout group for the supplied cycle", switch (settlement.groupState()) {
                case NOT_RECORDED -> "Not recorded";
                case PLAN_RECORDED -> "Plan recorded — not paid";
                case PARTLY_PAID -> "Partly paid";
                case PAID -> "Paid";
                case UNDER_REVIEW -> "Under review";
            }));
            rows.add(new Row("Reserved for payout (GBP)", money(settlement.reservedPence())));
            rows.add(new Row("Available balance (GBP)",
                    reconciled ? money(preview.availablePence().getAsLong()) : "Under review"));
            rows.add(new Row("Payout status", switch (reconciled ? preview.candidate().status()
                    : PartnerAccrualPolicy2027.PayoutStatus.REVIEW_REQUIRED) {
                case NO_BALANCE -> "No available balance";
                case BELOW_MINIMUM -> "Below £20 minimum — carried forward";
                case ELIGIBLE_FOR_MONTHLY_PAYOUT -> "Eligible for a monthly payout group";
                case ALREADY_GROUPED_THIS_MONTH -> "A payout group already exists";
                case REVIEW_REQUIRED -> "Under review";
            }));
            rows.add(new Row("New payout group candidate (GBP)", money(reconciled ? preview.candidate().amountPence() : 0)));
        }
        rows.add(new Row("Scheduled payment date", "To be confirmed"));
        sections.add(new Section("Payout information", payoutStart, rows.size()));
        int movementStart = rows.size();
        appendBalanceMovement(rows, period, openingSettlement, settlement);
        sections.add(new Section("Available balance movement", movementStart, rows.size()));
        var csv = new StringJoiner("\r\n", "\"Item\",\"Value\"\r\n", "\r\n");
        var draft = new StringJoiner("\n", TITLE + "\n\n", "\n");
        for (Row row : rows) {
            csv.add(quote(row.item()) + "," + quote(row.value()));
            draft.add(row.item() + ": " + row.value());
        }
        return new Output(List.copyOf(rows), csv.toString(), new Draft(TITLE, draft.toString(), emailDraft(rows, sections)), List.copyOf(sections));
    }

    private static String pendingCash(PartnerBalanceSnapshot2027.PendingTransfer transfer) {
        return switch (Objects.requireNonNullElse(transfer.cashStatus(), "")) {
            case "NOT_COLLECTED" -> "No cash collected";
            case "PARTIAL" -> "Partial cash reported " + money(transfer.observedPence());
            case "WITH_DRIVER" -> "Cash with driver " + money(transfer.observedPence());
            default -> "No cash observation recorded";
        };
    }

    /** Short partner email preview. Values come from the same rows as the admin and CSV. */
    private static String emailDraft(List<Row> rows, List<Section> sections) {
        Map<String, String> values = new LinkedHashMap<>();
        for (Row row : rows) values.put(row.item(), row.value());
        String stillToPay = values.getOrDefault("Unpaid earned balance before reservations (GBP)", "Not recorded");
        var metrics = new ArrayList<>(List.of(
                new Row("Bookings you brought", values.get("New referred bookings")),
                new Row("Customer cash we confirmed in this period", values.get("Customer cash confirmed (GBP)")),
                new Row("Customer cash we were still waiting for at the end", values.get("Referred cash not yet confirmed at close (GBP)")),
                new Row("Commission you earned in this period", values.get(COMMISSION)),
                new Row(BONUS, values.get(BONUS)),
                new Row(BONUS_MILESTONE, values.get(BONUS_MILESTONE)),
                new Row("Payments to you recorded in this period", "Under review".equals(stillToPay) ? "Under review"
                        : values.getOrDefault("Payouts recorded in the reporting period (GBP)", "Not recorded")),
                new Row("Still to pay at the end", stillToPay)));
        if (values.containsKey(COMMISSION_REVIEW)) {
            metrics.add(new Row(COMMISSION_REVIEW, values.get(COMMISSION_REVIEW)));
        }
        var lines = htmlRows(metrics);
        var details = new StringBuilder();
        sections.stream().filter(section -> CONFIRMED_TRANSFERS.equals(section.heading())
                || PENDING_TRANSFERS.equals(section.heading())
                || CASH_EXCEPTIONS.equals(section.heading()))
                .forEach(section ->
                details.append("<h2>").append(section.heading()).append("</h2><table width=\"100%\" cellspacing=\"0\">")
                        .append(htmlRows(rows.subList(section.fromInclusive(), section.toExclusive()))).append("</table>"));
        return """
                <!doctype html><html lang="en-GB"><head><meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="margin:0;background:#f8fafc;color:#1E3A5F;font:15px Arial,sans-serif">
                <table role="presentation" width="100%%" cellspacing="0"><tr><td align="center" style="padding:20px 10px">
                <table role="presentation" width="100%%" cellspacing="0" style="max-width:600px;background:white;border:1px solid #e2e8f0">
                <tr><td style="background:#1E3A5F;padding:20px;color:white;font-size:26px;font-weight:bold">Dalaman<span style="color:#55C6B6">Way</span></td></tr>
                <tr><td style="padding:22px"><h1 style="font-size:23px;margin:0 0 10px">Your weekly partner report</h1>
                <p>Thank you for sending bookings our way.</p>
                <p><strong>From:</strong> %s<br><strong>To:</strong> %s (not included)</p>
                <table width="100%%" cellspacing="0" style="border-top:3px solid #2A9D8F">%s</table>
                %s
                <p style="background:#edf9f6;padding:12px">You earn commission after we receive the full fare for an eligible transfer. Cash we are waiting for is not commission we owe.</p>
                <p>Payments are monthly. Balances below £20 carry forward. This report does not promise a payment date.</p>
                </td></tr><tr><td style="background:#f1f5f9;padding:16px;text-align:center">DalamanWay · Private Airport Transfers</td></tr>
                </table></td></tr></table></body></html>
                """.formatted(HtmlUtils.htmlEscape(values.get("Reporting period starts (inclusive)")),
                HtmlUtils.htmlEscape(values.get("Reporting period ends (exclusive)")), lines, details);
    }

    private static StringBuilder htmlRows(List<Row> rows) {
        var lines = new StringBuilder();
        for (Row row : rows) {
            lines.append("""
                    <tr><th scope="row" align="left" style="padding:12px;border-bottom:1px solid #e2e8f0;font-weight:normal">%s</th>
                    <td align="right" style="padding:12px;border-bottom:1px solid #e2e8f0;font-weight:bold">%s</td></tr>
                    """.formatted(HtmlUtils.htmlEscape(row.item(), "UTF-8"), HtmlUtils.htmlEscape(row.value(), "UTF-8")));
        }
        return lines;
    }

    private static void validateSettlement(long partner, Instant cutoff, Settlement settlement) {
        if (settlement != null && (settlement.partnerId() != partner || !cutoff.equals(settlement.before()))) {
            throw new IllegalArgumentException("Settlement does not match the report partner and cutoff");
        }
    }

    private static void appendBalanceMovement(List<Row> rows, PartnerBalanceSnapshot2027.Period period,
                                              Settlement opening, Settlement closing) {
        if (opening == null || closing == null || closing.paidRecordedInPeriodPence() == null) {
            rows.add(new Row("Balance movement", "Not included — evidence at both cutoffs is required"));
            return;
        }
        var openAvailable = PartnerBalanceSnapshot2027.preview(period.opening(), opening.paidPence(),
                opening.reservedPence(), opening.alreadyGrouped()).availablePence();
        var closeAvailable = PartnerBalanceSnapshot2027.preview(period.closing(), closing.paidPence(),
                closing.reservedPence(), closing.alreadyGrouped()).availablePence();
        long paid = closing.paidPence() - opening.paidPence();
        if (opening.inconsistent() || closing.inconsistent() || openAvailable.isEmpty() || closeAvailable.isEmpty()
                || paid < 0 || paid != closing.paidRecordedInPeriodPence()) {
            rows.add(new Row("Balance movement", "Under review"));
            return;
        }
        // An actual payout linked to a plan reduces the remaining reservation, so it is not deducted twice.
        rows.add(new Row("Opening available balance (GBP)", money(openAvailable.getAsLong())));
        rows.add(new Row("Earnings added in the period (GBP)", money(delta(period.closing().earnedPence(), period.opening().earnedPence()))));
        rows.add(new Row("Payouts deducted in the period (GBP)", money(paid)));
        rows.add(new Row("Net change in payout reservations (GBP)", money(closing.reservedPence() - opening.reservedPence())));
        rows.add(new Row("Closing available balance (GBP)", money(closeAvailable.getAsLong())));
    }

    private static String quote(String value) {
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private static long delta(long close, long open) {
        long difference = Math.subtractExact(close, open);
        if (difference < 0) throw new IllegalArgumentException("Inconsistent append-only period facts");
        return difference;
    }

    private static String count(long close, long open) { return Long.toString(delta(close, open)); }
    private static String money(long pence) {
        return (pence < 0 ? "-£" : "£") + BigDecimal.valueOf(pence, 2).abs().toPlainString();
    }
}
