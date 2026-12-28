package com.viptransfer.partner;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Admin-only capability and read-back. A closed or unavailable TEST action has no response body. */
@RestController
final class Partner2027BookingCashReadController {
    private final ObjectProvider<Partner2027BookingCashService> stagedCash;

    Partner2027BookingCashReadController(ObjectProvider<Partner2027BookingCashService> stagedCash) {
        this.stagedCash = stagedCash;
    }

    @GetMapping("/bookings/{id:[0-9]+}/programme-2027/cash")
    ResponseEntity<Partner2027BookingCashService.Status> read(@PathVariable long id) {
        var service = stagedCash.getIfAvailable();
        if (service != null) {
            var status = service.status(id);
            if (status.isPresent()) return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(status.get());
        }
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
