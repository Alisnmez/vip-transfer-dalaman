package com.viptransfer.pricing;

import com.viptransfer.booking.TransferPricingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.time.Instant;

@RestController
@RequestMapping("/route-prices")
public class RoutePriceController {
    // Retired categories remain in the published catalogue for historical compatibility.
    private static final Set<String> ACTIVE_VEHICLES = Set.of("vip-minivan", "premium-vip-minivan", "maybach", "minibus", "minibus-long", "vip-minibus", "vip-minibus-long");
    private final TransferPricingService pricing;
    private final RoutePriceRepository repository;
    private final OfferQuoteService quotes;
    private final PricingOfferRepository offers;
    @org.springframework.beans.factory.annotation.Autowired
    private RoutePriceHistoryService history;

    public RoutePriceController(TransferPricingService pricing, RoutePriceRepository repository) {
        this(pricing, repository, null, null);
    }
    @org.springframework.beans.factory.annotation.Autowired
    public RoutePriceController(TransferPricingService pricing, RoutePriceRepository repository, OfferQuoteService quotes, PricingOfferRepository offers) {
        this.pricing = pricing; this.repository = repository; this.quotes = quotes; this.offers = offers;
    }

    public record PriceEdit(@NotBlank String destination, @NotBlank String vehicleId,
        @NotNull @DecimalMin("0.01") @Digits(integer = 9, fraction = 2) BigDecimal oneWay,
        @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal roundTrip,
        @NotNull @Min(-1) Long version) {}

    public record DisplayedPrice(String destination,String vehicleId,BigDecimal oneWay,BigDecimal roundTrip,long version,
        BigDecimal originalOneWay,BigDecimal originalRoundTrip,BigDecimal savingOneWay,BigDecimal savingRoundTrip,
        BigDecimal tariffOneWay,BigDecimal tariffRoundTrip,
        @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL) String origin) {}
    @GetMapping
    @Transactional(readOnly = true)
    public List<DisplayedPrice> list(@RequestParam(name = "origin", required = false) List<String> origins) {
        // Keep the legacy request without an origin. Never substitute DLM for an unpublished airport.
        if (origins != null && !origins.equals(List.of("DLM"))
                && !origins.equals(List.of(TransferPricingService.DALAMAN_AIRPORT))) {
            if (origins.size() == 1) {
                String code = origins.get(0);
                var rows = pricing.regionalPrices(code);
                if (!rows.isEmpty()) return display(rows, code);
            }
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported price catalogue origin.");
        }
        return list();
    }

    @Transactional(readOnly = true)
    public List<DisplayedPrice> list() {
        return display(pricing.publishedPrices(), null);
    }

    private List<DisplayedPrice> display(List<TransferPricingService.PublishedPrice> catalogue, String origin) {
        var campaigns = offers == null ? List.<PricingOffer>of() : offers.findByPartnerIdIsNullAndActiveTrue();
        var now = java.time.Instant.now();
        return catalogue.stream().map(row -> {
            if (quotes == null) return new DisplayedPrice(row.destination(),row.vehicleId(),row.oneWay(),row.roundTrip(),row.version(),null,null,null,null,row.oneWay(),row.roundTrip(),origin);
            var scoped = origin == null ? row : new TransferPricingService.PublishedPrice(
                origin + ":" + row.destination(), row.vehicleId(), row.oneWay(), row.roundTrip(), row.version(), row.discountBase());
            var one = quotes.quote(scoped,"one-way",now,campaigns);
            var round = quotes.quote(scoped,"round-trip",now,campaigns);
            return new DisplayedPrice(row.destination(),row.vehicleId(),one.total(),round.total(),row.version(),
                one.discount().signum()>0?one.original():null,round.discount().signum()>0?round.original():null,
                one.discount().signum()>0?one.discount():null,round.discount().signum()>0?round.discount():null,row.oneWay(),row.roundTrip(),origin);
        }).toList();
    }

    @PutMapping
    @Transactional
    public TransferPricingService.PublishedPrice update(@Valid @RequestBody PriceEdit edit) {
        if (!ACTIVE_VEHICLES.contains(edit.vehicleId()) || !pricing.isPublishedRoute(edit.destination(), edit.vehicleId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown route or vehicle.");
        }
        BigDecimal roundTrip = TransferPricingService.roundTripPrice(edit.oneWay());
        // Older clients may send this field; it must agree with the derived fare.
        if (edit.roundTrip() != null && edit.roundTrip().compareTo(roundTrip) != 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Round-trip price must be exactly twice the one-way price.");
        }
        RoutePrice row = repository.findByOriginAndDestinationAndVehicleType(TransferPricingService.DALAMAN_AIRPORT, edit.destination(), edit.vehicleId()).orElse(null);
        long currentVersion = row == null ? -1 : row.version;
        if (currentVersion != edit.version()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Price changed. Refresh before editing again.");
        BigDecimal previous = history == null ? null : pricing.publishedPrices(row == null ? List.of() : List.of(row)).stream()
            .filter(p -> p.destination().equals(edit.destination()) && p.vehicleId().equals(edit.vehicleId())).findFirst().orElseThrow().oneWay();
        if (row == null) row = new RoutePrice();
        row.destination = edit.destination();
        row.vehicleType = edit.vehicleId();
        row.price = edit.oneWay();
        row.roundTripPrice = roundTrip;
        row.currency = "GBP";
        row = repository.saveAndFlush(row);
        if (history != null && previous.compareTo(row.price) != 0)
            history.record("SINGLE", null, null, List.of(RoutePriceHistoryService.change(row, previous)));
        return new TransferPricingService.PublishedPrice(row.destination, row.vehicleType, row.price, TransferPricingService.roundTripPrice(row.price), row.version);
    }


    public record BulkRequest(@DecimalMin(value="-100", inclusive=false)
        @DecimalMax("1000") @Digits(integer=4, fraction=2) BigDecimal percentage,
        @Digits(integer=9, fraction=2) BigDecimal fixedAmount,
        @Size(max=531) Set<@NotBlank String> destinations,
        @Size(max=531) Set<@NotBlank String> vehicleIds, String revision) {}

    public record BulkChange(String destination, String vehicleId, BigDecimal before, BigDecimal after,
        BigDecimal beforeRoundTrip, BigDecimal afterRoundTrip, BigDecimal beforeSaleOneWay,
        BigDecimal afterSaleOneWay, BigDecimal beforeSaleRoundTrip, BigDecimal afterSaleRoundTrip) {}
    public record BulkPreview(String revision, List<BulkChange> changes) {}
    private record TariffKey(String destination, String vehicleId) {}

    private List<RoutePrice> bulkRows() {
        return repository.findByOrigin(TransferPricingService.DALAMAN_AIRPORT).stream()
            .sorted(java.util.Comparator.comparing(row -> row.id)).toList();
    }

    private boolean inScope(BulkRequest request, String destination, String vehicleId) {
        return ACTIVE_VEHICLES.contains(vehicleId) && (request.destinations() == null || request.destinations().isEmpty() || request.destinations().contains(destination))
            && (request.vehicleIds() == null || request.vehicleIds().isEmpty() || request.vehicleIds().contains(vehicleId));
    }

    private BulkPreview preview(List<RoutePrice> rows, BulkRequest request) {
        BigDecimal percentage = request.percentage(), fixed = request.fixedAmount();
        if ((percentage == null) == (fixed == null) || (percentage != null ? percentage : fixed).signum() == 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter exactly one non-zero adjustment.");
        var catalogue = pricing.publishedPrices(rows);
        var knownDestinations = catalogue.stream().map(TransferPricingService.PublishedPrice::destination).collect(Collectors.toSet());
        var knownVehicles = catalogue.stream().map(TransferPricingService.PublishedPrice::vehicleId).filter(ACTIVE_VEHICLES::contains).collect(Collectors.toSet());
        if ((request.destinations() != null && !knownDestinations.containsAll(request.destinations()))
                || (request.vehicleIds() != null && !knownVehicles.containsAll(request.vehicleIds())))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown destination or vehicle in adjustment scope.");
        var selected = catalogue.stream().filter(row -> inScope(request, row.destination(), row.vehicleId())).toList();
        if (selected.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No published tariffs match the adjustment scope.");

        var campaigns = offers == null ? List.<PricingOffer>of() : offers.findByPartnerIdIsNullAndActiveTrue();
        Instant now = Instant.now();
        var changes = selected.stream().map(row -> {
            BigDecimal raw = percentage == null ? row.oneWay().add(fixed)
                : row.oneWay().multiply(BigDecimal.ONE.add(percentage.movePointLeft(2)));
            if (raw.signum() <= 0)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resulting tariff must be positive.");
            BigDecimal after = DiscountPriceRounding.roundUp(raw);
            if (after.compareTo(new BigDecimal("999999999.99")) > 0)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resulting tariff is outside the valid range.");
            BigDecimal afterRoundTrip = TransferPricingService.roundTripPrice(after);
            var proposed = new TransferPricingService.PublishedPrice(row.destination(), row.vehicleId(), after, afterRoundTrip, row.version());
            return new BulkChange(row.destination(), row.vehicleId(), row.oneWay(), after, row.roundTrip(), afterRoundTrip,
                sale(row, "one-way", now, campaigns), sale(proposed, "one-way", now, campaigns),
                sale(row, "round-trip", now, campaigns), sale(proposed, "round-trip", now, campaigns));
        }).filter(change -> change.before().compareTo(change.after()) != 0).toList();
        if (changes.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Adjustment does not change any tariff after rounding.");

        // Bind confirmation to the exact selected catalogue, method, amount and displayed campaign prices.
        String snapshot = (percentage == null ? "fixed:" + fixed.stripTrailingZeros().toPlainString()
            : "percentage:" + percentage.stripTrailingZeros().toPlainString())
            + ":" + selected + ":" + changes;
        String revision = java.util.UUID.nameUUIDFromBytes(snapshot.getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
        return new BulkPreview(revision, changes);
    }

    private BigDecimal sale(TransferPricingService.PublishedPrice row, String trip, Instant now, List<PricingOffer> campaigns) {
        if (quotes == null) return "round-trip".equals(trip) ? row.roundTrip() : row.oneWay();
        return quotes.quote(row, trip, now, campaigns).total();
    }

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    @PostMapping("/bulk/preview")
    @Transactional(readOnly=true)
    public BulkPreview previewBulk(@Valid @RequestBody BulkRequest request) {
        return preview(bulkRows(), request);
    }

    @PutMapping("/bulk")
    @Transactional
    public BulkPreview applyBulk(@Valid @RequestBody BulkRequest request) {
        var rows = bulkRows();
        for (var row : rows) {
            if (inScope(request, row.destination, row.vehicleType))
                entityManager.refresh(row, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        }
        var result = preview(rows, request);
        if (!result.revision().equals(request.revision()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tariffs or campaign prices changed. Preview again.");
        var existing = rows.stream().collect(Collectors.toMap(row -> new TariffKey(row.destination, row.vehicleType), Function.identity()));
        var updates = result.changes().stream().map(change -> {
            // A published JSON fallback is a real customer tariff too. Persist an override when missing.
            // Concurrent creation of the same override is rejected by the existing unique constraint.
            RoutePrice row = existing.get(new TariffKey(change.destination(), change.vehicleId()));
            if (row == null) row = new RoutePrice();
            row.destination = change.destination();
            row.vehicleType = change.vehicleId();
            row.currency = "GBP";
            row.price = change.after();
            row.roundTripPrice = change.afterRoundTrip();
            return row;
        }).toList();
        var saved = repository.saveAllAndFlush(updates);
        if (history != null) {
            var before = result.changes().stream().collect(Collectors.toMap(c -> new TariffKey(c.destination(), c.vehicleId()), BulkChange::before));
            history.record(request.percentage() == null ? "BULK_FIXED" : "BULK_PERCENT", request.percentage() == null ? request.fixedAmount() : request.percentage(), null,
                saved.stream().map(row -> RoutePriceHistoryService.change(row, before.get(new TariffKey(row.destination, row.vehicleType)))).toList());
        }
        return result;
    }

    @GetMapping("/history")
    public RoutePriceHistoryService.HistoryPage history(@RequestParam(defaultValue = "0") int page) { return history.list(page); }
    @GetMapping("/history/{id}")
    public RoutePriceHistoryService.Detail historyDetail(@PathVariable long id) { return history.detail(id); }
    @GetMapping("/history/{id}/restore-preview")
    public RoutePriceHistoryService.RestorePreview restorePreview(@PathVariable long id) { return history.preview(id); }
    public record RestoreRequest(@NotBlank String revision) {}
    @PutMapping("/history/{id}/restore")
    public RoutePriceHistoryService.Detail restore(@PathVariable long id, @Valid @RequestBody RestoreRequest request) { return history.restore(id, request.revision()); }

    @ExceptionHandler({ObjectOptimisticLockingFailureException.class, DataIntegrityViolationException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> concurrentEdit() { return Map.of("message", "Price changed. Refresh before editing again."); }
}
