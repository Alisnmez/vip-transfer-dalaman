package com.viptransfer.pricing;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.TransferPricingService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RoutePriceHistoryService {
    private final EntityManager em;
    private final RoutePriceRepository repository;
    private final ObjectMapper mapper;
    public RoutePriceHistoryService(EntityManager em, RoutePriceRepository repository, ObjectMapper mapper) {
        this.em = em; this.repository = repository; this.mapper = mapper;
    }

    public record Change(String destination, String vehicleId, long rowId, long version,
                         BigDecimal before, BigDecimal after, BigDecimal beforeRoundTrip, BigDecimal afterRoundTrip) {}
    public record Summary(long id, Instant createdAt, String actor, String changeType, BigDecimal amount, Long restoredFrom, int rowCount) {}
    public record HistoryPage(List<Summary> entries, int page, long totalEntries) {}
    public record Detail(Summary event, List<Change> changes) {}
    public record RestorePreview(long eventId, String revision, List<Change> changes) {}

    static Change change(RoutePrice row, BigDecimal before) {
        return new Change(row.destination, row.vehicleType, row.id, row.version, before, row.price,
            TransferPricingService.roundTripPrice(before), TransferPricingService.roundTripPrice(row.price));
    }
    private static Summary summary(RoutePriceHistoryEvent event) {
        return new Summary(event.id, event.createdAt, event.actor, event.changeType, event.amount, event.restoredFrom, event.rowCount);
    }
    private RoutePriceHistoryEvent find(long id) {
        var event = em.find(RoutePriceHistoryEvent.class, id);
        if (event == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Price history entry not found.");
        return event;
    }
    private List<Change> changes(RoutePriceHistoryEvent event) {
        try { return mapper.readValue(event.changesJson, new TypeReference<List<Change>>() {}); }
        catch (JsonProcessingException ex) { throw new IllegalStateException("Unreadable price history evidence.", ex); }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Summary record(String type, BigDecimal amount, Long restoredFrom, List<Change> changes) {
        if (changes.isEmpty()) throw new IllegalArgumentException("No price changes to record.");
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated())
            throw new IllegalStateException("An authenticated price-change actor is required.");
        var event = new RoutePriceHistoryEvent();
        event.createdAt = Instant.now();
        event.actor = authentication.getName();
        event.changeType = type;
        event.amount = amount;
        event.restoredFrom = restoredFrom;
        event.rowCount = changes.size();
        try { event.changesJson = mapper.writeValueAsString(changes); }
        catch (JsonProcessingException ex) { throw new IllegalStateException("Unable to record price evidence.", ex); }
        em.persist(event);
        em.flush();
        return summary(event);
    }

    @Transactional(readOnly = true)
    public HistoryPage list(int page) {
        if (page < 0 || page > 100000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid history page.");
        var rows = em.createQuery("select e from RoutePriceHistoryEvent e order by e.id desc", RoutePriceHistoryEvent.class)
            .setFirstResult(page * 20).setMaxResults(20).getResultList();
        long count = em.createQuery("select count(e) from RoutePriceHistoryEvent e", Long.class).getSingleResult();
        return new HistoryPage(rows.stream().map(RoutePriceHistoryService::summary).toList(), page, count);
    }

    @Transactional(readOnly = true)
    public Detail detail(long id) {
        var event = find(id);
        return new Detail(summary(event), changes(event));
    }

    private static ResponseStatusException stale() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "A tariff changed after this operation. Restore is no longer safe.");
    }

    private Map<Long, RoutePrice> currentRows(List<Change> original, boolean lock) {
        var rows = repository.findAllById(original.stream().map(Change::rowId).toList());
        if (rows.size() != original.size()) throw stale();
        if (lock) rows.stream().sorted(Comparator.comparing(row -> row.id))
            .forEach(row -> em.refresh(row, LockModeType.PESSIMISTIC_WRITE));
        var indexed = rows.stream().collect(Collectors.toMap(row -> row.id, Function.identity()));
        for (var change : original) {
            var row = indexed.get(change.rowId());
            if (row == null || !Objects.equals(row.version, change.version()) || !"Dalaman Airport".equals(row.origin)
                || !row.destination.equals(change.destination()) || !row.vehicleType.equals(change.vehicleId())
                || row.price.compareTo(change.after()) != 0) throw stale();
        }
        return indexed;
    }

    private RestorePreview reverse(long id, List<Change> original) {
        var reversed = original.stream().map(c -> new Change(c.destination(), c.vehicleId(), c.rowId(), c.version(),
            c.after(), c.before(), c.afterRoundTrip(), c.beforeRoundTrip())).toList();
        String revision = UUID.nameUUIDFromBytes((id + ":" + reversed).getBytes(StandardCharsets.UTF_8)).toString();
        return new RestorePreview(id, revision, reversed);
    }

    @Transactional(readOnly = true)
    public RestorePreview preview(long id) {
        var original = changes(find(id));
        currentRows(original, false);
        return reverse(id, original);
    }

    @Transactional
    public Detail restore(long id, String revision) {
        var original = changes(find(id));
        var rows = currentRows(original, true);
        var preview = reverse(id, original);
        if (!preview.revision().equals(revision))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Preview the restore again before confirming.");
        for (var change : preview.changes()) {
            var row = rows.get(change.rowId());
            row.price = change.after();
            row.roundTripPrice = TransferPricingService.roundTripPrice(change.after());
        }
        em.flush();
        var evidence = preview.changes().stream().map(c -> change(rows.get(c.rowId()), c.before())).toList();
        var summary = record("RESTORE", null, id, evidence);
        return new Detail(summary, evidence);
    }
}
