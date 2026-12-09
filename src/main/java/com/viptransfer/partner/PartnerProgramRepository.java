package com.viptransfer.partner;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PartnerProgramRepository {
 private final JdbcTemplate jdbc;
 public PartnerProgramRepository(JdbcTemplate jdbc){this.jdbc=jdbc;}
 public void lockPartner(long id){if(jdbc.queryForList("SELECT id FROM partners WHERE id=? FOR UPDATE",id).isEmpty())throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);}
 public void lockKey(String key){jdbc.queryForList("SELECT pg_advisory_xact_lock(hashtextextended(?,71205))",key);}
 public Long campaignAt(Instant time){var rows=jdbc.queryForList("SELECT id FROM partner_campaigns WHERE active AND starts_at<=? AND ends_at>? ORDER BY starts_at DESC,id DESC",Long.class,Timestamp.from(time),Timestamp.from(time));return rows.isEmpty()?null:rows.getFirst();}
 public void register(long booking,long partner,Long campaign,Instant time,BigDecimal fare,BigDecimal discount,BigDecimal commission){jdbc.update("INSERT INTO partner_booking_accounts(booking_id,partner_id,campaign_id,booked_at,fare,discount,commission) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",booking,partner,campaign,Timestamp.from(time),fare,discount,commission);}
 public Map<String,Object> account(long booking){var rows=jdbc.queryForList("SELECT * FROM partner_booking_accounts WHERE booking_id=?",booking);return rows.isEmpty()?null:rows.getFirst();}
 public void evidence(long booking,BigDecimal received,BigDecimal refunded,String review,BigDecimal cost){jdbc.update("UPDATE partner_booking_accounts SET received=?,refunded=?,refund_review=?,supplier_cost=?,revision=revision+1 WHERE booking_id=?",received,refunded,review,cost,booking);}
 public void accrue(long booking,boolean eligible){jdbc.update("UPDATE partner_booking_accounts SET earned_at=CASE WHEN ? THEN COALESCE(earned_at,now()) ELSE earned_at END,reversed_at=CASE WHEN ? THEN NULL WHEN earned_at IS NOT NULL THEN COALESCE(reversed_at,now()) ELSE reversed_at END WHERE booking_id=?",eligible,eligible,booking);}
 public void bonuses(long partner){
  var counts=jdbc.queryForList("SELECT campaign_id,count(*) AS total FROM partner_booking_accounts WHERE partner_id=? AND campaign_id IS NOT NULL AND earned_at IS NOT NULL AND reversed_at IS NULL GROUP BY campaign_id",partner);
  jdbc.update("UPDATE partner_bonus_awards SET reversed_at=COALESCE(reversed_at,now()) WHERE partner_id=?",partner);
  int[] thresholds={25,50,100,250,500,1000};String[] amounts={"5","15","40","125","300","750"};
  for(var c:counts)for(int i=0;i<thresholds.length;i++)if(((Number)c.get("total")).longValue()>=thresholds[i])jdbc.update("INSERT INTO partner_bonus_awards(partner_id,campaign_id,threshold,amount) VALUES(?,?,?,?) ON CONFLICT(partner_id,campaign_id,threshold) DO UPDATE SET reversed_at=NULL",partner,c.get("campaign_id"),thresholds[i],new BigDecimal(amounts[i]));
 }
 public Map<String,Object> totals(Long partner){
  String where=partner==null?"":" WHERE partner_id=?";
  String sql="""
   SELECT a.*,x.bonus,p.paid,a.earned+x.bonus-p.paid AS balance,
    CASE WHEN a.unknown_costs=0 THEN a.net_revenue-a.known_costs-a.earned-x.bonus ELSE NULL END AS contribution
   FROM (SELECT count(*) AS bookings,count(*) FILTER(WHERE earned_at IS NOT NULL AND reversed_at IS NULL) AS eligible_bookings,
    COALESCE(sum(commission) FILTER(WHERE earned_at IS NOT NULL AND reversed_at IS NULL),0) AS earned,
    COALESCE(sum(commission) FILTER(WHERE (earned_at IS NULL OR reversed_at IS NOT NULL) AND status<>'CANCELLED' AND refunded<fare AND refund_review<>'REJECTED'),0) AS pending,
    COALESCE(sum(received-refunded),0) AS net_revenue,
    count(*) FILTER(WHERE supplier_cost IS NULL) AS unknown_costs,COALESCE(sum(supplier_cost),0) AS known_costs
    FROM (SELECT a.*,b.status FROM partner_booking_accounts a JOIN booking b ON b.id=a.booking_id) ledger
   """+where+") a CROSS JOIN (SELECT COALESCE(sum(amount) FILTER(WHERE reversed_at IS NULL),0) AS bonus FROM partner_bonus_awards"+where+") x CROSS JOIN (SELECT COALESCE(sum(amount),0) AS paid FROM partner_monthly_payments"+where+") p";
  Map<String,Object> totals=partner==null?jdbc.queryForMap(sql):jdbc.queryForMap(sql,partner,partner,partner);
  if(partner==null){
   totals.putAll(jdbc.queryForMap("""
    SELECT COALESCE(sum(GREATEST(balance,0)),0) AS outstanding,COALESCE(sum(GREATEST(-balance,0)),0) AS credit FROM (
     SELECT p.id,COALESCE(a.earned,0)+COALESCE(b.bonus,0)-COALESCE(m.paid,0) AS balance FROM partners p
     LEFT JOIN (SELECT partner_id,sum(commission) AS earned FROM partner_booking_accounts WHERE earned_at IS NOT NULL AND reversed_at IS NULL GROUP BY partner_id) a ON a.partner_id=p.id
     LEFT JOIN (SELECT partner_id,sum(amount) AS bonus FROM partner_bonus_awards WHERE reversed_at IS NULL GROUP BY partner_id) b ON b.partner_id=p.id
     LEFT JOIN (SELECT partner_id,sum(amount) AS paid FROM partner_monthly_payments GROUP BY partner_id) m ON m.partner_id=p.id
    ) balances
    """));
  }else{BigDecimal balance=(BigDecimal)totals.get("balance");totals.put("outstanding",balance.max(BigDecimal.ZERO));totals.put("credit",balance.negate().max(BigDecimal.ZERO));}
  return totals;
 }
 /** One read for the partner list. Count bookings, not transfer legs; keep cash apart from commission. */
 public List<Map<String,Object>> overview(){
  return jdbc.queryForList("""
   WITH booking_counts AS (
    SELECT b.pricing_partner_id AS partner_id, count(*) AS bookings,
     count(*) FILTER(WHERE b.status IS DISTINCT FROM 'CANCELLED' AND a.booking_id IS NULL) AS cash_not_tracked,
     COALESCE(sum(GREATEST(a.fare-a.received,0)) FILTER(WHERE b.status IS DISTINCT FROM 'CANCELLED'),0) AS cash_waiting,
     COALESCE(sum(a.commission) FILTER(WHERE b.status='COMPLETED' AND a.received<a.fare
      AND a.refunded=0 AND a.refund_review='NONE'),0) AS commission_waiting_for_cash
    FROM booking b LEFT JOIN partner_booking_accounts a ON a.booking_id=b.id AND a.partner_id=b.pricing_partner_id
    WHERE b.pricing_partner_id IS NOT NULL GROUP BY b.pricing_partner_id
   ), earned AS (
    SELECT partner_id, sum(commission) AS amount FROM partner_booking_accounts
    WHERE earned_at IS NOT NULL AND reversed_at IS NULL GROUP BY partner_id
   ), bonuses AS (
    SELECT partner_id, sum(amount) AS amount FROM partner_bonus_awards WHERE reversed_at IS NULL GROUP BY partner_id
   ), payouts AS (
    SELECT partner_id, sum(amount) AS amount FROM partner_monthly_payments GROUP BY partner_id
   )
   SELECT p.id AS partner_id, COALESCE(c.bookings,0) AS bookings,
    (p.weekly_reports AND NOT p.archived AND NULLIF(BTRIM(p.report_email),'') IS NOT NULL) AS reports_enabled,
    COALESCE(e.amount,0)+COALESCE(b.amount,0) AS earned, COALESCE(m.amount,0) AS paid,
    GREATEST(COALESCE(e.amount,0)+COALESCE(b.amount,0)-COALESCE(m.amount,0),0) AS outstanding,
    CASE WHEN COALESCE(c.cash_not_tracked,0)=0 THEN COALESCE(c.cash_waiting,0) END AS cash_waiting,
    CASE WHEN COALESCE(c.cash_not_tracked,0)=0 THEN COALESCE(c.commission_waiting_for_cash,0) END AS commission_waiting_for_cash
   FROM partners p LEFT JOIN booking_counts c ON c.partner_id=p.id
   LEFT JOIN earned e ON e.partner_id=p.id LEFT JOIN bonuses b ON b.partner_id=p.id
   LEFT JOIN payouts m ON m.partner_id=p.id ORDER BY p.id
   """);
 }
 public List<Map<String,Object>> accounts(long partner){return jdbc.queryForList("SELECT a.*,b.reference,b.status,b.trip_type,b.transfer_date_time,b.return_date_time FROM partner_booking_accounts a JOIN booking b ON b.id=a.booking_id WHERE a.partner_id=? ORDER BY a.booked_at DESC,a.booking_id DESC",partner);}
 public List<Map<String,Object>> legacy(long partner){return jdbc.queryForList("SELECT b.id,b.reference,b.price,b.commission_per_leg,b.trip_type,b.status FROM booking b WHERE b.pricing_partner_id=? AND NOT EXISTS(SELECT 1 FROM partner_booking_accounts a WHERE a.booking_id=b.id)",partner);}
 public List<Map<String,Object>> awards(long partner){return jdbc.queryForList("SELECT a.*,c.name FROM partner_bonus_awards a JOIN partner_campaigns c ON c.id=a.campaign_id WHERE a.partner_id=? ORDER BY a.campaign_id,a.threshold",partner);}
 public List<Map<String,Object>> payments(long partner){return jdbc.queryForList("SELECT * FROM partner_monthly_payments WHERE partner_id=? ORDER BY paid_at DESC,id DESC",partner);}
 public List<Map<String,Object>> events(long partner){return jdbc.queryForList("SELECT * FROM partner_account_events WHERE partner_id=? ORDER BY id DESC",partner);}
 public List<Map<String,Object>> payment(String key){return jdbc.queryForList("SELECT * FROM partner_monthly_payments WHERE request_key=?",key);}
 public void pay(long partner,BigDecimal amount,LocalDate month,String key,String note,String actor){jdbc.update("INSERT INTO partner_monthly_payments(partner_id,amount,payment_month,request_key,note,recorded_by) VALUES(?,?,?,?,?,?)",partner,amount,month,key,note,actor);}
 public void event(long partner,Long booking,String type,String actor,String details){jdbc.update("INSERT INTO partner_account_events(partner_id,booking_id,event_type,actor,details) VALUES(?,?,?,?,?)",partner,booking,type,actor,details);}
 public List<Map<String,Object>> campaigns(){return jdbc.queryForList("SELECT * FROM partner_campaigns ORDER BY starts_at DESC");}
 public void campaign(Long id,String name,Instant start,Instant end,boolean active,Long revision){
  jdbc.queryForList("SELECT pg_advisory_xact_lock(174120261206)");
  if(active&&!jdbc.queryForList("SELECT id FROM partner_campaigns WHERE active AND id<>? AND starts_at<? AND ends_at>?",id==null?-1:id,Timestamp.from(end),Timestamp.from(start)).isEmpty())throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Campaign booking periods cannot overlap.");
  if(id==null)jdbc.update("INSERT INTO partner_campaigns(name,starts_at,ends_at,active) VALUES(?,?,?,?)",name,Timestamp.from(start),Timestamp.from(end),active);
  else if(jdbc.update("UPDATE partner_campaigns SET name=?,starts_at=?,ends_at=?,active=?,revision=revision+1 WHERE id=? AND revision=?",name,Timestamp.from(start),Timestamp.from(end),active,id,revision)!=1)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Campaign changed. Refresh.");
 }
 public List<Map<String,Object>> reportPartners(){return jdbc.queryForList("SELECT id,report_email FROM partners WHERE weekly_reports AND report_email IS NOT NULL AND NOT archived");}
 public void report(UUID id,long partner,LocalDate week,String recipient,String payload){jdbc.update("INSERT INTO partner_weekly_reports(id,partner_id,week_start,recipient,payload) VALUES(?,?,?,?,?) ON CONFLICT(partner_id,week_start) DO NOTHING",id,partner,week,recipient,payload);}
 public List<Map<String,Object>> reports(long partner){return jdbc.queryForList("SELECT id,week_start,status,created_at,sent_at FROM partner_weekly_reports WHERE partner_id=? ORDER BY week_start DESC",partner);}
 public void reportSettings(long partner,String email,boolean enabled){jdbc.update("UPDATE partners SET report_email=?,weekly_reports=?,version=COALESCE(version,0)+1 WHERE id=?",email,enabled,partner);}
 public void application(String name,String email,String business,String message,String key){
 var previous=jdbc.queryForList("SELECT name,email,business,message FROM partner_applications WHERE request_key=?",key);
 if(!previous.isEmpty()) {var row=previous.getFirst();if(name.equals(row.get("name"))&&email.equals(row.get("email"))&&business.equals(row.get("business"))&&message.equals(row.get("message")))return;throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Application key belongs to a different request.");}
 jdbc.update("INSERT INTO partner_applications(name,email,business,message,request_key) VALUES(?,?,?,?,?) ON CONFLICT(request_key) DO NOTHING",name,email,business,message,key);}
 public List<Map<String,Object>> applications(){return jdbc.queryForList("SELECT id,name,email,business,message,status,created_at FROM partner_applications ORDER BY id DESC");}
 public void applicationStatus(long id,String status){if(jdbc.update("UPDATE partner_applications SET status=? WHERE id=?",status,id)!=1)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);}

 public boolean ready(){return Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.partner_weekly_reports') IS NOT NULL",Boolean.class));}
 public long weekBookings(long partner,LocalDate week){return jdbc.queryForObject("SELECT count(*) FROM partner_booking_accounts WHERE partner_id=? AND booked_at>=? AND booked_at<?",Long.class,partner,Timestamp.from(week.atStartOfDay(ZoneId.of("Europe/London")).toInstant()),Timestamp.from(week.plusWeeks(1).atStartOfDay(ZoneId.of("Europe/London")).toInstant()));}
 public List<Map<String,Object>> claimReports(){var rows=jdbc.queryForList("SELECT * FROM partner_weekly_reports WHERE status='PENDING' AND lower(recipient) NOT LIKE '%.invalid' ORDER BY created_at LIMIT 10 FOR UPDATE SKIP LOCKED");for(var r:rows)jdbc.update("UPDATE partner_weekly_reports SET status='SENDING' WHERE id=?",r.get("id"));return rows;}
 public void reportResult(UUID id,String status){jdbc.update("UPDATE partner_weekly_reports SET status=?,sent_at=CASE WHEN ?='SENT' THEN now() ELSE NULL END WHERE id=?",status,status,id);}
}
