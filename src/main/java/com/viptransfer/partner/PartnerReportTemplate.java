package com.viptransfer.partner;

import com.viptransfer.email.EmailSettings;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.Charset;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Frozen, customer-free account statement. No remote assets, public financial links or PDF dependency. */
final class PartnerReportTemplate {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM uuuu", Locale.UK);
    private record Metric(String label, String value) {}

    static Map<String, Object> payload(EmailSettings settings, long partner, String recipient,
                                      LocalDate week, LocalDate day, Map<String, Object> totals, long newBookings) {
        // Account totals are a current snapshot, NOT movements or payments during the report week.
        var metrics = List.of(
                new Metric("Earned commission", money(totals, "earned")),
                new Metric("Earned milestone bonuses", money(totals, "bonus")),
                new Metric("Commission on hold", money(totals, "pending")),
                new Metric("Payments recorded", money(totals, "paid")),
                new Metric("Net account balance", money(totals, "balance")),
                new Metric("Available to pay", money(totals, "outstanding")),
                new Metric("Recovery credit", money(totals, "credit")),
                new Metric("Eligible bookings to date", count(totals, "eligible_bookings")),
                new Metric("Tracked bookings to date", count(totals, "bookings")),
                new Metric("New bookings in report week", Long.toString(newBookings)));
        String period = DATE.format(week) + " - " + DATE.format(week.plusDays(6));
        String asOf = DATE.format(day);
        StringBuilder text = new StringBuilder("DalamanWay weekly partner report\nPartner account #" + partner
                + "\nReport week: " + period + " (Europe/London)\nAccount totals as of " + asOf + " (Europe/London)\nAll monetary amounts in GBP.\n\n");
        metrics.forEach(metric -> text.append(metric.label()).append(": ").append(metric.value()).append('\n'));
        text.append("\nThese are account totals, not weekly earnings. Only completed and paid reservations earn commission.\n")
                .append("Commission on hold is not yet payable. Recovery credit offsets future earnings.\n")
                .append("Payments recorded are historical entries; this report does not initiate or confirm a new payment.\n")
                .append("No customer details are included. Save the attached PDF for your records.\n")
                .append("Questions? Reply to this email and quote your partner account number.\n");

        StringBuilder rows = new StringBuilder();
        for (Metric metric : metrics) {
            boolean highlight = metric.label().equals("Available to pay");
            rows.append("<tr><td style=\"padding:13px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:14px;")
                    .append(highlight ? "background:#edf9f6;font-weight:700;" : "")
                    .append("\">").append(escape(metric.label()))
                    .append("</td><td align=\"right\" style=\"padding:13px 12px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;white-space:nowrap;color:")
                    .append(highlight ? "#2A9D8F;background:#edf9f6;" : "#1E3A5F;")
                    .append("\">").append(escape(metric.value())).append("</td></tr>");
        }
        String html = """
                <!doctype html><html lang="en"><head><meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="margin:0;padding:0;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif;color:#1E3A5F">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#F8FAFC">
                <tr><td align="center" style="padding:32px 14px">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
                <tr><td style="background:#1E3A5F;padding:27px 32px">
                <div style="font-size:27px;font-weight:700;color:#fff">Dalaman<span style="color:#55C6B6">Way</span></div>
                <div style="font-size:10px;letter-spacing:2px;color:#d8e8f1;margin-top:7px">PRIVATE AIRPORT TRANSFERS</div>
                </td></tr><tr><td style="padding:28px 24px">
                <div style="display:inline-block;padding:7px 12px;border-radius:20px;background:#edf9f6;color:#2A9D8F;font-size:12px;font-weight:700;letter-spacing:1px">PARTNER WEEKLY REPORT</div>
                <h1 style="font-size:25px;line-height:1.3;margin:20px 0 10px">Your partner account summary</h1>
                <p style="font-size:15px;line-height:1.7;color:#475569;margin:0 0 22px">Partner account #ACCOUNT_ID<br>
                <strong>Report week:</strong> REPORT_PERIOD<br><strong>Account totals as of:</strong> AS_OF<br>
                <span style="font-size:12px;color:#64748b">Dates follow Europe/London. All monetary amounts are in GBP.</span></p>
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #e2e8f0">DETAIL_ROWS</table>
                <p style="font-size:13px;line-height:1.7;color:#64748b;margin:22px 0 0">These are account totals, not weekly earnings. Only completed and paid reservations earn commission. Commission on hold is not yet payable. Recovery credit offsets future earnings.</p>
                <p style="font-size:13px;line-height:1.7;color:#64748b;margin:12px 0 0">Payments recorded are historical entries; this report does not initiate or confirm a new payment. No customer details are included.</p>
                <div style="margin-top:22px;padding:16px;background:#edf9f6;border:1px solid #cceae2;border-radius:8px">
                <strong style="font-size:14px;color:#1E3A5F">Your downloadable PDF is attached</strong><br>
                <span style="font-size:13px;line-height:1.7;color:#475569">Open or save the attachment for an offline copy of this exact account summary.</span></div>
                <p style="font-size:14px;line-height:1.7;color:#475569;margin:20px 0 0">Need help? Reply to this email and quote your partner account number.</p>
                </td></tr><tr><td style="background:#f1f5f9;padding:22px 24px;text-align:center;color:#64748b;font-size:12px;line-height:1.7">
                DalamanWay · Private Airport Transfers<br>Thank you for partnering with us.
                </td></tr></table></td></tr></table></body></html>
                """.replace("ACCOUNT_ID", Long.toString(partner)).replace("REPORT_PERIOD", escape(period))
                .replace("AS_OF", escape(asOf)).replace("DETAIL_ROWS", rows);
        var payload = new LinkedHashMap<String, Object>();
        payload.put("from", settings.from() == null ? "" : settings.from());
        payload.put("to", List.of(recipient));
        payload.put("reply_to", settings.replyTo() == null ? "" : settings.replyTo());
        payload.put("subject", "DalamanWay weekly partner report — " + week);
        payload.put("text", text.toString());
        payload.put("html", html);
        payload.put("attachments", List.of(Map.of("filename", "DalamanWay-Partner-Report-" + week + "-" + partner + ".pdf",
                "content", Base64.getEncoder().encodeToString(pdf(partner, period, asOf, metrics)))));
        return payload;
    }

    private static String money(Map<String, Object> totals, String key) {
        if (!(totals.get(key) instanceof BigDecimal amount)) throw new IllegalArgumentException("Missing report amount: " + key);
        return "£" + amount.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }
    private static String count(Map<String, Object> totals, String key) {
        if (!(totals.get(key) instanceof Number value)) throw new IllegalArgumentException("Missing report count: " + key);
        return Long.toString(value.longValue());
    }
    private static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }

    /** Same offline PDF object/xref approach as bookingPdf.ts, with A4 layout and WinAnsi GBP glyphs. */
    private static byte[] pdf(long partner, String period, String asOf, List<Metric> metrics) {
        StringBuilder content = new StringBuilder("1 1 1 rg 0 0 595 842 re f\n0.118 0.227 0.373 rg 0 746 595 96 re f\n");
        pdfText(content, 44, 794, 25, true, "1 1 1", "DalamanWay");
        pdfText(content, 44, 767, 10, false, "0.333 0.776 0.714", "PRIVATE AIRPORT TRANSFERS");
        pdfText(content, 44, 714, 21, true, "0.118 0.227 0.373", "Weekly partner report");
        pdfText(content, 44, 688, 11, false, "0.278 0.333 0.412", "Partner account #" + partner + " | Report week: " + period);
        pdfText(content, 44, 668, 10, false, "0.278 0.333 0.412", "Account totals as of " + asOf + " | Europe/London | Currency: GBP");
        content.append("0.945 0.961 0.976 rg 44 624 507 25 re f\n");
        pdfText(content, 56, 633, 10, true, "0.118 0.227 0.373", "ACCOUNT TOTALS (not weekly earnings)");
        int y = 603;
        for (Metric metric : metrics) {
            if (metric.label().equals("Available to pay")) content.append("0.929 0.976 0.965 rg 44 ").append(y - 9).append(" 507 28 re f\n");
            pdfText(content, 56, y, 11, false, "0.278 0.333 0.412", metric.label());
            pdfText(content, 425, y, 11, true, "0.118 0.227 0.373", metric.value());
            content.append("0.886 0.910 0.941 RG 0.5 w 44 ").append(y - 10).append(" m 551 ").append(y - 10).append(" l S\n");
            y -= 28;
        }
        String[] notes = {
                "Only completed and paid reservations earn commission.",
                "Commission on hold is not yet payable. Recovery credit offsets future earnings.",
                "Payments recorded are historical entries, not confirmation of a new payment.",
                "This frozen summary contains no customer details and does not initiate payment.",
                "For questions, reply to your report email and quote your partner account number."};
        pdfText(content, 44, 289, 12, true, "0.118 0.227 0.373", "About this statement");
        for (int i = 0; i < notes.length; i++) pdfText(content, 44, 268 - 19 * i, 10, false, "0.278 0.333 0.412", notes[i]);
        pdfText(content, 44, 48, 10, false, "0.392 0.455 0.545", "DalamanWay | Private Airport Transfers | dalamanway.com");
        pdfText(content, 500, 48, 10, false, "0.392 0.455 0.545", "1 / 1");

        Charset encoding = Charset.forName("windows-1252");
        byte[] stream = content.toString().getBytes(encoding);
        String[] objects = {
                "<< /Type /Catalog /Pages 2 0 R >>",
                "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
                "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
                "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
                "<< /Length " + stream.length + " >>\nstream\n" + content + "endstream"};
        var output = new ByteArrayOutputStream();
        output.writeBytes("%PDF-1.4\n".getBytes(encoding));
        var offsets = new ArrayList<Integer>();
        for (int i = 0; i < objects.length; i++) {
            offsets.add(output.size());
            output.writeBytes(((i + 1) + " 0 obj\n" + objects[i] + "\nendobj\n").getBytes(encoding));
        }
        int xref = output.size();
        output.writeBytes(("xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n").getBytes(encoding));
        for (int offset : offsets) output.writeBytes(String.format(Locale.ROOT, "%010d 00000 n \n", offset).getBytes(encoding));
        output.writeBytes(("trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n").getBytes(encoding));
        return output.toByteArray();
    }
    private static void pdfText(StringBuilder content, int x, int y, int size, boolean bold, String color, String text) {
        content.append("BT ").append(color).append(" rg /").append(bold ? "F2" : "F1").append(' ').append(size)
                .append(" Tf ").append(x).append(' ').append(y).append(" Td (")
                .append(text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)"))
                .append(") Tj ET\n");
    }
}
