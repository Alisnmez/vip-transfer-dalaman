package com.viptransfer.email;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.Booking;
import com.viptransfer.booking.BookingManagementRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Queue inside the booking transaction; delivery never runs on the customer's request thread. */
@Service
public class BookingEmails {
    public static final String PICKUP_QUEUED = "Pickup email queued (24h)";
    private static final String REVIEW_URL = "https://dalamanway.com/reviews#share-review";
    private static final String FACEBOOK_URL = "https://www.facebook.com/DalamanWay/";
    private static final java.time.ZoneId TURKEY = java.time.ZoneId.of("Europe/Istanbul");
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final EmailSettings settings;

    public BookingEmails(JdbcTemplate jdbc, ObjectMapper json, EmailSettings settings) {
        this.jdbc = jdbc; this.json = json; this.settings = settings;
    }

    public void queue(Booking booking, String event) {
        if (!settings.enabled()) return;
        // Suppress synthetic/special-use recipients; never send these tests to the operator either.
        String email = booking.getEmail();
        if (email == null || email.isBlank() || email.toLowerCase(java.util.Locale.ROOT).endsWith(".invalid")) return;
        // BookingService holds the booking row lock. Reopening and completing the booking
        // again must not create another customer/operator pair, even after an uncertain send.
        if ("COMPLETED".equals(event) && Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM booking_email_outbox WHERE booking_id = ? AND event_type = 'COMPLETED')",
                Boolean.class, booking.getId()))) {
            return;
        }
        String description = switch (event) {
            case "CONFIRMED" -> "Thank you for choosing DalamanWay! Your transfer booking is confirmed. Your journey details are listed below. Please keep your booking reference for future communication. Our team will arrange your transfer.";
            case "CANCELLED" -> "Your booking has been cancelled by the operator.";
            case "COMPLETED" -> "Thank you for choosing DalamanWay. We hope you enjoyed your journey.";
            default -> throw new IllegalArgumentException("Unsupported booking email event.");
        };
        String details = "Booking reference: " + booking.getReference()
                + "\nPickup: " + booking.getPickUpLocation()
                + "\nDestination: " + booking.getDropOffLocation()
                + "\nPickup time (Turkey local time): " + booking.getTransferDateTime()
                + (booking.getReturnDateTime() == null ? "" : "\nReturn time (Turkey local time): " + booking.getReturnDateTime())
                + "\nPassengers: " + booking.getPassengerCount()
                + ("round-trip".equals(booking.getTripType()) ? "\nQuoted total fare: GBP " : "\nQuoted fare: GBP ")
                + booking.getPrice().toPlainString();
        String text = "DalamanWay\n\n" + description + "\n\n" + details
                + "\n\n" + paymentTerms(booking)
                + "\nFor questions, reply to this email quoting your booking reference.\nhttps://dalamanway.com";
        String subject = switch (event) {
            case "CONFIRMED" -> "Your airport transfer is confirmed";
            case "CANCELLED" -> "Your transfer booking has been cancelled";
            case "COMPLETED" -> "Thank you for travelling with DalamanWay";
            default -> throw new IllegalArgumentException("Unsupported booking email event.");
        };
        String html;
        if ("COMPLETED".equals(event)) {
            text = "DalamanWay\n\n" + description + "\nHow was your transfer? We’d love to hear from you."
                    + "\n\nLeave a review: " + REVIEW_URL + "\nFollow us on Facebook: " + FACEBOOK_URL
                    + "\n\nBooking reference: " + booking.getReference();
            html = brandedEmail("COMPLETED", "#2A9D8F", "Thank you for travelling with us",
                    "How was your transfer? We’d love to hear about your experience.",
                    """
                    <p style="margin:0 0 20px"><a href="%s" style="display:inline-block;background:#15766D;color:#fff;text-decoration:none;padding:13px 22px;border-radius:7px;font-size:15px;font-weight:700">Leave a review</a></p>
                    <p style="margin:0 0 24px"><a href="%s" style="color:#1E3A5F;font-size:14px;text-decoration:underline">Follow us on Facebook</a></p>
                    <p style="font-size:13px;color:#64748b;margin:0">Booking reference: %s</p>
                    """.formatted(REVIEW_URL, FACEBOOK_URL, escape(booking.getReference())));
        } else {
            html = customerHtml(booking, event, description).replace("DETAIL_CHANGES", "");
        }
        enqueue(booking.getId(), event, email, "DalamanWay | " + subject + " (" + booking.getReference() + ")", text, html);
        // Gmail keeps both customer messages in Sent. Retain separate cancellation and request alerts.
        boolean copyToSender = ("CONFIRMED".equals(event) || "COMPLETED".equals(event))
                && "gmail".equalsIgnoreCase(settings.provider())
                && GmailGateway.isSendingAccount(settings.operator());
        if (!copyToSender && settings.operator() != null && !settings.operator().isBlank()) {
            enqueue(booking.getId(), event, settings.operator(), "[Operator] DalamanWay #" + booking.getId() + " — " + event,
                    description + "\n\n" + details + "\nReview details in the admin panel: https://dalamanway.com/admin/bookings/" + booking.getId(), null);
        }
    }

    /** Customer request receipts and operator alerts use the existing transactional outbox. */
    public void queueManagementRequest(Booking booking, BookingManagementRequest request) {
        if (!settings.enabled()) return;
        String kind = "CHANGE".equals(request.getRequestType()) ? "change" : "cancellation";
        String event = "MANAGEMENT_REQUEST";
        String customerText = "DalamanWay\n\nWe received your " + kind + " request for booking " + booking.getReference()
                + ". Your booking has not been changed or cancelled. Please wait for our written confirmation.\n\n"
                + "Request: " + request.getMessage()
                + "\n\nIf you did not send this request, contact us by replying to this email.\nhttps://dalamanway.com/booking/lookup";
        String email = booking.getEmail();
        if (email != null && !email.isBlank() && !email.toLowerCase(Locale.ROOT).endsWith(".invalid")) {
            enqueue(booking.getId(), event, email,
                    "DalamanWay | We received your booking " + kind + " request (" + booking.getReference() + ")",
                    customerText, managementReceiptHtml(booking, request, kind));
        }
        if (settings.operator() != null && !settings.operator().isBlank()) {
            String operatorText = "New " + kind + " request received in Manage My Booking.\n\n"
                    + "Request ID: " + request.getId()
                    + "\nBooking reference: " + booking.getReference()
                    + "\nCustomer: " + booking.getCustomerName()
                    + "\nCustomer email: " + booking.getEmail()
                    + "\nPhone: " + booking.getPhoneNumber()
                    + "\nJourney: " + booking.getPickUpLocation() + " → " + booking.getDropOffLocation()
                    + "\nPickup time (Türkiye): " + booking.getTransferDateTime()
                    + "\n\nCustomer's request:\n" + request.getMessage()
                    + "\n\nReview and update the request in the admin panel: https://dalamanway.com/admin/management-requests";
            enqueue(booking.getId(), event, settings.operator(),
                    "[Manage booking] " + kind + " request #" + request.getId() + " for booking " + booking.getReference(),
                    operatorText, null);
        }
    }

    private static String managementReceiptHtml(Booking booking, BookingManagementRequest request, String kind) {
        String description = "We have received your " + kind + " request. Your existing booking remains unchanged until our team confirms the outcome in writing.";
        String html = customerHtml(booking, "MANAGEMENT_RECEIVED", description);
        String messageBlock = "<div style='padding:16px;margin-bottom:20px;background:#f1f5f9;border-radius:8px'>"
                + "<strong style='color:#1E3A5F'>Your request</strong>"
                + "<p style='white-space:pre-wrap;color:#475569;font-size:14px;line-height:1.6'>"
                + escape(request.getMessage()) + "</p></div>";
        return html.replace("DETAIL_CHANGES", messageBlock)
                .replace("Visit DalamanWay", "Manage My Booking")
                .replace("href=\"https://dalamanway.com\"", "href=\"https://dalamanway.com/booking/lookup\"");
    }

    /** Send branded customer notifications for approved or declined management requests. */
    public void queueManagementRequestDecision(Booking booking, BookingManagementRequest request) {
        if (!settings.enabled() || booking.getEmail() == null || booking.getEmail().isBlank()
                || booking.getEmail().toLowerCase(Locale.ROOT).endsWith(".invalid")) return;

        boolean change = "CHANGE".equals(request.getRequestType());
        boolean approved = "RESOLVED".equals(request.getStatus());
        // A successful cancellation already queues the branded CANCELLED booking email.
        // Do not send a second, confusing decision email for the same cancellation.
        if (!change && approved) return;

        String event = change
                ? (approved ? "CHANGE_APPROVED" : "CHANGE_DECLINED")
                : "CANCELLATION_DECLINED";
        String subject = switch (event) {
            case "CHANGE_APPROVED" -> "Your booking change request has been approved";
            case "CHANGE_DECLINED" -> "Update on your booking change request";
            default -> "Update on your booking cancellation request";
        };
        String description = switch (event) {
            case "CHANGE_APPROVED" -> "Your requested change has been approved. Please review your updated transfer details below.";
            case "CHANGE_DECLINED" -> "We are sorry, but we could not approve your requested change. Your existing transfer arrangements remain unchanged.";
            default -> "We are sorry, but we could not approve your cancellation request. Your booking has not been cancelled.";
        };
        String note = request.getAdminNote();
        String noteText = note == null || note.isBlank() ? "" : "\n\nMessage from our team: " + note;
        String text = "DalamanWay\n\n" + description + "\n\nBooking reference: " + booking.getReference()
                + noteText + "\n\nIf you need assistance, reply to this email.\nhttps://dalamanway.com/booking/lookup";
        String html = customerHtml(booking, event, description)
                .replace("DETAIL_CHANGES", note == null || note.isBlank() ? ""
                        : "<div style='padding:16px;margin-bottom:20px;background:#f1f5f9;border-radius:8px'>"
                        + "<strong style='color:#1E3A5F'>Message from our team</strong>"
                        + "<p style='white-space:pre-wrap;color:#475569;font-size:14px;line-height:1.6'>"
                        + escape(note) + "</p></div>");
        enqueue(booking.getId(), "MANAGEMENT_DECISION", booking.getEmail(),
                "DalamanWay | " + subject + " (" + booking.getReference() + ")", text, html);
    }

    /** Notify only when customer-facing journey details change, with a before/after summary. */
    public void queueUpdated(Booking booking, String changes) {
        if (!settings.enabled() || booking.getEmail() == null || booking.getEmail().isBlank()
                || booking.getEmail().toLowerCase(Locale.ROOT).endsWith(".invalid")) return;
        String description = "Your transfer details have been updated. Please review the changes below. "
                + "If you did not request this change, reply to this email.";
        String text = "DalamanWay\n\n" + description + "\n\nChanges:\n" + changes
                + "\n\nBooking reference: " + booking.getReference()
                + "\n" + paymentTerms(booking);
        String html = customerHtml(booking, "UPDATED", description)
                .replace("DETAIL_CHANGES", "<div style='white-space:pre-line;padding:14px;background:#f1f5f9;color:#1E3A5F;font-size:14px'>"
                        + escape(changes).replace("\n", "<br>") + "</div>");
        enqueue(booking.getId(), "UPDATED", booking.getEmail(),
                "DalamanWay | Your transfer details have been updated (" + booking.getReference() + ")", text, html);
    }

    /** Display the persisted quote, never recalculate a fare from the current catalogue. */
    private static String paymentTerms(Booking booking) {
        String noOnlinePayment = "No online payment has been collected.";
        if ("CANCELLED".equals(booking.getStatus())) return noOnlinePayment;
        var total = booking.getPrice().setScale(2, java.math.RoundingMode.HALF_UP);
        if ("round-trip".equals(booking.getTripType())) {
            var outbound = total.divide(java.math.BigDecimal.valueOf(2), 2, java.math.RoundingMode.HALF_UP);
            var returning = total.subtract(outbound);
            return noOnlinePayment + " Your quoted round-trip total is GBP " + total.toPlainString()
                    + ". Payment is in cash in GBP: 50% (GBP " + outbound.toPlainString()
                    + ") on the outbound service day and the remaining 50% (GBP " + returning.toPlainString()
                    + ") on the return service day.";
        }
        return noOnlinePayment + " The quoted fare of GBP " + total.toPlainString()
                + " is paid in cash in GBP on the service day.";
    }

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("EEE, d MMM yyyy 'at' HH:mm", Locale.UK);

    private static String escape(String value) {
        if (value == null) return "—";
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }

    private static String row(String label, String value) {
        return "<tr><td style='padding:10px 0;color:#64748b;font-size:13px;vertical-align:top;width:38%'>"
                + escape(label) + "</td><td style='padding:10px 0;color:#1E3A5F;font-size:14px;font-weight:600;vertical-align:top'>"
                + escape(value) + "</td></tr>";
    }

    private static String customerHtml(Booking booking, String event, String description) {
        String headline = switch (event) {
            case "CONFIRMED" -> "Your transfer is confirmed";
            case "CANCELLED" -> "Your booking has been cancelled";
            case "UPDATED" -> "Your transfer details have been updated";
            case "MANAGEMENT_RECEIVED" -> "We received your booking request";
            case "CHANGE_APPROVED" -> "Your booking change is approved";
            case "CHANGE_DECLINED" -> "Update on your change request";
            case "CANCELLATION_DECLINED" -> "Update on your cancellation request";
            default -> throw new IllegalArgumentException("Unsupported booking email event.");
        };
        String status = switch (event) {
            case "MANAGEMENT_RECEIVED" -> "REQUEST RECEIVED";
            case "CHANGE_APPROVED" -> "CHANGE APPROVED";
            case "CHANGE_DECLINED" -> "CHANGE NOT APPROVED";
            case "CANCELLATION_DECLINED" -> "CANCELLATION NOT APPROVED";
            default -> event;
        };
        String statusColor = switch (event) {
            case "CONFIRMED", "UPDATED", "CHANGE_APPROVED", "MANAGEMENT_RECEIVED" -> "#2A9D8F";
            case "CHANGE_DECLINED", "CANCELLATION_DECLINED" -> "#B42318";
            case "CANCELLED" -> "#B42318";
            default -> "#A16207";
        };
        String rows = row("Booking reference", booking.getReference())
                + row("Pick-up", booking.getPickUpLocation())
                + row("Destination", booking.getDropOffLocation())
                + row("Pick-up date & time", booking.getTransferDateTime().format(DATE_FORMAT) + " (Türkiye time)")
                + (booking.getReturnDateTime() == null ? "" :
                    row("Return date & time", booking.getReturnDateTime().format(DATE_FORMAT) + " (Türkiye time)"))
                + row("Passengers", String.valueOf(booking.getPassengerCount()))
                + (booking.getVehicleId() == null || booking.getVehicleId().isBlank() ? "" : row("Vehicle", booking.getVehicleId()))
                + (booking.getFlightNumber() == null || booking.getFlightNumber().isBlank() ? "" : row("Flight number", booking.getFlightNumber()))
                + row("round-trip".equals(booking.getTripType()) ? "Quoted total fare" : "Quoted fare",
                    "£" + booking.getPrice().setScale(2, java.math.RoundingMode.HALF_UP).toPlainString());
        String content = """
                DETAIL_CHANGES<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0">DETAIL_ROWS</table>
                <p style="font-size:13px;line-height:1.7;color:#64748b;margin:24px 0 0">PAYMENT_TERMS</p>
                <p style="font-size:14px;line-height:1.7;color:#475569;margin:16px 0 0">Need help? Simply reply to this email and include your booking reference.</p>
                <p style="margin:24px 0 0"><a href="https://dalamanway.com" style="display:inline-block;background:#2A9D8F;color:#fff;text-decoration:none;padding:13px 22px;border-radius:7px;font-size:14px;font-weight:700">Visit DalamanWay</a></p>
                """.replace("PAYMENT_TERMS", escape(paymentTerms(booking))).replace("DETAIL_ROWS", rows);
        return brandedEmail(status, statusColor, headline, description, content);
    }

    private static String brandedEmail(String status, String statusColor, String headline, String description, String body) {
        return """
                <!doctype html><html lang="en"><head><meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="margin:0;padding:0;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif;color:#1E3A5F">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#F8FAFC">
                <tr><td align="center" style="padding:32px 14px">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
                <tr><td style="background:#1E3A5F;padding:27px 32px">
                <div style="font-size:27px;line-height:1.2;font-weight:700;color:#fff;letter-spacing:-.5px">Dalaman<span style="color:#55C6B6">Way</span></div>
                <div style="font-size:10px;letter-spacing:2px;color:#d8e8f1;margin-top:7px">PRIVATE AIRPORT TRANSFERS</div>
                </td></tr><tr><td style="padding:32px">
                <div style="display:inline-block;padding:7px 12px;border-radius:20px;background:#f1f5f9;color:STATUS_COLOR;font-size:12px;font-weight:700;letter-spacing:1px">STATUS_TEXT</div>
                <h1 style="font-size:25px;line-height:1.3;margin:20px 0 12px;color:#1E3A5F">HEADLINE_TEXT</h1>
                <p style="font-size:15px;line-height:1.7;color:#475569;margin:0 0 24px">DESCRIPTION_TEXT</p>
                MESSAGE_BODY
                </td></tr><tr><td style="background:#f1f5f9;padding:22px 32px;text-align:center;color:#64748b;font-size:12px;line-height:1.7">
                DalamanWay · Private Airport Transfers<br>Thank you for choosing us for your journey.
                </td></tr></table></td></tr></table></body></html>
                """.replace("STATUS_COLOR", statusColor).replace("STATUS_TEXT", escape(status))
                .replace("HEADLINE_TEXT", escape(headline)).replace("DESCRIPTION_TEXT", escape(description))
                .replace("MESSAGE_BODY", body);
    }

    /** Manual dispatch only. The caller locks the booking and checks the confirmed leg and revision. */
    public boolean queuePickup(Booking booking, String leg, String driver, String phone, String plate, String meetingPoint) {
        String email = booking.getEmail();
        boolean returning = "return".equals(leg);
        if (!settings.enabled() || (!returning && !"outbound".equals(leg))
                || !"CONFIRMED".equals(booking.getStatus()) || email == null || email.isBlank()
                || email.strip().toLowerCase(Locale.ROOT).endsWith(".invalid")
                || driver == null || driver.isBlank() || phone == null || phone.isBlank()
                || meetingPoint == null || meetingPoint.isBlank()) return false;
        var local = returning ? booking.getReturnDateTime() : booking.getTransferDateTime();
        if (local == null) return false;
        Instant pickup = local.atZone(TURKEY).toInstant();
        Instant now = Instant.now();
        if (!pickup.isAfter(now) || pickup.isAfter(now.plus(24, ChronoUnit.HOURS))) return false;
        String event = returning ? "PICKUP_RETURN" : "PICKUP_OUTBOUND";
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM booking_email_outbox
                    WHERE booking_id = ? AND event_type = ? AND expires_at = ?)
                """, Boolean.class, booking.getId(), event, java.sql.Timestamp.from(pickup)))) return false;

        String origin = returning ? booking.getDropOffLocation() : booking.getPickUpLocation();
        String destination = returning ? booking.getPickUpLocation() : booking.getDropOffLocation();
        String title = returning ? "Your return transfer" : "Your upcoming transfer";
        String greeting = "Please meet your driver at the location below. If you need help finding them, give them a call.";
        var fields = new LinkedHashMap<String, String>();
        fields.put("Pick-up", local.format(DATE_FORMAT) + " (Türkiye time)");
        fields.put("Route", origin + " → " + destination);
        fields.put("Meeting point", meetingPoint.strip());
        fields.put("Driver", driver.strip());
        fields.put("Driver’s phone", phone.strip());
        if (plate != null && !plate.isBlank()) fields.put("Number plate", plate.strip());
        fields.put("Booking reference", booking.getReference());
        StringBuilder text = new StringBuilder("DalamanWay\n\n").append(title).append("\n").append(greeting).append("\n");
        StringBuilder rows = new StringBuilder();
        fields.forEach((name, value) -> {
            text.append("\n").append(name).append(": ").append(value);
            rows.append(row(name, value));
        });
        String html = brandedEmail("PICK-UP REMINDER", "#15766D", title, greeting,
                "<table role='presentation' cellpadding='0' cellspacing='0' width='100%' style='table-layout:fixed;overflow-wrap:anywhere;border-top:1px solid #e2e8f0'>"
                        + rows + "</table>");
        enqueue(booking.getId(), event, email, "DalamanWay | " + title + " (" + booking.getReference() + ")",
                text + "\n\nThank you for choosing DalamanWay.", html, pickup);
        return true;
    }

    private void enqueue(Long bookingId, String event, String recipient, String subject, String text, String html) {
        enqueue(bookingId, event, recipient, subject, text, html, Instant.now().plus(23, ChronoUnit.HOURS));
    }

    private void enqueue(Long bookingId, String event, String recipient, String subject, String text, String html, Instant expiresAt) {
        var payload = new LinkedHashMap<String, Object>();
        payload.put("from", settings.from()); payload.put("to", List.of(recipient));
        payload.put("reply_to", settings.replyTo()); payload.put("subject", subject); payload.put("text", text);
        if (html != null) payload.put("html", html);
        try {
            Instant now = Instant.now();
            jdbc.update("""
                    INSERT INTO booking_email_outbox
                    (id, booking_id, event_type, payload, status, attempts, created_at, next_attempt_at, expires_at)
                    VALUES (?, ?, ?, ?, 'PENDING', 0, ?, ?, ?)
                    """, UUID.randomUUID(), bookingId, event, json.writeValueAsString(payload),
                    java.sql.Timestamp.from(now), java.sql.Timestamp.from(now), java.sql.Timestamp.from(expiresAt));
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Could not serialize booking notification.");
        }
    }
}
