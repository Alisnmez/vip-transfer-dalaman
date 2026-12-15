package com.viptransfer.partner;

import java.time.Instant;
import java.time.format.DateTimeParseException;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Under the existing admin-only security and CORS prefix. No delivery or mutation endpoint. */
@RestController
@ConditionalOnProperty(name = "app.partner.preview-2027.enabled", havingValue = "true")
@RequestMapping("/admin/partner-program/{partner}/programme-2027")
final class Partner2027PreviewController {
    private final Partner2027PreviewService service;

    Partner2027PreviewController(Partner2027PreviewService service) {
        this.service = service;
    }

    @GetMapping("/weekly-preview")
    ResponseEntity<PartnerWeeklyReport2027.Output> weeklyPreview(@PathVariable long partner,
            @RequestParam(required = false) String from, @RequestParam(required = false) String to,
            @RequestParam(required = false) String period) {
        if (period != null) {
            if (!"previous-uk-week".equals(period) || from != null || to != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose one reporting period");
            }
            var draft = service.preparePreviousUkWeek(partner);
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(draft.forPartner(partner));
        }
        if (from == null || to == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use explicit ISO reporting boundaries");
        }
        try {
            var output = service.read(partner, Instant.parse(from), Instant.parse(to));
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(output);
        } catch (DateTimeParseException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use explicit ISO reporting boundaries", ex);
        }
    }
}
