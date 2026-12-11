package com.viptransfer.email;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.MessagingException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.core.io.ByteArrayResource;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.nio.charset.StandardCharsets;

/** Authenticated Gmail SMTP over required STARTTLS. The normal Google password is never used. */
@Component
@ConditionalOnProperty(name = "app.email.provider", havingValue = "gmail")
public class GmailGateway implements EmailGateway {
    private static final String ACCOUNT = "dalamanway.booking@gmail.com";
    private final JavaMailSender sender;
    private final ObjectMapper json;

    @org.springframework.beans.factory.annotation.Autowired
    public GmailGateway(EmailSettings settings, ObjectMapper json,
                        @Value("${app.email.gmail-password:}") String appPassword) {
        if (settings.enabled() && appPassword.isBlank()) throw new IllegalArgumentException("Gmail requires an app password in the backend environment.");
        var smtp = new JavaMailSenderImpl();
        smtp.setHost("smtp.gmail.com"); smtp.setPort(587); smtp.setUsername(ACCOUNT);
        smtp.setPassword(appPassword.replace(" ", "")); smtp.setDefaultEncoding(StandardCharsets.UTF_8.name());
        var properties = smtp.getJavaMailProperties();
        properties.setProperty("mail.smtp.auth", "true");
        properties.setProperty("mail.smtp.starttls.enable", "true");
        properties.setProperty("mail.smtp.starttls.required", "true");
        properties.setProperty("mail.smtp.ssl.checkserveridentity", "true");
        properties.setProperty("mail.smtp.connectiontimeout", "5000");
        properties.setProperty("mail.smtp.timeout", "8000");
        properties.setProperty("mail.smtp.writetimeout", "8000");
        this.sender = smtp; this.json = json;
    }
    GmailGateway(JavaMailSender sender, ObjectMapper json) { this.sender = sender; this.json = json; }

    static boolean rejectedMailbox(Throwable error, String recipient) {
        if (error instanceof org.springframework.mail.MailSendException failure) {
            for (Exception cause : failure.getMessageExceptions()) {
                if (cause instanceof jakarta.mail.SendFailedException rejected && rejected.getInvalidAddresses() != null) {
                    boolean matches = java.util.Arrays.stream(rejected.getInvalidAddresses()).anyMatch(address ->
                            address instanceof jakarta.mail.internet.InternetAddress internet && recipient.equals(internet.getAddress()));
                    if (!matches) continue;
                    for (Exception nested = rejected; nested instanceof MessagingException mail; nested = mail.getNextException()) {
                        if (mail.getMessage() != null && mail.getMessage().matches("(?s).*\\b550[ -]+5\\.1\\.1\\b.*")) return true;
                        if (mail.getNextException() == mail) break;
                    }
                }
            }
        }
        return false;
    }

    public String send(String eventId, String payload) {
        String recipient = "";
        try {
            Map<?, ?> data = json.readValue(payload, Map.class);
            var message = sender.createMimeMessage();
            Object rawAttachments = data.get("attachments");
            if (rawAttachments != null && !(rawAttachments instanceof List<?>)) throw new IllegalArgumentException("Invalid attachments");
            List<?> attachments = rawAttachments == null ? List.of() : (List<?>) rawAttachments;
            if (attachments.size() > 1) throw new IllegalArgumentException("Too many attachments");
            var helper = new MimeMessageHelper(message, !attachments.isEmpty() || data.get("html") instanceof String html && !html.isBlank(), StandardCharsets.UTF_8.name());
            // Enforce authenticated identity rather than accepting an arbitrary From from old queue entries.
            helper.setFrom(ACCOUNT, "DalamanWay");
            var recipients = (java.util.List<?>) data.get("to");
            recipient = (String) recipients.getFirst();
            helper.setTo(recipient);
            helper.setReplyTo((String) data.get("reply_to"));
            helper.setSubject((String) data.get("subject"));
            String html = (String) data.get("html");
            if (html != null && !html.isBlank()) helper.setText((String) data.get("text"), html);
            else helper.setText((String) data.get("text"), false);
            // Frozen report bytes only: never fetch a URL or expose a public financial download link.
            for (Object value : attachments) {
                if (!(value instanceof Map<?, ?> attachment)
                        || !(attachment.get("filename") instanceof String filename)
                        || !filename.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,149}\\.pdf")
                        || !(attachment.get("content") instanceof String encoded)
                        || encoded.length() > 700_000) throw new IllegalArgumentException("Invalid PDF attachment");
                byte[] bytes = Base64.getDecoder().decode(encoded);
                if (bytes.length < 5 || bytes.length > 512 * 1024
                        || !new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-"))
                    throw new IllegalArgumentException("Invalid PDF attachment");
                helper.addAttachment(filename, new ByteArrayResource(bytes), "application/pdf");
            }
            message.setHeader("X-DalamanWay-Event", eventId);
            sender.send(message);
            return message.getMessageID() == null ? "smtp-" + eventId : message.getMessageID();
        } catch (MailAuthenticationException error) {
            throw new DeliveryFailure("SMTP_AUTH", false);
        } catch (MailException error) {
            if (rejectedMailbox(error, recipient)) throw new DeliveryFailure("MAILBOX_5_1_1", false);
            // SMTP has no provider idempotency API. An uncertain send must be reviewed, never blindly resent.
            throw new DeliveryFailure("SMTP_UNKNOWN", false);
        } catch (java.io.IOException | MessagingException | IllegalStateException | IllegalArgumentException error) {
            throw new DeliveryFailure("SMTP_MESSAGE", false);
        }
    }
}
