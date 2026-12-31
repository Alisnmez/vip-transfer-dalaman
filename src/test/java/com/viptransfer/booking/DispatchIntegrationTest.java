package com.viptransfer.booking;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = "app.email.enabled=false")
@Transactional
class DispatchIntegrationTest {
  @Autowired BookingRepository bookings;
  @Autowired DispatchController dispatch;
  @Autowired BookingService bookingService;
  @Autowired jakarta.persistence.EntityManager entityManager;
  @Autowired com.fasterxml.jackson.databind.ObjectMapper json;
  @org.springframework.test.context.bean.override.mockito.MockitoBean
  com.viptransfer.email.BookingEmails bookingEmails;

  private static LocalDateTime turkeyNow() {
    return LocalDateTime.now(ZoneId.of("Europe/Istanbul")).withNano(0);
  }

  private Booking trip(LocalDateTime outbound, LocalDateTime inbound) {
    Booking b = new Booking();
    b.setPassengerCount(2);
    b.setVehicleId("vip-minivan");
    b.setTripType(inbound == null ? "one-way" : "round-trip");
    b.setTransferDateTime(outbound);
    b.setReturnDateTime(inbound);
    b.setPickUpLocation("Dalaman Airport");
    b.setDropOffLocation("Reconfirmation test route");
    return bookings.saveAndFlush(b);
  }

  private static DispatchController.Update confirmation(LocalDateTime pickup, int revision, boolean value) {
    return new DispatchController.Update(
        null, null, null, null, null, false, false, revision, null, value, pickup);
  }

  @SuppressWarnings("unchecked")
  private java.util.List<java.util.Map<String, Object>> pendingPickups() {
    var result = dispatch.queue("reconfirm", 0, "", "", "Reconfirmation test route",
        "", "", "", "", "", "", "", "", "", null, null);
    return (java.util.List<java.util.Map<String, Object>>) result.get("rows");
  }

  @Test
  void pickupConfirmationIsIndependentOfContactChecksDriverAssignmentAndOtherLeg() throws Exception {
    var before = ((Number) dispatch.counts().get("reconfirm")).longValue();
    var pickup = turkeyNow().plusHours(1);
    var inbound = pickup.plusHours(10);
    long id = trip(pickup, inbound).getId();
    dispatch.update(id, "outbound",
        new DispatchController.Update("A", "123", "A1", 4, "Assigned", false, false, 0, null));
    dispatch.update(id, "outbound",
        new DispatchController.Update(null, null, null, null, null, false, true, 1, null));
    var original = dispatch.details(id).get(0);
    assertNotNull(original.get("verified_at"));
    assertEquals(2, pendingPickups().size());
    assertEquals("outbound", pendingPickups().get(0).get("leg"));
    assertEquals(before + 2, ((Number) dispatch.counts().get("reconfirm")).longValue());

    String body = """
        {"pickupConfirmed":true,"revision":2,"expectedPickup":"%s"}
        """.formatted(original.get("local_pickup").toString().replace(' ', 'T'));
    dispatch.update(id, "outbound", json.readValue(body, DispatchController.Update.class));
    var confirmed = dispatch.details(id).get(0);
    assertNotNull(confirmed.get("pickup_confirmed_at"));
    assertEquals(true, confirmed.get("can_reconfirm"));
    assertEquals(false, confirmed.get("needs_reconfirmation"));
    for (String key : java.util.List.of("verified_at", "reviewed_at", "driver", "stage", "plate",
        "phone", "capacity", "assigned_at", "status")) {
      assertEquals(original.get(key), confirmed.get(key), key);
    }
    assertEquals(before + 1, ((Number) dispatch.counts().get("reconfirm")).longValue());
    assertEquals(1, pendingPickups().size());
    assertEquals("return", pendingPickups().get(0).get("leg"));
    assertEquals("Reconfirmation test route", pendingPickups().get(0).get("origin"));

    dispatch.update(id, "outbound", confirmation(pickup, 3, true));
    assertEquals(3, dispatch.history(id).size());
    dispatch.update(id, "outbound", confirmation(pickup, 3, false));
    assertEquals(2, pendingPickups().size());
    assertNull(dispatch.details(id).get(0).get("pickup_confirmed_at"));
    assertEquals(DispatchActivity.PICKUP_CLEARED, dispatch.history(id).get(0).get("description"));
    assertEquals("CONFIRMED", bookings.findById(id).orElseThrow().getStatus());
    org.mockito.Mockito.verifyNoInteractions(bookingEmails);
  }

  @Test
  void onlyUpcomingConfirmedLegsWithin24HoursAreEligible() {
    var now = turkeyNow();
    long id = trip(now.minusHours(1), now.plusHours(24)).getId();
    var distant = trip(now.plusHours(25), null);
    for (String status : java.util.List.of("CANCELLED", "COMPLETED", "PENDING")) {
      var b = trip(now.plusHours(3), null);
      b.setStatus(status);
      bookings.saveAndFlush(b);
    }
    for (String stage : java.util.List.of("In progress", "Finished")) {
      var b = trip(now.plusHours(4), null);
      dispatch.update(b.getId(), "outbound",
          new DispatchController.Update(null, null, null, null, stage, false, false, 0, null));
    }
    var rows = pendingPickups();
    assertEquals(1, rows.size());
    assertEquals("return", rows.get(0).get("leg"));
    assertEquals(id, ((Number) rows.get(0).get("id")).longValue());
    dispatch.update(id, "return", confirmation(now.plusHours(24), 0, true));
    assertTrue(pendingPickups().isEmpty());
    assertNull(dispatch.details(id).get(1).get("reviewed_at"));
    assertNull(dispatch.details(id).get(1).get("verified_at"));
    var conflict = assertThrows(ResponseStatusException.class, () ->
        dispatch.update(distant.getId(), "outbound", confirmation(now.plusHours(25), 0, true)));
    assertEquals(409, conflict.getStatusCode().value());
    org.mockito.Mockito.verifyNoInteractions(bookingEmails);
  }

  @Test
  void staleTimeOrRevisionCannotConfirmNewPickup() {
    var pickup = turkeyNow().plusHours(2);
    long id = trip(pickup, null).getId();
    for (var cmd : java.util.List.of(confirmation(pickup.plusMinutes(1), 0, true),
        confirmation(pickup, 1, true))) {
      var conflict = assertThrows(ResponseStatusException.class,
          () -> dispatch.update(id, "outbound", cmd));
      assertEquals(409, conflict.getStatusCode().value());
    }
    assertTrue(dispatch.history(id).isEmpty());
    assertEquals(1, pendingPickups().size());
    org.mockito.Mockito.verifyNoInteractions(bookingEmails);
  }

  @Test
  void reschedulingReturnReopensOnlyThatLegAndRouteEditReopensBoth() {
    var pickup = turkeyNow().plusHours(2);
    var inbound = pickup.plusHours(6);
    var booking = trip(pickup, inbound);
    long id = booking.getId();
    dispatch.update(id, "outbound", confirmation(pickup, 0, true));
    dispatch.update(id, "return", confirmation(inbound, 0, true));
    assertTrue(pendingPickups().isEmpty());
    var dto = new com.viptransfer.booking.dto.BookingRequestDto();
    dto.setPassengerCount(booking.getPassengerCount());
    dto.setPickUpLocation(booking.getPickUpLocation());
    dto.setDropOffLocation(booking.getDropOffLocation());
    dto.setTransferDateTime(pickup);
    dto.setReturnDateTime(inbound.plusHours(1));
    dto.setVehicleId(booking.getVehicleId());
    dto.setTripType(booking.getTripType());
    dto.setHotelName("");
    dto.setTransferAddress(" ");
    dto.setPhoneNumber("+447700900123");
    bookingService.updateBooking(id, dto);
    entityManager.flush();
    entityManager.clear();
    assertEquals(1, pendingPickups().size());
    assertEquals("return", pendingPickups().get(0).get("leg"));
    dispatch.update(id, "return", confirmation(inbound.plusHours(1), 2, true));
    assertTrue(pendingPickups().isEmpty());
    dto.setHotelName("New pickup hotel");
    bookingService.updateBooking(id, dto);
    entityManager.flush();
    entityManager.clear();
    assertEquals(2, pendingPickups().size());
    assertEquals(409, assertThrows(ResponseStatusException.class, () ->
        dispatch.update(id, "outbound", confirmation(pickup, 1, true))).getStatusCode().value());
  }

  @Test
  void reviewingAnUrgentLegDoesNotAssignItAndReturnCanUseAnotherDriver() {
    Booking b = new Booking();
    var pickup = LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusMinutes(45);
    b.setTransferDateTime(pickup);
    b.setReturnDateTime(pickup.plusDays(5));
    b.setPassengerCount(2);
    bookings.saveAndFlush(b);
    long id = b.getId();
    assertEquals(2, dispatch.details(id).size());
    dispatch.update(
        id,
        "outbound",
        new DispatchController.Update(null, null, null, null, null, true, false, 0, null));
    assertEquals(0, ((Number) dispatch.details(id).get(0).get("priority")).intValue());
    dispatch.update(
        id,
        "outbound",
        new DispatchController.Update("A", "123", "A1", 4, "Assigned", false, false, 1, null));
    dispatch.update(
        id,
        "return",
        new DispatchController.Update("B", "456", "B1", 4, "Assigned", false, false, 0, null));
    assertEquals("B", dispatch.details(id).get(1).get("driver"));
    assertEquals("CONFIRMED", b.getStatus());
    assertEquals("CONFIRMED", bookings.findById(id).orElseThrow().getStatus());
    org.mockito.Mockito.verifyNoInteractions(bookingEmails);
    assertThrows(
        ResponseStatusException.class,
        () ->
            dispatch.update(
                id,
                "outbound",
                new DispatchController.Update(
                    "C", null, null, 4, "Assigned", false, false, 0, null)));
    assertEquals(3, dispatch.history(id).size());
    assertNotNull(dispatch.counts().get("today"));
  }

  @Test
  void overlappingDriverWindowsAreRejectedAndDistinctDriversRemainAvailable() {
    var pickup = LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(3);
    Booking first = new Booking();
    first.setPassengerCount(2);
    first.setTransferDateTime(pickup);
    Booking second = new Booking();
    second.setPassengerCount(2);
    second.setTransferDateTime(pickup.plusHours(2));
    bookings.saveAndFlush(first);
    bookings.saveAndFlush(second);
    dispatch.update(
        first.getId(),
        "outbound",
        new DispatchController.Update(
            "Window test", null, null, 4, "Assigned", false, false, 0, pickup.plusHours(3)));
    var conflict = assertThrows(ResponseStatusException.class, () ->
        dispatch.update(
            second.getId(),
            "outbound",
            new DispatchController.Update(
                "Window test", null, null, 4, "Assigned", false, false, 0, null)));
    assertEquals(409, conflict.getStatusCode().value());
    var available =
        dispatch.update(
            second.getId(),
            "outbound",
            new DispatchController.Update(
                "Another driver", null, null, 4, "Assigned", false, false, 0, null));
    assertEquals("", available.get("warning"));
  }
  @Test
  void activeRideIsNotIncorrectlyCriticalAfterPickup() {
    Booking booking = new Booking();
    booking.setPassengerCount(2);
    booking.setTransferDateTime(
        LocalDateTime.now(ZoneId.of("Europe/Istanbul")).minusMinutes(15));
    bookings.saveAndFlush(booking);

    dispatch.update(
        booking.getId(),
        "outbound",
        new DispatchController.Update(
            "Active ride test", null, null, 4, "In progress", false, false, 0, null));

    var leg = dispatch.details(booking.getId()).get(0);
    assertEquals("In progress", leg.get("stage"));
    assertEquals(4, ((Number) leg.get("priority")).intValue());
  }

  @Test
  void newAirportsAppearOnlyInTheCorrectDispatchDirection() {
    for (String airport : java.util.List.of("Antalya Airport", "Milas-Bodrum Airport")) {
      Booking booking = new Booking();
      booking.setPassengerCount(2);
      booking.setPickUpLocation(airport);
      booking.setDropOffLocation(airport.startsWith("Antalya") ? "Side" : "Bitez");
      booking.setTransferDateTime(LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(4));
      bookings.saveAndFlush(booking);
      for (String direction : java.util.List.of("arrival", "departure")) {
        var result = dispatch.queue("all", 0, "", "", airport, "", direction, "", "",
            "", "", "", "", "", null, null);
        @SuppressWarnings("unchecked")
        var rows = (java.util.List<java.util.Map<String, Object>>) result.get("rows");
        assertEquals(direction.equals("arrival"), rows.stream().anyMatch(row ->
            ((Number) row.get("id")).longValue() == booking.getId()));
      }
    }
  }

  @Test
  void routeSearchMatchesPartialDestinationName() {
    Booking booking = new Booking();
    booking.setPassengerCount(2);
    booking.setPickUpLocation("Dalaman Airport");
    booking.setDropOffLocation("Marmaris Centre");
    booking.setTransferDateTime(
        LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(4));
    bookings.saveAndFlush(booking);

    var result = dispatch.queue(
        "all", 0, "", "", "Marmaris", "", "", "", "",
        "", "", "", "", "", null, null);
    @SuppressWarnings("unchecked")
    var rows = (java.util.List<java.util.Map<String, Object>>) result.get("rows");

    assertTrue(rows.stream().anyMatch(row ->
        ((Number) row.get("id")).longValue() == booking.getId()));
  }

  @Test
  void assignmentWithoutDriverDetailsIsValidAndClearsUrgency() {
    Booking booking = new Booking();
    booking.setPassengerCount(2);
    booking.setTransferDateTime(LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusMinutes(45));
    bookings.saveAndFlush(booking);
    dispatch.update(booking.getId(), "outbound",
        new DispatchController.Update(null, null, null, null, "Assigned", false, false, 0, null));
    var row = dispatch.details(booking.getId()).get(0);
    assertEquals("Assigned", row.get("stage"));
    assertNull(row.get("driver"));
    assertNotNull(row.get("assigned_at"));
    assertTrue(((Number) row.get("priority")).intValue() > 1);
    dispatch.update(booking.getId(), "outbound",
        new DispatchController.Update(null, null, null, null, "Unassigned", false, false, 1, null));
    assertEquals(0, ((Number) dispatch.details(booking.getId()).get(0).get("priority")).intValue());
  }

}
