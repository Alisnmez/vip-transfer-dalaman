package com.viptransfer.partner;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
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
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Callable;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"app.email.enabled=false", "app.partner.preview-2027.enabled=true",
        "app.partner.cash-2027.enabled=true", "app.admin.username=fixture-admin", "app.admin.password=fixture-only"})
@AutoConfigureMockMvc
@Import(PartnerPaidEventStore2027IntegrationTest.PreviewClockConfig.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PartnerPaidEventStore2027IntegrationTest {
    private static final Instant BOOKED = Instant.parse("2027-06-01T10:00:00Z");
    private static final Instant RECEIVED = Instant.parse("2027-07-01T11:15:00Z");
    private static final Instant RECORDED = Instant.parse("2027-07-02T09:30:00Z");
    private static final LocalDateTime SERVICE = LocalDateTime.parse("2027-07-01T13:00:00");
    private static final PartnerPaidEventStore2027.Receipt FULL =
            new PartnerPaidEventStore2027.Receipt(5_000, "GBP", RECEIVED);

    @TestConfiguration(proxyBeanMethods = false)
    static class PreviewClockConfig {
        @Bean("partner2027PreviewClock")
        Clock previewClock() { return Clock.fixed(RECORDED.plusSeconds(86_400), ZoneOffset.UTC); }

        @Bean("partner2027CashClock")
        Clock cashClock() { return Clock.fixed(RECORDED, ZoneOffset.UTC); }

        @Bean
        CashFixtures cashFixtures() { return new CashFixtures(); }
    }

    static class CashFixtures implements Partner2027BookingCashService.FixtureEvidence {
        final Map<Long, PartnerPaidAccrualStore2027.Evaluation> decisions = new ConcurrentHashMap<>();
        @Override public Optional<PartnerPaidAccrualStore2027.Evaluation> evaluation(long id) {
            return Optional.ofNullable(decisions.get(id));
        }
    }

    @Autowired CashFixtures cashFixtures;
    @Autowired DataSource dataSource;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired Partner2027PreviewService reportPreview;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    private PartnerPaidEventStore2027 store;
    private PartnerPaidAccrualStore2027 accrual;
    private boolean accrualSchemaInstalled;
    private boolean payoutSchemaInstalled;
    private static final PartnerPaidAccrualStore2027.Evaluation TEST_ALLOWANCE =
            new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(500), RoundingMode.HALF_UP);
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
        var allocationSchema = new ResourceDatabasePopulator(new ClassPathResource("partner-program-2027/paid-accrual.sql"));
        allocationSchema.setSeparator(";;");
        new TransactionTemplate(transactions).executeWithoutResult(tx -> allocationSchema.execute(dataSource));
        accrualSchemaInstalled = true;
        var payoutSchema = new ResourceDatabasePopulator(new ClassPathResource("partner-program-2027/payout-evidence.sql"));
        payoutSchema.setSeparator(";;");
        new TransactionTemplate(transactions).executeWithoutResult(tx -> payoutSchema.execute(dataSource));
        payoutSchemaInstalled = true;
        var clock = Clock.fixed(RECORDED, ZoneOffset.UTC);
        store = new PartnerPaidEventStore2027(jdbc, transactions, clock);
        accrual = new PartnerPaidAccrualStore2027(jdbc, transactions, clock);
    }

    @AfterEach
    void clearIdentity() {
        SecurityContextHolder.clearContext();
    }

    @AfterAll
    void removeFixtures() {
        if (!schemaInstalled) return;
        if (payoutSchemaInstalled) {
            jdbc.execute("DROP TABLE partner_payout_receipt_2027, partner_payout_group_2027, partner_payout_cutoff_2027");
        }
        if (accrualSchemaInstalled) {
            jdbc.execute("DROP TRIGGER fence_legacy_account_2027 ON partner_booking_accounts");
            jdbc.execute("DROP TRIGGER fence_legacy_leg_2027 ON partner_commission_legs");
            jdbc.execute("DROP TRIGGER fence_legacy_snapshot_2027 ON booking");
            jdbc.execute("DROP TABLE partner_cash_observation_2027, partner_accrual_2027, partner_policy_snapshot_2027");
            jdbc.execute("DROP FUNCTION fence_partner_policy_snapshot_2027(), fence_partner_legacy_allocation_2027(), fence_partner_legacy_snapshot_2027()");
        }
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

    @Test
    void firstVerifiedBookingCreatesOneEarnedEntryAndTwoWaitingBookingsCreateNone() {
        long partner = partner();
        long one = assigned(partner, 5_000);
        long withDriver = assigned(partner, 5_000);
        long notCollected = assigned(partner, 5_000);
        assertEquals(0, earnedCount(one));
        login("admin", "ROLE_ADMIN");
        var result = accrual.confirmAndAccrue(one, partner, FULL, TEST_ALLOWANCE);
        assertEquals(400, result.earnedPence().orElseThrow());
        assertEquals(result, accrual.confirmAndAccrue(one, partner, FULL,
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.DOWN)));
        assertEquals(1, eventCount(one));
        assertEquals(1, earnedCount(one));
        assertEquals(0, earnedCount(withDriver));
        assertEquals(0, earnedCount(notCollected));
        assertEquals(400, jdbc.queryForObject("""
                SELECT sum(earned_pence) FROM partner_accrual_2027 WHERE partner_id = ?
                """, Long.class, partner));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE partner_accrual_2027 SET earned_pence = NULL WHERE booking_id = ?", one));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "DELETE FROM partner_accrual_2027 WHERE booking_id = ?", one));
    }

    @Test
    void unknownOrInsufficientCapLeavesVerifiedCashAndAReviewWithoutDebt() {
        long partner = partner();
        long unknown = assigned(partner, 5_000);
        long low = assigned(partner, 5_000);
        login("admin", "ROLE_ADMIN");
        var missing = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.HALF_UP);
        var insufficient = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(350), RoundingMode.HALF_UP);
        var result = accrual.confirmAndAccrue(unknown, partner, FULL, missing);
        assertTrue(result.earnedPence().isEmpty());
        assertTrue(accrual.confirmAndAccrue(low, partner, FULL, insufficient).earnedPence().isEmpty());
        assertEquals(result, accrual.confirmAndAccrue(unknown, partner, FULL, TEST_ALLOWANCE));
        assertEquals(1, eventCount(unknown));
        assertEquals(1, eventCount(low));
        assertEquals(0, earnedCount(unknown));
        assertEquals(0, earnedCount(low));

        long recorded = assigned(partner, 5_000);
        assertEquals(400, accrual.confirmAndAccrue(recorded, partner, FULL, TEST_ALLOWANCE).earnedPence().orElseThrow());
        var cutoff = RECORDED.plusSeconds(1);
        insertPayoutCutoff(partner, UUID.randomUUID(), cutoff);
        var report = reportPreview.read(partner, BOOKED, cutoff);
        assertRow(report, "Customer cash confirmed (GBP)", "£150.00");
        assertRow(report, "New commission recorded (GBP)", "£4.00");
        assertRow(report, "Cash confirmed, commission under review at close", "2");
        assertRow(report, "2027 bonus for this period", "Not included in this preview");
        assertRow(report, "Next 2027 bonus milestone", "Not calculated in this preview");
        assertRow(report, "Available balance (GBP)", "Under review");
        assertRow(report, "Payout status", "Under review");
        for (String view : List.of(report.csv(), report.draft().body(), report.draft().html())) {
            assertTrue(view.contains("2027 bonus for this period") && view.contains("Not included in this preview"));
            assertTrue(view.contains("Customer cash is confirmed, but the commission limit checks are not complete."));
            for (String secret : List.of("£3.50", "cap_allowance", "internal costs")) assertFalse(view.contains(secret));
        }
    }

    @Test
    void activeLegacyRecordPrevents2027AssignmentAndSnapshotFencesAllLegacyWriters() {
        long partner = partner();
        long legacy = booking(partner, "CONFIRMED", "one-way");
        try {
            legacyReservationAccount(legacy, partner);
            assertThrows(DataAccessException.class, () -> accrual.assignQualifiedBooking(legacy, partner, 5_000));
            assertEquals(new BigDecimal("1.50"), jdbc.queryForObject(
                    "SELECT commission FROM partner_booking_accounts WHERE booking_id = ?", BigDecimal.class, legacy));
        } finally {
            jdbc.update("DELETE FROM partner_booking_accounts WHERE booking_id = ?", legacy);
        }
        long current = assigned(partner, 5_000);
        assertThrows(DataAccessException.class, () -> legacyReservationAccount(current, partner));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "INSERT INTO partner_commission_legs(booking_id, leg, amount) VALUES (?, 'outbound', 2.00)", current));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE booking SET commission_per_leg = 1.50 WHERE id = ?", current));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE partner_policy_snapshot_2027 SET fare_pence = 4_000 WHERE booking_id = ?", current));
    }

    @Test
    void missingOrChangedPolicySnapshotRollsBackCashEventToo() {
        long partner = partner();
        long noAssignment = booking(partner, "COMPLETED", "one-way");
        long changed = assigned(partner, 5_000);
        jdbc.update("UPDATE booking SET price = 60.00 WHERE id = ?", changed);
        login("admin", "ROLE_ADMIN");
        rejects(HttpStatus.CONFLICT, () -> accrual.confirmAndAccrue(noAssignment, partner, FULL, TEST_ALLOWANCE));
        var afterChange = new PartnerPaidEventStore2027.Receipt(6_000, "GBP", RECEIVED);
        rejects(HttpStatus.CONFLICT, () -> accrual.confirmAndAccrue(changed, partner, afterChange, TEST_ALLOWANCE));
        assertEquals(0, eventCount(noAssignment));
        assertEquals(0, eventCount(changed));
        assertEquals(5_000, jdbc.queryForObject(
                "SELECT fare_pence FROM partner_policy_snapshot_2027 WHERE booking_id = ?", Long.class, changed));
    }

    @Test
    void exceptionCalculatingAccrualRollsBackPreviouslyInsertedCashEvent() {
        long partner = partner();
        long booking = assigned(partner, 5_001);
        login("admin", "ROLE_ADMIN");
        var receipt = new PartnerPaidEventStore2027.Receipt(5_001, "GBP", RECEIVED);
        var exactOnly = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(500), RoundingMode.UNNECESSARY);
        assertThrows(ArithmeticException.class, () -> accrual.confirmAndAccrue(booking, partner, receipt, exactOnly));
        assertEquals(0, eventCount(booking));
        assertEquals(400, accrual.confirmAndAccrue(booking, partner, receipt, TEST_ALLOWANCE).earnedPence().orElseThrow());
    }

    @Test
    void twoAdminsCannotCreateTwoCashOrEarnedRecords() throws Exception {
        long partner = partner();
        long booking = assigned(partner, 5_000);
        var start = new CountDownLatch(1);
        Callable<PartnerPaidAccrualStore2027.Result> confirmation = () -> {
            login(Thread.currentThread().getName(), "ROLE_ADMIN");
            try {
                assertTrue(start.await(10, TimeUnit.SECONDS));
                return accrual.confirmAndAccrue(booking, partner, FULL, TEST_ALLOWANCE);
            } finally {
                clearIdentity();
            }
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(confirmation);
            var b = pool.submit(confirmation);
            start.countDown();
            assertEquals(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
        }
        assertEquals(1, eventCount(booking));
        assertEquals(1, earnedCount(booking));
    }

    @Test
    void twentyPoundsCanBeRecordedOnFirstBookingWithoutPlanningOrPaying() {
        long partner = partner();
        long booking = assigned(partner, 25_000);
        login("admin", "ROLE_ADMIN");
        var receipt = new PartnerPaidEventStore2027.Receipt(25_000, "GBP", RECEIVED);
        var allowance = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(2_500), RoundingMode.HALF_UP);
        assertEquals(2_000, accrual.confirmAndAccrue(booking, partner, receipt, allowance).earnedPence().orElseThrow());
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_monthly_payments WHERE partner_id = ?",
                Integer.class, partner));
    }

    @Test
    void partnerSnapshotKeepsCashAndEarnedSeparateAndDoesNotIncludeAnotherPartner() {
        long partner = partner();
        long one = assigned(partner, 5_000);
        assigned(partner, 5_000);
        assigned(partner, 5_000);
        long other = partner();
        long otherBooking = assigned(other, 5_000);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(one, partner, FULL, TEST_ALLOWANCE);
        accrual.confirmAndAccrue(otherBooking, other, FULL, TEST_ALLOWANCE);
        var read = new PartnerBalanceSnapshot2027(jdbc);
        assertEquals(0, read.read(partner, RECORDED).customerPaidBookings()); // Exclusive cutoff.
        Instant cutoff = RECORDED.plusSeconds(1);
        var facts = read.read(partner, cutoff);
        assertEquals(new PartnerBalanceSnapshot2027.Facts(cutoff, 3, 1, 5_000, 15_000, 1, 400, 0), facts);
        var preview = PartnerBalanceSnapshot2027.preview(facts, 0, 0, false);
        assertEquals(PartnerAccrualPolicy2027.PayoutStatus.BELOW_MINIMUM, preview.candidate().status());
        assertEquals(1_600, preview.candidate().remainingToMinimumPence());
    }

    @Test
    void sixteenPoundsCarriesForwardAndOneLaterEarnedEntryReachesTwentyOnce() {
        long partner = partner();
        login("admin", "ROLE_ADMIN");
        for (int i = 0; i < 4; i++) {
            accrual.confirmAndAccrue(assigned(partner, 5_000), partner, FULL, TEST_ALLOWANCE);
        }
        var snapshot = new PartnerBalanceSnapshot2027(jdbc);
        Instant cutoff = RECORDED.plusSeconds(1);
        var earlier = snapshot.read(partner, cutoff);
        assertEquals(1_600, earlier.earnedPence());
        assertEquals(0, PartnerBalanceSnapshot2027.preview(earlier, 0, 0, false).candidate().amountPence());

        var later = new PartnerPaidAccrualStore2027(jdbc, transactions, Clock.fixed(cutoff, ZoneOffset.UTC));
        later.confirmAndAccrue(assigned(partner, 5_000), partner, FULL, TEST_ALLOWANCE);
        assertEquals(earlier.earnedPence(), snapshot.read(partner, cutoff).earnedPence());
        var next = snapshot.read(partner, cutoff.plusSeconds(1));
        assertEquals(2_000, next.earnedPence());
        assertEquals(2_000, PartnerBalanceSnapshot2027.preview(next, 0, 0, false).candidate().amountPence());
        assertEquals(0, PartnerBalanceSnapshot2027.preview(next, 0, 0, true).candidate().amountPence());
    }

    @Test
    void projectionUsesStoredAmountsForTheThreeThresholdCases() {
        var snapshot = new PartnerBalanceSnapshot2027(jdbc);
        login("admin", "ROLE_ADMIN");
        long[] fares = {24_987, 25_000, 29_375};
        long[] expectedEarned = {1_999, 2_000, 2_350};
        for (int i = 0; i < fares.length; i++) {
            long partner = partner();
            long booking = assigned(partner, fares[i]);
            var receipt = new PartnerPaidEventStore2027.Receipt(fares[i], "GBP", RECEIVED);
            var evaluated = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(3_000), RoundingMode.HALF_UP);
            accrual.confirmAndAccrue(booking, partner, receipt, evaluated);
            var preview = PartnerBalanceSnapshot2027.preview(snapshot.read(partner, RECORDED.plusSeconds(1)), 0, 0, false);
            assertEquals(expectedEarned[i], preview.availablePence().orElseThrow());
            assertEquals(i == 0 ? 0 : expectedEarned[i], preview.candidate().amountPence());
        }
    }

    @Test
    void reviewIsSeparateFromConfirmedCustomerCashAndNoPaymentCandidateIsInferred() {
        long partner = partner();
        long booking = assigned(partner, 5_000);
        login("admin", "ROLE_ADMIN");
        var missing = new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.HALF_UP);
        accrual.confirmAndAccrue(booking, partner, FULL, missing);
        var snapshot = new PartnerBalanceSnapshot2027(jdbc).read(partner, RECORDED.plusSeconds(1));
        assertEquals(5_000, snapshot.customerPaidPence());
        assertEquals(0, snapshot.earnedPence());
        assertEquals(1, snapshot.reviewBookings());
        var preview = PartnerBalanceSnapshot2027.preview(snapshot, 0, 0, false);
        assertEquals(PartnerAccrualPolicy2027.PayoutStatus.REVIEW_REQUIRED, preview.candidate().status());
        assertTrue(preview.availablePence().isEmpty());
    }

    @Test
    void weeklyReportFormatsUseOneScopedProjectionAndHaveNoPersonalOrInternalData() {
        long partner = partner();
        long unrelated = partner();
        long first = assigned(partner, 5_000);
        assigned(partner, 5_000);
        assigned(partner, 5_000);
        long foreign = assigned(unrelated, 25_000);
        jdbc.update("UPDATE booking SET customer_name = ?, email = ?, phone_number = ? WHERE id = ?",
                "Only Testing Customer", "customer-secret@example.invalid", "+44 7000 123456", first);
        login("internal-staff-secret", "ROLE_ADMIN");
        accrual.confirmAndAccrue(first, partner, FULL, TEST_ALLOWANCE);
        accrual.confirmAndAccrue(foreign, unrelated, new PartnerPaidEventStore2027.Receipt(25_000, "GBP", RECEIVED),
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(3_000), RoundingMode.HALF_UP));

        var reader = new PartnerBalanceSnapshot2027(jdbc);
        var period = reader.readPeriod(partner, BOOKED, RECORDED.plusSeconds(1));
        assertEquals(0, period.opening().referrals());
        assertEquals(3, period.closing().referrals());
        assertEquals(reader.read(partner, RECORDED.plusSeconds(1)), period.closing());
        var output = PartnerWeeklyReport2027.render(period, RECORDED.plusSeconds(1));
        assertTrue(output.preview().contains(new PartnerWeeklyReport2027.Row("New referred fares (GBP)", "£150.00")));
        assertTrue(output.preview().contains(new PartnerWeeklyReport2027.Row("Customer cash confirmed (GBP)", "£50.00")));
        var cash = output.sections().stream().filter(section -> section.heading().equals("Referrals and customer cash")).findFirst().orElseThrow();
        var earnings = output.sections().stream().filter(section -> section.heading().equals("Partner earnings")).findFirst().orElseThrow();
        assertTrue(output.preview().subList(cash.fromInclusive(), cash.toExclusive())
                .contains(new PartnerWeeklyReport2027.Row("Referred cash not yet confirmed at close (GBP)", "£100.00")));
        assertTrue(output.preview().subList(earnings.fromInclusive(), earnings.toExclusive())
                .contains(new PartnerWeeklyReport2027.Row("New commission recorded (GBP)", "£4.00")));
        assertEquals(output.preview(), output.sections().stream()
                .flatMap(section -> output.preview().subList(section.fromInclusive(), section.toExclusive()).stream()).toList());
        assertTrue(output.preview().contains(new PartnerWeeklyReport2027.Row("New commission recorded (GBP)", "£4.00")));
        assertTrue(output.preview().contains(new PartnerWeeklyReport2027.Row("Payout reconciliation", "Not included")));
        for (var row : output.preview()) {
            assertTrue(output.csv().contains("\"" + row.item() + "\",\"" + row.value() + "\"\r\n"));
            assertTrue(output.draft().body().contains(row.item() + ": " + row.value() + "\n"));
        }
        String html = output.draft().html();
        assertTrue(html.contains("Your weekly partner report"));
        for (String value : List.of("Bookings you brought", "Customer cash we confirmed", "Commission you earned",
                "Still to pay", "£50.00", "£100.00", "£4.00", "Not recorded")) assertTrue(html.contains(value));
        assertFalse(html.contains("£0.00")); // Missing payout evidence is not a zero payment or balance.
        var exported = output.toString();
        for (String secret : List.of("Only Testing Customer", "customer-secret", "7000 123456", "internal-staff-secret",
                "£250.00", "£30.00", "cap_allowance", "customer_name")) assertFalse(exported.contains(secret));
    }

    @Test
    void weeklyPeriodSeparatesPriorBookingsFromLaterCashAtExactCutoff() {
        long partner = partner();
        long booking = assigned(partner, 5_000);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(booking, partner, FULL, TEST_ALLOWANCE);
        var helper = new PartnerBalanceSnapshot2027(jdbc);
        var earlier = helper.readPeriod(partner, BOOKED, RECORDED);
        var later = helper.readPeriod(partner, RECORDED, RECORDED.plusNanos(1_000));
        assertEquals(0, earlier.closing().customerPaidBookings());
        assertEquals(0, later.opening().customerPaidBookings());
        assertEquals(1, later.closing().customerPaidBookings());
        var rows = PartnerWeeklyReport2027.render(later, later.closing().before()).preview();
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("New referred bookings", "0")));
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("Customer cash confirmed (GBP)", "£50.00")));
        assertThrows(IllegalArgumentException.class, () -> helper.readPeriod(partner, RECORDED, RECORDED));
        assertThrows(IllegalArgumentException.class, () -> helper.readPeriod(partner, RECORDED, RECORDED.plusNanos(1)));
    }

    @Test
    void reportUsesSettlementPreviewOnlyWithMatchingPartnerAndCutoff() {
        long partner = partner();
        long booking = assigned(partner, 25_000);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(booking, partner, new PartnerPaidEventStore2027.Receipt(25_000, "GBP", RECEIVED),
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(2_500), RoundingMode.HALF_UP));
        var end = RECORDED.plusSeconds(1);
        var period = new PartnerBalanceSnapshot2027(jdbc).readPeriod(partner, RECORDED, end);
        var matched = new PartnerWeeklyReport2027.Settlement(partner, end, 100, 0, false);
        var rows = PartnerWeeklyReport2027.render(period, end, matched).preview();
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("Available balance (GBP)", "£19.00")));
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("Payout status", "Below £20 minimum — carried forward")));
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("New payout group candidate (GBP)", "£0.00")));
        assertTrue(rows.contains(new PartnerWeeklyReport2027.Row("Scheduled payment date", "To be confirmed")));
        assertThrows(IllegalArgumentException.class, () -> PartnerWeeklyReport2027.render(period, end,
                new PartnerWeeklyReport2027.Settlement(partner + 1, end, 100, 0, false)));
        assertThrows(IllegalArgumentException.class, () -> PartnerWeeklyReport2027.render(period, end,
                new PartnerWeeklyReport2027.Settlement(partner, RECORDED, 100, 0, false)));
    }

    @Test
    void reportPreviewRequiresAdminAndDoesNotExposeAMutationRoute() throws Exception {
        long partner = partner();
        mvc.perform(previewRequest(partner)).andExpect(status().isUnauthorized());
        mvc.perform(previewRequest(partner).with(user("qa-partner").roles("PARTNER"))).andExpect(status().isForbidden());
        mvc.perform(previewRequest(partner).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(post(previewPath(partner)).with(user("qa-admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isMethodNotAllowed());
        mvc.perform(get("/admin/partner-program/{partner}", partner).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.programme2027Preview").value(true));
    }

    @Test
    void reportPreviewHttpOutputIsScopedToSelectedPartnerAndNeverWritesToTheLedger() throws Exception {
        long a = partner();
        long b = partner();
        long paid = assigned(a, 5_000, "Q2H7K8W");
        long foreign = assigned(b, 25_000, "Y6Z2M8B");

        long pending = assigned(a, 5_000);
        long review = assigned(a, 5_000, "R6G2J4K");
        jdbc.update("UPDATE booking SET customer_name = ?, email = ?, phone_number = ? WHERE id = ?",
                "Secret Test Person", "private-test@example.invalid", "+44 7000 777777", paid);
        jdbc.update("UPDATE booking SET reference = ? WHERE id = ?", "N9H3C7T", pending);
        login("internal-preview-actor", "ROLE_ADMIN");
        accrual.confirmAndAccrue(paid, a, FULL, TEST_ALLOWANCE);
        accrual.confirmAndAccrue(review, a, FULL,
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.HALF_UP));
        // A later booking edit must not change the service date captured at customer cash confirmation.
        jdbc.update("UPDATE booking SET transfer_date_time = ? WHERE id = ?", SERVICE.plusDays(2), paid);
        accrual.confirmAndAccrue(foreign, b, new PartnerPaidEventStore2027.Receipt(25_000, "GBP", RECEIVED),
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(3_000), RoundingMode.HALF_UP));
        clearIdentity();
        var result = mvc.perform(previewRequest(a).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.preview").isArray())
                .andExpect(jsonPath("$.csv").isString()).andExpect(jsonPath("$.draft.body").isString()).andReturn();
        var aOutput = result.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        var json = new com.fasterxml.jackson.databind.ObjectMapper().readTree(aOutput);
        for (String token : List.of("£4.00", "£50.00", "To be confirmed")) assertTrue(aOutput.contains(token));
        String detail = "1 Jul 2027 · Fare £50.00 · Customer cash confirmed · Commission earned £4.00"
                + " · Booked at 1 Jun 2027 10:00:00 UTC · Cash received at 1 Jul 2027 11:15:00 UTC"
                + " · DalamanWay confirmed at 2 Jul 2027 09:30:00 UTC";
        assertTrue(java.util.stream.StreamSupport.stream(json.get("preview").spliterator(), false).anyMatch(
                row -> "Booking reference ***7K8W".equals(row.get("item").asText()) && detail.equals(row.get("value").asText())));
        for (String output : List.of(json.get("csv").asText(), json.at("/draft/body").asText(), json.at("/draft/html").asText())) {
            assertTrue(output.contains("***7K8W") && output.contains(detail));
            assertTrue(output.contains("***2J4K") && output.contains("Commission under review"));
        }
        var atExclusiveBoundary = mvc.perform(get(previewPath(a)).param("from", BOOKED.toString())
                .param("to", RECORDED.toString()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertFalse(atExclusiveBoundary.contains("Booking reference ***7K8W"));
        assertTrue(atExclusiveBoundary.contains("Pending booking reference ***7K8W"));
        var atInclusiveBoundary = mvc.perform(get(previewPath(a)).param("from", RECORDED.toString())
                .param("to", RECORDED.plusSeconds(1).toString()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(atInclusiveBoundary.contains("***7K8W"));
        for (String token : List.of("£20.00", "£250.00", "£30.00", "Secret Test Person",
                "private-test@example.invalid", "7000 777777", "internal-preview-actor",
                "Q2H7K8W", "R6G2J4K", "***2M8B", "***3C7T", "3 Jul 2027 · Fare")) {
            assertFalse(aOutput.contains(token), () -> "Unexpected value in the partner report: " + token);
        }
        var bOutput = mvc.perform(previewRequest(b).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(bOutput.contains("£20.00"));
        assertTrue(bOutput.contains("***2M8B"));
        assertFalse(bOutput.contains("£4.00"));
        assertFalse(bOutput.contains("***7K8W"));
        assertEquals(1, eventCount(paid));
        assertEquals(1, earnedCount(paid));
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_monthly_payments WHERE partner_id = ?",
                Integer.class, a));
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_weekly_reports WHERE partner_id = ?",
                Integer.class, a));
    }

    @Test
    @Transactional
    void campaignExpiryChangesOnlyNewQuotesAndLeavesThePaid2027ReportAndLegacyPaymentUnchanged() throws Exception {
        jdbc.update("UPDATE pricing_offers SET active = false WHERE partner_id IS NULL AND active");
        var now = Instant.now();
        var campaign = new HashMap<String, Object>(Map.of(
                "name", "QA 2027 fare protection", "active", true,
                "startsAt", now.minusSeconds(3600).toString(), "endsAt", now.plusSeconds(3600).toString(),
                "dateBasis", "BOOKING", "discountType", "PERCENTAGE", "discountValue", 5));
        long campaignId = mapper.readTree(mvc.perform(post("/admin/pricing-offers").with(csrf())
                .with(httpBasic("fixture-admin", "fixture-only")).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(campaign))).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").isNumber()).andReturn().getResponse().getContentAsString()).path("id").asLong();

        assertCampaignQuote(42.50);
        long booked = createCampaignBooking("42.50");
        long partner = partner();
        // Qualification/attribution is explicit fixture setup, not an asserted commercial rule.
        jdbc.update("UPDATE booking SET pricing_partner_id = ? WHERE id = ?", partner, booked);
        accrual.assignQualifiedBooking(booked, partner, 4_250);
        jdbc.update("UPDATE booking SET status = 'COMPLETED' WHERE id = ?", booked);
        var persisted = jdbc.queryForMap("""
                SELECT price, pricing_offer_id, original_price, discount_amount, created_at, transfer_date_time
                FROM booking WHERE id = ?
                """, booked);
        assertEquals(campaignId, persisted.get("pricing_offer_id"));
        assertEquals(new BigDecimal("42.50"), persisted.get("price"));

        long legacy = booking(partner, "COMPLETED", "one-way");
        legacyReservationAccount(legacy, partner);
        jdbc.update("""
                INSERT INTO partner_monthly_payments(partner_id, amount, payment_month, request_key, note, recorded_by)
                VALUES (?, 1.50, ?, ?, 'legacy fixture', 'test-admin')
                """, partner, LocalDate.of(2026, 12, 1), UUID.randomUUID().toString());
        var legacyAccount = jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", legacy);
        var legacyPayment = jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner);

        var opened = jdbc.queryForObject("SELECT created_at FROM booking WHERE id = ?",
                (rs, row) -> rs.getObject(1, OffsetDateTime.class).toInstant(), booked);
        var received = jdbc.queryForObject("SELECT transfer_date_time FROM booking WHERE id = ?",
                (rs, row) -> rs.getObject(1, LocalDateTime.class).atZone(ZoneId.of("Europe/Istanbul"))
                        .toInstant().plusSeconds(60), booked);
        var recorded = received.plusSeconds(60);
        var staging = new PartnerPaidAccrualStore2027(jdbc, transactions, Clock.fixed(recorded, ZoneOffset.UTC));
        var receipt = new PartnerPaidEventStore2027.Receipt(4_250, "GBP", received);
        login("campaign-test-admin", "ROLE_ADMIN");
        var earned = staging.confirmAndAccrue(booked, partner, receipt, TEST_ALLOWANCE);
        assertEquals(340, earned.earnedPence().orElseThrow());
        var policy = jdbc.queryForMap("SELECT * FROM partner_policy_snapshot_2027 WHERE booking_id = ?", booked);
        var earnedRecord = jdbc.queryForMap("SELECT * FROM partner_accrual_2027 WHERE booking_id = ?", booked);
        var before = campaignReport(partner, opened, recorded.plusSeconds(1));
        assertRow(before, "New referred fares (GBP)", "£42.50");
        assertRow(before, "New commission recorded (GBP)", "£3.40");
        assertRow(before, "Payout reconciliation", "Not included");
        assertTrue(before.draft().html().contains("Commission earned £3.40"));

        campaign.put("version", jdbc.queryForObject("SELECT version FROM pricing_offers WHERE id = ?", Long.class, campaignId));
        campaign.put("endsAt", Instant.now().minusSeconds(10).toString());
        mvc.perform(put("/admin/pricing-offers/{id}", campaignId).with(csrf())
                .with(httpBasic("fixture-admin", "fixture-only")).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(campaign))).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true));
        mvc.perform(get("/campaigns")).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        assertCampaignQuote(44.50);
        long newBooking = createCampaignBooking("44.50");
        assertNotEquals(booked, newBooking);
        assertEquals(new BigDecimal("44.50"), jdbc.queryForObject("SELECT price FROM booking WHERE id = ?", BigDecimal.class, newBooking));

        assertEquals(persisted, jdbc.queryForMap("""
                SELECT price, pricing_offer_id, original_price, discount_amount, created_at, transfer_date_time
                FROM booking WHERE id = ?
                """, booked));
        assertEquals(policy, jdbc.queryForMap("SELECT * FROM partner_policy_snapshot_2027 WHERE booking_id = ?", booked));
        login("second-test-admin", "ROLE_ADMIN");
        assertEquals(earned, staging.confirmAndAccrue(booked, partner, receipt, TEST_ALLOWANCE));
        assertEquals(1, eventCount(booked));
        assertEquals(earnedRecord, jdbc.queryForMap("SELECT * FROM partner_accrual_2027 WHERE booking_id = ?", booked));
        assertEquals(legacyAccount, jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", legacy));
        assertEquals(legacyPayment, jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner));
        assertEquals(0, eventCount(legacy));
        assertEquals(before, campaignReport(partner, opened, recorded.plusSeconds(1)));
    }

    private void assertCampaignQuote(double expected) throws Exception {
        mvc.perform(get("/campaigns/quote").param("pickup", "Dalaman Airport").param("destination", "Marmaris(Any Hotel)")
                .param("vehicle", "vip-minivan").param("trip", "one-way").param("passengers", "2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(expected));
    }

    private long createCampaignBooking(String expected) throws Exception {
        var pickup = LocalDateTime.now(ZoneId.of("Europe/Istanbul")).plusDays(4).withNano(0);
        var request = Map.of("customerName", "QA combined fare", "passengerCount", 2,
                "pickUpLocation", "Dalaman Airport", "dropOffLocation", "Marmaris(Any Hotel)", "vehicleId", "vip-minivan",
                "tripType", "one-way", "transferDateTime", pickup.toString(), "phoneNumber", "+447700900123",
                "email", "combined-fare-test@example.invalid", "expectedPrice", new BigDecimal(expected));
        JsonNode body = mapper.readTree(mvc.perform(post("/bookings").with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString()).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(request))).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").isNumber()).andExpect(jsonPath("$.price").value(Double.parseDouble(expected)))
                .andExpect(jsonPath("$.status").value("CONFIRMED")).andReturn().getResponse().getContentAsString());
        return body.path("id").asLong();
    }

    private PartnerWeeklyReport2027.Output campaignReport(long partner, Instant start, Instant end) {
        var snapshots = new PartnerBalanceSnapshot2027(jdbc);
        var period = snapshots.readPeriod(partner, start, end);
        return PartnerWeeklyReport2027.render(period, end, null, null, snapshots.readConfirmedTransfers(period));
    }

    @Test
    @Transactional
    void pendingDetailUsesTheOriginalScheduleAndFareAndTheClosingCashObservation() throws Exception {
        long partner = partner();
        long driver = assigned(partner, 5_000, "QF8DY24");
        long partial = assigned(partner, 5_000, "NP8VQ72");
        long noCash = assigned(partner, 5_000, "MN8EZ62");
        long unknown = assigned(partner, 5_000, "QR8KU34");
        long foreign = assigned(partner(), 5_000, "TF8WX93");
        long confirmed = assigned(partner, 5_000, "HG8ZA52");
        observe(partner, driver, 5_000, "WITH_DRIVER", 5_000, RECEIVED, RECEIVED.plusSeconds(10));
        observe(partner, partial, 5_000, "PARTIAL", 2_500, RECEIVED, RECEIVED);
        observe(partner, noCash, 5_000, "NOT_COLLECTED", 0, RECEIVED, RECEIVED);
        login("report-test-admin", "ROLE_ADMIN");
        assertEquals(400, accrual.confirmAndAccrue(confirmed, partner, FULL, TEST_ALLOWANCE).earnedPence().orElseThrow());

        var end = RECORDED.plusSeconds(1);
        var closed = reportPreview.read(partner, BOOKED, end);
        String label = "Pending booking reference ***DY24";
        String booked = " · Booked at 1 Jun 2027 10:00:00 UTC";
        String observed = " · Cash observed at 1 Jul 2027 11:15:00 UTC";
        String recorded = " · Observation recorded at 1 Jul 2027 11:15:00 UTC";
        String row = "Originally scheduled 1 Jul 2027 · Expected fare £50.00 · Cash with driver £50.00 · No commission earned yet"
                + booked + observed + " · Observation recorded at 1 Jul 2027 11:15:10 UTC";
        assertRow(closed, label, row);
        assertRow(closed, "Pending booking reference ***VQ72",
                "Originally scheduled 1 Jul 2027 · Expected fare £50.00 · Partial cash reported £25.00 · No commission earned yet"
                + booked + observed + recorded);
        assertRow(closed, "Pending booking reference ***EZ62",
                "Originally scheduled 1 Jul 2027 · Expected fare £50.00 · No cash collected · No commission earned yet"
                + booked + observed + recorded);
        assertRow(closed, "Pending booking reference ***KU34",
                "Originally scheduled 1 Jul 2027 · Expected fare £50.00 · No cash observation recorded · No commission earned yet" + booked);
        assertRow(closed, "New commission recorded (GBP)", "£4.00");
        assertEquals(4, closed.preview().stream().filter(r -> r.item().startsWith("Pending booking reference")).count());
        for (String output : List.of(closed.csv(), closed.draft().body(), closed.draft().html())) {
            assertTrue(output.contains(label) && output.contains(row));
            assertFalse(output.contains("QF8DY24") || output.contains("***WX93"));
            assertFalse(output.contains("Pending booking reference ***ZA52"));
        }

        // Both a mutable booking edit and a late cash observation must leave the closed report unchanged.
        jdbc.update("UPDATE booking SET price = 60.00, reference = ?, transfer_date_time = ? WHERE id = ?",
                "JH9QS28", SERVICE.plusDays(2), driver);
        observe(partner, unknown, 5_000, "NOT_COLLECTED", 0, RECEIVED.plusSeconds(1), end);
        assertEquals(closed, reportPreview.read(partner, BOOKED, end));
        var later = reportPreview.read(partner, end, end.plusSeconds(1));
        assertRow(later, "Pending booking reference ***KU34",
                "Originally scheduled 1 Jul 2027 · Expected fare £50.00 · No cash collected · No commission earned yet"
                + booked + " · Cash observed at 1 Jul 2027 11:15:01 UTC · Observation recorded at 2 Jul 2027 09:30:01 UTC");
        assertRow(later, label, row);
        assertEquals(0, eventCount(driver));
        assertEquals(0, eventCount(partial));
        assertEquals(0, eventCount(foreign));
        clearIdentity();
        var result = mvc.perform(previewRequest(partner).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertEquals(mapper.valueToTree(closed), mapper.readTree(result));
    }

    @Test
    @Transactional
    void reportLimitsOnlyDetailRowsAndLatePaidDoesNotChangeTheClosedWeek() {
        long partner = partner();
        long pending = assigned(partner, 5_000, "QAL8A2X");
        login("report-test-admin", "ROLE_ADMIN");
        for (int i = 0; i <= 100; i++) {
            long booking = assigned(partner, 5_000, String.format(Locale.ROOT, "QA%05d", i));
            assertEquals(400, accrual.confirmAndAccrue(booking, partner, FULL, TEST_ALLOWANCE).earnedPence().orElseThrow());
        }
        var end = RECORDED.plusSeconds(1);
        var closed = reportPreview.read(partner, BOOKED, end);
        assertRow(closed, "Bookings with customer cash confirmed", "101");
        assertRow(closed, "Customer cash confirmed (GBP)", "£5050.00");
        assertRow(closed, "New commission recorded (GBP)", "£404.00");
        assertRow(closed, "Details shown", "100 of 101 confirmed bookings. Totals include all.");
        assertEquals(100, closed.preview().stream().filter(row -> row.item().startsWith("Booking reference ")).count());
        for (String output : List.of(closed.csv(), closed.draft().body(), closed.draft().html())) {
            assertTrue(output.contains("***0000"));
            assertTrue(output.contains("***0099"));
            assertFalse(output.contains("***0100"));
            assertTrue(output.contains("Pending booking reference ***8A2X"));
            assertTrue(output.contains("100 of 101 confirmed bookings. Totals include all."));
        }

        // Real receipt came before the close, but DalamanWay verified it exactly at the exclusive cutoff.
        var late = new PartnerPaidAccrualStore2027(jdbc, transactions, Clock.fixed(end, ZoneOffset.UTC));
        assertEquals(400, late.confirmAndAccrue(pending, partner, FULL, TEST_ALLOWANCE).earnedPence().orElseThrow());
        assertEquals(closed, reportPreview.read(partner, BOOKED, end));
        var next = reportPreview.read(partner, end, end.plusSeconds(1));
        assertRow(next, "Bookings with customer cash confirmed", "1");
        assertRow(next, "New commission recorded (GBP)", "£4.00");
        String received = "Cash received at 1 Jul 2027 11:15:00 UTC";
        String confirmed = "DalamanWay confirmed at 2 Jul 2027 09:30:01 UTC";
        assertRow(next, "Booking reference ***8A2X",
                "1 Jul 2027 · Fare £50.00 · Customer cash confirmed · Commission earned £4.00"
                + " · Booked at 1 Jun 2027 10:00:00 UTC · " + received + " · " + confirmed);
        for (String view : List.of(next.csv(), next.draft().body(), next.draft().html())) {
            assertTrue(view.contains("***8A2X") && view.contains(received) && view.contains(confirmed));
        }
        assertFalse(closed.csv().contains(confirmed));
        assertFalse(next.csv().contains("Pending booking reference ***8A2X"));
        assertFalse(next.csv().contains("***0000"));
    }

    @Test
    @Transactional
    void pendingDetailLimitDoesNotHideTheFullClosingCashBalance() {
        long partner = partner();
        for (int i = 0; i <= 100; i++) {
            assigned(partner, 5_000, String.format(Locale.ROOT, "QB%05d", i));
        }
        var report = reportPreview.read(partner, RECORDED, RECORDED.plusSeconds(1));
        assertRow(report, "New referred bookings", "0");
        assertRow(report, "Referred cash not yet confirmed at close (GBP)", "£5050.00");
        assertRow(report, "No cash observation recorded at close", "101");
        assertRow(report, "New commission recorded (GBP)", "£0.00");
        assertRow(report, "Pending details shown", "100 of 101 unconfirmed bookings. Totals include all.");
        assertEquals(100L, report.preview().stream().filter(r -> r.item().startsWith("Pending booking reference")).count());
        for (String output : List.of(report.csv(), report.draft().body(), report.draft().html())) {
            assertTrue(output.contains("***0000") && output.contains("***0099"));
            assertFalse(output.contains("***0100"));
            assertTrue(output.contains("100 of 101 unconfirmed bookings. Totals include all."));
        }
    }

    @Test
    @Transactional
    void closedPaidReportUsesOnlyTheOriginalMaskedReferenceEvenWhenTheBookingChanges() {
        long partner = partner();
        long known = assigned(partner, 5_000, "KQ8HT64");
        long missing = assigned(partner, 5_000);
        long invalid = assigned(partner, 5_000, "bad.ref");
        // A live reference that appears before Paid is still not historical assignment evidence.
        jdbc.update("UPDATE booking SET reference = ? WHERE id = ?", "NW8JQ74", missing);
        login("snapshot-test-admin", "ROLE_ADMIN");
        for (long booking : List.of(known, missing, invalid)) {
            assertEquals(400, accrual.confirmAndAccrue(booking, partner, FULL, TEST_ALLOWANCE).earnedPence().orElseThrow());
        }
        var end = RECORDED.plusSeconds(1);
        var original = reportPreview.read(partner, BOOKED, end);
        assertRow(original, "Booking reference ***HT64", "1 Jul 2027 · Fare £50.00 · Customer cash confirmed · Commission earned £4.00"
                + " · Booked at 1 Jun 2027 10:00:00 UTC · Cash received at 1 Jul 2027 11:15:00 UTC"
                + " · DalamanWay confirmed at 2 Jul 2027 09:30:00 UTC");
        assertEquals(2, original.preview().stream().filter(row -> row.item().equals("Booking reference Not recorded")).count());
        assertRow(original, "Customer cash confirmed (GBP)", "£150.00");
        assertRow(original, "New commission recorded (GBP)", "£12.00");
        for (String revised : List.of("VR8LM29", "bad!ref")) {
            jdbc.update("UPDATE booking SET reference = ? WHERE id = ?", revised, known);
            jdbc.update("UPDATE booking SET reference = ? WHERE id = ?", "PQ8TC29", invalid);
            var revisedReport = reportPreview.read(partner, BOOKED, end);
            // Includes identical preview rows/sections and byte-identical CSV, text and HTML drafts.
            assertEquals(original, revisedReport);
            for (String output : List.of(revisedReport.csv(), revisedReport.draft().body(), revisedReport.draft().html())) {
                for (String token : List.of("KQ8HT64", "VR8LM29", "***LM29", "bad!ref", "***JQ74", "***TC29")) {
                    assertFalse(output.contains(token));
                }
            }
        }
    }

    @Test
    void previousUkWeekReadsTheSameScopedReportAsItsExplicitClosedBounds() throws Exception {
        long partner = partner();
        seedEarned(partner, 5_000, RECORDED); // Outside the previous completed week, no commission included.
        var request = get(previewPath(partner)).param("period", "previous-uk-week");
        mvc.perform(request).andExpect(status().isUnauthorized());
        mvc.perform(get(previewPath(partner)).param("period", "previous-uk-week").with(user("qa-partner").roles("PARTNER")))
                .andExpect(status().isForbidden());
        var selected = mvc.perform(get(previewPath(partner)).param("period", "previous-uk-week").with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        var explicit = mvc.perform(get(previewPath(partner)).param("from", "2027-06-20T23:00:00Z")
                .param("to", "2027-06-27T23:00:00Z").with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertEquals(explicit, selected);
        assertTrue(selected.contains("27 Jun 2027 23:00:00 UTC"));
        assertFalse(selected.contains("Commission earned £4.00"));
        mvc.perform(get(previewPath(partner)).param("period", "previous-uk-week").param("from", "2027-06-21T00:00:00Z")
                .with(user("qa-admin").roles("ADMIN"))).andExpect(status().isBadRequest());
        mvc.perform(get(previewPath(partner)).param("period", "current-week").with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_weekly_reports WHERE partner_id = ?", Integer.class, partner));
    }

    @Test
    void repeatedConcurrentPreparationHasOnePartnerWeekIdentityAndNeverCreatesDeliveryWork() throws Exception {
        long a = partner();
        long b = partner();
        assigned(a, 5_000, "ZA7LH64");
        assigned(b, 7_500, "ZB8NS75");
        var gate = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Partner2027PreviewService.PreparedUkWeek> prepare = () -> {
                if (!gate.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Start signal not received");
                return reportPreview.preparePreviousUkWeek(a);
            };
            var one = pool.submit(prepare);
            var two = pool.submit(prepare);
            gate.countDown();
            var first = one.get(20, TimeUnit.SECONDS);
            var repeat = two.get(20, TimeUnit.SECONDS);
            var other = reportPreview.preparePreviousUkWeek(b);
            assertEquals(new Partner2027PreviewService.UkWeekKey(a, LocalDate.parse("2027-06-21")), first.key());
            assertEquals(first, repeat);
            assertNotEquals(first.key(), other.key());
            assertEquals(first.key().londonMonday(), other.key().londonMonday());
            assertRow(first.forPartner(a), "Referred cash not yet confirmed at close (GBP)", "£50.00");
            assertRow(other.forPartner(b), "Referred cash not yet confirmed at close (GBP)", "£75.00");
            assertTrue(first.forPartner(a).csv().contains("***LH64"));
            assertFalse(first.forPartner(a).csv().contains("***NS75"));
            assertTrue(other.forPartner(b).csv().contains("***NS75"));
            assertThrows(ResponseStatusException.class, () -> first.forPartner(b));
            assertThrows(ResponseStatusException.class, () -> other.forPartner(a));
            assertEquals(2, java.util.stream.Stream.of(first, repeat, other).map(Partner2027PreviewService.PreparedUkWeek::key)
                    .distinct().count());
        }
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_weekly_reports WHERE partner_id IN (?, ?)",
                Integer.class, a, b));
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_payout_group_2027 WHERE partner_id IN (?, ?)",
                Integer.class, a, b));
    }

    @Test
    @Transactional
    void preparedUkWeekDoesNotReuseOrChangeAnOldSentReportForTheSamePartnerAndWeek() {
        long partner = partner();
        assigned(partner, 5_000, "YP8MR29");
        var first = reportPreview.preparePreviousUkWeek(partner);
        var historicalId = UUID.randomUUID();
        // Historical synthetic fixture only: never a pending delivery and always rolled back.
        jdbc.update("""
                INSERT INTO partner_weekly_reports(id, partner_id, week_start, recipient, payload, status, sent_at)
                VALUES (?, ?, ?, ?, ?, 'SENT', ?)
                """, historicalId, partner, first.key().londonMonday(), "former-contact@example.invalid",
                "legacy-only-sentinel", RECORDED.atOffset(ZoneOffset.UTC));
        var legacyBefore = jdbc.queryForMap("SELECT * FROM partner_weekly_reports WHERE id = ?", historicalId);
        assertEquals(first, reportPreview.preparePreviousUkWeek(partner));
        var draft = first.forPartner(partner);
        for (String view : List.of(draft.csv(), draft.draft().body(), draft.draft().html())) {
            assertFalse(view.contains("former-contact@example.invalid") || view.contains("legacy-only-sentinel"));
        }
        assertEquals(legacyBefore, jdbc.queryForMap("SELECT * FROM partner_weekly_reports WHERE id = ?", historicalId));
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM partner_weekly_reports WHERE partner_id = ?",
                Integer.class, partner));
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_weekly_reports WHERE partner_id = ? AND status = 'PENDING'",
                Integer.class, partner));
    }

    @Test
    void reportPreviewRejectsUnknownPartnerMalformedAndFutureCutoffs() throws Exception {
        long partner = partner();
        mvc.perform(previewRequest(Long.MAX_VALUE).with(user("qa-admin").roles("ADMIN"))).andExpect(status().isNotFound());
        mvc.perform(get(previewPath(partner)).param("from", "2027-07-01").param("to", RECORDED.toString())
                .with(user("qa-admin").roles("ADMIN"))).andExpect(status().isBadRequest());
        mvc.perform(get(previewPath(partner)).param("from", BOOKED.toString()).param("to", RECORDED.plusSeconds(172_800).toString())
                .with(user("qa-admin").roles("ADMIN"))).andExpect(status().isBadRequest());
    }

    @Test
    void previewDatabaseGuardRejectsProductionAndNonDisposableConnections() {
        assertTrue(Partner2027PreviewService.disposableDatabase("jdbc:postgresql://localhost:5432/vip_flyway_test", "vip_test"));
        assertFalse(Partner2027PreviewService.disposableDatabase("jdbc:postgresql://db.internal:5432/vip_flyway_test", "vip_test"));
        assertFalse(Partner2027PreviewService.disposableDatabase("jdbc:postgresql://localhost:5432/vip_transfer_dalaman", "ali"));
        assertFalse(Partner2027PreviewService.disposableDatabase("jdbc:postgresql://localhost:5432/vip_restore_test", "vip_test"));
    }

    private static String previewPath(long id) { return "/admin/partner-program/" + id + "/programme-2027/weekly-preview"; }

    private static MockHttpServletRequestBuilder previewRequest(long partner) {
        return get(previewPath(partner)).param("from", BOOKED.toString()).param("to", RECORDED.plusSeconds(1).toString());
    }

    @Test
    void bookingCashConfirmationRequiresAdminAndAnExplicitCsrfToken() throws Exception {
        long id = assigned(partner(), 5_000);
        cashFixtures.decisions.put(id, TEST_ALLOWANCE);
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()))
                .andExpect(status().isUnauthorized());
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-partner").roles("PARTNER")))
                .andExpect(status().isForbidden());
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isForbidden());
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(httpBasic("fixture-admin", "fixture-only"))
                .header("X-Admin-Request", "1")).andExpect(status().isForbidden());
        assertEquals(0, eventCount(id));
        assertEquals(0, earnedCount(id));
    }

    @Test
    void bookingCashConfirmationUpdatesTheSameReportAndDoesNotTouchStatusOrOutbox() throws Exception {
        long partner = partner();
        long id = assigned(partner, 5_000);
        assigned(partner, 5_000);
        assigned(partner, 5_000);
        cashFixtures.decisions.put(id, TEST_ALLOWANCE);
        jdbc.update("INSERT INTO booking_email_outbox(id, booking_id, event_type, payload, status, created_at, next_attempt_at, expires_at) "
                + "VALUES (?, ?, 'CREATED', '{}', 'SENT', now(), now(), now())", UUID.randomUUID(), id);
        var beforeOutbox = jdbc.queryForList("SELECT * FROM booking_email_outbox WHERE booking_id = ?", id);
        try {
            assertEquals(0, eventCount(id));
            mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                    .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.serviceStatus").value("COMPLETED"))
                    .andExpect(jsonPath("$.customerCashStatus").value("DALAMANWAY_VERIFIED"))
                    .andExpect(jsonPath("$.partnerEarningsStatus").value("EARNED"))
                    .andExpect(jsonPath("$.receivedPence").value(5000L)).andExpect(jsonPath("$.earnedPence").value(400L))
                    .andExpect(jsonPath("$.receivedAt").value(RECEIVED.toString()))
                    .andExpect(jsonPath("$.recordedBy").doesNotExist());
            var facts = new PartnerBalanceSnapshot2027(jdbc).read(partner, RECORDED.plusSeconds(1));
            assertEquals(3L, facts.referrals());
            assertEquals(5_000L, facts.customerPaidPence());
            assertEquals(400L, facts.earnedPence());
            var report = mvc.perform(previewRequest(partner).with(user("qa-admin").roles("ADMIN")))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
            for (String value : List.of("£50.00", "£100.00", "£4.00")) assertTrue(report.contains(value));
            assertEquals("COMPLETED", jdbc.queryForObject("SELECT status FROM booking WHERE id = ?", String.class, id));
            assertEquals(new BigDecimal("50.00"), jdbc.queryForObject("SELECT price FROM booking WHERE id = ?", BigDecimal.class, id));
            assertEquals(beforeOutbox, jdbc.queryForList("SELECT * FROM booking_email_outbox WHERE booking_id = ?", id));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_booking_accounts WHERE booking_id = ?", Integer.class, id));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_monthly_payments WHERE partner_id = ?", Integer.class, partner));
        } finally {
            jdbc.update("DELETE FROM booking_email_outbox WHERE booking_id = ?", id);
        }
    }

    @Test
    void bookingCashConfirmationRejectsUnassignedIncompletePartialAndForeignCurrency() throws Exception {
        long partner = partner();
        long noEvidence = assigned(partner, 5_000);
        long legacy = booking(partner, "COMPLETED", "one-way");
        long incomplete = assigned(partner, 5_000);
        long complete = assigned(partner, 5_000);
        jdbc.update("UPDATE booking SET status = 'CONFIRMED' WHERE id = ?", incomplete);
        for (long id : List.of(legacy, incomplete, complete)) cashFixtures.decisions.put(id, TEST_ALLOWANCE);
        for (long id : List.of(noEvidence, legacy)) {
            mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                    .andExpect(status().isNotFound());
        }
        mvc.perform(cashRequest(incomplete, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isConflict());
        mvc.perform(cashRequest(complete, 2_500, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isConflict());
        mvc.perform(cashRequest(complete, 5_000, "EUR", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isConflict());
        for (long id : List.of(noEvidence, legacy, incomplete, complete)) {
            assertEquals(0, eventCount(id));
            assertEquals(0, earnedCount(id));
        }
    }

    @Test
    void simultaneousCashHttpConfirmationsProduceOneImmutableEventAndOneEarnedEntry() throws Exception {
        long id = assigned(partner(), 5_000);
        cashFixtures.decisions.put(id, TEST_ALLOWANCE);
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<String> command = () -> {
                assertTrue(start.await(10, TimeUnit.SECONDS));
                return mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf())
                        .with(user(Thread.currentThread().getName()).roles("ADMIN")))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            };
            var a = pool.submit(command);
            var b = pool.submit(command);
            start.countDown();
            assertEquals(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
        }
        assertEquals(1, eventCount(id));
        assertEquals(1, earnedCount(id));
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED.plusSeconds(1)).with(csrf())
                .with(user("qa-admin").roles("ADMIN"))).andExpect(status().isConflict());
        assertEquals(1, eventCount(id));
        assertEquals(1, earnedCount(id));
    }

    @Test
    void bookingCashConfirmationWithMissingCostKeepsCashButNoEarnings() throws Exception {
        long id = assigned(partner(), 5_000);
        cashFixtures.decisions.put(id, new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.HALF_UP));
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.customerCashStatus").value("DALAMANWAY_VERIFIED"))
                .andExpect(jsonPath("$.partnerEarningsStatus").value("UNDER_REVIEW"))
                .andExpect(jsonPath("$.earnedPence").doesNotExist());
        assertEquals(1, eventCount(id));
        assertEquals(0, earnedCount(id));
    }

    @Test
    void bookingCashReadBackShowsSavedFareThenTheSameRecordedConfirmation() throws Exception {
        long id = assigned(partner(), 5_000);
        var path = "/bookings/" + id + "/programme-2027/cash";
        cashFixtures.decisions.put(id, TEST_ALLOWANCE);
        observe(partnerFor(id), id, 5_000, "WITH_DRIVER", 5_000, RECEIVED.minusSeconds(1), RECEIVED);
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).with(user("qa-partner").roles("PARTNER"))).andExpect(status().isForbidden());
        mvc.perform(get(path).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.expectedPence").value(5000L)).andExpect(jsonPath("$.confirmation").doesNotExist())
                .andExpect(jsonPath("$.observation.state").value("WITH_DRIVER"))
                .andExpect(jsonPath("$.observation.observedPence").value(5000L))
                .andExpect(jsonPath("$.observation.observedAt").value(RECEIVED.minusSeconds(1).toString()))
                .andExpect(jsonPath("$.observation.recordedAt").value(RECEIVED.toString()));
        assertEquals(0, eventCount(id));
        mvc.perform(cashRequest(id, 5_000, "GBP", RECEIVED).with(csrf()).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk());
        mvc.perform(get(path).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.confirmation.receivedAt").value(RECEIVED.toString()))
                .andExpect(jsonPath("$.confirmation.recordedAt").value(RECORDED.toString()))
                .andExpect(jsonPath("$.confirmation.customerCashStatus").value("DALAMANWAY_VERIFIED"))
                .andExpect(jsonPath("$.confirmation.earnedPence").value(400L))
                .andExpect(jsonPath("$.confirmation.recordedBy").doesNotExist())
                .andExpect(jsonPath("$.observation").doesNotExist());
        long unrelated = assigned(partner(), 5_000);
        mvc.perform(get("/bookings/{id}/programme-2027/cash", unrelated).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isNoContent());
        assertEquals(1, eventCount(id));
        assertEquals(1, earnedCount(id));
    }

    private static MockHttpServletRequestBuilder cashRequest(long id, long pence, String currency, Instant receivedAt) {
        return post("/bookings/{id}/programme-2027/cash/confirm", id).contentType("application/json").content("""
                {"receivedPence":%d,"currency":"%s","receivedAt":"%s"}
                """.formatted(pence, currency, receivedAt));
    }

    @Test
    void threeReferralsKeepRecordedDriverAndNoCollectionSeparateFromOneEligiblePaidTransfer() throws Exception {
        long partner = partner();
        long paid = assigned(partner, 5_000);
        long driver = assigned(partner, 5_000);
        long notCollected = assigned(partner, 5_000);
        observe(partner, driver, 5_000, "WITH_DRIVER", 5_000, RECEIVED, RECEIVED);
        observe(partner, notCollected, 5_000, "NOT_COLLECTED", 0, RECEIVED, RECEIVED);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(paid, partner, FULL, TEST_ALLOWANCE);

        var period = new PartnerBalanceSnapshot2027(jdbc).readPeriod(partner, BOOKED, RECORDED.plusSeconds(1));
        var end = period.closing();
        assertEquals(3L, end.referrals());
        assertEquals(1L, end.eligibleOneWayTransfers());
        assertEquals(5_000L, end.customerPaidPence());
        assertEquals(400L, end.earnedPence());
        assertEquals(new PartnerBalanceSnapshot2027.CashObservations(1, 0, 0, 1, 5_000, 0), end.cashObservations());
        assertEquals(0, eventCount(driver));
        assertEquals(0, eventCount(notCollected));
        assertEquals(0, earnedCount(driver));
        assertEquals(0, earnedCount(notCollected));

        clearIdentity();
        var output = mvc.perform(previewRequest(partner).with(user("qa-admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        for (String label : List.of("New eligible paid transfers (one-way TEST scope)",
                "No cash collected — recorded at close", "Cash with driver — recorded at close",
                "No cash observation recorded at close")) assertTrue(output.contains(label));
        var rendered = PartnerWeeklyReport2027.render(period, RECORDED.plusSeconds(1));
        for (String line : List.of("New referred bookings: 3", "New eligible paid transfers (one-way TEST scope): 1",
                "Cash with driver — recorded at close (GBP): £50.00", "New commission recorded (GBP): £4.00")) {
            assertTrue(rendered.draft().body().contains(line));
        }
        assertTrue(rendered.csv().contains("\"Referred cash not yet confirmed at close (GBP)\",\"£100.00\""));
    }

    @Test
    void partialAndMissingObservationStayDistinctFromVerifiedCashUnderReview() {
        long partner = partner();
        long partial = assigned(partner, 5_000);
        assigned(partner, 5_000); // No observation is not the same as a recorded zero receipt.
        long missingCost = assigned(partner, 5_000);
        observe(partner, partial, 5_000, "PARTIAL", 2_500, RECEIVED, RECEIVED);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(missingCost, partner, FULL,
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.empty(), RoundingMode.HALF_UP));
        var facts = new PartnerBalanceSnapshot2027(jdbc).read(partner, RECORDED.plusSeconds(1));
        assertEquals(3L, facts.referrals());
        assertEquals(1L, facts.customerPaidBookings());
        assertEquals(1L, facts.reviewBookings());
        assertEquals(0L, facts.eligibleOneWayTransfers());
        assertEquals(0L, facts.earnedPence());
        assertEquals(new PartnerBalanceSnapshot2027.CashObservations(0, 1, 2_500, 0, 0, 1), facts.cashObservations());
    }

    @Test
    void lateObservationsRespectTheHistoricalCutoffAndCannotOverrideVerification() {
        long partner = partner();
        long booking = assigned(partner, 5_000);
        observe(partner, booking, 5_000, "PARTIAL", 1_500, RECEIVED, RECEIVED.plusSeconds(1));
        // Older observation submitted later is history, not the current cash condition.
        observe(partner, booking, 5_000, "NOT_COLLECTED", 0, RECEIVED.minusSeconds(1), RECEIVED.plusSeconds(2));
        var read = new PartnerBalanceSnapshot2027(jdbc);
        assertEquals(1L, read.read(partner, RECEIVED.plusSeconds(1)).cashObservations().noObservation());
        assertEquals(1_500L, read.read(partner, RECEIVED.plusSeconds(3)).cashObservations().partialPence());
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(booking, partner, FULL, TEST_ALLOWANCE);
        observe(partner, booking, 5_000, "WITH_DRIVER", 5_000, RECORDED.plusSeconds(1), RECORDED.plusSeconds(1));
        assertEquals(1_500L, read.read(partner, RECORDED).cashObservations().partialPence());
        var after = read.read(partner, RECORDED.plusSeconds(2));
        assertEquals(5_000L, after.customerPaidPence());
        assertEquals(1L, after.eligibleOneWayTransfers());
        assertEquals(new PartnerBalanceSnapshot2027.CashObservations(0, 0, 0, 0, 0, 0), after.cashObservations());
        assertEquals(3, jdbc.queryForObject("SELECT count(*) FROM partner_cash_observation_2027 WHERE booking_id = ?",
                Integer.class, booking)); // Superseded evidence was not erased.
    }

    @Test
    void observationRequiresItsOwnVersionedSnapshotAndValidAmountsAndCannotBeEdited() {
        long partner = partner();
        long another = partner();
        long booking = assigned(partner, 5_000);
        assertThrows(DataAccessException.class, () -> observe(another, booking, 5_000, "WITH_DRIVER", 5_000, RECEIVED, RECEIVED));
        assertThrows(DataAccessException.class, () -> observe(partner, booking, 4_000, "WITH_DRIVER", 4_000, RECEIVED, RECEIVED));
        assertThrows(DataAccessException.class, () -> observe(partner, booking, 5_000, "WITH_DRIVER", 4_000, RECEIVED, RECEIVED));
        assertThrows(DataAccessException.class, () -> observe(partner, booking, 5_000, "PARTIAL", 5_000, RECEIVED, RECEIVED));
        assertThrows(DataAccessException.class, () -> observe(partner, booking, 5_000, "NOT_COLLECTED", 1, RECEIVED, RECEIVED));
        assertThrows(DataAccessException.class, () -> observe(partner, booking, 5_000, "NOT_COLLECTED", 0, BOOKED.minusSeconds(1), RECEIVED));
        observe(partner, booking, 5_000, "WITH_DRIVER", 5_000, RECEIVED, RECEIVED);
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE partner_cash_observation_2027 SET cash_status = 'NOT_COLLECTED', observed_pence = 0 WHERE booking_id = ?", booking));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "DELETE FROM partner_cash_observation_2027 WHERE booking_id = ?", booking));
        assertEquals(0, eventCount(booking));
        assertEquals(0, earnedCount(booking));
    }

    @Test
    void reportedDifferencesAndRefundsDoNotRewriteCashOrEarningsAndCountOncePerBooking() {
        long partner = partner();
        long paid = assigned(partner, 5_000, "HF4FG63");
        long driver = assigned(partner, 5_000, "TV7KQ94");
        long otherPartner = partner();
        long foreign = assigned(otherPartner, 5_000, "MC6RL57");
        observe(partner, driver, 5_000, "WITH_DRIVER", 5_000, RECEIVED, RECEIVED);
        login("admin", "ROLE_ADMIN");
        accrual.confirmAndAccrue(paid, partner, FULL, TEST_ALLOWANCE);

        Instant first = RECORDED.plusSeconds(1);
        Instant second = first.plusSeconds(1);
        observe(partner, paid, 5_000, "REFUND_REPORTED", null, first, first);
        var closedBeforeLateRecords = reportPreview.read(partner, first, second);
        observe(partner, paid, 5_000, "REFUND_REPORTED", null, second, second);
        observe(partner, driver, 5_000, "DIFFERENCE_REPORTED", null, first, second);
        observe(otherPartner, foreign, 5_000, "DIFFERENCE_REPORTED", null, first, first);
        assertThrows(DataAccessException.class, () -> observe(partner, paid, 5_000, "REFUND_REPORTED", 1L,
                second.plusSeconds(1), second.plusSeconds(1)));

        var read = new PartnerBalanceSnapshot2027(jdbc);
        var period = read.readPeriod(partner, first, second.plusSeconds(1));
        assertEquals(0, period.opening().cashObservations().refundsReported());
        assertEquals(0, period.opening().cashObservations().differencesReported());
        assertEquals(1, period.closing().cashObservations().refundsReported());
        assertEquals(1, period.closing().cashObservations().differencesReported());
        assertEquals(5_000, period.closing().cashObservations().withDriverPence());
        assertEquals(5_000, period.closing().customerPaidPence());
        assertEquals(400, period.closing().earnedPence());
        assertEquals(1, period.closing().eligibleOneWayTransfers());
        assertEquals(1, eventCount(paid));
        assertEquals(1, earnedCount(paid));
        assertEquals(0, eventCount(driver));
        jdbc.update("UPDATE booking SET reference = ? WHERE id = ?", "WE2SZ68", paid);
        assertEquals(closedBeforeLateRecords, reportPreview.read(partner, first, second));
        assertRow(closedBeforeLateRecords, "Cash exception for booking reference ***FG63",
                "Refund reported · Observed at 2 Jul 2027 09:30:01 UTC · Recorded at 2 Jul 2027 09:30:01 UTC");
        assertEquals(1, closedBeforeLateRecords.preview().stream().filter(r -> r.item().startsWith("Cash exception for booking")).count());

        var report = reportPreview.read(partner, second, second.plusSeconds(1));
        String refund = "Refund reported · Observed at 2 Jul 2027 09:30:02 UTC · Recorded at 2 Jul 2027 09:30:02 UTC";
        String difference = "Cash difference reported · Observed at 2 Jul 2027 09:30:01 UTC · Recorded at 2 Jul 2027 09:30:02 UTC";
        assertRow(report, "Cash exception for booking reference ***FG63", refund);
        assertRow(report, "Cash exception for booking reference ***KQ94", difference);
        assertEquals(2, report.preview().stream().filter(r -> r.item().startsWith("Cash exception for booking")).count());
        for (String output : List.of(report.csv(), report.draft().body(), report.draft().html())) {
            assertTrue(output.contains("***FG63") && output.contains(refund));
            assertTrue(output.contains("***KQ94") && output.contains(difference));
            assertFalse(output.contains("HF4FG63") || output.contains("TV7KQ94") || output.contains("***RL57"));
        }
        assertRow(report, "New commission recorded (GBP)", "£0.00");
        assertRow(report, "Closing recorded commission before payouts (GBP)", "£4.00");
        assertTrue(report.preview().contains(new PartnerWeeklyReport2027.Row("Bookings with a reported refund at close", "1")));
        assertTrue(report.preview().contains(new PartnerWeeklyReport2027.Row("Bookings with a reported cash difference at close", "1")));
        assertTrue(report.draft().body().contains("Reported only — no financial adjustment applied"));
    }

    @Test
    void exceptionDetailsAreBoundedWithoutChangingTheBookingCountOrConfusingCollectionState() {
        long partner = partner();
        long booking = assigned(partner, 5_000); // The report must not manufacture a booking reference.
        Instant from = RECORDED.plusSeconds(1);
        for (int i = 0; i < 101; i++) {
            var recorded = from.plusSeconds(i);
            observe(partner, booking, 5_000, "REFUND_REPORTED", null, RECEIVED, recorded);
        }
        var report = reportPreview.read(partner, from, from.plusSeconds(101));
        assertRow(report, "Bookings with a reported refund at close", "1");
        assertRow(report, "No cash observation recorded at close", "1");
        assertRow(report, "Cash exception details shown", "First 100 notices recorded in this period. Counts at close include all bookings.");
        assertEquals(100, report.preview().stream().filter(r -> r.item().equals("Cash exception for booking reference Not recorded")).count());
        assertRow(report, "Closing recorded commission before payouts (GBP)", "£0.00");
        assertEquals(0, eventCount(booking));
        assertEquals(0, earnedCount(booking));
    }

    private long partnerFor(long id) {
        return jdbc.queryForObject("SELECT partner_id FROM partner_policy_snapshot_2027 WHERE booking_id = ?", Long.class, id);
    }

    private void observe(long partner, long booking, long fare, String state, long observed, Instant at, Instant recorded) {
        observe(partner, booking, fare, state, Long.valueOf(observed), at, recorded);
    }

    private void observe(long partner, long booking, long fare, String state, Long observed, Instant at, Instant recorded) {
        jdbc.update("""
                INSERT INTO partner_cash_observation_2027
                (booking_id, partner_id, expected_pence, booked_at, cash_status, observed_pence, observed_at, recorded_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, booking, partner, fare, BOOKED.atOffset(ZoneOffset.UTC), state, observed,
                at.atOffset(ZoneOffset.UTC), recorded.atOffset(ZoneOffset.UTC));
    }

    @Test
    void payoutThresholdsAreRenderedFromExplicitCutoffsIncludingFirstEligibleBooking() {
        long[] fares = {24_988, 25_000, 29_375};
        String[] available = {"£19.99", "£20.00", "£23.50"};
        String[] candidates = {"£0.00", "£20.00", "£23.50"};
        Instant cutoff = RECORDED.plusSeconds(1);
        for (int i = 0; i < fares.length; i++) {
            long partner = partner();
            seedEarned(partner, fares[i], RECORDED);
            var unscoped = settlementReport(partner, BOOKED, cutoff);
            assertRow(unscoped, "Payout reconciliation", "Not included");
            insertPayoutCutoff(partner, UUID.randomUUID(), cutoff);
            var scoped = settlementReport(partner, BOOKED, cutoff);
            assertRow(scoped, "Unpaid earned balance before reservations (GBP)", available[i]);
            assertRow(scoped, "Available balance (GBP)", available[i]);
            assertRow(scoped, "New commission recorded (GBP)", available[i]);
            assertRow(scoped, "2027 bonus for this period", "Not included in this preview");
            assertRow(scoped, "Next 2027 bonus milestone", "Not calculated in this preview");
            assertRow(scoped, "New payout group candidate (GBP)", candidates[i]);
            assertRow(scoped, "Recorded payouts (GBP)", "£0.00");
            assertRow(scoped, "Scheduled payment date", "To be confirmed");
            assertRow(scoped, "Payout status", i == 0 ? "Below £20 minimum — carried forward" : "Eligible for a monthly payout group");
            assertFalse(scoped.csv().contains("Overdue"));
        }
    }

    @Test
    @Transactional
    void legacyBonusAndPaymentNeverEnterTheSamePartners2027CommissionOrPayoutCandidate() {
        long partner = partner();
        seedEarned(partner, 25_000, RECORDED);
        Instant cutoff = RECORDED.plusSeconds(1);
        insertPayoutCutoff(partner, UUID.randomUUID(), cutoff);
        var before = reportPreview.read(partner, BOOKED, cutoff);
        assertRow(before, "New commission recorded (GBP)", "£20.00");
        assertRow(before, "2027 bonus for this period", "Not included in this preview");
        assertRow(before, "Available balance (GBP)", "£20.00");
        assertRow(before, "New payout group candidate (GBP)", "£20.00");
        assertRow(before, "Payout group for the supplied cycle", "Not recorded");
        assertRow(before, "Recorded payouts (GBP)", "£0.00");

        long booking = booking(partner, "COMPLETED", "one-way");
        legacyReservationAccount(booking, partner);
        long oldCampaign = jdbc.queryForObject("SELECT id FROM partner_campaigns WHERE name = ?",
                Long.class, "December 2026 booking offer");
        jdbc.update("""
                INSERT INTO partner_bonus_awards(partner_id, campaign_id, threshold, amount, earned_at)
                VALUES (?, ?, 25, 5.00, ?)
                """, partner, oldCampaign, RECORDED.atOffset(ZoneOffset.UTC));
        jdbc.update("""
                INSERT INTO partner_monthly_payments(partner_id, amount, payment_month, request_key, note, recorded_by, paid_at)
                VALUES (?, 2.00, ?, ?, 'legacy fixture', 'test-admin', ?)
                """, partner, LocalDate.of(2026, 12, 1), UUID.randomUUID().toString(), RECORDED.atOffset(ZoneOffset.UTC));

        var oldAccount = jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", booking);
        var oldBonus = jdbc.queryForMap("SELECT * FROM partner_bonus_awards WHERE partner_id = ?", partner);
        var oldPayment = jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner);
        assertEquals(new BigDecimal("1.50"), oldAccount.get("commission"));
        assertEquals(new BigDecimal("5.00"), oldBonus.get("amount"));
        assertEquals(new BigDecimal("2.00"), oldPayment.get("amount"));
        // Overlapping partner, cash timeframe and payment evidence still do not bridge programme versions.
        assertEquals(before, reportPreview.read(partner, BOOKED, cutoff));
        assertEquals(oldAccount, jdbc.queryForMap("SELECT * FROM partner_booking_accounts WHERE booking_id = ?", booking));
        assertEquals(oldBonus, jdbc.queryForMap("SELECT * FROM partner_bonus_awards WHERE partner_id = ?", partner));
        assertEquals(oldPayment, jdbc.queryForMap("SELECT * FROM partner_monthly_payments WHERE partner_id = ?", partner));
        assertEquals(0, eventCount(booking));
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_payout_group_2027 WHERE partner_id = ?", Integer.class, partner));
    }

    @Test
    void sixteenPoundsCarriesAndTheNextFourBecomesATwentyPoundCandidateWithoutAPlan() {
        long partner = partner();
        for (int i = 0; i < 4; i++) seedEarned(partner, 5_000, RECORDED);
        Instant earlierClose = RECORDED.plusSeconds(1);
        Instant laterRecorded = RECORDED.plusSeconds(120);
        Instant laterClose = laterRecorded.plusSeconds(1);
        seedEarned(partner, 5_000, laterRecorded);
        insertPayoutCutoff(partner, UUID.randomUUID(), earlierClose);
        insertPayoutCutoff(partner, UUID.randomUUID(), laterClose);
        var earlier = settlementReport(partner, BOOKED, earlierClose);
        assertRow(earlier, "Available balance (GBP)", "£16.00");
        assertRow(earlier, "New payout group candidate (GBP)", "£0.00");
        var later = settlementReport(partner, earlierClose, laterClose);
        assertRow(later, "Opening recorded commission before payouts (GBP)", "£16.00");
        assertRow(later, "New commission recorded (GBP)", "£4.00");
        assertRow(later, "New payout group candidate (GBP)", "£20.00");
        assertRow(later, "Payout group for the supplied cycle", "Not recorded");
        assertRow(later, "Opening available balance (GBP)", "£16.00");
        assertRow(later, "Earnings added in the period (GBP)", "£4.00");
        assertRow(later, "Payouts deducted in the period (GBP)", "£0.00");
        assertRow(later, "Net change in payout reservations (GBP)", "£0.00");
        assertRow(later, "Closing available balance (GBP)", "£20.00");
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_payout_group_2027 WHERE partner_id = ?",
                Integer.class, partner));
    }

    @Test
    void planAndPartialAndFullPayoutUseDifferentFactsWithoutDoubleSubtracting() throws Exception {
        long partner = partner();
        seedEarned(partner, 25_000, RECORDED);
        seedEarned(partner, 5_000, RECORDED);
        var cycle = UUID.randomUUID();
        Instant recordedPlan = RECORDED.plusSeconds(10);
        Instant beforePartial = RECORDED.plusSeconds(30);
        Instant paidAt = RECORDED.plusSeconds(20);
        Instant partialRecorded = RECORDED.plusSeconds(40);
        Instant afterPartial = RECORDED.plusSeconds(41);
        Instant fullRecorded = RECORDED.plusSeconds(50);
        Instant afterFull = fullRecorded.plusSeconds(1);
        insertPayoutGroup(partner, cycle, 2_000, recordedPlan);
        UUID firstEvidence = UUID.randomUUID();
        insertPayoutReceipt(firstEvidence, partner, cycle, recordedPlan, 1_000, paidAt, partialRecorded);
        insertPayoutReceipt(UUID.randomUUID(), partner, cycle, recordedPlan, 1_000, fullRecorded, fullRecorded);
        for (Instant cutoff : List.of(beforePartial, afterPartial, afterFull)) insertPayoutCutoff(partner, cycle, cutoff);

        var planned = settlementReport(partner, BOOKED, beforePartial);
        assertRow(planned, "Payout group for the supplied cycle", "Plan recorded — not paid");
        assertRow(planned, "Recorded payouts (GBP)", "£0.00");
        assertRow(planned, "Reserved for payout (GBP)", "£20.00");
        assertRow(planned, "Most recent actual payout at close", "Not recorded");
        var partial = settlementReport(partner, beforePartial, afterPartial);
        assertRow(partial, "Payout group for the supplied cycle", "Partly paid");
        assertRow(partial, "Recorded payouts (GBP)", "£10.00");
        assertRow(partial, "Payouts recorded in the reporting period (GBP)", "£10.00");
        assertRow(partial, "Reserved for payout (GBP)", "£10.00");
        assertRow(partial, "Unpaid earned balance before reservations (GBP)", "£14.00");
        assertRow(partial, "Available balance (GBP)", "£4.00");
        assertRow(partial, "Most recent actual payout at close", "2 Jul 2027 09:30:20 UTC");
        assertRow(partial, "Opening available balance (GBP)", "£4.00");
        assertRow(partial, "Earnings added in the period (GBP)", "£0.00");
        assertRow(partial, "Payouts deducted in the period (GBP)", "£10.00");
        assertRow(partial, "Net change in payout reservations (GBP)", "-£10.00");
        assertRow(partial, "Closing available balance (GBP)", "£4.00");
        var paid = settlementReport(partner, afterPartial, afterFull);
        assertRow(paid, "Payout group for the supplied cycle", "Paid");
        assertRow(paid, "Recorded payouts (GBP)", "£20.00");
        assertRow(paid, "Payouts recorded in the reporting period (GBP)", "£10.00");
        assertRow(paid, "Reserved for payout (GBP)", "£0.00");
        assertRow(paid, "Available balance (GBP)", "£4.00");
        assertThrows(DataAccessException.class, () -> insertPayoutGroup(partner, cycle, 2_000, recordedPlan));
        assertThrows(DataAccessException.class, () -> insertPayoutReceipt(firstEvidence, partner, cycle, recordedPlan, 1_000, paidAt, partialRecorded));
        assertThrows(DataAccessException.class, () -> jdbc.update(
                "UPDATE partner_payout_receipt_2027 SET paid_pence = 1 WHERE evidence_id = ?", firstEvidence));
        assertSameSettlementInHttpAndExports(partner, afterPartial, afterFull);
    }

    @Test
    void groupedCycleDoesNotProposeAgainAndOverallocatedEvidenceRequiresReview() {
        long partner = partner();
        seedEarned(partner, 50_000, RECORDED);
        var cycle = UUID.randomUUID();
        var groupAt = RECORDED.plusSeconds(10);
        var earlierClose = groupAt.plusSeconds(1);
        var laterClose = groupAt.plusSeconds(10);
        insertPayoutGroup(partner, cycle, 2_000, groupAt);
        insertPayoutCutoff(partner, cycle, earlierClose);
        insertPayoutCutoff(partner, cycle, laterClose);
        var grouped = settlementReport(partner, BOOKED, earlierClose);
        assertRow(grouped, "Available balance (GBP)", "£20.00");
        assertRow(grouped, "Payout status", "A payout group already exists");
        assertRow(grouped, "New payout group candidate (GBP)", "£0.00");

        long foreign = partner();
        insertPayoutGroup(foreign, cycle, 2_000, groupAt);
        insertPayoutReceipt(UUID.randomUUID(), foreign, cycle, groupAt, 2_000, groupAt, groupAt);
        assertRow(settlementReport(partner, BOOKED, earlierClose), "Recorded payouts (GBP)", "£0.00");

        insertPayoutReceipt(UUID.randomUUID(), partner, cycle, groupAt, 2_100, groupAt.plusSeconds(2), groupAt.plusSeconds(2));
        var review = settlementReport(partner, BOOKED, laterClose);
        assertRow(review, "Payout group for the supplied cycle", "Under review");
        assertRow(review, "Available balance (GBP)", "Under review");
        assertRow(review, "New payout group candidate (GBP)", "£0.00");
        assertRow(review, "Balance movement", "Not included — evidence at both cutoffs is required");
        var reviewWithBothCutoffs = settlementReport(partner, earlierClose, laterClose);
        assertRow(reviewWithBothCutoffs, "Balance movement", "Under review");
        assertFalse(reviewWithBothCutoffs.csv().contains("Closing available balance (GBP)"));
    }

    @Test
    void recordedStandalonePayoutDoesNotInventAPlanOrTheTimeItWasMade() {
        long partner = partner();
        seedEarned(partner, 25_000, RECORDED);
        Instant paidAt = RECORDED.plusSeconds(5);
        Instant recordedAt = paidAt.plusSeconds(10);
        Instant before = paidAt.plusSeconds(1);
        Instant after = recordedAt.plusSeconds(1);
        var cycle = UUID.randomUUID();
        insertPayoutCutoff(partner, cycle, before);
        insertPayoutCutoff(partner, cycle, after);
        insertPayoutReceipt(UUID.randomUUID(), partner, null, null, 400, paidAt, recordedAt);

        var earlier = settlementReport(partner, BOOKED, before);
        assertRow(earlier, "Recorded payouts (GBP)", "£0.00");
        assertRow(earlier, "Most recent actual payout at close", "Not recorded");
        var later = settlementReport(partner, before, after);
        assertRow(later, "Payout group for the supplied cycle", "Not recorded");
        assertRow(later, "Recorded payouts (GBP)", "£4.00");
        assertRow(later, "Payouts recorded in the reporting period (GBP)", "£4.00");
        assertRow(later, "Most recent actual payout at close", "2 Jul 2027 09:30:05 UTC");
        assertRow(later, "Reserved for payout (GBP)", "£0.00");
        assertRow(later, "Available balance (GBP)", "£16.00");
        assertRow(later, "Payout status", "Below £20 minimum — carried forward");
        assertRow(later, "New payout group candidate (GBP)", "£0.00");
        assertRow(later, "Opening available balance (GBP)", "£20.00");
        assertRow(later, "Payouts deducted in the period (GBP)", "£4.00");
        assertRow(later, "Net change in payout reservations (GBP)", "£0.00");
        assertRow(later, "Closing available balance (GBP)", "£16.00");
    }

    @Test
    void availableBalanceMovementRequiresEvidenceAtBothExactCutoffsForTheSamePartner() {
        long partner = partner();
        long other = partner();
        seedEarned(partner, 25_000, RECORDED);
        Instant start = RECORDED.plusSeconds(5);
        Instant end = start.plusSeconds(5);
        var cycle = UUID.randomUUID();
        insertPayoutCutoff(partner, cycle, start);
        insertPayoutCutoff(other, cycle, end);
        insertPayoutCutoff(partner, cycle, end.plusNanos(1_000));
        var openingOnly = settlementReport(partner, start, end);
        assertRow(openingOnly, "Payout reconciliation", "Not included");
        assertRow(openingOnly, "Balance movement", "Not included — evidence at both cutoffs is required");
        assertFalse(openingOnly.csv().contains("Opening available balance (GBP)"));

        insertPayoutCutoff(partner, cycle, end);
        var closingOnly = settlementReport(partner, start.minusNanos(1_000), end);
        assertRow(closingOnly, "Available balance (GBP)", "£20.00");
        assertRow(closingOnly, "Balance movement", "Not included — evidence at both cutoffs is required");
        assertFalse(closingOnly.draft().body().contains("Closing available balance (GBP)"));
    }

    @Test
    void aPlanAtTheOpeningBoundaryMovesAvailableBalanceWithoutCreatingAPayout() {
        long partner = partner();
        seedEarned(partner, 25_000, RECORDED);
        var cycle = UUID.randomUUID();
        Instant start = RECORDED.plusSeconds(10);
        Instant end = start.plusNanos(1_000);
        insertPayoutCutoff(partner, cycle, start);
        insertPayoutCutoff(partner, cycle, end);
        insertPayoutGroup(partner, cycle, 2_000, start);
        var report = settlementReport(partner, start, end);
        assertRow(report, "Opening available balance (GBP)", "£20.00");
        assertRow(report, "Payouts deducted in the period (GBP)", "£0.00");
        assertRow(report, "Net change in payout reservations (GBP)", "£20.00");
        assertRow(report, "Closing available balance (GBP)", "£0.00");
    }

    private void assertSameSettlementInHttpAndExports(long partner, Instant from, Instant end) throws Exception {
        var response = mvc.perform(get("/admin/partner-program/{partner}/programme-2027/weekly-preview", partner)
                        .param("from", from.toString()).param("to", end.toString()).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        var output = settlementReport(partner, from, end);
        assertTrue(output.draft().html().contains("Payments to you recorded in this period"));
        assertTrue(output.draft().html().contains("Still to pay at the end"));
        assertTrue(output.draft().html().contains("£10.00")); // This period, not the £20 cumulative payout.
        assertFalse(output.draft().html().contains("£20.00"));
        for (String value : List.of("Payout group for the supplied cycle", "Recorded payouts (GBP)", "£20.00", "£4.00",
                "Opening available balance (GBP)", "Closing available balance (GBP)", "-£10.00")) {
            assertTrue(response.contains(value));
            assertTrue(output.csv().contains(value));
            assertTrue(output.draft().body().contains(value));
        }
    }

    private static void assertRow(PartnerWeeklyReport2027.Output report, String label, String value) {
        assertTrue(report.preview().contains(new PartnerWeeklyReport2027.Row(label, value)), report.preview()::toString);
    }

    private PartnerWeeklyReport2027.Output settlementReport(long partner, Instant from, Instant end) {
        var period = new PartnerBalanceSnapshot2027(jdbc).readPeriod(partner, from, end);
        var evidence = new PartnerPayoutEvidence2027(jdbc);
        return PartnerWeeklyReport2027.render(period, end, evidence.read(partner, from, from).orElse(null),
                evidence.read(partner, from, end).orElse(null));
    }

    private void seedEarned(long partner, long fare, Instant recordedAt) {
        long bookingId = assigned(partner, fare);
        login("isolated-admin", "ROLE_ADMIN");
        var writer = new PartnerPaidAccrualStore2027(jdbc, transactions, Clock.fixed(recordedAt, ZoneOffset.UTC));
        writer.confirmAndAccrue(bookingId, partner, new PartnerPaidEventStore2027.Receipt(fare, "GBP", RECEIVED),
                new PartnerPaidAccrualStore2027.Evaluation(OptionalLong.of(10_000), RoundingMode.HALF_UP));
        clearIdentity();
    }

    private void insertPayoutCutoff(long partner, UUID cycle, Instant cutoff) {
        jdbc.update("INSERT INTO partner_payout_cutoff_2027(partner_id, cutoff, cycle_key) VALUES (?, ?, ?)",
                partner, cutoff.atOffset(ZoneOffset.UTC), cycle);
    }

    private void insertPayoutGroup(long partner, UUID cycle, long pence, Instant recordedAt) {
        jdbc.update("INSERT INTO partner_payout_group_2027(partner_id, cycle_key, planned_pence, recorded_at) VALUES (?, ?, ?, ?)",
                partner, cycle, pence, recordedAt.atOffset(ZoneOffset.UTC));
    }

    private void insertPayoutReceipt(UUID evidence, long partner, UUID cycle, Instant groupAt, long pence,
                                     Instant paidAt, Instant recordedAt) {
        jdbc.update("""
                INSERT INTO partner_payout_receipt_2027(evidence_id, partner_id, cycle_key, group_recorded_at,
                    paid_pence, paid_at, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                """, evidence, partner, cycle, groupAt == null ? null : groupAt.atOffset(ZoneOffset.UTC), pence,
                paidAt.atOffset(ZoneOffset.UTC), recordedAt.atOffset(ZoneOffset.UTC));
    }

    private long assigned(long partner, long farePence) {
        return assigned(partner, farePence, null);
    }

    private long assigned(long partner, long farePence, String reference) {
        return new TransactionTemplate(transactions).execute(tx -> {
            long id = booking(partner, "CONFIRMED", "one-way");
            jdbc.update("UPDATE booking SET price = ?, reference = ? WHERE id = ?",
                    BigDecimal.valueOf(farePence, 2), reference, id);
            accrual.assignQualifiedBooking(id, partner, farePence);
            jdbc.update("UPDATE booking SET status = 'COMPLETED' WHERE id = ?", id);
            return id;
        });
    }

    private void legacyReservationAccount(long id, long partner) {
        jdbc.update("""
                INSERT INTO partner_booking_accounts(booking_id, partner_id, booked_at, fare, discount, commission)
                VALUES (?, ?, ?, 50, 0, 1.50)
                """, id, partner, BOOKED.atOffset(ZoneOffset.UTC));
    }

    private int earnedCount(long booking) {
        return jdbc.queryForObject(
                "SELECT count(earned_pence) FROM partner_accrual_2027 WHERE booking_id = ?", Integer.class, booking);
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
