package com.viptransfer.partner;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import javax.sql.DataSource;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class PartnerLegacySchemaTest {
 @Autowired DataSource source;
 @Test void adoptsInspectedLegacyShapeOnceWithoutBaselineOrDataLoss() throws Exception {
  String url,user,password=System.getenv("SPRING_DATASOURCE_PASSWORD");
  try(var c=source.getConnection()){url=c.getMetaData().getURL();user=c.getMetaData().getUserName();}
  JdbcTemplate original=new JdbcTemplate(source);
  original.execute("CREATE DATABASE vip_transfer_dalaman_test_db");
  String legacyUrl=url.substring(0,url.lastIndexOf('/')+1)+"vip_transfer_dalaman_test_db";
  var ds=new DriverManagerDataSource(legacyUrl,user,password);var jdbc=new JdbcTemplate(ds);
  jdbc.execute("CREATE TABLE booking(id bigint PRIMARY KEY,price numeric(12,2),commission_per_leg numeric(12,2)); CREATE TABLE partners(id bigint PRIMARY KEY,name text,report_email varchar(254),weekly_reports boolean DEFAULT false); INSERT INTO booking VALUES(1,70,7); INSERT INTO partners(id,name) VALUES(1,'Existing partner')");
  var migration=new PartnerProgramSchema(jdbc,new DataSourceTransactionManager(ds));
  migration.adopt("production-service");assertNull(jdbc.queryForObject("SELECT to_regclass('public.partner_booking_accounts')",String.class));
  migration.adopt("srv-dbt0pe7f3r2c73bjqfo0");migration.adopt("srv-dbt0pe7f3r2c73bjqfo0");
  assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM partner_test_schema_journal",Integer.class));
  assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM partner_campaigns",Integer.class));
  assertEquals(7,jdbc.queryForObject("SELECT commission_per_leg FROM booking WHERE id=1",Integer.class));
  assertNull(jdbc.queryForObject("SELECT to_regclass('public.flyway_schema_history')",String.class));
  assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM partner_booking_accounts",Integer.class));
  jdbc.update("UPDATE partner_test_schema_journal SET checksum='invalid'");
  assertThrows(IllegalStateException.class,()->migration.adopt("srv-dbt0pe7f3r2c73bjqfo0"));
 }
 @Test void wrongDatabaseIsRejectedBeforeMutation(){var migration=new PartnerProgramSchema(new JdbcTemplate(source),new DataSourceTransactionManager(source));assertThrows(IllegalStateException.class,()->migration.adopt("srv-dbt0pe7f3r2c73bjqfo0"));}
}
