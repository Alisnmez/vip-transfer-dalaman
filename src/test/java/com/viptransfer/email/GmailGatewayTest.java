package com.viptransfer.email;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import java.util.Properties;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GmailGatewayTest {
    private static final String PAYLOAD = """
            {"from":"untrusted@example.com","to":["customer@example.com"],
            "reply_to":"dalamanway.booking@gmail.com","subject":"Booking received","text":"Pending confirmation."}
            """;

    @Test void usesOnlyTheAuthorizedGmailSenderAndKeepsRecipientsSeparate() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        new GmailGateway(sender, new ObjectMapper()).send("event-1", PAYLOAD);
        verify(sender).send(message);
        assertEquals("DalamanWay <dalamanway.booking@gmail.com>", message.getFrom()[0].toString());
        assertEquals("dalamanway.booking@gmail.com", message.getReplyTo()[0].toString());
        assertEquals(1, message.getAllRecipients().length);
        assertEquals("customer@example.com", message.getAllRecipients()[0].toString());
        assertEquals("Pending confirmation.", message.getContent());
        assertEquals("event-1", message.getHeader("X-DalamanWay-Event", null));
    }
    @Test void htmlNotificationContainsPlainTextAndHtmlAlternatives() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        String payload = """
                {"from":"dalamanway.booking@gmail.com","to":["customer@example.com"],
                "reply_to":"dalamanway.booking@gmail.com","subject":"Booking received",
                "text":"Pending confirmation.","html":"<h1>Booking received</h1>"}
                """;
        new GmailGateway(sender, new ObjectMapper()).send("event-html", payload);
        verify(sender).send(message);
        message.saveChanges();
        assertTrue(message.isMimeType("multipart/*"));
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        message.writeTo(output);
        String mime = output.toString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(mime.contains("text/plain"));
        assertTrue(mime.contains("text/html"));

    }
    @Test void uncertainSmtpFailureIsNotAutomaticallyRetried() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailSendException("private details")).when(sender).send(any(MimeMessage.class));
        var error = assertThrows(EmailGateway.DeliveryFailure.class,
                () -> new GmailGateway(sender, new ObjectMapper()).send("event-1", PAYLOAD));
        assertEquals("SMTP_UNKNOWN", error.getMessage()); assertFalse(error.retryable);
    }
    @Test void authenticationFailureNeverLeaksCredentialsOrProviderText() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailAuthenticationException("secret")).when(sender).send(any(MimeMessage.class));
        var error = assertThrows(EmailGateway.DeliveryFailure.class,
                () -> new GmailGateway(sender, new ObjectMapper()).send("event-1", PAYLOAD));
        assertEquals("SMTP_AUTH", error.getMessage()); assertFalse(error.retryable);
    }

    @Test void reportPdfIsADownloadableAttachmentAlongsideBothTextAlternatives() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        byte[] pdf = "%PDF-1.4\nsynthetic report\n%%EOF\n".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        String payload = new ObjectMapper().writeValueAsString(java.util.Map.of(
                "to", java.util.List.of("partner@example.invalid"), "reply_to", "dalamanway.booking@gmail.com",
                "subject", "Partner report", "text", "Account totals.", "html", "<h1>Account totals</h1>",
                "attachments", java.util.List.of(java.util.Map.of("filename", "DalamanWay-Partner-Report.pdf",
                        "content", java.util.Base64.getEncoder().encodeToString(pdf)))));
        new GmailGateway(sender, new ObjectMapper()).send("report-test", payload);
        verify(sender).send(message); message.saveChanges();
        jakarta.mail.BodyPart attachment = findAttachment((jakarta.mail.Multipart) message.getContent());
        assertNotNull(attachment); assertTrue(attachment.isMimeType("application/pdf"));
        assertEquals("DalamanWay-Partner-Report.pdf", attachment.getFileName());
        assertEquals(jakarta.mail.Part.ATTACHMENT, attachment.getDisposition());
        assertArrayEquals(pdf, attachment.getInputStream().readAllBytes());
        var output = new java.io.ByteArrayOutputStream(); message.writeTo(output);
        String mime = output.toString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(mime.contains("text/plain")); assertTrue(mime.contains("text/html"));
        assertEquals(1, message.getAllRecipients().length);
    }
    @Test void malformedOrUnsafeAttachmentFailsBeforeAnySmtpSend() throws Exception {
        for (var attachment : java.util.List.of(
                java.util.Map.of("filename", "report.pdf", "content", "not-base64!"),
                java.util.Map.of("filename", "../report.pdf", "content", "JVBERi0="),
                java.util.Map.of("filename", "report.pdf", "content", "bm90IGEgcGRm"),
                java.util.Map.of("filename", "report.pdf", "content", "A".repeat(700_001)))) {
            JavaMailSender sender = mock(JavaMailSender.class);
            when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
            Map<String, Object> data = new ObjectMapper().readValue(PAYLOAD, new com.fasterxml.jackson.core.type.TypeReference<>() {});
            data.put("attachments", java.util.List.of(attachment));
            String payload = new ObjectMapper().writeValueAsString(data);
            var error = assertThrows(EmailGateway.DeliveryFailure.class,
                    () -> new GmailGateway(sender, new ObjectMapper()).send("bad-report", payload));
            assertEquals("SMTP_MESSAGE", error.getMessage()); assertFalse(error.retryable);
            verify(sender, never()).send(any(MimeMessage.class));
        }
    }
    private static jakarta.mail.BodyPart findAttachment(jakarta.mail.Multipart multipart) throws Exception {
        for (int i = 0; i < multipart.getCount(); i++) {
            var part = multipart.getBodyPart(i);
            if (jakarta.mail.Part.ATTACHMENT.equals(part.getDisposition())) return part;
            if (part.getContent() instanceof jakarta.mail.Multipart nested) {
                var found = findAttachment(nested); if (found != null) return found;
            }
        }
        return null;
    }
    @org.junit.jupiter.api.Test void onlySuppressAnExplicitPermanentFailureForTheActualRecipient() throws Exception {
        var address = new jakarta.mail.internet.InternetAddress("customer@example.com");
        var rejection = new jakarta.mail.SendFailedException("Send failed", new jakarta.mail.MessagingException("550 5.1.1 Unknown mailbox"),
                null, null, new jakarta.mail.Address[]{address});
        var error = new org.springframework.mail.MailSendException("Failure", null, java.util.Map.of("message", rejection));
        org.junit.jupiter.api.Assertions.assertTrue(GmailGateway.rejectedMailbox(error,address.getAddress()));
        org.junit.jupiter.api.Assertions.assertFalse(GmailGateway.rejectedMailbox(error,"other@example.com"));
    }
}
