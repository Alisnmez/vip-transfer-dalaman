package com.viptransfer.booking;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.TransferPricingService.PublishedPrice;
import com.viptransfer.pricing.DiscountPriceRounding;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Published AYT and BJV fares in GBP. Never use Dalaman overrides for another airport. */
public final class RegionalFares {
    private static final Map<String, String> AIRPORTS = Map.of(
        "AYT", "Antalya Airport", "BJV", "Milas-Bodrum Airport");
    private final Map<String, Map<String, Map<String, BigDecimal>>> fares;

    RegionalFares(ObjectMapper mapper) throws IOException {
        try (var stream = new ClassPathResource("regional-test-prices.json").getInputStream()) {
            fares = mapper.readValue(stream, new TypeReference<>() {});
        }
        if (!fares.keySet().equals(AIRPORTS.keySet())) throw new IOException("Unexpected airport catalogue");
    }

    public static String code(String location) {
        if (location == null) return null;
        for (var entry : AIRPORTS.entrySet()) {
            if (entry.getValue().equals(location)) return entry.getKey();
        }
        return null;
    }

    // Only unrestricted or explicitly airport-scoped offers may apply to a new route.
    public static String campaignRoute(String pickup, String destination) {
        String outbound = code(pickup);
        if (outbound != null) return outbound + ":" + destination;
        String inbound = code(destination);
        if (inbound != null) return inbound + ":" + pickup;
        return TransferPricingService.DALAMAN_AIRPORT.equals(pickup) ? destination : pickup;
    }

    List<PublishedPrice> catalogue(String code) {
        List<PublishedPrice> rows = new ArrayList<>();
        fares.getOrDefault(code, Map.of()).forEach((town, fleet) -> fleet.forEach((vehicle, amount) ->
            rows.add(published(town, vehicle, amount))));
        return rows;
    }

    private static PublishedPrice published(String town, String vehicle, BigDecimal source) {
        // The regular return doubles the published single. Offers use the unrounded import.
        BigDecimal oneWay = DiscountPriceRounding.roundUp(source);
        return new PublishedPrice(town, vehicle, oneWay, TransferPricingService.roundTripPrice(oneWay), -1, source);
    }

    PublishedPrice price(String pickup, String destination, String vehicle) {
        String from = code(pickup);
        String to = code(destination);
        if ((from == null) == (to == null)) throw new IllegalArgumentException("Only airport routes are currently priced.");
        String town = from == null ? pickup : destination;
        BigDecimal value = fares.getOrDefault(from == null ? to : from, Map.of())
            .getOrDefault(town, Map.of()).get(vehicle);
        if (value == null || value.signum() <= 0) throw new IllegalArgumentException("No price found for the selected destination and vehicle.");
        return published(town, vehicle, value);
    }
}
