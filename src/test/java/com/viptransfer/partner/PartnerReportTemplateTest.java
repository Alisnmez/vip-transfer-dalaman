package com.viptransfer.partner;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.email.EmailSettings;
import java.math.BigDecimal;
import java.nio.charset.Charset;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PartnerReportTemplateTest {
    private static Map<String, Object> totals() {
        var totals = new HashMap<String, Object>();
        totals.put("earned", new BigDecimal("12.50"));
        totals.put("bonus", new BigDecimal("5.00"));
        totals.put("pending", new BigDecimal("2.00"));
        totals.put("paid", new BigDecimal("8.00"));
        totals.put("balance", new BigDecimal("9.50"));
        totals.put("outstanding", new BigDecimal("9.50"));
        totals.put("credit", BigDecimal.ZERO);
        totals.put("eligible_bookings", 7L);
        totals.put("bookings", 9L);
        // Internal account data must not accidentally become a partner-facing statement.
        totals.put("known_costs", new BigDecimal("9876.54"));
        totals.put("contribution", new BigDecimal("7654.32"));
        totals.put("customer", "private-customer@example.invalid");
        return totals;
    }
    private static Map<String, Object> payload(Map<String, Object> totals) {
        return PartnerReportTemplate.payload(new EmailSettings(false, "", "DalamanWay <dalamanway.booking@gmail.com>",
                "dalamanway.booking@gmail.com", "", "gmail"), 42, "partner@example.invalid",
                LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 14), totals, 3);
    }
    private static byte[] pdf(Map<String, Object> payload) {
        var attachment = (Map<?, ?>) ((List<?>) payload.get("attachments")).getFirst();
        return Base64.getDecoder().decode((String) attachment.get("content"));
    }

    @Test void readableBrandedStatementUsesExactSnapshotAndNoPrivateData() throws Exception {
        var payload = payload(totals());
        String text = (String) payload.get("text");
        String html = (String) payload.get("html");
        assertEquals(List.of("partner@example.invalid"), payload.get("to"));
        assertEquals("DalamanWay weekly partner report — 2026-12-07", payload.get("subject"));
        assertTrue(html.contains("#1E3A5F")); assertTrue(html.contains("#55C6B6"));
        assertTrue(html.contains("Your downloadable PDF is attached"));
        for (String expected : List.of("Earned commission: £12.50", "Earned milestone bonuses: £5.00",
                "Commission on hold: £2.00", "Payments recorded: £8.00", "Net account balance: £9.50",
                "Available to pay: £9.50", "Recovery credit: £0.00", "New bookings in report week: 3")) assertTrue(text.contains(expected), expected);
        assertTrue(text.contains("7 Dec 2026 - 13 Dec 2026"));
        assertTrue(text.contains("Account totals as of 14 Dec 2026 (Europe/London)"));
        assertTrue(text.contains("not weekly earnings"));
        assertTrue(html.contains("does not initiate or confirm a new payment"));
        String json = new ObjectMapper().writeValueAsString(payload);
        String pdf = new String(pdf(payload), Charset.forName("windows-1252"));
        for (String hidden : List.of("private-customer", "9876.54", "7654.32", "known_costs", "contribution")) {
            assertFalse(json.contains(hidden)); assertFalse(pdf.contains(hidden));
        }
    }
    @Test void negativeBalanceRemainsVisibleAndRecoveryIsNotPresentedAsPayable() {
        var totals = totals();
        totals.put("balance", new BigDecimal("-3.50"));
        totals.put("outstanding", BigDecimal.ZERO);
        totals.put("credit", new BigDecimal("3.50"));
        String text = (String) payload(totals).get("text");
        assertTrue(text.contains("Net account balance: £-3.50"));
        assertTrue(text.contains("Available to pay: £0.00"));
        assertTrue(text.contains("Recovery credit: £3.50"));
    }
    @Test void missingFinancialEvidenceIsNotSilentlyReplacedWithZero() {
        var totals = totals(); totals.remove("paid");
        assertThrows(IllegalArgumentException.class, () -> payload(totals));
    }
    @Test void preparedPayloadAndPdfDoNotChangeWithLaterAccountUpdates() {
        var totals = totals(); var frozen = payload(totals);
        byte[] pdf = pdf(frozen);
        totals.put("paid", new BigDecimal("999.00"));
        assertTrue(((String) frozen.get("text")).contains("Payments recorded: £8.00"));
        assertArrayEquals(pdf, pdf(frozen));
    }
    @Test void pdfHasCorrectByteOffsetsLengthAndDownloadName() throws Exception {
        var payload = payload(totals()); byte[] bytes = pdf(payload);
        String pdf = new String(bytes, Charset.forName("windows-1252"));
        assertTrue(pdf.startsWith("%PDF-1.4\n")); assertTrue(pdf.endsWith("%%EOF\n"));
        assertTrue(pdf.contains("/MediaBox [0 0 595 842]"));
        assertTrue(pdf.contains("/WinAnsiEncoding")); assertTrue(pdf.contains("(£12.50)"));
        int xref = Integer.parseInt(pdf.substring(pdf.lastIndexOf("startxref\n") + 10).split("\n")[0]);
        assertTrue(pdf.substring(xref).startsWith("xref\n"));
        String[] lines = pdf.substring(xref).split("\n");
        for (int i = 1; i <= 6; i++) {
            int offset = Integer.parseInt(lines[i + 2].substring(0, 10));
            assertTrue(pdf.substring(offset).startsWith(i + " 0 obj\n"));
        }
        int stream = pdf.indexOf("stream\n") + 7;
        int end = pdf.indexOf("endstream", stream);
        int length = Integer.parseInt(pdf.substring(pdf.indexOf("<< /Length ") + 11, pdf.indexOf(" >>\nstream")));
        assertEquals(end - stream, length);
        var attachment = (Map<?, ?>) ((List<?>) payload.get("attachments")).getFirst();
        assertEquals("DalamanWay-Partner-Report-2026-12-07-42.pdf", attachment.get("filename"));
        // Optional local-only preview: synthetic figures and .invalid recipient, never an SMTP call.
        String preview = System.getProperty("partner.report.preview-dir");
        if (preview != null) {
            Path directory = Path.of(preview); Files.createDirectories(directory);
            Files.write(directory.resolve("DalamanWay-Partner-Report-SAMPLE.pdf"), bytes);
            Files.writeString(directory.resolve("DalamanWay-Partner-Report-SAMPLE.html"), (String) payload.get("html"));
        }
    }
}
