package com.viptransfer.pricing;

import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class OfferEligibilityTest {
    private final Instant start = Instant.parse("2027-01-01T00:00:00Z");
    private final Instant end = start.plusSeconds(3600);
    private final OfferEligibility rules = new OfferEligibility(true, start, end, 2L, Set.of("marmaris"), Set.of("vip"));

    @Test void dateBoundaries() {
        assertFalse(rules.eligible(start.minusNanos(1), 0, "marmaris", "vip"));
        assertTrue(rules.eligible(start, 0, "marmaris", "vip"));
        assertTrue(rules.eligible(end.minusNanos(1), 0, "marmaris", "vip"));
        assertFalse(rules.eligible(end, 0, "marmaris", "vip"));
    }
    @Test void usageAndScope() {
        assertTrue(rules.eligible(start, 1, "marmaris", "vip"));
        assertFalse(rules.eligible(start, 2, "marmaris", "vip"));
        assertFalse(rules.eligible(start, 0, "fethiye", "vip"));
        assertFalse(rules.eligible(start, 0, "marmaris", "taxi"));
    }
    @Test void unrestrictedAndInactive() {
        assertTrue(new OfferEligibility(true, null, null, null, null, null).eligible(start, 100, "fethiye", "taxi"));
        assertFalse(new OfferEligibility(false, null, null, null, null, null).eligible(start, 0, "fethiye", "taxi"));
    }
    @Test void invalidConfigurationAndContext() {
        assertThrows(IllegalArgumentException.class, () -> new OfferEligibility(true, end, start, null, null, null));
        assertThrows(IllegalArgumentException.class, () -> new OfferEligibility(true, start, end, 0L, null, null));
        assertThrows(IllegalArgumentException.class, () -> rules.eligible(start, -1, "marmaris", "vip"));
    }
}
