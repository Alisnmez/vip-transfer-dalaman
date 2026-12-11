package com.viptransfer.email;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class BookingEmailProof {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final EmailSettings mail;
    private final EmailGateway gateway;
    private final MailDomain domains;
    private final ObjectMapper json;


    public BookingEmailProof(JdbcTemplate db, TransactionTemplate tx, EmailSettings mail, EmailGateway gateway,
                            MailDomain domains, ObjectMapper json) {
        this.db=db; this.tx=tx; this.mail=mail; this.gateway=gateway; this.domains=domains; this.json=json;
    }

    static String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    static String addressHash(String email) {
        int at = email.lastIndexOf('@');
        return hash(email.substring(0,at+1) + email.substring(at+1).toLowerCase(Locale.ROOT));
    }

    boolean blocked(String digest) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM booking_email_suppression WHERE address_hash=?)",Boolean.class,digest));
    }

    // Runs before the booking transaction: the reservation and its notifications do not exist yet.
    public void challenge(String email, String key, String code) {
        if (!mail.enabled()) throw error(HttpStatus.SERVICE_UNAVAILABLE);
        if (key == null) throw error(HttpStatus.BAD_REQUEST);
        String digest = addressHash(email);
        if (blocked(digest)) throw error(HttpStatus.UNPROCESSABLE_ENTITY);
        if (code != null && !code.isBlank()) return;
        if (active(key,digest)) throw error(HttpStatus.PRECONDITION_REQUIRED);
        var route = domains.lookup(email.substring(email.lastIndexOf('@')+1));
        if (route == MailDomain.Result.INVALID) throw error(HttpStatus.UNPROCESSABLE_ENTITY);
        if (route == MailDomain.Result.TEMPORARY) throw error(HttpStatus.SERVICE_UNAVAILABLE);
        byte[] bytes = new byte[8];
        RANDOM.nextBytes(bytes);
        String secret = HexFormat.of().formatHex(bytes);
        boolean send = Boolean.TRUE.equals(tx.execute(status -> {
            // Serialise the short reservation of the send quota across application instances.
            db.execute("SELECT pg_advisory_xact_lock(72630119)");
            db.update("DELETE FROM booking_email_challenge WHERE issued_at < now() - interval '1 day'");
            if (active(key,digest)) return false;
            Integer count = db.queryForObject("SELECT count(*) FROM booking_email_challenge WHERE issued_at > now()-interval '1 hour' AND address_hash=?",Integer.class,digest);
            Integer total = db.queryForObject("SELECT count(*) FROM booking_email_challenge WHERE issued_at > now()-interval '1 hour'",Integer.class);
            if (count >= 3 || total >= 120) throw error(HttpStatus.TOO_MANY_REQUESTS);
            if (db.update("INSERT INTO booking_email_challenge(request_key,address_hash,code_hash) VALUES(?,?,?) ON CONFLICT DO NOTHING",key,digest,hash(key+secret)) == 0) {
                int replaced=db.update("UPDATE booking_email_challenge SET code_hash=?, issued_at=now() WHERE request_key=? AND address_hash=? AND issued_at <= now()-interval '10 minutes'",hash(key+secret),key,digest);
                if (replaced==0) throw error(HttpStatus.CONFLICT);
            }
            return true;
        }));
        if (send) {
            try {
                var payload = Map.of("from",mail.from(),"reply_to",mail.replyTo(),"to",List.of(email),
                        "subject","DalamanWay | Verify your email address","text","Your DalamanWay booking verification code is "+secret+". It expires in 10 minutes. If you did not request a transfer, you can ignore this email.");
                gateway.send(UUID.randomUUID().toString(),json.writeValueAsString(payload));
            } catch (com.fasterxml.jackson.core.JsonProcessingException | EmailGateway.DeliveryFailure e) {
                db.update("UPDATE booking_email_challenge SET code_hash='!' WHERE request_key=? AND code_hash=?",key,hash(key+secret));
                if (e instanceof EmailGateway.DeliveryFailure && "MAILBOX_5_1_1".equals(e.getMessage())) {
                    db.update("INSERT INTO booking_email_suppression(address_hash) VALUES(?) ON CONFLICT DO NOTHING",digest);
                    throw error(HttpStatus.UNPROCESSABLE_ENTITY);
                }
                throw error(HttpStatus.SERVICE_UNAVAILABLE);
            }
        }
        throw error(HttpStatus.PRECONDITION_REQUIRED);
    }

    private boolean active(String key,String digest) {
        var rows = db.queryForList("SELECT trim(code_hash) FROM booking_email_challenge WHERE request_key=? AND address_hash=? AND issued_at > now()-interval '10 minutes'",String.class,key,digest);
        if (rows.contains("!")) throw error(HttpStatus.SERVICE_UNAVAILABLE);
        return !rows.isEmpty();
    }

    // Consume inside the transaction that creates the booking; rollback also restores the proof.
    public void consume(String email,String key,String code) {
        if (code==null || !code.matches("(?i)[0-9a-f]{16}") || db.update("""
                UPDATE booking_email_challenge SET code_hash=''
                WHERE request_key=? AND address_hash=? AND code_hash=? AND issued_at > now()-interval '10 minutes'
                """,key,addressHash(email),hash(key+code.toLowerCase(Locale.ROOT)))!=1) throw error(HttpStatus.PRECONDITION_FAILED);
    }
    private static ResponseStatusException error(HttpStatus status) {
        return new ResponseStatusException(status,"Booking email verification required.");
    }
}
