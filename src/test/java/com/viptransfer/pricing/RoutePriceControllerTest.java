package com.viptransfer.pricing;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.TransferPricingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Standalone MVC: no application context, live database, booking creation or email jobs.
class RoutePriceControllerTest {
    private static final String AIRPORT = "Dalaman Airport";
    private static final String DESTINATION = "Marmaris(Any Hotel)";
    private static final String VEHICLE = "vip-minivan";
    private final ObjectMapper mapper = new ObjectMapper();
    private RoutePriceRepository repository;
    private MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        repository = mock(RoutePriceRepository.class);
        when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, DESTINATION, VEHICLE)).thenReturn(Optional.empty());
        when(repository.saveAndFlush(any(RoutePrice.class))).thenAnswer(invocation -> {
            RoutePrice row = invocation.getArgument(0);
            row.version = row.version == null ? 0L : row.version + 1;
            return row;
        });
        TransferPricingService pricing = new TransferPricingService(mapper, repository);
        mvc = MockMvcBuilders.standaloneSetup(new RoutePriceController(pricing, repository)).build();
    }

    private Map<String, Object> edit(Object oneWay, long version) {
        return new HashMap<>(Map.of("destination", DESTINATION, "vehicleId", VEHICLE, "oneWay", oneWay, "version", version));
    }

    private String json(Map<String, Object> value) throws Exception { return mapper.writeValueAsString(value); }

    @Test
    void onlyAnExplicitDalamanOriginOrTheLegacyRequestMayReadDalamanFares() throws Exception {
        String legacy = mvc.perform(get("/route-prices")).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        assertEquals(531, mapper.readTree(legacy).size());
        for (String origin : List.of(AIRPORT, "DLM")) {
            mvc.perform(get("/route-prices").param("origin", origin))
                .andExpect(status().isOk()).andExpect(content().string(legacy));
        }
    }

    @Test
    void unpublishedOrAmbiguousOriginsNeverReadTheDalamanCatalogue() throws Exception {
        for (String origin : List.of("Antalya Airport", "unknown", "")) {
            mvc.perform(get("/route-prices").param("origin", origin)).andExpect(status().isBadRequest());
        }
        mvc.perform(get("/route-prices").param("origin", "DLM", "AYT")).andExpect(status().isBadRequest());
        verify(repository, never()).findByOrigin(any());
    }

    @Test
    void publicRegionalCataloguesNeverFallBackToDalaman() throws Exception {
        for (String code : List.of("AYT", "BJV")) {
            mvc.perform(get("/route-prices").param("origin", code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(112))
                .andExpect(jsonPath("$[0].origin").value(code));
        }
        mvc.perform(get("/route-prices").param("origin", "BJV", "AYT")).andExpect(status().isBadRequest());
        verify(repository, never()).findByOrigin(any());
    }

    @Test
    void eachAirportChargesOnlyItsPublishedVehicleFaresInBothDirections() throws Exception {
        var active = new TransferPricingService(mapper, repository);
        assertEquals(531, active.publishedPrices(List.of()).size());
        for (String code : List.of("AYT", "BJV")) {
            String airport = code.equals("AYT") ? "Antalya Airport" : "Milas-Bodrum Airport";
            var rows = active.regionalPrices(code);
            var fleet = java.util.Set.of("vip-minivan", "premium-vip-minivan", "maybach", "minibus",
                "minibus-long", "vip-minibus", "vip-minibus-long");
            assertEquals(16 * fleet.size(), rows.size());
            for (var town : rows.stream().map(TransferPricingService.PublishedPrice::destination).distinct().toList()) {
                var ids = rows.stream().filter(r -> town.equals(r.destination()))
                    .map(TransferPricingService.PublishedPrice::vehicleId).collect(java.util.stream.Collectors.toSet());
                assertEquals(fleet, ids, code + " / " + town);
            }
            assertEquals(16, rows.stream().map(TransferPricingService.PublishedPrice::destination).distinct().count());
            for (var row : rows) {
                assertTrue(row.oneWay().signum() > 0 && row.oneWay().scale() <= 2);
                assertEquals(0, row.oneWay().remainder(new BigDecimal("0.50")).signum());
                assertEquals(0, row.roundTrip().compareTo(row.oneWay().multiply(BigDecimal.valueOf(2))));
                assertEquals(row.oneWay(), active.calculatePrice(airport, row.destination(), row.vehicleId(), "one-way", 1));
                assertEquals(row.oneWay().multiply(BigDecimal.valueOf(2)), active.calculatePrice(row.destination(), airport, row.vehicleId(), "round-trip", 1));
            }
        }
        assertThrows(IllegalArgumentException.class, () -> active.calculatePrice("Antalya Airport", "Bitez", "vip-minivan", "one-way", 2));
        assertThrows(IllegalArgumentException.class, () -> active.calculatePrice("Milas-Bodrum Airport", "Side", "premium-vip-minivan", "one-way", 2));
        assertThrows(IllegalArgumentException.class, () -> active.calculatePrice("Antalya Airport", "Milas-Bodrum Airport", "vip-minivan", "one-way", 2));
        assertEquals(0, new BigDecimal("62.00").compareTo(active.calculatePrice("Side", "Antalya Airport", "maybach", "one-way", 2)));
        assertThrows(IllegalArgumentException.class, () -> active.calculatePrice("Side", "Antalya Airport", "maybach-plus", "one-way", 2));
        assertEquals("AYT:Side", com.viptransfer.booking.RegionalFares.campaignRoute("Side", "Antalya Airport"));
        assertEquals("Side", com.viptransfer.booking.RegionalFares.campaignRoute("Side", AIRPORT));
    }

    @Test
    void foreignFaresCannotOverrideDalamanPricesOrVersionsInALoadedSnapshot() throws Exception {
        var pricing = new TransferPricingService(mapper);
        RoutePrice dalaman = existingRow("60.25", null, 7L);
        RoutePrice foreign = existingRow("1.00", null, 99L);
        foreign.origin = "Antalya Airport";
        var expected = pricing.publishedPrices(List.of(dalaman));
        assertEquals(pricing.publishedPrices(), pricing.publishedPrices(List.of(foreign)));
        assertEquals(expected, pricing.publishedPrices(List.of(dalaman, foreign)));
        assertEquals(expected, pricing.publishedPrices(List.of(foreign, dalaman)));
        assertThrows(IllegalStateException.class, () -> pricing.publishedPrices(List.of(dalaman, dalaman)));
        foreign.origin = null;
        assertEquals(pricing.publishedPrices(), pricing.publishedPrices(List.of(foreign)));
    }

    @Test
    void everyDalamanFareStaysIndependentOfOtherAirportsInBothDirections() throws Exception {
        var pricing = new TransferPricingService(mapper);
        var catalogue = pricing.publishedPrices();
        assertEquals(531, catalogue.size());
        for (var fare : catalogue) {
            for (String trip : List.of("one-way", "round-trip")) {
                BigDecimal expected = "one-way".equals(trip) ? fare.oneWay() : fare.roundTrip();
                String resort = fare.destination();
                String vehicle = fare.vehicleId();
                assertEquals(expected, pricing.calculatePrice(AIRPORT, resort, vehicle, trip, 1));
                assertEquals(expected, pricing.calculatePrice(resort, AIRPORT, vehicle, trip, 1));
                for (String code : List.of("AYT", "BJV")) {
                    var route = pricing.regionalPrices(code).stream()
                        .filter(r -> r.destination().equals(resort) && r.vehicleId().equals(vehicle)).findFirst();
                    String other = code.equals("AYT") ? "Antalya Airport" : "Milas-Bodrum Airport";
                    if (route.isPresent()) {
                        var regional = "one-way".equals(trip) ? route.get().oneWay() : route.get().roundTrip();
                        assertEquals(regional, pricing.calculatePrice(other, resort, vehicle, trip, 1));
                        assertEquals(regional, pricing.calculatePrice(resort, other, vehicle, trip, 1));
                    } else {
                        assertThrows(IllegalArgumentException.class, () -> pricing.calculatePrice(other, resort, vehicle, trip, 1));
                        assertThrows(IllegalArgumentException.class, () -> pricing.calculatePrice(resort, other, vehicle, trip, 1));
                    }
                }
            }
        }
    }

    @Test
    void antalyaPricesNeverInheritDalamanFaresInEitherDirection() throws Exception {
        var pricing = new TransferPricingService(mapper, repository);
        for (String trip : List.of("one-way", "round-trip")) {
            var standardVito = Map.of("Side", "33.50", "Belek", "26.50", "Lara", "26.50", "Kalkan", "120.50");
            for (var entry : standardVito.entrySet()) {
                var single = new BigDecimal(entry.getValue());
                var fare = "one-way".equals(trip) ? single : single.multiply(BigDecimal.valueOf(2));
                assertEquals(0, fare.compareTo(pricing.calculatePrice("Antalya Airport", entry.getKey(), VEHICLE, trip, 1)));
                assertEquals(0, fare.compareTo(pricing.calculatePrice(entry.getKey(), "Antalya Airport", VEHICLE, trip, 1)));
            }
            for (String resort : List.of(DESTINATION, "Dalyan", "Sarigerme", "Gocek")) {
                assertThrows(IllegalArgumentException.class,
                    () -> pricing.calculatePrice("Antalya Airport", resort, VEHICLE, trip, 1));
                assertThrows(IllegalArgumentException.class,
                    () -> pricing.calculatePrice(resort, "Antalya Airport", VEHICLE, trip, 1));
            }
        }
        verify(repository, never()).findByOriginAndDestinationAndVehicleType(any(), any(), any());
        when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, DESTINATION, VEHICLE))
            .thenReturn(Optional.of(existingRow("60.25", null, 7L)));
        assertEquals(new BigDecimal("60.25"), pricing.calculatePrice(AIRPORT, DESTINATION, VEHICLE, "one-way", 1));
        assertEquals(new BigDecimal("120.50"), pricing.calculatePrice(DESTINATION, AIRPORT, VEHICLE, "round-trip", 1));
    }

    @Test
    void publishedApiDerivesRoundTripEvenForIncompleteLegacyOverride() throws Exception {
        RoutePrice row = existingRow("60.25", null, 7L);
        when(repository.findByOrigin(AIRPORT)).thenReturn(List.of(row));
        String body = mvc.perform(get("/route-prices")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var catalogue = mapper.readTree(body);
        assertEquals(531, catalogue.size());
        for (var entry : catalogue) {
            assertEquals(0, entry.get("oneWay").decimalValue().multiply(BigDecimal.valueOf(2)).compareTo(entry.get("roundTrip").decimalValue()));
            if (DESTINATION.equals(entry.get("destination").asText()) && VEHICLE.equals(entry.get("vehicleId").asText())) {
                assertEquals(0, new BigDecimal("60.25").compareTo(entry.get("oneWay").decimalValue()));
                assertEquals(7L, entry.get("version").asLong());
            }
        }
        verify(repository, never()).saveAndFlush(any());

        var campaign = new PricingOffer(); campaign.id = 1L; campaign.name = "QA public campaign";
        campaign.active = true; campaign.discountType = DiscountCalculator.Type.PERCENTAGE; campaign.discountValue = new BigDecimal("10");
        var offerRepository = mock(PricingOfferRepository.class);
        when(offerRepository.findByPartnerIdIsNullAndActiveTrue()).thenReturn(List.of(campaign));
        var pricing = new TransferPricingService(mapper, repository);
        var quotes = new OfferQuoteService(pricing, offerRepository, mock(PartnerRepository.class));
        var publicMvc = MockMvcBuilders.standaloneSetup(new RoutePriceController(pricing, repository, quotes, offerRepository)).build();
        var discounted = mapper.readTree(publicMvc.perform(get("/route-prices")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(531, discounted.size());
        for (var entry : discounted) {
            if (!DESTINATION.equals(entry.get("destination").asText()) || !VEHICLE.equals(entry.get("vehicleId").asText())) continue;
            assertEquals(0, new BigDecimal("54.50").compareTo(entry.get("oneWay").decimalValue()));
            assertEquals(0, new BigDecimal("108.50").compareTo(entry.get("roundTrip").decimalValue()));
            assertEquals(0, new BigDecimal("60.25").compareTo(entry.get("tariffOneWay").decimalValue()));
            assertEquals(0, new BigDecimal("120.50").compareTo(entry.get("tariffRoundTrip").decimalValue()));
            assertEquals(0, new BigDecimal("60.25").compareTo(entry.get("originalOneWay").decimalValue()));
            assertEquals(0, new BigDecimal("5.75").compareTo(entry.get("savingOneWay").decimalValue()));
        }
        verify(offerRepository, times(1)).findByPartnerIdIsNullAndActiveTrue();
        campaign.priceIncludesDiscount = true;
        var included = mapper.readTree(publicMvc.perform(get("/route-prices")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        for (var entry : included) {
            assertTrue(entry.get("originalOneWay").isNull()); assertTrue(entry.get("savingOneWay").isNull());
            assertEquals(0, entry.get("tariffOneWay").decimalValue().compareTo(entry.get("oneWay").decimalValue()));
        }
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void acceptsCompatibleClientRoundTripAndPersistsDerivedValue() throws Exception {
        var payload = edit("60.25", -1);
        payload.put("roundTrip", "120.5");
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.oneWay").value(60.25))
            .andExpect(jsonPath("$.roundTrip").value(120.5)).andExpect(jsonPath("$.version").value(0));
        verify(repository).saveAndFlush(argThat(row -> row.price.equals(new BigDecimal("60.25"))
            && row.roundTripPrice.equals(new BigDecimal("120.50")) && "GBP".equals(row.currency)));
    }

    @Test
    void oneWayOnlyClientCanOmitRoundTrip() throws Exception {
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit("60.25", -1))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.roundTrip").value(120.5));
        verify(repository).saveAndFlush(argThat(row -> row.roundTripPrice.equals(new BigDecimal("120.50"))));
    }

    @Test
    void rejectsIndependentlyEditedRoundTripBeforeAnyDatabaseWrite() throws Exception {
        for (String roundTrip : List.of("115.50", "120.49", "120.51", "60.25", "0", "-1", "120.501")) {
            var payload = edit("60.25", -1);
            payload.put("roundTrip", roundTrip);
            mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload)))
                .andExpect(status().isBadRequest());
        }
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void derivedFareSupportsTheLargestValidOneWayWithoutOverflowingTheDatabaseField() throws Exception {
        var payload = edit("999999999.99", -1);
        payload.put("roundTrip", "1999999999.98");
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.roundTrip").value(1999999999.98));
    }

    @Test
    void rejectsInvalidOneWayMissingVersionAndUnknownRoute() throws Exception {
        for (String oneWay : List.of("0", "-1", "0.001", "60.251", "1000000000")) {
            mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit(oneWay, -1))))
                .andExpect(status().isBadRequest());
        }
        var payload = edit("60.25", -1);
        payload.remove("version");
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload))).andExpect(status().isBadRequest());
        payload = edit("60.25", -1);
        payload.put("oneWay", null);
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload))).andExpect(status().isBadRequest());
        payload = edit("60.25", -1);
        payload.put("destination", "Unknown place");
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(payload))).andExpect(status().isBadRequest());
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void staleVersionCannotOverwriteAnIncompleteOverride() throws Exception {
        RoutePrice row = existingRow("60.25", null, 7L);
        when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, DESTINATION, VEHICLE)).thenReturn(Optional.of(row));
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit("65", 6))))
            .andExpect(status().isConflict());
        assertEquals(new BigDecimal("60.25"), row.price);
        assertNull(row.roundTripPrice);
        assertEquals(7L, row.version);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void matchingVersionUpdatesOneWayAndNormalizesStaleRoundTrip() throws Exception {
        RoutePrice row = existingRow("60.25", "115.50", 7L);
        when(repository.findByOriginAndDestinationAndVehicleType(AIRPORT, DESTINATION, VEHICLE)).thenReturn(Optional.of(row));
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit("65.25", 7))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.oneWay").value(65.25))
            .andExpect(jsonPath("$.roundTrip").value(130.5)).andExpect(jsonPath("$.version").value(8));
        assertEquals(new BigDecimal("130.50"), row.roundTripPrice);
    }

    @Test
    void concurrentRepositoryUpdateAndInsertConflictsRemainHttp409() throws Exception {
        when(repository.saveAndFlush(any())).thenThrow(new ObjectOptimisticLockingFailureException(RoutePrice.class, 1L));
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit("65", -1))))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("Price changed. Refresh before editing again."));
        doThrow(new DataIntegrityViolationException("duplicate route")).when(repository).saveAndFlush(any());
        mvc.perform(put("/route-prices").contentType(MediaType.APPLICATION_JSON).content(json(edit("65", -1))))
            .andExpect(status().isConflict());
    }

    private RoutePrice existingRow(String price, String roundTrip, long version) {
        RoutePrice row = new RoutePrice();
        row.destination = DESTINATION;
        row.vehicleType = VEHICLE;
        row.price = new BigDecimal(price);
        row.roundTripPrice = roundTrip == null ? null : new BigDecimal(roundTrip);
        row.version = version;
        return row;
    }
}
