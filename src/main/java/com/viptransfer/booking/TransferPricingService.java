package com.viptransfer.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import com.viptransfer.pricing.RoutePriceRepository;
import com.viptransfer.pricing.RoutePrice;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.stream.Collectors;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;

@Service
public class TransferPricingService {

    public static final String DALAMAN_AIRPORT = "Dalaman Airport";

    private final JsonNode prices;
    private final RegionalFares regionalFares;
    private final RoutePriceRepository repository;

    public record PublishedPrice(String destination, String vehicleId, BigDecimal oneWay, BigDecimal roundTrip,
                                 long version, @com.fasterxml.jackson.annotation.JsonIgnore BigDecimal discountBase) {
        public PublishedPrice(String destination, String vehicleId, BigDecimal oneWay, BigDecimal roundTrip, long version) {
            this(destination, vehicleId, oneWay, roundTrip, version, oneWay);
        }
    }

    public TransferPricingService(ObjectMapper objectMapper) throws IOException {
        this(objectMapper, null);
    }

    @Autowired
    public TransferPricingService(ObjectMapper objectMapper, RoutePriceRepository repository) throws IOException {
        this.regionalFares = new RegionalFares(objectMapper);
        this.repository = repository;
        try (InputStream input = new ClassPathResource("transfer-prices.json").getInputStream()) {
            this.prices = objectMapper.readTree(input);
        }
    }

    public boolean isPublishedRoute(String destination, String vehicleId) {
        for (JsonNode entry : prices) {
            if (entry.path("destination").asText().equals(destination) && entry.path("vehicleId").asText().equals(vehicleId)) return true;
        }
        return false;
    }

    public List<PublishedPrice> regionalPrices(String origin) {
        return regionalFares.catalogue(origin);
    }

    public List<PublishedPrice> publishedPrices() {
        return publishedPrices(repository == null ? List.of() : repository.findByOrigin(DALAMAN_AIRPORT));
    }

    /** Use the same authoritative catalogue with an already loaded (or locked) tariff snapshot. */
    public List<PublishedPrice> publishedPrices(List<RoutePrice> rows) {
        // The bundled catalogue belongs to DLM. A foreign row must never supply its fare or version.
        Map<String, RoutePrice> overrides = rows.stream()
            .filter(row -> DALAMAN_AIRPORT.equals(row.origin))
            .collect(Collectors.toMap(row -> row.destination + "\u0000" + row.vehicleType, row -> row));
        List<PublishedPrice> result = new ArrayList<>();
        for (JsonNode entry : prices) {
            String destination = entry.path("destination").asText();
            String vehicleId = entry.path("vehicleId").asText();
            RoutePrice row = overrides.get(destination + "\u0000" + vehicleId);
            BigDecimal oneWay = effectiveOneWay(entry, row);
            result.add(new PublishedPrice(destination, vehicleId, oneWay,
                roundTripPrice(oneWay), row == null ? -1 : row.version));
        }
        return result;
    }

    private boolean isUsableOverride(RoutePrice row) {
        // Legacy round_trip_price is not authoritative, even if absent or stale.
        return row != null && "GBP".equals(row.currency) && row.price != null && row.price.signum() > 0;
    }

    private BigDecimal effectiveOneWay(JsonNode entry, RoutePrice row) {
        return isUsableOverride(row) ? row.price : entry.path("oneWay").decimalValue();
    }

    public static BigDecimal roundTripPrice(BigDecimal oneWay) {
        return oneWay.multiply(BigDecimal.valueOf(2));
    }

    public void validateLuggageCapacity(String vehicleId, Integer luggageCount) {
        if (vehicleId == null) {
            throw new IllegalArgumentException("Invalid vehicle.");
        }
        int maximum = switch (vehicleId) {
            case "taxi" -> 3;
            case "vip-minivan" -> 5;
            case "premium-vip-minivan" -> 6;
            case "maybach", "maybach-plus" -> 4;
            case "minibus" -> 8;
            case "vip-minibus" -> 12;
            case "vip-minibus-long", "minibus-long" -> 16;
            default -> throw new IllegalArgumentException("Invalid vehicle.");
        };

        if (luggageCount != null && (luggageCount < 0 || luggageCount > maximum)) {
            throw new IllegalArgumentException("Luggage count exceeds the selected vehicle capacity.");
        }
    }

    public BigDecimal calculatePrice(String pickup, String destination, String vehicleId, String tripType, int passengerCount) {
        PublishedPrice fare = resolvePrice(pickup, destination, vehicleId, tripType, passengerCount);
        return "round-trip".equals(tripType) ? fare.roundTrip() : fare.oneWay();
    }

    public PublishedPrice resolvePrice(String pickup, String destination, String vehicleId, String tripType, int passengerCount) {
        if (vehicleId == null) {
            throw new IllegalArgumentException("Invalid vehicle.");
        }
        int capacity = switch (vehicleId) {
            case "taxi" -> 3;
            case "vip-minivan", "premium-vip-minivan", "maybach-plus" -> 5;
            case "maybach" -> 4;
            case "minibus" -> 9;
            case "vip-minibus" -> 9;
            case "vip-minibus-long", "minibus-long" -> 15;
            default -> 0;
        };
        if (passengerCount < 1 || passengerCount > capacity) {
            throw new IllegalArgumentException("Passenger count exceeds the vehicle capacity.");
        }

        if (destination == null || vehicleId == null || tripType == null
                || (!"one-way".equals(tripType) && !"round-trip".equals(tripType))) {
            throw new IllegalArgumentException("Invalid transfer pricing details.");
        }

        if (pickup == null || pickup.equals(destination)) {
            throw new IllegalArgumentException("Pickup and destination must be different.");
        }
        String pricedDestination;
        if (DALAMAN_AIRPORT.equals(pickup)) {
            pricedDestination = destination;
        } else if (DALAMAN_AIRPORT.equals(destination)) {
            pricedDestination = pickup;
        } else {
            return regionalFares.price(pickup, destination, vehicleId);
        }
        for (JsonNode entry : prices) {
            if (pricedDestination.equals(entry.path("destination").asText()) && vehicleId.equals(entry.path("vehicleId").asText())) {
                RoutePrice row = repository == null ? null : repository.findByOriginAndDestinationAndVehicleType(DALAMAN_AIRPORT, pricedDestination, vehicleId).orElse(null);
                BigDecimal oneWay = effectiveOneWay(entry, row);
                return new PublishedPrice(pricedDestination, vehicleId, oneWay, roundTripPrice(oneWay), row == null ? -1 : row.version);
            }
        }
        throw new IllegalArgumentException("No price found for the selected destination and vehicle.");
    }
}
