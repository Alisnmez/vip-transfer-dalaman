package com.viptransfer.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = "app.email.enabled=false")
@AutoConfigureMockMvc
@Transactional
class DriverReceiptIntegrationTest {
  @Autowired BookingRepository bookings;
  @Autowired DispatchController dispatch;
  @Autowired DriverReceiptController receipts;
  @Autowired ObjectMapper json;
  @Autowired MockMvc mvc;

  private Booking trip(String status, boolean round) {
    var b = new Booking();
    b.setPassengerCount(2);
    b.setVehicleId("vip-minivan");
    b.setTripType(round ? "round-trip" : "one-way");
    b.setTransferDateTime(LocalDateTime.of(2025, 6, 10, 10, 30));
    if (round) b.setReturnDateTime(b.getTransferDateTime().plusDays(7));
    b.setPickUpLocation("Dalaman Airport");
    b.setDropOffLocation("Sample resort");
    b.setStatus(status);
    b.setPrice(new BigDecimal(round ? "100.01" : "50.00"));
    return bookings.saveAndFlush(b);
  }

  private List<DriverReceiptController.Receipt> rows(long id) {
    return receipts.list().stream().filter(r -> r.bookingId() == id).toList();
  }

  private DriverReceiptController.Receipt row(long id, String leg) {
    return rows(id).stream().filter(r -> leg.equals(r.leg())).findFirst().orElseThrow();
  }

  private ObjectNode gbp(int minor) {
    return json.createObjectNode().put("minor", minor).put("currency", "GBP").putNull("tryPerGbp");
  }

  private ObjectNode request(DriverReceiptController.Receipt r, int cost, boolean received) {
    var request = json.createObjectNode().put("revision", r.revision())
        .put("dispatchRevision", r.dispatchRevision()).put("farePence", r.farePence())
        .put("driver", r.driver().isBlank() ? "Legacy driver" : r.driver())
        .put("phone", r.phone()).put("plate", r.plate()).put("received", received);
    request.set("cost", gbp(cost));
    return request;
  }

  private void save(long id, String leg, ObjectNode body) {
    receipts.save(id, leg, body, () -> "test-operator");
  }

  private void assign(long id, int revision, String driver, String stage, ObjectNode cost) {
    dispatch.update(id, "outbound", new DispatchController.Update(
        driver, "123", "A1", 4, stage, false, false, revision, null, null, null, cost));
  }

  @Test
  void adminOnlyAndCookieWritesRequireCsrf() throws Exception {
    mvc.perform(get("/bookings/dispatch/receipts")).andExpect(status().isUnauthorized());
    mvc.perform(put("/bookings/dispatch/receipts/1/outbound")
        .contentType("application/json").content("{}")).andExpect(status().isForbidden());
  }

  @Test
  void sessionReceiptsRequireTokenEvenForAnAuthenticatedAdmin() throws Exception {
    var session = new MockHttpSession();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(new UsernamePasswordAuthenticationToken("operator", null,
        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
    session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
    long id = trip("COMPLETED", false).getId();
    var base = "/bookings/dispatch/receipts";
    var url = base + "/" + id + "/outbound";
    var body = request(row(id, "outbound"), 3750, true).toString();
    mvc.perform(get(base).session(session)).andExpect(status().isOk());
    mvc.perform(put(url).session(session).contentType("application/json").content(body))
        .andExpect(status().isForbidden());
    assertNull(row(id, "outbound").receivedAt());
    var csrf = mvc.perform(get("/admin/session/csrf").session(session)).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString();
    String token = json.readTree(csrf).get("token").asText();
    mvc.perform(put(url).session(session).header("X-CSRF-TOKEN", token)
        .contentType("application/json").content(body)).andExpect(status().isNoContent());
    assertNotNull(row(id, "outbound").receivedAt());
  }

  @Test
  void completedJourneysStartUncollectedAndAreIndependentEvenWithoutDispatch() {
    var b = trip("COMPLETED", true);
    long id = b.getId();
    var out = row(id, "outbound");
    var back = row(id, "return");
    assertEquals(5001L, out.farePence());
    assertEquals(5000L, back.farePence());
    assertEquals(out.pickup(), back.destination());
    assertEquals(out.destination(), back.pickup());
    assertNull(out.amountPence());
    assertNull(out.receivedAt());
    save(id, "outbound", request(out, 3751, false));
    var pending = row(id, "outbound");
    assertNull(pending.receivedAt());
    assertFalse(pending.review());
    assertEquals(1250L, pending.amountPence());
    assertEquals("Legacy driver", pending.driver());
    save(id, "outbound", request(pending, 3751, true));
    var received = row(id, "outbound");
    assertNotNull(received.receivedAt());
    assertEquals(2, received.revision());
    assertNull(row(id, "return").receivedAt());
    assertNull(row(id, "return").amountPence());
    assertEquals("COMPLETED", bookings.findById(id).orElseThrow().getStatus());
    assertEquals(409, assertThrows(ResponseStatusException.class,
        () -> save(id, "outbound", request(received, 10, true))).getStatusCode().value());
  }

  @Test
  void costAtAssignmentPersistsAcrossStageChangeAndUsesManualTryRate() {
    long id = trip("CONFIRMED", true).getId();
    var cost = json.createObjectNode().put("currency", "TRY").put("minor", 150000).put("tryPerGbp", "40.00");
    assign(id, 0, "Driver A", "Assigned", cost);
    assertTrue(rows(id).isEmpty());
    assertEquals(new DriverCost(150000, "TRY", "40"), dispatch.details(id).getFirst().get("cost"));
    assign(id, 1, "Driver A", "Finished", null);
    assertEquals(1, rows(id).size());
    var out = row(id, "outbound");
    assertEquals("Driver A", out.driver());
    assertEquals(1251L, out.amountPence());
    assertNull(out.receivedAt());
    save(id, "outbound", request(out, 3500, true));
    assertEquals(1501L, row(id, "outbound").amountPence());
    assertEquals(new DriverCost(3500, "GBP", null), dispatch.details(id).getFirst().get("cost"));
  }

  @Test
  void ordinaryDispatchJsonWithoutCostRetainsItWhenPhoneIsCorrected() throws Exception {
    long id = trip("CONFIRMED", false).getId();
    assign(id, 0, "Driver B", "Assigned", gbp(3750));
    var update = json.readValue("""
        {"driver":"Driver B","phone":"456","plate":"A1","stage":"Finished","revision":1}
        """, DispatchController.Update.class);
    dispatch.update(id, "outbound", update);
    var out = row(id, "outbound");
    assertEquals("456", out.phone());
    assertEquals(1250L, out.amountPence());
    assertNull(out.receivedAt());
  }

  @Test
  void legacyMissingPricesDoNotTurnIntoZeroOrDuplicateTheFullFare() {
    var b = trip("COMPLETED", true);
    b.setReturnDateTime(null);
    bookings.saveAndFlush(b);
    var old = row(b.getId(), "outbound");
    assertNull(old.farePence());
    assertNull(old.amountPence());
    assertNull(old.receivedAt());
  }

  @Test
  void changedDriverClearsOldCostAndRejectsStaleWrite() {
    long id = trip("CONFIRMED", false).getId();
    assign(id, 0, "A", "Finished", gbp(3750));
    var first = row(id, "outbound");
    assign(id, 1, "B", "Finished", null);
    assertNull(row(id, "outbound").cost());
    assertEquals(409, assertThrows(ResponseStatusException.class,
        () -> save(id, "outbound", request(first, 3750, true))).getStatusCode().value());
  }

  @Test
  void cancelledPendingAndUnfinishedBookingsDoNotCreateReceivables() {
    for (String status : List.of("CANCELLED", "PENDING", "CONFIRMED"))
      assertTrue(rows(trip(status, false).getId()).isEmpty());
  }

  @Test
  void futureLegsCannotEnterReceivablesEvenIfMarkedFinished() {
    var b = trip("CONFIRMED", false);
    long id = b.getId();
    assign(id, 0, "Driver A", "Finished", gbp(3750));
    var stale = request(row(id, "outbound"), 3750, true);
    b.setTransferDateTime(LocalDateTime.now(java.time.ZoneId.of("Europe/Istanbul")).plusDays(2));
    bookings.saveAndFlush(b);
    assertTrue(rows(id).isEmpty());
    assertEquals(409, assertThrows(ResponseStatusException.class,
        () -> save(id, "outbound", stale)).getStatusCode().value());
  }

  @Test
  void futureReturnIsExcludedWithoutHidingTheCompletedOutboundOrLosingReceipts() {
    var b = trip("COMPLETED", true);
    long id = b.getId();
    var future = LocalDateTime.now(java.time.ZoneId.of("Europe/Istanbul")).plusDays(2);
    b.setReturnDateTime(future);
    bookings.saveAndFlush(b);
    assertEquals(List.of("outbound"), rows(id).stream().map(DriverReceiptController.Receipt::leg).toList());
    save(id, "outbound", request(row(id, "outbound"), 3750, true));
    b.setTransferDateTime(future.minusHours(1));
    bookings.saveAndFlush(b);
    var held = row(id, "outbound");
    assertTrue(held.review());
    assertNotNull(held.receivedAt());
    assertEquals(1251L, held.amountPence());
  }

  @Test
  void removedReturnAndReopenedTripRetainOriginalEvidenceForReview() {
    var b = trip("COMPLETED", true);
    long id = b.getId();
    save(id, "return", request(row(id, "return"), 3750, true));
    b.setStatus("CONFIRMED");
    b.setReturnDateTime(null);
    b.setTripType("one-way");
    bookings.saveAndFlush(b);
    var old = row(id, "return");
    assertTrue(old.review());
    assertNotNull(old.receivedAt());
    assertEquals(1250L, old.amountPence());
    assertEquals("Legacy driver", old.driver());
  }

  @Test
  void negativeMarginIsTrackedButCannotBeMarkedReceived() {
    long id = trip("COMPLETED", false).getId();
    save(id, "outbound", request(row(id, "outbound"), 5500, false));
    var out = row(id, "outbound");
    assertEquals(-500L, out.amountPence());
    assertEquals(400, assertThrows(ResponseStatusException.class,
        () -> save(id, "outbound", request(out, 5500, true))).getStatusCode().value());
  }

  @Test
  void staleRevisionCannotOverwriteAnotherPendingEdit() {
    long id = trip("COMPLETED", false).getId();
    var original = row(id, "outbound");
    save(id, "outbound", request(original, 3750, false));
    assertEquals(409, assertThrows(ResponseStatusException.class,
        () -> save(id, "outbound", request(original, 2000, true))).getStatusCode().value());
  }

  @Test
  void invalidCostsNeverBecomeFreeAndConversionRoundsOnlyOnce() {
    assertEquals(1L, new DriverCost(20, "TRY", "40").pence());
    for (String rate : List.of("0", "-1", "40,2", "0.0000001", "NaN", "1e2"))
      assertThrows(ResponseStatusException.class, () -> DriverCost.parse(
          gbp(100).put("currency", "TRY").put("tryPerGbp", rate)));
    assertThrows(ResponseStatusException.class, () -> DriverCost.parse(gbp(-1)));
    assertThrows(ResponseStatusException.class, () -> DriverCost.parse(gbp(1).put("minor", 1.99)));
  }
}
