package com.viptransfer.partner;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;

/** Explicit adoption of the inspected Hibernate-managed TEST schema. No Flyway baseline is fabricated. */
@Component @Order(-100)
public class PartnerProgramSchema implements ApplicationRunner {
 private final JdbcTemplate jdbc; private final TransactionTemplate tx;
 public PartnerProgramSchema(JdbcTemplate jdbc,PlatformTransactionManager manager){this.jdbc=jdbc;this.tx=new TransactionTemplate(manager);}
 public void run(ApplicationArguments args) throws Exception {
  adopt(System.getenv("RENDER_SERVICE_ID"));
 }
 void adopt(String serviceId) throws Exception {
  if(!"srv-dbt0pe7f3r2c73bjqfo0".equals(serviceId))return;
  if(!"vip_transfer_dalaman_test_db".equals(jdbc.queryForObject("SELECT current_database()",String.class)))throw new IllegalStateException("TEST database identity mismatch");
  if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.flyway_schema_history') IS NOT NULL",Boolean.class)))return;
  String sql=new ClassPathResource("db/migration/V17__reservation_partner_program.sql").getContentAsString(StandardCharsets.UTF_8);
  String checksum=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(sql.getBytes(StandardCharsets.UTF_8)));
  tx.executeWithoutResult(status->{
   jdbc.queryForList("SELECT pg_advisory_xact_lock(174120261205)");
   jdbc.execute("CREATE TABLE IF NOT EXISTS partner_test_schema_journal(version integer PRIMARY KEY,checksum varchar(64) NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())");
   var prior=jdbc.queryForList("SELECT checksum FROM partner_test_schema_journal WHERE version=17",String.class);
   if(!prior.isEmpty()){if(!checksum.equals(prior.getFirst()))throw new IllegalStateException("TEST migration checksum mismatch");return;}
   if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.partner_booking_accounts') IS NOT NULL",Boolean.class)))throw new IllegalStateException("Untracked partner schema requires inspection");
   jdbc.execute(sql);jdbc.update("INSERT INTO partner_test_schema_journal(version,checksum) VALUES(17,?)",checksum);
   org.slf4j.LoggerFactory.getLogger(PartnerProgramSchema.class).info("Partner TEST schema V17 applied with checksum {}",checksum);
  });
 }
}
