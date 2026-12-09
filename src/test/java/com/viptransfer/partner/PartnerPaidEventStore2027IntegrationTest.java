package com.viptransfer.partner;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalLong;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Callable;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = "app.email.enabled=false")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PartnerPaidEventStore2027IntegrationTest {
    private static final Instant BOOKED = Instant.parse("2027-06-01T10:00:00Z");
    private static final Instant RECEIVED = Instant.parse("2027-07-01T11:15:00Z");
    private static final Instant RECORDED = Instant.parse("2027-07-02T09:30:00Z");
    private static final LocalDateTime SERVICE = LocalDateTime.parse("2027-07-01T13:00:00");
    private static final PartnerPaidEventStore2027.Receipt FULL =
            new PartnerPaidEventStore2027.Receipt(5_000, "GBP", RECEIVED);

    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    private PartnerPaidEventStore2027 store;
    private final List<Long> bookings = new ArrayList<>();
    private final List<Long> partners = new ArrayList<>();
    private boolean schemaInstalled;

    @BeforeAll
    void prepareDisposableSchema() throws Exception {
        try (var connection = dataSource.getConnection()) {
            var metadata = connection.getMetaData();
            assertTrue(metadata.getURL().matches("jdbc:postgresql://localhost:5432/(vip_integration_test|vip_flyway_test|vip_transfer_dalaman)")
                    && "vip_test".equals(metadata.getUserName()), "This audit test requires the disposable PostgreSQL CI target.");
        }
        new ResourceDatabasePopulator(new ClassPathResource("partner-program-2027/paid-event.sql")).execute(dataSource);
        schemaInstalled = true;
        store = new PartnerPaidEventStore2027(jdbc, transactions, Clock.fixed(RECORDED, ZoneOffset.UTC));
    }

    @AfterEach
    void clearIdentity() {
        SecurityContextHolder.clearContext();
    }

    @AfterAll
    void removeFixtures() {
        if (!schemaInstalled) return;
        jdbc.execute("DROP TABLE partner_paid_event_2027");
        bookings.forEach(id -> jdbc.update("DELETE FROM booking WHERE id = ?", id));
        partners.forEach(id -> jdbc.update("DELETE FROM partners WHERE id = ?", id));
    }

    @Test
    void capturesSeparateDatesAndPreservesOriginalActorOnRetry() {
        long partner = partner();
        long booking = booking(partner, "COMPLETED", "one-way");
        assertEquals(0, eventCount(booking)); // Completed alone is not Paid.
        login("first-admin", "ROLE_ADMIN");
        var first = store.confirm(booking, partner, FULL);
        login("retry-admin", "ROLE_ADMIN");
        assertEquals(first, store.confirm(booking, partner, FULL));
        assertEquals(new PartnerPaidEventStore2027.PaidEvent(booking, partner, 5_000, "GBP",
                BOOKED, SERVICE, RECEIVED, RECORDED, "first-admin"), first);
        assertEquals(1, eventCount(booking));
        assertEquals("COMPLETED", jdbc.queryForObject("SELECT status FROM booking WHERE id = ?", String.class, booking));
        assertEquals(new BigDecimal("50.00"), jdbc.queryForObject("SELECT price FROM booking WHERE id = ?", BigDecimal.class, booking));
    }

    @Test
    void requiresAnAuthenticatedAdminAndRejectsCrossPartnerSubmission() {
        long partner = partner();
        long booking = booking(partner, "COMPLETED", "one-way");
        rejects(HttpStatus.FORBIDDEN, () -> store.confirm(booking, partner, FULL));
        login("partner-user", "ROLE_PARTNER");
        rejects(HttpStatus.FORBIDDEN, () -> store.confirm(booking, partner, FULL));
        login("admin", "ROLE_ADMIN");
        long unrelated = partner();
        rejects(HttpStatus.CONFLICT, () -> store.confirm(booking, unrelated, FULL));
        assertEquals(0, eventCount(booking));
    }

    @Test
    void incompleteCancelledRoundTripPartialAndUnknownCurrencyDoNotCreatePaid() {
        long partner = partner();
        long completed = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        for (long booking : List.of(booking(partner, "CONFIRMED", "one-way"),
                booking(partner, "CANCELLED", "one-way"), booking(partner, "COMPLETED", "round-trip"))) {
            rejects(HttpStatus.CONFLICT, () -> store.confirm(booking, partner, FULL));
            assertEquals(0, eventCount(booking));
        }
        rejects(HttpStatus.CONFLICT,
                () -> store.confirm(completed, partner, new PartnerPaidEventStore2027.Receipt(2_500, "GBP", RECEIVED)));
        rejects(HttpStatus.CONFLICT,
                () -> store.confirm(completed, partner, new PartnerPaidEventStore2027.Receipt(5_000, "EUR", RECEIVED)));
        rejects(HttpStatus.BAD_REQUEST,
                () -> store.confirm(completed, partner, new PartnerPaidEventStore2027.Receipt(5_000, "GBP", RECORDED.plusSeconds(60))));
        assertEquals(0, eventCount(completed));
    }

    @Test
    void rejectsChangedEvidenceAndDatabaseRejectsHistoryRewrite() {
        long partner = partner();
        long booking = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        var first = store.confirm(booking, partner, FULL);
        rejects(HttpStatus.CONFLICT,
                () -> store.confirm(booking, partner, new PartnerPaidEventStore2027.Receipt(5_000, "GBP", RECEIVED.plusSeconds(1))));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE partner_paid_event_2027 SET recorded_by = 'changed' WHERE booking_id = ?", booking));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "DELETE FROM partner_paid_event_2027 WHERE booking_id = ?", booking));
        assertEquals(first, store.confirm(booking, partner, FULL));
    }

    @Test
    void twoConcurrentAdminsProduceOneEvent() throws Exception {
        long partner = partner();
        long booking = booking(partner, "COMPLETED", "one-way");
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(confirmAfter(start, "admin-one", booking, partner));
            var second = pool.submit(confirmAfter(start, "admin-two", booking, partner));
            start.countDown();
            assertEquals(first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS));
        }
        assertEquals(1, eventCount(booking));
    }

    @Test
    void paidAuditCanJoinAnAtomicTransactionWithoutLeavingAnEventOnRollback() {
        long partner = partner();
        long booking = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            store.confirm(booking, partner, FULL);
            assertEquals(1, eventCount(booking));
            status.setRollbackOnly();
        });
        assertEquals(0, eventCount(booking));
        store.confirm(booking, partner, FULL);
        assertEquals(1, eventCount(booking));
    }

    @Test
    void unrelatedLegacyCommissionAndPaymentRemainUnchanged() {
        long partner = partner();
        long legacy = booking(partner, "COMPLETED", "one-way");
        long staged = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            jdbc.update("""
                    INSERT INTO partner_booking_accounts(booking_id, partner_id, booked_at, fare, discount, commission)
                    VALUES (?, ?, ?, 50, 0, 1.50)
                    """, legacy, partner, BOOKED.atOffset(ZoneOffset.UTC));
            jdbc.update("""
                    INSERT INTO partner_monthly_payments(partner_id, amount, payment_month, request_key, note, recorded_by)
                    VALUES (?, 1.50, ?, ?, 'legacy fixture', 'test-admin')
                    """, partner, LocalDate.of(2026, 12, 1), UUID.randomUUID().toString());
            var legacyBefore = jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", legacy);
            var paidBefore = jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner);
            store.confirm(staged, partner, FULL);
            assertEquals(legacyBefore, jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", legacy));
            assertEquals(paidBefore, jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner));
            assertEquals(0, eventCount(legacy));
            status.setRollbackOnly();
        });
    }

    @Test
    void refusesAllThreeLegacyAllocationMarkersWithoutChangingTheirRecords() {
        long partner = partner();
        long reservationAccount = booking(partner, "COMPLETED", "one-way");
        long oldLeg = booking(partner, "COMPLETED", "one-way");
        long oldSnapshot = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        // Commit the fixtures to exercise normal error handling without poisoning a shared transaction.
        // V17 rows and V16 legs can be removed after checking the fence. No payment is inserted.
        try {
            jdbc.update("""
                    INSERT INTO partner_booking_accounts(booking_id, partner_id, booked_at, fare, discount, commission)
                    VALUES (?, ?, ?, 50, 0, 1.50)
                    """, reservationAccount, partner, BOOKED.atOffset(ZoneOffset.UTC));
            jdbc.update("INSERT INTO partner_commission_legs(booking_id, leg, amount) VALUES (?, 'outbound', 2.00)", oldLeg);
            jdbc.update("UPDATE booking SET commission_per_leg = 1.50 WHERE id = ?", oldSnapshot);
            for (long id : List.of(reservationAccount, oldLeg, oldSnapshot)) {
                rejects(HttpStatus.CONFLICT, () -> store.confirm(id, partner, FULL));
                assertEquals(0, eventCount(id));
            }
            assertEquals(new BigDecimal("1.50"), jdbc.queryForObject(
                    "SELECT commission FROM partner_booking_accounts WHERE booking_id = ?", BigDecimal.class, reservationAccount));
            assertEquals(new BigDecimal("2.00"), jdbc.queryForObject(
                    "SELECT amount FROM partner_commission_legs WHERE booking_id = ?", BigDecimal.class, oldLeg));
            assertEquals(new BigDecimal("1.50"), jdbc.queryForObject(
                    "SELECT commission_per_leg FROM booking WHERE id = ?", BigDecimal.class, oldSnapshot));
        } finally {
            jdbc.update("DELETE FROM partner_commission_legs WHERE booking_id = ?", oldLeg);
            jdbc.update("DELETE FROM partner_booking_accounts WHERE booking_id = ?", reservationAccount);
        }
    }

    @Test
    void onlyOneDurablePaidEventFeedsTheThreeBookingAccrualPreview() {
        long partner = partner();
        long withDriver = booking(partner, "COMPLETED", "one-way");
        long uncollected = booking(partner, "COMPLETED", "one-way");
        long verified = booking(partner, "COMPLETED", "one-way");
        login("admin", "ROLE_ADMIN");
        var event = store.confirm(verified, partner, FULL);
        store.confirm(verified, partner, FULL);
        assertEquals(0, eventCount(withDriver));
        assertEquals(0, eventCount(uncollected));
        assertEquals(1, eventCount(verified));
        var preview = PartnerAccrualPolicy2027.preview(List.of(
                transfer(withDriver, PartnerAccrualPolicy2027.CustomerCash.WITH_DRIVER, 5_000),
                transfer(uncollected, PartnerAccrualPolicy2027.CustomerCash.UNCOLLECTED, 5_000),
                transfer(event.bookingId(), PartnerAccrualPolicy2027.CustomerCash.PAID, event.verifiedPence())),
                RoundingMode.HALF_UP);
        var balance = PartnerAccrualPolicy2027.monthlyPreview(preview, OptionalLong.of(1_000), 0, 0, false);
        assertEquals(1, preview.confirmedUnits());
        assertEquals(2, preview.waitingForCustomerCashUnits());
        assertEquals(400, balance.availablePence().orElseThrow());
        assertEquals(0, balance.monthlyGroupCandidatePence());
    }

    private static PartnerAccrualPolicy2027.Transfer transfer(long id, PartnerAccrualPolicy2027.CustomerCash cash, long fare) {
        return new PartnerAccrualPolicy2027.Transfer(Long.toString(id), PartnerAccrualPolicy2027.ProgrammeScope.ELIGIBLE,
                PartnerAccrualPolicy2027.ServiceStatus.COMPLETED, cash, fare);
    }

    private Callable<PartnerPaidEventStore2027.PaidEvent> confirmAfter(CountDownLatch start, String actor,
                                                                    long booking, long partner) {
        return () -> {
            login(actor, "ROLE_ADMIN");
            try {
                assertTrue(start.await(10, TimeUnit.SECONDS));
                return store.confirm(booking, partner, FULL);
            } finally {
                clearIdentity();
            }
        };
    }

    private static void login(String actor, String role) {
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(actor, null,
                AuthorityUtils.createAuthorityList(role)));
        SecurityContextHolder.setContext(context);
    }

    private static void rejects(HttpStatus code, org.junit.jupiter.api.function.Executable action) {
        assertEquals(code, assertThrows(ResponseStatusException.class, action).getStatusCode());
    }

    private int eventCount(long booking) {
        return jdbc.queryForObject("SELECT count(*) FROM partner_paid_event_2027 WHERE booking_id = ?", Integer.class, booking);
    }

    private long partner() {
        long id = jdbc.queryForObject("INSERT INTO partners(name) VALUES (?) RETURNING id",
                Long.class, "DW-02 Paid fixture " + UUID.randomUUID());
        partners.add(id);
        return id;
    }

    private long booking(long partner, String status, String tripType) {
        long id = jdbc.queryForObject("""
                INSERT INTO booking(status, trip_type, price, pricing_partner_id, created_at, transfer_date_time)
                VALUES (?, ?, 50.00, ?, ?, ?) RETURNING id
                """, Long.class, status, tripType, partner, OffsetDateTime.ofInstant(BOOKED, ZoneOffset.UTC), SERVICE);
        bookings.add(id);
        return id;
    }
}
