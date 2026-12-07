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
            assertEquals(5, jdbc.queryForObject("SELECT count(*) FROM partner_test_schema_journal", Integer.class));
            assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM partner_test_schema_journal WHERE version=21", Integer.class));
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
    void wrongDatabaseIsRejectedBeforeMutation() {
        var migration = new PartnerProgramSchema(new JdbcTemplate(source),
            new DataSourceTransactionManager(source));
        assertThrows(IllegalStateException.class, () -> migration.adopt(TEST_SERVICE));
    }
}
