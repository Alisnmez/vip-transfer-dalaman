package com.viptransfer.partner;

import java.net.URI;
import java.util.Set;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class PartnerLegacySchemaTest {
    private static final String LEGACY_DATABASE = "vip_transfer_dalaman_test_db";
    private static final String TEST_SERVICE = "srv-dbt0pe7f3r2c73bjqfo0";

    @Autowired DataSource source;

    @Test
    void adoptsInspectedLegacyShapeOnceWithoutBaselineOrDataLoss() throws Exception {
        // CI runs this suite twice on one PostgreSQL cluster, using two source databases.
        // Recreate the fixture here too, so a missing cleanup fails within one test run.
        verifyLegacyAdoption();
        verifyLegacyAdoption();
    }

    private void verifyLegacyAdoption() throws Exception {
        String url;
        String user;
        try (var connection = source.getConnection()) {
            url = connection.getMetaData().getURL();
            user = connection.getMetaData().getUserName();
        }
        URI target = URI.create(url.substring("jdbc:".length()));
        assertTrue(Set.of("localhost", "127.0.0.1", "[::1]", "::1").contains(target.getHost()),
            "Legacy fixture requires loopback PostgreSQL");
        assertTrue(Set.of("/vip_transfer_dalaman", "/vip_integration_test", "/vip_flyway_test")
            .contains(target.getPath()), "Legacy fixture requires a known disposable source database");

        JdbcTemplate original = new JdbcTemplate(source);
        // Do not drop or reuse a pre-existing database. Cleanup is entered only after our CREATE succeeds.
        original.execute("CREATE DATABASE " + LEGACY_DATABASE);
        try {
            String legacyUrl = url.substring(0, url.lastIndexOf('/') + 1) + LEGACY_DATABASE;
            var dataSource = new DriverManagerDataSource(legacyUrl, user,
                System.getenv("SPRING_DATASOURCE_PASSWORD"));
            var jdbc = new JdbcTemplate(dataSource);
            jdbc.execute("CREATE TABLE booking(id bigint PRIMARY KEY,price numeric(12,2),commission_per_leg numeric(12,2)); INSERT INTO booking VALUES(1,70,7)");
            for(String file:java.util.List.of("V3__create_route_prices.sql","V4__route_price_editing.sql","V13__partner_and_offer_configuration.sql"))
                jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/"+file).getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
            jdbc.execute("ALTER TABLE partners ADD COLUMN report_email varchar(254), ADD COLUMN weekly_reports boolean DEFAULT false; INSERT INTO partners(id,name) VALUES(1,'Existing partner')");
            jdbc.execute("INSERT INTO route_prices(origin,destination,vehicle_type,price,round_trip_price,currency,version) VALUES('Dalaman Airport','Fethiye City Center(Any Hotel)','vip-minivan',42.50,85,'GBP',1)");
            jdbc.execute("INSERT INTO pricing_offers(partner_id,code,name,active,date_basis,discount_type,discount_value,commission_type,commission_value,used_count,usage_limit,version) VALUES(1,'DW_LEGACY_TEST','Existing coupon',true,'BOOKING','FIXED',5,'PERCENTAGE',7,2,2,5)");
            // Simulate nullable columns already added by the existing TEST Hibernate updater.
            jdbc.execute("ALTER TABLE pricing_offers ADD COLUMN price_includes_discount boolean, ADD COLUMN banner_enabled boolean, ADD COLUMN banner_template varchar(16), ADD COLUMN banner_background varchar(7), ADD COLUMN banner_text_color varchar(7), ADD COLUMN banner_message jsonb, ADD COLUMN banner_speed integer");
            jdbc.execute("ALTER TABLE pricing_offers ALTER COLUMN used_count DROP DEFAULT, ALTER COLUMN version DROP DEFAULT");
            var migration = new PartnerProgramSchema(jdbc, new DataSourceTransactionManager(dataSource));
            migration.adopt("production-service");
            assertNull(jdbc.queryForObject("SELECT to_regclass('public.partner_booking_accounts')", String.class));
            migration.adopt(TEST_SERVICE);
            migration.adopt(TEST_SERVICE);
            assertEquals(6, jdbc.queryForObject("SELECT count(*) FROM partner_test_schema_journal", Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM partner_test_schema_journal WHERE version=22", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM route_price_history", Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM pg_trigger WHERE tgrelid='route_price_history'::regclass AND tgname='immutable_route_price_history'", Integer.class));
            assertEquals(531, jdbc.queryForObject("SELECT count(*) FROM route_prices", Integer.class));
            assertEquals(0,new java.math.BigDecimal("44.50").compareTo(jdbc.queryForObject("SELECT price FROM route_prices WHERE destination='Marmaris(Any Hotel)' AND vehicle_type='taxi'",java.math.BigDecimal.class)));
            assertEquals(2,jdbc.queryForObject("SELECT version FROM route_prices WHERE destination='Fethiye City Center(Any Hotel)' AND vehicle_type='vip-minivan'",Integer.class));
            assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM pricing_offers WHERE partner_id IS NULL AND active AND discount_value=5 AND NOT price_includes_discount AND banner_enabled AND banner_template='MINIMAL' AND banner_speed=24",Integer.class));
            assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM pricing_offers WHERE code='DW_LEGACY_TEST' AND used_count=2 AND usage_limit=2 AND version=5",Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM partner_campaigns", Integer.class));
            assertEquals(7, jdbc.queryForObject("SELECT commission_per_leg FROM booking WHERE id=1", Integer.class));
            assertNull(jdbc.queryForObject("SELECT to_regclass('public.flyway_schema_history')", String.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM partner_booking_accounts", Integer.class));
            jdbc.update("UPDATE partner_test_schema_journal SET checksum='invalid'");
            assertThrows(IllegalStateException.class, () -> migration.adopt(TEST_SERVICE));
        } finally {
            original.execute("DROP DATABASE " + LEGACY_DATABASE);
        }
        assertEquals(0, original.queryForObject(
            "SELECT count(*) FROM pg_database WHERE datname=?", Integer.class, LEGACY_DATABASE));
    }

    @Test
    void productionStyleFlywayUpgradeFromV17PreservesFinancialRowsAndRefusesStaleTariffs(
            @org.junit.jupiter.api.io.TempDir java.nio.file.Path dumpDir) throws Exception {
        String url;
        String user;
        try (var connection = source.getConnection()) {
            url = connection.getMetaData().getURL();
            user = connection.getMetaData().getUserName();
        }
        URI target = URI.create(url.substring("jdbc:".length()));
        assertTrue(Set.of("localhost", "127.0.0.1", "[::1]", "::1").contains(target.getHost()));
        assertTrue(Set.of("/vip_transfer_dalaman", "/vip_integration_test", "/vip_flyway_test").contains(target.getPath()));
        String database = "vip_v17_upgrade_" + java.util.UUID.randomUUID().toString().replace("-", "");
        JdbcTemplate original = new JdbcTemplate(source);
        original.execute("CREATE DATABASE " + database);
        try {
            String fixtureUrl = url.substring(0, url.lastIndexOf('/') + 1) + database;
            var fixture = new DriverManagerDataSource(fixtureUrl, user, System.getenv("SPRING_DATASOURCE_PASSWORD"));
            var jdbc = new JdbcTemplate(fixture);
            var initial = org.flywaydb.core.Flyway.configure().dataSource(fixture)
                .target("17").load();
            initial.migrate();
            assertEquals("17", initial.info().current().getVersion().getVersion());
            long partner = jdbc.queryForObject("INSERT INTO partners(name) VALUES('Synthetic upgrade partner') RETURNING id", Long.class);
            long offer = jdbc.queryForObject("INSERT INTO pricing_offers(partner_id,code,name,active,discount_type,discount_value,commission_type,commission_value,used_count) VALUES(?,'QA_V17','Synthetic coupon',true,'FIXED',5,'FIXED',2,3) RETURNING id", Long.class, partner);
            long booking = jdbc.queryForObject("INSERT INTO booking(price,original_price,discount_amount,pricing_offer_id,pricing_partner_id,commission_per_leg,status,trip_type) VALUES(80,85,5,?,?,2,'COMPLETED','round-trip') RETURNING id", Long.class, offer, partner);
            jdbc.update("INSERT INTO partner_booking_accounts(booking_id,partner_id,booked_at,fare,discount,commission,received,earned_at) VALUES(?,?,now(),80,5,2,80,now())", booking, partner);
            jdbc.update("INSERT INTO partner_monthly_payments(partner_id,amount,payment_month,request_key,note,recorded_by) VALUES(?,2,'2026-12-01','QA_V17_PAYMENT','Synthetic payment','QA')", partner);
            jdbc.update("INSERT INTO partner_commission_legs(booking_id,leg,amount) VALUES(?,'outbound',2)", booking);
            jdbc.update("INSERT INTO partner_commission_payments(booking_id,leg,amount,request_key) VALUES(?,'outbound',2,'QA_LEG_PAYMENT')", booking);
            var financialTables = java.util.List.of("booking", "partner_booking_accounts", "partner_monthly_payments", "partner_commission_legs", "partner_commission_payments", "partner_account_events", "partner_bonus_awards");
            var before = new java.util.LinkedHashMap<String, String>();
            for (String table : financialTables) before.put(table, jdbc.queryForObject(
                "SELECT md5(COALESCE(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) FROM " + table + " t", String.class));

            // A saved tariff edit is not silently overwritten. This is a disposable fixture only.
            jdbc.update("INSERT INTO route_prices(origin,destination,vehicle_type,price,round_trip_price,currency,version) VALUES('Dalaman Airport','Marmaris(Any Hotel)','vip-minivan',42.50,85,'GBP',0)");
            var latest = org.flywaydb.core.Flyway.configure().dataSource(fixture).load();
            assertThrows(org.flywaydb.core.api.FlywayException.class, latest::migrate);
            assertEquals("18", latest.info().current().getVersion().getVersion());
            assertEquals(0, new java.math.BigDecimal("42.50").compareTo(jdbc.queryForObject(
                "SELECT price FROM route_prices WHERE destination='Marmaris(Any Hotel)' AND vehicle_type='vip-minivan'", java.math.BigDecimal.class)));
            for (String table : financialTables) assertEquals(before.get(table), jdbc.queryForObject(
                "SELECT md5(COALESCE(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) FROM " + table + " t", String.class), table);

            // Remove only the synthetic conflicting override; retry the verified migration.
            jdbc.update("DELETE FROM route_prices WHERE destination='Marmaris(Any Hotel)' AND vehicle_type='vip-minivan'");
            var deployed = org.flywaydb.core.Flyway.configure().dataSource(fixture).target("22").load();
            deployed.migrate();
            assertEquals("22", deployed.info().current().getVersion().getVersion());
            assertNull(jdbc.queryForObject("SELECT to_regclass('public.driver_receipt')::text", String.class));
            assertNull(jdbc.queryForObject("SELECT to_regclass('public.dispatch_driver_cost')::text", String.class));
            if ("true".equals(System.getenv("GITHUB_ACTIONS"))) {
                rehearseReceiptRecovery(original, database, target, user, dumpDir, before);
            }
            assertEquals(1, latest.migrate().migrationsExecuted);
            latest.validate();
            assertEquals("22.1", latest.info().current().getVersion().getVersion());
            assertNull(jdbc.queryForObject("SELECT to_regclass('public.partner_portal_access')::text", String.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM driver_receipt", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM dispatch_driver_cost", Integer.class));
            assertEquals(0, latest.migrate().migrationsExecuted);
            assertEquals(531, jdbc.queryForObject("SELECT count(*) FROM route_prices", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM route_prices WHERE round_trip_price IS DISTINCT FROM price*2", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM route_price_history", Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM pg_trigger WHERE tgrelid='route_price_history'::regclass AND tgname='immutable_route_price_history'", Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM pricing_offers WHERE code='QA_V17' AND used_count=3 AND commission_value=2", Integer.class));
            for (String table : financialTables) assertEquals(before.get(table), jdbc.queryForObject(
                "SELECT md5(COALESCE(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) FROM " + table + " t", String.class), table);
        } finally {
            original.execute("DROP DATABASE " + database);
        }
    }

    // Only the randomly generated local fixture can be backed up. No live URL is used.
    private static void rehearseReceiptRecovery(JdbcTemplate admin, String database, URI target,
            String user, java.nio.file.Path dir, java.util.Map<String, String> before) throws Exception {
        assertTrue(database.matches("vip_v17_upgrade_[a-f0-9]{32}"));
        assertTrue(Set.of("localhost", "127.0.0.1", "[::1]", "::1").contains(target.getHost()));
        String local = "postgresql://localhost:" + (target.getPort() < 0 ? 5432 : target.getPort()) + "/";
        String copy = "vip_disposable_" + java.util.UUID.randomUUID().toString().replace("-", "");
        // Match pg_dump and pg_restore to this CI service. A newer client can emit
        // settings (e.g. transaction_timeout) that PostgreSQL 16 cannot replay.
        int major = admin.queryForObject("SELECT current_setting('server_version_num')::int / 10000", Integer.class);
        assertTrue(major == 16 || major == 18);
        String owner = java.nio.file.Files.getAttribute(dir, "unix:uid") + ":"
                + java.nio.file.Files.getAttribute(dir, "unix:gid");
        var command = new ProcessBuilder("docker", "run", "--rm", "--pull=never", "--network=host",
                "--user", owner, "--mount", "type=bind,src=" + dir + ",dst=/backup",
                "--env", "PGUSER", "--env", "PGPASSWORD", "--env", "PGCONNECT_TIMEOUT",
                "--env", "DATABASE_URL", "--env", "BACKUP_DIR", "--env", "BACKUP_FILE",
                "--env", "RESTORE_DATABASE_URL", "--env", "CONFIRM_DISPOSABLE_RESTORE",
                "--entrypoint", "bash", "-i", "postgres:" + major, "-s")
                .inheritIO().redirectInput(new java.io.File("scripts/backup-postgres.sh"));
        var env = command.environment();
        env.put("PGUSER", user);
        env.put("PGPASSWORD", System.getenv("SPRING_DATASOURCE_PASSWORD"));
        env.put("PGCONNECT_TIMEOUT", "5");
        env.put("DATABASE_URL", local + database);
        env.put("BACKUP_DIR", "/backup");
        assertEquals(0, command.start().waitFor(), "Synthetic V22 dump failed");
        try (var files = java.nio.file.Files.list(dir)) {
            var archives = files.filter(p -> p.toString().endsWith(".dump")).toList();
            assertEquals(1, archives.size());
            env.put("BACKUP_FILE", "/backup/" + archives.getFirst().getFileName());
        }
        admin.execute("CREATE DATABASE " + copy);
        try {
            env.put("RESTORE_DATABASE_URL", local + copy);
            env.put("CONFIRM_DISPOSABLE_RESTORE", "YES");
            command.redirectInput(new java.io.File("scripts/restore-test-postgres.sh"));
            assertEquals(0, command.start().waitFor(), "Synthetic V22 restore failed");
            var ds = new DriverManagerDataSource("jdbc:" + local + copy, user, env.get("PGPASSWORD"));
            var check = new JdbcTemplate(ds);
            assertEquals(copy, check.queryForObject("SELECT current_database()", String.class));
            var upgrade = org.flywaydb.core.Flyway.configure().dataSource(ds).load();
            assertEquals("22", upgrade.info().current().getVersion().getVersion());
            assertEquals(1, upgrade.migrate().migrationsExecuted);
            upgrade.validate();
            assertEquals("22.1", upgrade.info().current().getVersion().getVersion());
            assertEquals(0, upgrade.migrate().migrationsExecuted);
            assertEquals(0, check.queryForObject("SELECT count(*) FROM dispatch_driver_cost", Integer.class));
            assertEquals(0, check.queryForObject("SELECT count(*) FROM driver_receipt", Integer.class));
            assertEquals(531, check.queryForObject("SELECT count(*) FROM route_prices", Integer.class));
            for (var entry : before.entrySet()) {
                assertEquals(entry.getValue(), check.queryForObject(
                    "SELECT md5(COALESCE(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) FROM "
                    + entry.getKey() + " t", String.class), entry.getKey());
            }
            System.out.println("Synthetic V22 dump restored and upgraded independently. Financial rows preserved.");
        } finally {
            admin.execute("DROP DATABASE " + copy);
        }
    }

    @Test
    void wrongDatabaseIsRejectedBeforeMutation() {
        var migration = new PartnerProgramSchema(new JdbcTemplate(source),
            new DataSourceTransactionManager(source));
        assertThrows(IllegalStateException.class, () -> migration.adopt(TEST_SERVICE));
    }
}
