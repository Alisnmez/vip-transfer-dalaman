package com.viptransfer.booking;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

/** Pence for GBP, kuruş for TRY. Rates are manual TRY per GBP, never a market estimate. */
record DriverCost(int minor, String currency, String tryPerGbp) {
  static DriverCost parse(JsonNode node) {
    if (node == null || node.isNull() || node.isMissingNode()) return null;
    var minor = node.path("minor");
    if (!minor.isIntegralNumber() || !minor.canConvertToInt()
        || minor.intValue() < 0 || minor.intValue() > 99_999_999)
      throw invalid();
    String currency = node.path("currency").textValue();
    if ("GBP".equals(currency) && !node.hasNonNull("tryPerGbp"))
      return new DriverCost(minor.intValue(), currency, null);
    String rate = node.path("tryPerGbp").textValue();
    if (!"TRY".equals(currency) || rate == null
        || !rate.matches("[0-9]{1,6}(\\.[0-9]{1,6})?") || new BigDecimal(rate).signum() <= 0)
      throw invalid();
    return new DriverCost(minor.intValue(), currency, new BigDecimal(rate).stripTrailingZeros().toPlainString());
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the driver cost and TRY per GBP rate.");
  }

  BigDecimal rate() {
    return tryPerGbp == null ? null : new BigDecimal(tryPerGbp);
  }

  long pence() {
    return "GBP".equals(currency) ? minor
        : BigDecimal.valueOf(minor).divide(rate(), 0, RoundingMode.HALF_UP).longValueExact();
  }

  static DriverCost read(ResultSet rs) throws SQLException {
    Integer value = rs.getObject("cost_minor", Integer.class);
    if (value == null) return null;
    BigDecimal rate = rs.getBigDecimal("try_per_gbp");
    return new DriverCost(value, rs.getString("currency"),
        rate == null ? null : rate.stripTrailingZeros().toPlainString());
  }

  static boolean ready(org.springframework.jdbc.core.JdbcOperations db) {
    return Boolean.TRUE.equals(db.queryForObject(
        "SELECT to_regclass('dispatch_driver_cost') IS NOT NULL AND to_regclass('driver_receipt') IS NOT NULL",
        Boolean.class));
  }

  // Fetch only the requested page. Include any later correction made in the receipts view.
  static List<Map<String,Object>> attach(NamedParameterJdbcTemplate sql, List<Map<String,Object>> rows) {
    if (rows.isEmpty() || !ready(sql.getJdbcOperations())) return rows;
    record Key(long id, String leg) {}
    var values = new HashMap<Key, DriverCost>();
    var ids = rows.stream().map(row -> ((Number) row.get("id")).longValue()).distinct().toList();
    sql.query("""
        SELECT booking_id, leg, cost_minor, currency, try_per_gbp
        FROM dispatch_driver_cost WHERE booking_id IN (:ids)
        """, Map.of("ids", ids), (org.springframework.jdbc.core.RowCallbackHandler) rs -> {
          values.put(new Key(rs.getLong("booking_id"), rs.getString("leg")), read(rs));
        });
    for (var row : rows)
      row.put("cost", values.get(new Key(((Number) row.get("id")).longValue(), (String) row.get("leg"))));
    return rows;
  }

  static void update(NamedParameterJdbcTemplate sql, DispatchLeg item, DriverCost cost, boolean changed) {
    if (cost == null && !changed) return;
    if (!ready(sql.getJdbcOperations())) {
      if (cost != null)
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Driver costs are unavailable.");
      return;
    }
    var db = sql.getJdbcOperations();
    if (cost == null || item.driver == null) {
      db.update("DELETE FROM dispatch_driver_cost WHERE booking_id=? AND leg=?", item.bookingId, item.leg);
      return;
    }
    if (Boolean.TRUE.equals(db.queryForObject(
        "SELECT EXISTS(SELECT 1 FROM driver_receipt WHERE booking_id=? AND leg=?)",
        Boolean.class, item.bookingId, item.leg)))
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Review the recorded cost in driver receipts.");
    db.update("""
        INSERT INTO dispatch_driver_cost (booking_id, leg, cost_minor, currency, try_per_gbp)
        VALUES (?,?,?,?,?) ON CONFLICT (booking_id, leg) DO UPDATE SET
          cost_minor=excluded.cost_minor, currency=excluded.currency, try_per_gbp=excluded.try_per_gbp
        """, item.bookingId, item.leg, cost.minor(), cost.currency(), cost.rate());
  }
}
