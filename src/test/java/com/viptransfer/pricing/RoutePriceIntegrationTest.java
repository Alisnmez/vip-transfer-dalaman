package com.viptransfer.pricing;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.TransferPricingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.*;
import org.springframework.transaction.annotation.Propagation;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

@SpringBootTest(properties = {"app.admin.username=testadmin", "app.admin.password=testpassword"})
@AutoConfigureMockMvc
@Transactional
class RoutePriceIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired TransferPricingService pricing;
    @Autowired RoutePriceRepository repository;
    @Autowired PricingOfferRepository offers;

    private RoutePrice currentPrice() {
        return repository.findByOriginAndDestinationAndVehicleType("Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan").orElseThrow();
    }

    private String edit(Object oneWay, Object roundTrip, long version) throws Exception {
        return mapper.writeValueAsString(Map.of("destination", "Marmaris(Any Hotel)", "vehicleId", "vip-minivan",
            "oneWay", oneWay, "roundTrip", roundTrip, "version", version));
    }

    @Test void historyAndExactRestoreAreAdminOnlyAndRejectReplay() throws Exception {
        var auth = httpBasic("testadmin", "testpassword");
        mvc.perform(get("/route-prices/history")).andExpect(status().isUnauthorized());
        BigDecimal previous = currentPrice().price;
        mvc.perform(put("/route-prices").with(csrf()).with(auth).contentType(MediaType.APPLICATION_JSON)
            .content(edit("60.25", "120.50", currentPrice().version))).andExpect(status().isOk());
        var listing = mapper.readTree(mvc.perform(get("/route-prices/history").with(auth)).andExpect(status().isOk())
            .andExpect(jsonPath("$.entries[0].actor").value("testadmin"))
            .andExpect(jsonPath("$.entries[0].changeType").value("SINGLE"))
            .andReturn().getResponse().getContentAsString());
        long id = listing.path("entries").get(0).path("id").asLong();
        var preview = mapper.readTree(mvc.perform(get("/route-prices/history/{id}/restore-preview", id).with(auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.changes[0].after").value(previous.doubleValue()))
            .andReturn().getResponse().getContentAsString());
        String restore = mapper.writeValueAsString(Map.of("revision", preview.path("revision").asText()));
        mvc.perform(put("/route-prices/history/{id}/restore", id).with(csrf()).with(auth)
            .contentType(MediaType.APPLICATION_JSON).content(restore)).andExpect(status().isOk())
            .andExpect(jsonPath("$.event.changeType").value("RESTORE"))
            .andExpect(jsonPath("$.event.restoredFrom").value(id));
        assertEquals(0, previous.compareTo(currentPrice().price));
        mvc.perform(put("/route-prices/history/{id}/restore", id).with(csrf()).with(auth)
            .contentType(MediaType.APPLICATION_JSON).content(restore)).andExpect(status().isConflict());
    }

    @Test void publicCatalogueIsAvailableButAnonymousWritesAreBlocked() throws Exception {
        mvc.perform(get("/route-prices")).andExpect(status().isOk()).andExpect(jsonPath("$[0].oneWay").isNumber());
        mvc.perform(put("/route-prices").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(edit(60, 120, currentPrice().version)))
            .andExpect(status().isUnauthorized());
        assertEquals(531, repository.count());
        var rows = repository.findByOrigin("Dalaman Airport");
        assertEquals(531, rows.size());
        assertEquals(59, rows.stream().map(row -> row.destination).distinct().count());
        assertTrue(rows.stream().allMatch(row -> row.price.signum() > 0 && "GBP".equals(row.currency) && row.roundTripPrice.compareTo(row.price.multiply(BigDecimal.valueOf(2))) == 0));
    }

    @Test void bulkPreviewAndApplyUseNormalTariffsAndRejectReplay() throws Exception {
        var retired = repository.findByOrigin("Dalaman Airport").stream()
            .filter(row -> java.util.Set.of("taxi", "maybach-plus").contains(row.vehicleType)).toList();
        assertEquals(118, retired.size());
        var retiredBefore = retired.stream().collect(java.util.stream.Collectors.toMap(row -> row.id, row -> java.util.List.of(row.price, row.roundTripPrice, row.version)));
        String payload = "{\"percentage\":6}";
        mvc.perform(post("/route-prices/bulk/preview").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(payload))
            .andExpect(status().isUnauthorized());
        mvc.perform(put("/route-prices/bulk").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(payload))
            .andExpect(status().isUnauthorized());
        String preview = mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isOk())
            .andExpect(jsonPath("$.changes.length()").value(413)).andReturn().getResponse().getContentAsString();
        assertEquals(0, new BigDecimal("44.50").compareTo(currentPrice().price));
        String apply = mapper.writeValueAsString(Map.of("percentage", 6, "revision", mapper.readTree(preview).get("revision").asText()));
        mvc.perform(put("/route-prices/bulk").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(apply)).andExpect(status().isOk());
        assertEquals(0, new BigDecimal("47.50").compareTo(currentPrice().price));
        assertEquals(0, new BigDecimal("95.00").compareTo(currentPrice().roundTripPrice));
        for (var row : retired) {
            var saved = repository.findById(row.id).orElseThrow();
            assertEquals(retiredBefore.get(row.id), java.util.List.of(saved.price, saved.roundTripPrice, saved.version));
        }
        assertEquals(531, repository.count());
        mvc.perform(put("/route-prices/bulk").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(apply)).andExpect(status().isConflict());
    }

    @Test void scopedFixedAdjustmentIncludesPublishedFallbackAndKeepsOtherTariffs() throws Exception {
        RoutePrice original = currentPrice();
        String destination = original.destination, vehicle = original.vehicleType;
        // Only the isolated transactional test database is modified; the JSON catalogue remains authoritative.
        repository.delete(original);
        repository.flush();
        assertEquals(0, new BigDecimal("44.50").compareTo(pricing.calculatePrice("Dalaman Airport", destination, vehicle, "one-way", 2)));
        RoutePrice unrelated = repository.findByOrigin("Dalaman Airport").stream().findFirst().orElseThrow();
        BigDecimal unaffected = unrelated.price;
        var request = new HashMap<String, Object>(Map.of("fixedAmount", -5,
            "destinations", java.util.List.of(destination), "vehicleIds", java.util.List.of(vehicle)));
        String preview = mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.changes.length()").value(1))
            .andExpect(jsonPath("$.changes[0].before").value(44.5))
            .andExpect(jsonPath("$.changes[0].after").value(39.5))
            .andExpect(jsonPath("$.changes[0].afterRoundTrip").value(79)).andReturn().getResponse().getContentAsString();
        assertTrue(repository.findByOriginAndDestinationAndVehicleType("Dalaman Airport", destination, vehicle).isEmpty());
        request.put("revision", mapper.readTree(preview).get("revision").asText());
        mvc.perform(put("/route-prices/bulk").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request))).andExpect(status().isOk());
        assertEquals(0, new BigDecimal("39.50").compareTo(currentPrice().price));
        assertEquals(0, unaffected.compareTo(repository.findById(unrelated.id).orElseThrow().price));
        assertEquals(531, repository.count());
    }

    @Test void retiredVehiclesCannotBeEditedOrSelectedForBulkAdjustment() throws Exception {
        var auth = httpBasic("testadmin", "testpassword");
        for (String vehicle : java.util.List.of("taxi", "maybach-plus")) {
            var row = repository.findByOriginAndDestinationAndVehicleType("Dalaman Airport", "Marmaris(Any Hotel)", vehicle).orElseThrow();
            var payload = mapper.writeValueAsString(Map.of("destination", row.destination, "vehicleId", vehicle, "oneWay", 60, "roundTrip", 120, "version", row.version));
            mvc.perform(put("/route-prices").with(csrf()).with(auth).contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isBadRequest());
            var bulk = mapper.writeValueAsString(Map.of("fixedAmount", 5, "vehicleIds", java.util.List.of(vehicle)));
            mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(auth).contentType(MediaType.APPLICATION_JSON).content(bulk)).andExpect(status().isBadRequest());
            mvc.perform(put("/route-prices/bulk").with(csrf()).with(auth).contentType(MediaType.APPLICATION_JSON).content(bulk)).andExpect(status().isBadRequest());
        }
    }

    @Test void bulkRejectsInvalidFixedAmountAndScope() throws Exception {
        for (String payload : new String[] {"{\"fixedAmount\":-999999999}", "{\"fixedAmount\":5,\"percentage\":5}",
            "{\"fixedAmount\":5,\"vehicleIds\":[\"unknown\"]}"}) {
            mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(httpBasic("testadmin", "testpassword"))
                .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isBadRequest());
        }
    }

    @Test void bulkPreviewRejectsInterveningManualEditWithoutChangingOtherTariffs() throws Exception {
        String payload = "{\"percentage\":-10}";
        String preview = mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        RoutePrice other = repository.findByOrigin("Dalaman Airport").stream()
            .filter(row -> !row.id.equals(currentPrice().id)).findFirst().orElseThrow();
        BigDecimal original = other.price;
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit(60, 120, currentPrice().version))).andExpect(status().isOk());
        String apply = mapper.writeValueAsString(Map.of("percentage", -10, "revision", mapper.readTree(preview).get("revision").asText()));
        mvc.perform(put("/route-prices/bulk").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(apply)).andExpect(status().isConflict());
        assertEquals(0, new BigDecimal("60").compareTo(currentPrice().price));
        assertEquals(0, original.compareTo(repository.findById(other.id).orElseThrow().price));
    }

    @Test void activeCampaignRecalculatesAfterBulkTariffIncrease() throws Exception {
        for (PricingOffer existing : offers.findByPartnerIdIsNullAndActiveTrue()) {
            existing.active = false;
            offers.save(existing);
        }
        offers.flush();
        PricingOffer campaign = new PricingOffer();
        campaign.name = "Bulk tariff campaign test";
        campaign.active = true;
        campaign.startsAt = java.time.Instant.now().minusSeconds(60);
        campaign.endsAt = java.time.Instant.now().plusSeconds(3600);
        campaign.discountType = DiscountCalculator.Type.PERCENTAGE;
        campaign.discountValue = new BigDecimal("5");
        offers.saveAndFlush(campaign);
        String quote = "/campaigns/quote";
        mvc.perform(get(quote).param("pickup", "Dalaman Airport").param("destination", "Marmaris(Any Hotel)").param("vehicle", "vip-minivan").param("trip", "one-way").param("passengers", "2")).andExpect(status().isOk())
            .andExpect(jsonPath("$.original").value(44.5)).andExpect(jsonPath("$.total").value(42.5));
        String preview = mvc.perform(post("/route-prices/bulk/preview").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content("{\"percentage\":6}")).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        var marmaris = java.util.stream.StreamSupport.stream(mapper.readTree(preview).get("changes").spliterator(), false)
            .filter(row -> row.get("destination").asText().equals("Marmaris(Any Hotel)") && row.get("vehicleId").asText().equals("vip-minivan"))
            .findFirst().orElseThrow();
        assertEquals(42.5, marmaris.get("beforeSaleOneWay").asDouble());
        assertEquals(45.5, marmaris.get("afterSaleOneWay").asDouble());
        assertEquals(90.5, marmaris.get("afterSaleRoundTrip").asDouble());
        String apply = mapper.writeValueAsString(Map.of("percentage", 6, "revision", mapper.readTree(preview).get("revision").asText()));
        mvc.perform(put("/route-prices/bulk").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(apply)).andExpect(status().isOk());
        mvc.perform(get(quote).param("pickup", "Dalaman Airport").param("destination", "Marmaris(Any Hotel)").param("vehicle", "vip-minivan").param("trip", "one-way").param("passengers", "2")).andExpect(status().isOk())
            .andExpect(jsonPath("$.original").value(47.5)).andExpect(jsonPath("$.total").value(45.5));
        campaign.endsAt = java.time.Instant.now().minusSeconds(1);
        offers.saveAndFlush(campaign);
        mvc.perform(get("/campaigns")).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get(quote).param("pickup", "Dalaman Airport").param("destination", "Marmaris(Any Hotel)").param("vehicle", "vip-minivan").param("trip", "one-way").param("passengers", "2")).andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(47.5));
        campaign.endsAt = java.time.Instant.now().plusSeconds(3600);
        campaign.active = false;
        offers.saveAndFlush(campaign);
        mvc.perform(get(quote).param("pickup", "Dalaman Airport").param("destination", "Marmaris(Any Hotel)").param("vehicle", "vip-minivan").param("trip", "one-way").param("passengers", "2")).andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(47.5));
    }

    @Test void persistsPriceAndRejectsStaleVersionWithoutOverwriting() throws Exception {
        long version = currentPrice().version;
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit("60.25", "120.50", currentPrice().version)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(version + 1));
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit(1, 2, version))).andExpect(status().isConflict());
        assertEquals(0, new BigDecimal("60.25").compareTo(pricing.calculatePrice("Dalaman Airport", "Marmaris(Any Hotel)", "vip-minivan", "one-way", 2)));
    }

    @Test void rejectsInvalidMoneyUnknownRoutesAndMissingVersion() throws Exception {
        for (String payload : new String[] {edit(0, 120, -1), edit(-10, 120, -1), edit("12.345", 120, -1),
            edit("1000000000", 120, -1), edit(60, 120, currentPrice().version).replace("Marmaris(Any Hotel)", "Unknown place"),
            "{\"destination\":\"Marmaris(Any Hotel)\",\"vehicleId\":\"vip-minivan\",\"oneWay\":60,\"roundTrip\":120}"}) {
            mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
                .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isBadRequest());
        }
        assertEquals(531, repository.count());
    }

    @Test void updatesExistingOverrideWithVersionCheck() throws Exception {
        long version = currentPrice().version;
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit(60, 120, currentPrice().version))).andExpect(status().isOk());
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit(65, 130, version + 1)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(version + 2));
        assertEquals(531, repository.count());
        assertEquals(0, new BigDecimal("130").compareTo(pricing.calculatePrice("Marmaris(Any Hotel)", "Dalaman Airport", "vip-minivan", "round-trip", 2)));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void concurrentAdminsCannotSilentlyOverwriteTheSameVersion() throws Exception {
        ExecutorService workers = Executors.newFixedThreadPool(2);
        RoutePrice original = currentPrice();
        BigDecimal originalPrice = original.price;
        BigDecimal originalRoundTrip = original.roundTripPrice;
        try {
            mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
                .contentType(MediaType.APPLICATION_JSON).content(edit(60, 120, currentPrice().version))).andExpect(status().isOk());
            long version = currentPrice().version;
            String first = edit(65, 130, version), second = edit(70, 140, version);
            CountDownLatch start = new CountDownLatch(1);
            Callable<Integer> one = () -> { start.await(); return mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword")).contentType(MediaType.APPLICATION_JSON).content(first)).andReturn().getResponse().getStatus(); };
            Callable<Integer> two = () -> { start.await(); return mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword")).contentType(MediaType.APPLICATION_JSON).content(second)).andReturn().getResponse().getStatus(); };
            Future<Integer> a = workers.submit(one), b = workers.submit(two);
            start.countDown();
            assertEquals(java.util.List.of(200, 409), java.util.stream.Stream.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS)).sorted().toList());
        } finally {
            workers.shutdownNow();
            workers.awaitTermination(5, TimeUnit.SECONDS);
            RoutePrice updated = currentPrice();
            updated.price = originalPrice;
            updated.roundTripPrice = originalRoundTrip;
            repository.saveAndFlush(updated);
        }
    }

    @Test void newBookingsUseEditedPricesAndOldBookingsKeepTheirFare() throws Exception {
        Map<String, Object> request = new HashMap<>(Map.of("customerName", "Price test passenger", "passengerCount", 2,
            "pickUpLocation", "Dalaman Airport", "dropOffLocation", "Marmaris(Any Hotel)",
            "transferDateTime", LocalDateTime.now().plusDays(4).withNano(0).toString(),
            "phoneNumber", "+905551234567", "email", "price-test@example.invalid", "vehicleId", "vip-minivan", "tripType", "one-way"));
        String before = mvc.perform(post("/bookings").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(44.5)).andReturn().getResponse().getContentAsString();
        long originalId = mapper.readTree(before).get("id").asLong();
        mvc.perform(put("/route-prices").with(csrf()).with(httpBasic("testadmin", "testpassword"))
            .contentType(MediaType.APPLICATION_JSON).content(edit(60, 120, currentPrice().version))).andExpect(status().isOk());
        mvc.perform(post("/bookings").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(60));
        request.put("pickUpLocation", "Marmaris(Any Hotel)"); request.put("dropOffLocation", "Dalaman Airport");
        mvc.perform(post("/bookings").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(60));
        request.put("tripType", "round-trip"); request.put("returnDateTime", LocalDateTime.now().plusDays(7).withNano(0).toString());
        mvc.perform(post("/bookings").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(120));
        mvc.perform(get("/bookings/" + originalId).with(httpBasic("testadmin", "testpassword")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(44.5));
    }
}
