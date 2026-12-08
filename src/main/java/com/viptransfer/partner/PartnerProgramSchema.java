package com.viptransfer.partner;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.ArrayList;
import java.util.List;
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
  var scripts=new LinkedHashMap<Integer,String>();var checksums=new LinkedHashMap<Integer,String>();
  var digest=MessageDigest.getInstance("SHA-256");
  for(String file:List.of("V17__reservation_partner_program.sql","V18__campaign_banner_and_tariff_metadata.sql","V19__owner_approved_normal_tariffs.sql","V20__persist_approved_normal_route_prices.sql","V21__route_price_history.sql","V22__campaign_patterns.sql")){
   int version=Integer.parseInt(file.substring(1,file.indexOf("__")));
   String sql=new ClassPathResource("db/migration/"+file).getContentAsString(StandardCharsets.UTF_8);
   scripts.put(version,sql);checksums.put(version,HexFormat.of().formatHex(digest.digest(sql.getBytes(StandardCharsets.UTF_8))));
  }
  var applied=new ArrayList<Integer>();
  String integrity=tx.execute(status->{
   jdbc.queryForList("SELECT pg_advisory_xact_lock(174120261205)");
   jdbc.execute("CREATE TABLE IF NOT EXISTS partner_test_schema_journal(version integer PRIMARY KEY,checksum varchar(64) NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())");
   jdbc.execute("LOCK TABLE booking IN SHARE MODE");
   String bookingHashSql="SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(b)::text,E'\\n' ORDER BY id)),'empty') FROM booking b";
   String before=jdbc.queryForObject(bookingHashSql,String.class);
   for(var entry:scripts.entrySet()){
    int version=entry.getKey();String checksum=checksums.get(version);
    var prior=jdbc.queryForList("SELECT checksum FROM partner_test_schema_journal WHERE version=?",String.class,version);
    if(!prior.isEmpty()){if(!checksum.equals(prior.getFirst()))throw new IllegalStateException("TEST migration V"+version+" checksum mismatch");continue;}
    if(version==17 && Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.partner_booking_accounts') IS NOT NULL",Boolean.class)))throw new IllegalStateException("Untracked partner schema requires inspection");
    jdbc.execute(entry.getValue());jdbc.update("INSERT INTO partner_test_schema_journal(version,checksum) VALUES(?,?)",version,checksum);applied.add(version);
   }
   String after=jdbc.queryForObject(bookingHashSql,String.class);
   if(!before.equals(after))throw new IllegalStateException("TEST migration changed saved booking rows");
   return after;
  });
  var log=org.slf4j.LoggerFactory.getLogger(PartnerProgramSchema.class);
  for(int version:applied)log.info("Partner TEST schema V{} applied with checksum {}",version,checksums.get(version));
  if(!applied.isEmpty())log.info("Partner TEST migration saved-booking integrity PASS count:hash {}",integrity);
 }
}
