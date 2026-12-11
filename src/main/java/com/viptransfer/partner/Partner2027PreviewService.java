package com.viptransfer.partner;

import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;

import javax.sql.DataSource;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/** Isolated preview only. Never installs the staged schema or writes accounting records. */
@Service
@ConditionalOnProperty(name = "app.partner.preview-2027.enabled", havingValue = "true")
final class Partner2027PreviewService {
    private final DataSource dataSource;
    private final JdbcTemplate jdbc;
    private final PartnerBalanceSnapshot2027 snapshots;
    private final PartnerPayoutEvidence2027 payoutEvidence;
    private final TransactionTemplate readSnapshot;
    private final Clock clock;

    Partner2027PreviewService(DataSource dataSource, JdbcTemplate jdbc, PlatformTransactionManager transactions,
            @Qualifier("partner2027PreviewClock") ObjectProvider<Clock> suppliedClock) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
        this.snapshots = new PartnerBalanceSnapshot2027(jdbc);
        this.payoutEvidence = new PartnerPayoutEvidence2027(jdbc);
        this.readSnapshot = new TransactionTemplate(transactions);
        this.readSnapshot.setReadOnly(true);
        this.readSnapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
        this.clock = suppliedClock.getIfAvailable(Clock::systemUTC);
    }

    static boolean disposableDatabase(String url, String user) {
        return "vip_test".equals(user) && url != null && url.matches(
                "jdbc:postgresql://localhost:5432/(vip_integration_test|vip_flyway_test|vip_transfer_dalaman)");
    }

    boolean available() {
        return stagedTablesAvailable(dataSource, true, true);
    }

    static boolean stagedTablesAvailable(DataSource dataSource) {
        return stagedTablesAvailable(dataSource, false);
    }

    static boolean stagedTablesAvailable(DataSource dataSource, boolean requiresCashObservations) {
        return stagedTablesAvailable(dataSource, requiresCashObservations, false);
    }

    private static boolean stagedTablesAvailable(DataSource dataSource, boolean requiresCashObservations,
                                                  boolean requiresPayoutEvidence) {
        try (var connection = dataSource.getConnection()) {
            var metadata = connection.getMetaData();
            if (!disposableDatabase(metadata.getURL(), metadata.getUserName())) return false;
            try (var statement = connection.prepareStatement("""
                    SELECT to_regclass('partner_policy_snapshot_2027') IS NOT NULL
                       AND to_regclass('partner_paid_event_2027') IS NOT NULL
                       AND to_regclass('partner_accrual_2027') IS NOT NULL
                       AND (NOT ? OR to_regclass('partner_cash_observation_2027') IS NOT NULL)
                       AND (NOT ? OR (to_regclass('partner_payout_cutoff_2027') IS NOT NULL
                           AND to_regclass('partner_payout_group_2027') IS NOT NULL
                           AND to_regclass('partner_payout_receipt_2027') IS NOT NULL))
                    """)) {
                statement.setBoolean(1, requiresCashObservations);
                statement.setBoolean(2, requiresPayoutEvidence);
                try (var rows = statement.executeQuery()) {
                    return rows.next() && rows.getBoolean(1);
                }
            }
        } catch (SQLException ex) {
            return false;
        }
    }

    /** Candidate identity only. No delivery recipient, persistent deduplication, or queue. */
    record UkWeekKey(long partnerId, LocalDate londonMonday) {}

    record PreparedUkWeek(UkWeekKey key, PartnerWeeklyReport2027.Output report) {
        PartnerWeeklyReport2027.Output forPartner(long selectedPartnerId) {
            if (key.partnerId() != selectedPartnerId) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            return report;
        }
    }

    PreparedUkWeek preparePreviousUkWeek(long partnerId) {
        Instant now = clock.instant();
        var week = PartnerReportCalendar2027.previousCompletedWeek(now);
        var report = read(partnerId, week.start(), week.end(), now);
        return new PreparedUkWeek(new UkWeekKey(partnerId, week.londonMonday()), report);
    }

    PartnerWeeklyReport2027.Output read(long partnerId, Instant start, Instant end) {
        return read(partnerId, start, end, clock.instant());
    }

    private PartnerWeeklyReport2027.Output read(long partnerId, Instant start, Instant end, Instant now) {
        if (!available() || partnerId <= 0 || !Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM partners WHERE id = ?)", Boolean.class, partnerId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        try {
            if (!start.isBefore(end) || end.isAfter(now)) throw new IllegalArgumentException("Invalid period");
            return readSnapshot.execute(ignored -> {
                var period = snapshots.readPeriod(partnerId, start, end);
                var closing = payoutEvidence.read(partnerId, start, end).orElse(null);
                var opening = closing == null ? null : payoutEvidence.read(partnerId, start, start).orElse(null);
                return PartnerWeeklyReport2027.render(period, now, opening, closing,
                        snapshots.readConfirmedTransfers(period), snapshots.readPendingTransfers(period),
                        snapshots.readCashExceptions(period));
            });
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid elapsed reporting period", ex);
        }
    }
}
