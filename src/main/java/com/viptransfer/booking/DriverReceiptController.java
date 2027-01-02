package com.viptransfer.booking;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.security.Principal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Admin-only remittances from drivers. Never posts to the customer or affiliate ledger. */
@RestController
@RequestMapping("/bookings/dispatch/receipts")
class DriverReceiptController {
  private final BookingRepository bookings;
  private final JdbcTemplate db;

  DriverReceiptController(BookingRepository bookings, JdbcTemplate db) {
    this.bookings = bookings;
    this.db = db;
  }

  record Receipt(long bookingId, String leg, String pickup, String destination, String pickupTime,
                 String driver, String phone, String plate, Long farePence, DriverCost cost,
                 Long amountPence, Instant receivedAt, int dispatchRevision,
                 boolean review, int revision) {}

  private record Assignment(String driver, String phone, String plate) {}
  private record Entry(Receipt receipt, Assignment assigned, boolean completed) {}

  // Generate unrecorded journeys on read. Keep snapshots when a return is removed or
  // a booking is reopened, and never multiply a booking fare across the two directions.
  private static final String ENTRIES = """
      WITH journeys AS (
        SELECT b.id AS booking_id, l.leg, b.status,
               CASE WHEN b.trip_type='round-trip' AND b.return_date_time IS NULL THEN NULL ELSE b.price END AS price,
               b.return_date_time IS NOT NULL AS round_trip,
               coalesce(d.revision,0) AS dispatch_revision,
               CASE WHEN l.leg='outbound' THEN b.transfer_date_time ELSE b.return_date_time END AS journey_time,
               coalesce(CASE WHEN l.leg='outbound' THEN b.pick_up_location ELSE b.drop_off_location END,'') AS origin,
               coalesce(CASE WHEN l.leg='outbound' THEN b.drop_off_location ELSE b.pick_up_location END,'') AS target,
               d.stage, coalesce(d.driver,'') AS current_driver, coalesce(d.phone,'') AS current_phone,
               coalesce(d.plate,'') AS current_plate
        FROM booking b CROSS JOIN (VALUES ('outbound'),('return')) l(leg)
        LEFT JOIN dispatch_leg d ON d.booking_id=b.id AND d.leg=l.leg
      ), eligible AS (
        SELECT j.*, coalesce(j.journey_time <= (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Istanbul') AND
                (j.status='COMPLETED' OR (j.status='CONFIRMED' AND j.stage='Finished')),false) AS finished
        FROM journeys j
      )
      SELECT e.*, r.pickup_time, r.pickup, r.destination, r.was_completed,
             r.assigned_driver, r.assigned_phone, r.assigned_plate,
             r.driver, r.phone, r.plate, r.amount_pence, r.received_at, r.revision, r.fare_pence,
             coalesce(r.cost_minor, c.cost_minor) AS cost_minor,
             coalesce(r.currency, c.currency) AS currency,
             CASE WHEN r.booking_id IS NOT NULL THEN r.try_per_gbp ELSE c.try_per_gbp END AS try_per_gbp
      FROM eligible e LEFT JOIN driver_receipt r ON r.booking_id=e.booking_id AND r.leg=e.leg
      LEFT JOIN dispatch_driver_cost c ON c.booking_id=e.booking_id AND c.leg=e.leg
      WHERE (e.finished OR r.booking_id IS NOT NULL)
      """;

  // Booking.price is the final discounted GBP quote. The outbound leg gets any odd penny.
  static Long fare(BigDecimal price, boolean roundTrip, String leg) {
    if (price == null || price.signum() < 0 || price.compareTo(new BigDecimal("90071992547409.91")) > 0)
      return null;
    long total = price.movePointRight(2).longValueExact();
    return !roundTrip ? total : ("return".equals(leg) ? total / 2 : total - total / 2);
  }

  private static Entry map(ResultSet rs, int index) throws SQLException {
    var assigned = new Assignment(rs.getString("current_driver").strip(),
        rs.getString("current_phone").strip(), rs.getString("current_plate").strip());
    boolean completed = "COMPLETED".equals(rs.getString("status"));
    int revision = rs.getInt("revision");
    boolean saved = revision > 0;
    var time = rs.getObject("journey_time", LocalDateTime.class);
    String pickup = rs.getString("origin");
    String destination = rs.getString("target");
    var cost = DriverCost.read(rs);
    Long fare = fare(rs.getBigDecimal("price"), rs.getBoolean("round_trip"), rs.getString("leg"));
    Long margin = fare == null || cost == null ? null : fare - cost.pence();
    boolean review = false;
    var driver = assigned;
    if (saved) {
      var original = new Assignment(rs.getString("assigned_driver"),
          rs.getString("assigned_phone"), rs.getString("assigned_plate"));
      driver = new Assignment(rs.getString("driver"), rs.getString("phone"), rs.getString("plate"));
      var savedTime = rs.getObject("pickup_time", LocalDateTime.class);
      Long originalFare = rs.getLong("fare_pence");
      review = !Objects.equals(fare, originalFare) || !rs.getBoolean("finished") || (rs.getBoolean("was_completed") && !completed)
          || !original.equals(assigned) || !Objects.equals(time, savedTime)
          || !pickup.equals(rs.getString("pickup")) || !destination.equals(rs.getString("destination"));
      fare = originalFare;
      margin = rs.getLong("amount_pence");
      time = savedTime;
      pickup = rs.getString("pickup");
      destination = rs.getString("destination");
    }
    var received = rs.getObject("received_at", OffsetDateTime.class);
    return new Entry(new Receipt(rs.getLong("booking_id"), rs.getString("leg"), pickup,
        destination, time.toString(), driver.driver(), driver.phone(), driver.plate(),
        fare, cost, margin, received == null ? null : received.toInstant(),
        rs.getInt("dispatch_revision"), review, revision), assigned, completed);
  }

  private void requireSchema() {
    if (!DriverCost.ready(db))
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
          "Driver receipts are unavailable until the database update is approved.");
  }

  @GetMapping
  @Transactional(readOnly = true)
  List<Receipt> list() {
    requireSchema();
    return db.query(ENTRIES + """
        ORDER BY coalesce(r.pickup_time, e.journey_time) DESC, e.booking_id DESC, e.leg
        """, DriverReceiptController::map).stream().map(Entry::receipt).toList();
  }

  private static ResponseStatusException conflict() {
    return new ResponseStatusException(HttpStatus.CONFLICT,
        "This journey or receipt has changed. Refresh before continuing.");
  }

  // Reject decimal pence, implicit numeric booleans and coercion of strings such as "true".
  private static String field(JsonNode input, String key, int maxLength) {
    JsonNode node = input.path(key);
    if (!node.isTextual() || node.textValue().length() > maxLength
        || node.textValue().codePoints().anyMatch(c -> Character.isISOControl(c)
            || c == 0x2028 || c == 0x2029))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the driver details.");
    return node.textValue().strip();
  }

  @PutMapping("/{bookingId}/{leg}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  void save(@PathVariable long bookingId, @PathVariable String leg,
            @RequestBody JsonNode input, Principal principal) {
    DriverCost cost = DriverCost.parse(input.path("cost"));
    JsonNode fare = input.path("farePence");
    JsonNode dispatchRevision = input.path("dispatchRevision");
    JsonNode revision = input.path("revision");
    if (bookingId < 1 || !("outbound".equals(leg) || "return".equals(leg))
        || cost == null || !fare.isIntegralNumber() || !fare.canConvertToLong()
        || !dispatchRevision.isIntegralNumber() || !dispatchRevision.canConvertToInt()
        || !revision.isIntegralNumber() || !revision.canConvertToInt() || revision.intValue() < 0
        || !input.path("received").isBoolean())
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the receipt details.");
    var supplied = new Assignment(field(input, "driver", 100), field(input, "phone", 40),
        field(input, "plate", 24));
    if (supplied.driver().isBlank())
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the driver's name.");

    requireSchema();
    // Same lock order as dispatch edits and booking completion. Re-read inside the lock.
    bookings.findByIdForUpdate(bookingId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    var current = db.query(ENTRIES + " AND e.booking_id=? AND e.leg=?",
        DriverReceiptController::map, bookingId, leg).stream().findFirst()
        .orElseThrow(DriverReceiptController::conflict);
    Receipt row = current.receipt();
    if (row.review() || row.receivedAt() != null || row.revision() != revision.intValue()
        || row.farePence() == null || row.farePence() != fare.longValue()
        || row.dispatchRevision() != dispatchRevision.intValue()
        || (!row.driver().isBlank() && !row.driver().equals(supplied.driver()))
        || (!row.phone().isBlank() && !row.phone().equals(supplied.phone()))
        || (!row.plate().isBlank() && !row.plate().equals(supplied.plate())))
      throw conflict();

    boolean received = input.path("received").booleanValue();
    long margin = row.farePence() - cost.pence();
    if (received && margin <= 0)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "There is no positive amount to collect.");
    // Keep the dispatch view in sync without inventing a driver assignment for legacy journeys.
    db.update("""
        INSERT INTO dispatch_driver_cost (booking_id, leg, cost_minor, currency, try_per_gbp)
        SELECT booking_id, leg, ?, ?, ? FROM dispatch_leg WHERE booking_id=? AND leg=? AND driver IS NOT NULL
        ON CONFLICT (booking_id, leg) DO UPDATE SET cost_minor=excluded.cost_minor,
           currency=excluded.currency, try_per_gbp=excluded.try_per_gbp
        """, cost.minor(), cost.currency(), cost.rate(), bookingId, leg);
    if (row.revision() == 0) {
      var a = current.assigned();
      int inserted = db.update("""
          INSERT INTO driver_receipt
              (booking_id, leg, pickup_time, pickup, destination, was_completed,
               assigned_driver, assigned_phone, assigned_plate, driver, phone, plate,
               fare_pence, cost_minor, currency, try_per_gbp, amount_pence, received_at, updated_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? THEN current_timestamp END, ?)
          ON CONFLICT (booking_id, leg) DO NOTHING
          """, bookingId, leg, LocalDateTime.parse(row.pickupTime()), row.pickup(), row.destination(),
          current.completed(), a.driver(), a.phone(), a.plate(), supplied.driver(), supplied.phone(),
          supplied.plate(), row.farePence(), cost.minor(), cost.currency(), cost.rate(), margin,
          received, principal.getName());
      if (inserted != 1) throw conflict();
      return;
    }
    int changed = db.update("""
        UPDATE driver_receipt
        SET cost_minor=?, currency=?, try_per_gbp=?, amount_pence=?,
            received_at=CASE WHEN ? THEN current_timestamp END,
            updated_by=?, updated_at=current_timestamp, revision=revision+1,
            phone=?, plate=?, was_completed=was_completed OR ?
        WHERE booking_id=? AND leg=? AND revision=? AND received_at IS NULL
        """, cost.minor(), cost.currency(), cost.rate(), margin, received, principal.getName(),
        supplied.phone(), supplied.plate(),
        current.completed(), bookingId, leg, row.revision());
    if (changed != 1) throw conflict();
  }
}
