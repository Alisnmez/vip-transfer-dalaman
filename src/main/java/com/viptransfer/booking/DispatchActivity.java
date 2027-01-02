package com.viptransfer.booking;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "dispatch_activity",
    indexes = @Index(name = "idx_dispatch_activity_booking", columnList = "booking_id,id"))
class DispatchActivity {
  // Persisted event keys. UI translations and later driver/notice activity must not change them.
  static final String PICKUP_CONFIRMED = "Customer confirmed pickup (24h)";
  static final String PICKUP_CLEARED = "Pickup confirmation cleared (24h)";

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  Long id;

  @Column(name = "booking_id", nullable = false)
  Long bookingId;

  @Column(nullable = false)
  String leg;

  @Column(nullable = false)
  String description;

  @Column(nullable = false)
  Instant occurredAt;
}
