package com.viptransfer.pricing;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/admin/partners")
public class PartnerCommissionController {
 private final LegacyCommissionRepository history;
 public PartnerCommissionController(LegacyCommissionRepository history){this.history=history;}
 @GetMapping("/{partnerId}/commissions") public List<Map<String,Object>> list(@PathVariable Long partnerId){return history.list(partnerId);}
 @GetMapping("/commissions/summary") public Map<String,Object> summary(){return history.summary();}
 @GetMapping("/{partnerId}/commissions/payments") public List<Map<String,Object>> payments(@PathVariable Long partnerId){return history.payments(partnerId);}
    /** Legacy leg-based writes cannot establish payment evidence under the new policy. */
    @PostMapping({"/{partnerId}/commissions/{bookingId}/earn", "/{partnerId}/commissions/{bookingId}/reverse", "/{partnerId}/commissions/{bookingId}/pay"})
    public void legacyMutation() {
        throw new ResponseStatusException(HttpStatus.CONFLICT,
            "Use reservation-based partner accounting. Historical records are retained.");
    }
}
