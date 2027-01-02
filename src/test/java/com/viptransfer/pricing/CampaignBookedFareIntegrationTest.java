package com.viptransfer.pricing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.booking.BookingRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"app.admin.username=testadmin", "app.admin.password=testpassword", "app.email.enabled=false"})
@AutoConfigureMockMvc
@Transactional
class CampaignBookedFareIntegrationTest {
    private static final String AIRPORT = "Dalaman Airport";
    private static final String DESTINATION = "Marmaris(Any Hotel)";
    private static final String VEHICLE = "vip-minivan";
    private static final String CUSTOMER_EMAIL = "campaign-fare-test@example.invalid";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired PricingOfferRepository offers;
    @Autowired BookingRepository bookings;
    @PersistenceContext EntityManager entityManager;

    @BeforeEach
    void isolateGeneralCampaigns() {
        // These temporary changes are rolled back with each PostgreSQL integration test.
        for (PricingOffer offer : offers.findByPartnerIdIsNullAndActiveTrue()) offer.active = false;
        offers.flush();
    }

    @ParameterizedTest(name = "{0}: discounted booking keeps GBP {2} after campaign expiry")
    @CsvSource({"one-way, 44.50, 42.50", "round-trip, 89.00, 85.00"})
    void expiryDoesNotRaiseAnExistingDiscountedFare(String trip, BigDecimal standard, BigDecimal discounted) throws Exception {
        Map<String, Object> campaign = campaignSettings(true);
        long campaignId = createCampaign(campaign).path("id").asLong();
        assertQuote(trip, standard, discounted);
        JsonNode booked = createBooking(trip, discounted);
        assertSavedFare(booked, discounted, campaignId, standard, standard.subtract(discounted));

        // Move only the campaign deadline across the current time, without deactivating it.
        campaign.put("endsAt", Instant.now().minusSeconds(10).toString());
        updateCampaign(campaignId, campaign, true);
        mvc.perform(get("/campaigns")).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        assertQuote(trip, standard, standard);
        createBooking(trip, standard);

        assertSavedFare(booked, discounted, campaignId, standard, standard.subtract(discounted));
    }

    @ParameterizedTest(name = "{0}: full-price booking keeps GBP {1} after campaign activation")
    @CsvSource({"one-way, 44.50, 42.50", "round-trip, 89.00, 85.00"})
    void activationDoesNotDiscountAnExistingFullFare(String trip, BigDecimal standard, BigDecimal discounted) throws Exception {
        Map<String, Object> campaign = campaignSettings(false);
        long campaignId = createCampaign(campaign).path("id").asLong();
        assertQuote(trip, standard, standard);
        JsonNode booked = createBooking(trip, standard);
        assertSavedFare(booked, standard, null, null, null);

        campaign.put("active", true);
        updateCampaign(campaignId, campaign, true);
        assertQuote(trip, standard, discounted);
        createBooking(trip, discounted);

        assertSavedFare(booked, standard, null, null, null);
    }

    @ParameterizedTest
    @CsvSource({"AYT, Antalya Airport, Side, premium-vip-minivan, one-way, 51.00, 48.50",
                "AYT, Antalya Airport, Side, maybach, one-way, 62.00, 59.00",
                "BJV, Milas-Bodrum Airport, Torba, minibus, round-trip, 128.00, 121.50",
                "BJV, Milas-Bodrum Airport, Bitez, vip-minivan, round-trip, 62.00, 58.50",
                "BJV, Milas-Bodrum Airport, Torba, vip-minivan, one-way, 24.50, 23.00",
                "BJV, Milas-Bodrum Airport, Torba, vip-minivan, round-trip, 49.00, 46.00"})
    void regionalCatalogueQuoteAndBookedSnapshotAgree(String origin, String airport, String town, String vehicle,
                                                       String trip, BigDecimal standard, BigDecimal discounted) throws Exception {
        var campaign = campaignSettings(true);
        long id = createCampaign(campaign).path("id").asLong();
        var rows = mapper.readTree(mvc.perform(get("/route-prices").param("origin", origin))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(112, rows.size());
        int matched = 0;
        for (var row : rows) {
            assertEquals(origin, row.path("origin").asText());
            if (town.equals(row.path("destination").asText()) && vehicle.equals(row.path("vehicleId").asText())) {
                String field = "round-trip".equals(trip) ? "roundTrip" : "oneWay";
                assertEquals(0, standard.compareTo(row.path("round-trip".equals(trip) ? "tariffRoundTrip" : "tariffOneWay").decimalValue()));
                assertEquals(0, discounted.compareTo(row.path(field).decimalValue()));
                matched++;
            }
        }
        assertEquals(1, matched);
        for (boolean reverse : new boolean[]{false, true}) {
            String from = reverse ? town : airport;
            String to = reverse ? airport : town;
            mvc.perform(get("/campaigns/quote").param("pickup", from).param("destination", to)
                .param("vehicle", vehicle).param("trip", trip).param("passengers", "2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.original").value(standard.doubleValue()))
                .andExpect(jsonPath("$.total").value(discounted.doubleValue()));
            var booked = createBooking(trip, discounted, from, to, vehicle);
            assertSavedFare(booked, discounted, id, standard, standard.subtract(discounted));
            var stored = bookings.findById(booked.path("id").asLong()).orElseThrow();
            assertEquals(from, stored.getPickUpLocation());
            assertEquals(to, stored.getDropOffLocation());
        }
        campaign.put("endsAt", Instant.now().minusSeconds(10).toString());
        updateCampaign(id, campaign, true);
        assertQuoteForAirport(airport, town, vehicle, trip, standard);
        assertQuoteForAirport(town, airport, vehicle, trip, standard);
        var fullPrice = createBooking(trip, standard, airport, town, vehicle);
        assertSavedFare(fullPrice, standard, null, null, null);
    }

    private void assertQuoteForAirport(String pickup, String destination, String vehicle, String trip, BigDecimal standard) throws Exception {
        mvc.perform(get("/campaigns/quote").param("pickup", pickup).param("destination", destination)
            .param("vehicle", vehicle).param("trip", trip).param("passengers", "2"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(standard.doubleValue()));
    }

    private Map<String, Object> campaignSettings(boolean active) {
        Instant now = Instant.now();
        return new HashMap<>(Map.of("name", "QA general campaign price snapshot", "active", active,
                "startsAt", now.minusSeconds(3600).toString(), "endsAt", now.plusSeconds(3600).toString(),
                "dateBasis", "BOOKING", "discountType", "PERCENTAGE", "discountValue", 5));
    }

    private JsonNode createCampaign(Map<String, Object> campaign) throws Exception {
        return mapper.readTree(mvc.perform(post("/admin/pricing-offers").with(csrf()).with(httpBasic("testadmin", "testpassword"))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(campaign)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").isNumber())
                .andReturn().getResponse().getContentAsString());
    }

    private void updateCampaign(long campaignId, Map<String, Object> campaign, boolean active) throws Exception {
        campaign.put("version", offers.findById(campaignId).orElseThrow().version);
        mvc.perform(put("/admin/pricing-offers/{id}", campaignId).with(csrf()).with(httpBasic("testadmin", "testpassword"))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(campaign)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(active));
    }

    private void assertQuote(String trip, BigDecimal standard, BigDecimal total) throws Exception {
        mvc.perform(get("/campaigns/quote").param("pickup", AIRPORT).param("destination", DESTINATION)
                .param("vehicle", VEHICLE).param("trip", trip).param("passengers", "2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.original").value(standard.doubleValue()))
                .andExpect(jsonPath("$.discount").value(standard.subtract(total).doubleValue()))
                .andExpect(jsonPath("$.total").value(total.doubleValue()));
    }

    private JsonNode createBooking(String trip, BigDecimal total) throws Exception {
        return createBooking(trip, total, AIRPORT, DESTINATION, VEHICLE);
    }

    private JsonNode createBooking(String trip, BigDecimal total, String from, String to, String vehicle) throws Exception {
        LocalDateTime pickup = LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(4).withNano(0);
        var request = new HashMap<String, Object>(Map.of("customerName", "QA booked fare", "passengerCount", 2,
                "pickUpLocation", from, "dropOffLocation", to, "vehicleId", vehicle, "tripType", trip,
                "transferDateTime", pickup.toString(), "phoneNumber", "+447700900123", "email", CUSTOMER_EMAIL,
                "expectedPrice", total));
        if (trip.equals("round-trip")) request.put("returnDateTime", pickup.plusDays(7).toString());
        return mapper.readTree(mvc.perform(post("/bookings").with(csrf()).header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reference").isString())
                .andExpect(jsonPath("$.price").value(total.doubleValue())).andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andReturn().getResponse().getContentAsString());
    }

    private void assertSavedFare(JsonNode booked, BigDecimal total, Long campaignId, BigDecimal original, BigDecimal discount) throws Exception {
        entityManager.flush();
        entityManager.clear(); // Read the persisted snapshot, not the previously loaded Java object.
        long id = booked.path("id").asLong();
        String reference = booked.path("reference").asText();
        var saved = bookings.findById(id).orElseThrow();
        assertEquals(0, total.compareTo(saved.getPrice()));
        assertEquals(campaignId, saved.getPricingOfferId());
        assertEquals(original, saved.getOriginalPrice());
        assertEquals(discount, saved.getDiscountAmount());
        mvc.perform(get("/bookings/{id}", id).with(httpBasic("testadmin", "testpassword")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.price").value(total.doubleValue()));
        mvc.perform(post("/bookings/public-lookup").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("bookingReference", reference, "email", CUSTOMER_EMAIL))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reference").value(reference))
                .andExpect(jsonPath("$.price").value(total.doubleValue()));
    }
}
