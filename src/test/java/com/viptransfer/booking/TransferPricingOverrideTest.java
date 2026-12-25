package com.viptransfer.booking;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.pricing.RoutePrice;
import com.viptransfer.pricing.RoutePriceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TransferPricingOverrideTest {
    private static final String AIRPORT = "Dalaman Airport";
    private static final String DESTINATION = "Marmaris(Any Hotel)";
    private static final String VEHICLE = "vip-minivan";

    static Stream<Arguments> overrides() {
        return Stream.of(
            Arguments.of("GBP", "60.25", null, "60.25"),
            Arguments.of("GBP", "60.25", "115.50", "60.25"),
            Arguments.of("GBP", "60.25", "0", "60.25"),
            Arguments.of("GBP", "60.25", "-1", "60.25"),
            Arguments.of("GBP", "60.25", "120.50", "60.25"),
            Arguments.of("GBP", "0.01", null, "0.01"),
            Arguments.of("GBP", null, "120.50", "44.5"),
            Arguments.of("GBP", "0", "120.50", "44.5"),
            Arguments.of("GBP", "-1", "120.50", "44.5"),
            Arguments.of("EUR", "60.25", "120.50", "44.5"),
            Arguments.of("EUR", "60.25", null, "44.5"),
            Arguments.of(null, "60.25", "120.50", "44.5")
        );
    }

    @ParameterizedTest
    @MethodSource("overrides")
    void oneWayIsAuthoritativeAndPublishedFareMatchesBothAirportDirections(
            String currency, String price, String storedRoundTrip, String expectedPrice) throws Exception {
        RoutePrice row = new RoutePrice();
        row.destination = DESTINATION;
        row.vehicleType = VEHICLE;
        row.currency = currency;
        row.price = price == null ? null : new BigDecimal(price);
        row.roundTripPrice = storedRoundTrip == null ? null : new BigDecimal(storedRoundTrip);
        row.version = 7L;
        RoutePriceRepository repository = mock(RoutePriceRepository.class);
        when(repository.findByOrigin(AIRPORT)).thenReturn(List.of(row));
        when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, DESTINATION, VEHICLE)).thenReturn(Optional.of(row));
        TransferPricingService pricing = new TransferPricingService(new ObjectMapper(), repository);

        BigDecimal expectedOneWay = new BigDecimal(expectedPrice);
        BigDecimal expectedRoundTrip = expectedOneWay.multiply(BigDecimal.valueOf(2));
        var published = pricing.publishedPrices().stream().filter(p -> DESTINATION.equals(p.destination()) && VEHICLE.equals(p.vehicleId())).findFirst().orElseThrow();
        assertEquals(0, expectedOneWay.compareTo(published.oneWay()));
        assertEquals(0, expectedRoundTrip.compareTo(published.roundTrip()));
        assertEquals(7L, published.version(), "Even unusable legacy overrides retain the edit version.");
        for (boolean airportPickup : List.of(true, false)) {
            String pickup = airportPickup ? AIRPORT : DESTINATION;
            String destination = airportPickup ? DESTINATION : AIRPORT;
            assertEquals(0, expectedOneWay.compareTo(pricing.calculatePrice(pickup, destination, VEHICLE, "one-way", 1)));
            assertEquals(0, expectedRoundTrip.compareTo(pricing.calculatePrice(pickup, destination, VEHICLE, "round-trip", 1)));
        }
        // Read paths must neither normalize the DB nor reinterpret a legacy currency.
        assertEquals(currency, row.currency);
        assertEquals(storedRoundTrip == null ? null : new BigDecimal(storedRoundTrip), row.roundTripPrice);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void staleOverridesCannotViolateTheInvariantOnAnyOfThe531Routes() throws Exception {
        RoutePriceRepository repository = mock(RoutePriceRepository.class);
        TransferPricingService pricing = new TransferPricingService(new ObjectMapper(), repository);
        List<RoutePrice> rows = pricing.publishedPrices().stream().map(published -> {
            RoutePrice row = new RoutePrice();
            row.destination = published.destination();
            row.vehicleType = published.vehicleId();
            row.price = published.oneWay().add(new BigDecimal("0.25"));
            row.roundTripPrice = BigDecimal.ONE;
            row.version = 3L;
            when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, row.destination, row.vehicleType)).thenReturn(Optional.of(row));
            return row;
        }).toList();
        when(repository.findByOrigin(AIRPORT)).thenReturn(rows);
        var published = pricing.publishedPrices();
        assertEquals(531, published.size());
        for (var fare : published) {
            BigDecimal expectedRoundTrip = fare.oneWay().multiply(BigDecimal.valueOf(2));
            assertEquals(expectedRoundTrip, fare.roundTrip());
            assertEquals(3L, fare.version());
            for (boolean airportPickup : List.of(true, false)) {
                String pickup = airportPickup ? AIRPORT : fare.destination();
                String destination = airportPickup ? fare.destination() : AIRPORT;
                assertEquals(fare.oneWay(), pricing.calculatePrice(pickup, destination, fare.vehicleId(), "one-way", 1));
                assertEquals(expectedRoundTrip, pricing.calculatePrice(pickup, destination, fare.vehicleId(), "round-trip", 1));
            }
        }
    }
}
