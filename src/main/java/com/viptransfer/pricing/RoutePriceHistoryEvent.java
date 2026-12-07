package com.viptransfer.pricing;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/** Append-only evidence of changes to normal tariffs, separate from reservation/accounting records. */
@Entity
@Table(name = "route_price_history")
public class RoutePriceHistoryEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "created_at", nullable = false, updatable = false) Instant createdAt;
    @Column(nullable = false, length = 255, updatable = false) String actor;
    @Column(name = "change_type", nullable = false, length = 20, updatable = false) String changeType;
    @Column(precision = 12, scale = 2, updatable = false) BigDecimal amount;
    @Column(name = "restored_from", updatable = false) Long restoredFrom;
    @Column(name = "row_count", nullable = false, updatable = false) int rowCount;
    @Column(name = "changes_json", nullable = false, columnDefinition = "text", updatable = false) String changesJson;
}
