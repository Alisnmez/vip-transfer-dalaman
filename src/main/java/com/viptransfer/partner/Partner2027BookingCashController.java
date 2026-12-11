package com.viptransfer.partner;

import java.time.Instant;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Existing admin-only booking prefix. Deliberately not in the existing CSRF exception list. */
@RestController
@ConditionalOnProperty(name = "app.partner.cash-2027.enabled", havingValue = "true")
@RequestMapping("/bookings/{id:[0-9]+}/programme-2027/cash")
final class Partner2027BookingCashController {
    private final Partner2027BookingCashService service;

    Partner2027BookingCashController(Partner2027BookingCashService service) {
        this.service = service;
    }

    record Evidence(@NotNull @Positive Long receivedPence, @NotBlank String currency,
                    @NotNull Instant receivedAt) {}

    @PostMapping("/confirm")
    ResponseEntity<Partner2027BookingCashService.Confirmation> confirm(@PathVariable long id,
            @Valid @RequestBody Evidence evidence) {
        var receipt = new PartnerPaidEventStore2027.Receipt(evidence.receivedPence(), evidence.currency(), evidence.receivedAt());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.confirm(id, receipt));
    }
}
