package com.viptransfer.pricing;

import java.time.Instant;
import java.util.Set;

public record OfferEligibility(boolean active, Instant startsAt, Instant endsAt,
                               Long usageLimit, Set<String> destinations, Set<String> vehicles) {
    public OfferEligibility {
        if (startsAt != null && endsAt != null && !startsAt.isBefore(endsAt)) {
            throw new IllegalArgumentException("Offer end must follow start.");
        }
        if (usageLimit != null && usageLimit <= 0) {
            throw new IllegalArgumentException("Usage limit must be positive.");
        }
        destinations = destinations == null ? Set.of() : Set.copyOf(destinations);
        vehicles = vehicles == null ? Set.of() : Set.copyOf(vehicles);
    }

    /** Start inclusive, end exclusive. Usage must be reserved atomically by persistence layer. */
    public boolean eligible(Instant at, long used, String destination, String vehicle) {
        if (at == null || used < 0 || destination == null || vehicle == null) {
            throw new IllegalArgumentException("Invalid offer eligibility context.");
        }
        return active
            && (startsAt == null || !at.isBefore(startsAt))
            && (endsAt == null || at.isBefore(endsAt))
            && (usageLimit == null || used < usageLimit)
            && (destinations.isEmpty() || destinations.contains(destination))
            && (vehicles.isEmpty() || vehicles.contains(vehicle));
    }
}
