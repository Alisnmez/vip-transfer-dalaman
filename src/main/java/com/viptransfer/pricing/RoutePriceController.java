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

@RestController
@RequestMapping("/route-prices")
public class RoutePriceController {
    private final TransferPricingService pricing;
    private final RoutePriceRepository repository;
    private final OfferQuoteService quotes;
    private final PricingOfferRepository offers;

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
        BigDecimal tariffOneWay,BigDecimal tariffRoundTrip) {}
    @GetMapping @Transactional(readOnly=true)
    public List<DisplayedPrice> list() {
        var campaigns = offers == null ? List.<PricingOffer>of() : offers.findByPartnerIdIsNullAndActiveTrue();
        var now = java.time.Instant.now();
        return pricing.publishedPrices().stream().map(row -> {
            if (quotes == null) return new DisplayedPrice(row.destination(),row.vehicleId(),row.oneWay(),row.roundTrip(),row.version(),null,null,null,null,row.oneWay(),row.roundTrip());
            var one = quotes.quote(row,"one-way",now,campaigns);
            var round = quotes.quote(row,"round-trip",now,campaigns);
            return new DisplayedPrice(row.destination(),row.vehicleId(),one.total(),round.total(),row.version(),
                one.discount().signum()>0?one.original():null,round.discount().signum()>0?round.original():null,
                one.discount().signum()>0?one.discount():null,round.discount().signum()>0?round.discount():null,row.oneWay(),row.roundTrip());
        }).toList();
    }

    @PutMapping
    @Transactional
    public TransferPricingService.PublishedPrice update(@Valid @RequestBody PriceEdit edit) {
        if (!pricing.isPublishedRoute(edit.destination(), edit.vehicleId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown route or vehicle.");
        }
        BigDecimal roundTrip = TransferPricingService.roundTripPrice(edit.oneWay());
        // Older clients may send this field; it must agree with the derived fare.
        if (edit.roundTrip() != null && edit.roundTrip().compareTo(roundTrip) != 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Round-trip price must be exactly twice the one-way price.");
        }
        RoutePrice row = repository.findByOriginAndDestinationAndVehicleType("Dalaman Airport", edit.destination(), edit.vehicleId()).orElse(null);
        long currentVersion = row == null ? -1 : row.version;
        if (currentVersion != edit.version()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Price changed. Refresh before editing again.");
        if (row == null) row = new RoutePrice();
        row.destination = edit.destination();
        row.vehicleType = edit.vehicleId();
        row.price = edit.oneWay();
        row.roundTripPrice = roundTrip;
        row.currency = "GBP";
        row = repository.saveAndFlush(row);
        return new TransferPricingService.PublishedPrice(row.destination, row.vehicleType, row.price, TransferPricingService.roundTripPrice(row.price), row.version);
    }


    public record BulkRequest(@NotNull @DecimalMin(value="-100", inclusive=false)
        @DecimalMax("1000") @Digits(integer=4, fraction=2) BigDecimal percentage, String revision) {}
    public record BulkChange(String destination, String vehicleId, BigDecimal before, BigDecimal after) {}
    public record BulkPreview(String revision, List<BulkChange> changes) {}

    private List<RoutePrice> bulkRows() {
        return repository.findByOrigin("Dalaman Airport").stream()
            .sorted(java.util.Comparator.comparing(row -> row.id)).toList();
    }

    private BulkPreview preview(List<RoutePrice> rows, BigDecimal percentage) {
        if (percentage.signum() == 0 || rows.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a non-zero percentage and ensure tariffs exist.");
        BigDecimal multiplier = BigDecimal.ONE.add(percentage.movePointLeft(2));
        var changes = rows.stream().map(row -> {
            BigDecimal after = DiscountPriceRounding.roundUp(row.price.multiply(multiplier));
            if (after.signum() <= 0 || after.compareTo(new BigDecimal("999999999.99")) > 0)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resulting tariff is outside the valid range.");
            return new BulkChange(row.destination, row.vehicleType, row.price, after);
        }).toList();
        if (changes.stream().noneMatch(change -> change.before().compareTo(change.after()) != 0))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percentage does not change any tariff after rounding.");
        String snapshot = percentage.stripTrailingZeros().toPlainString() + ":" + rows.stream()
            .map(row -> row.id + ":" + row.version + ":" + row.price.toPlainString())
            .collect(java.util.stream.Collectors.joining(";"));
        String revision = java.util.UUID.nameUUIDFromBytes(snapshot.getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
        return new BulkPreview(revision, changes);
    }

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    @PostMapping("/bulk/preview")
    @Transactional(readOnly=true)
    public BulkPreview previewBulk(@Valid @RequestBody BulkRequest request) {
        return preview(bulkRows(), request.percentage());
    }

    @PutMapping("/bulk")
    @Transactional
    public BulkPreview applyBulk(@Valid @RequestBody BulkRequest request) {
        var rows = bulkRows();
        for (var row : rows) entityManager.refresh(row, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        var result = preview(rows, request.percentage());
        if (!result.revision().equals(request.revision()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tariffs changed. Preview again.");
        for (int i = 0; i < rows.size(); i++) {
            var row = rows.get(i);
            row.price = result.changes().get(i).after();
            row.roundTripPrice = TransferPricingService.roundTripPrice(row.price);
        }
        repository.saveAllAndFlush(rows);
        return result;
    }

    @ExceptionHandler({ObjectOptimisticLockingFailureException.class, DataIntegrityViolationException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> concurrentEdit() { return Map.of("message", "Price changed. Refresh before editing again."); }
}
