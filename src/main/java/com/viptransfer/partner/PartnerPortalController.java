package com.viptransfer.partner;

import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PartnerPortalController {
    private final PartnerPortalService service;

    public PartnerPortalController(PartnerPortalService service) {
        this.service = service;
    }

    public enum Action { ISSUE, REVOKE }
    public record AccessChange(Action action) {}
    public record AccessResult(String key) {
        @Override public String toString() { return "Partner access [redacted]"; }
    }
    public record Login(String key) {
        @Override public String toString() { return "Partner login [redacted]"; }
    }

    @PostMapping(value = "/admin/partner-program/{partner}/access", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AccessResult> change(@PathVariable long partner, @RequestBody AccessChange change) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new AccessResult(service.change(partner, change.action())));
    }

    // One authenticated read. No session cookie or reusable access token in the response.
    @PostMapping(value = "/partner-portal/statement", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> statement(@RequestBody Login login) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.statement(login.key()));
    }
}
