package com.viptransfer.partner;
import com.viptransfer.booking.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service @Transactional
public class PartnerProgramService {
 private final PartnerProgramRepository repo;private final BookingRepository bookings;
 public PartnerProgramService(PartnerProgramRepository repo,BookingRepository bookings){this.repo=repo;this.bookings=bookings;}
 public static BigDecimal commission(BigDecimal fare){money(fare);return fare.compareTo(new BigDecimal("70.00"))<=0?new BigDecimal("1.50"):new BigDecimal("2.00");}
 public void register(Booking b){
  if(b.getPricingPartnerId()==null)return;
  repo.lockPartner(b.getPricingPartnerId());
  Instant at=b.getCreatedAt()==null?Instant.now():b.getCreatedAt();
  repo.register(b.getId(),b.getPricingPartnerId(),repo.campaignAt(at),at,b.getPrice(),b.getDiscountAmount()==null?BigDecimal.ZERO:b.getDiscountAmount(),commission(b.getPrice()));
 }
 public record Evidence(BigDecimal received,BigDecimal refunded,String refundReview,BigDecimal supplierCost,Long revision){}
 public record Payment(BigDecimal amount,String month,String requestKey,String note){}
 public record Campaign(Long id,String name,Instant startsAt,Instant endsAt,boolean active,Long revision){}
 @Transactional(readOnly=true) public Map<String,Object> dashboard(Long partner){
  if(partner==null){
   var summary=repo.totals(null);
   summary.put("partner_overview",repo.overview());
   summary.put("report_schedule",PartnerReportCalendar2027.forTime(Instant.now()));
   return summary;
  }
  return Map.of("totals",repo.totals(partner),"bookings",repo.accounts(partner),"bonuses",repo.awards(partner),"payments",repo.payments(partner),"events",repo.events(partner),"reports",repo.reports(partner),"legacy",repo.legacy(partner));
 }
 public void evidence(long partner,long booking,Evidence e){
  // Consistent booking -> partner lock order across booking changes and financial evidence.
  Booking b=bookings.findByIdForUpdate(booking).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
  if(!Objects.equals(b.getPricingPartnerId(),partner))throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  repo.lockPartner(partner);var a=repo.account(booking);
  if(a==null)throw conflict("Historical commission terms need a separate reviewed migration; no repricing is allowed.");
  if(e.revision()==null||((Number)a.get("revision")).longValue()!=e.revision())throw conflict("Booking accounting changed. Refresh.");
  money(e.received());money(e.refunded());if(e.supplierCost()!=null)money(e.supplierCost());
  if(e.refunded().compareTo(e.received())>0||e.received().compareTo((BigDecimal)a.get("fare"))>0)throw new IllegalArgumentException("Receipt/refund exceeds the booking fare.");
  if(!Set.of("NONE","PENDING","APPROVED","REJECTED").contains(e.refundReview()==null?"":e.refundReview()))throw new IllegalArgumentException("Invalid refund review.");
  String review=e.refunded().signum()==0?"NONE":e.refundReview();
  if(e.refunded().signum()>0 && "NONE".equals(review))review="PENDING";
  // A new/changed partial refund must first enter review; it cannot inherit an old approval.
  if(e.refunded().compareTo((BigDecimal)a.get("refunded"))!=0 && e.refunded().signum()>0)review="PENDING";
  repo.evidence(booking,e.received(),e.refunded(),review,e.supplierCost());
  reconcile(b);
  repo.event(partner,booking,"EVIDENCE",actor(),"received="+e.received()+"; refunded="+e.refunded()+"; review="+review+"; supplierCost="+e.supplierCost());
 }
 public void statusChanged(Booking b){
  if(b.getPricingPartnerId()==null||repo.account(b.getId())==null)return;
  repo.lockPartner(b.getPricingPartnerId());reconcile(b);
  repo.event(b.getPricingPartnerId(),b.getId(),"BOOKING_STATUS",actor(),b.getStatus());
 }
 private void reconcile(Booking b){
  var a=repo.account(b.getId());if(a==null)return;
  BigDecimal fare=(BigDecimal)a.get("fare"),received=(BigDecimal)a.get("received"),refund=(BigDecimal)a.get("refunded");
  boolean eligible="COMPLETED".equals(b.getStatus())&&received.compareTo(fare)>=0&&refund.compareTo(fare)<0
    &&(refund.signum()==0||"APPROVED".equals(a.get("refund_review")));
  repo.accrue(b.getId(),eligible);repo.bonuses(b.getPricingPartnerId());
 }
 public void pay(long partner,Payment p){
  money(p.amount());if(p.amount().signum()==0)throw new IllegalArgumentException("Payment must be positive.");key(p.requestKey());
  if(p.month()==null||!p.month().matches("\\d{4}-\\d{2}"))throw new IllegalArgumentException("Use YYYY-MM for payment month.");
  LocalDate month;try{month=YearMonth.parse(p.month()).atDay(1);}catch(RuntimeException e){throw new IllegalArgumentException("Invalid month.");}
  if(p.note()==null||p.note().isBlank()||p.note().length()>255)throw new IllegalArgumentException("Payment reference is required.");
  repo.lockKey(p.requestKey());repo.lockPartner(partner);var old=repo.payment(p.requestKey());
  if(!old.isEmpty()) {var o=old.getFirst();if(((Number)o.get("partner_id")).longValue()==partner&&p.amount().compareTo((BigDecimal)o.get("amount"))==0&&month.equals(((java.sql.Date)o.get("payment_month")).toLocalDate())&&p.note().equals(o.get("note")))return;throw conflict("Payment key belongs to a different request.");}
  if(p.amount().compareTo((BigDecimal)repo.totals(partner).get("balance"))>0)throw conflict("Payment exceeds available commission and bonuses.");
  repo.pay(partner,p.amount(),month,p.requestKey(),p.note(),actor());repo.event(partner,null,"PAYMENT",actor(),p.month()+" GBP "+p.amount()+" reference="+p.note());
 }
 @Transactional(readOnly=true) public List<Map<String,Object>> campaigns(){return repo.campaigns();}
 public void campaign(Campaign c){if(c.name()==null||c.name().isBlank()||c.name().length()>255||c.startsAt()==null||c.endsAt()==null||!c.startsAt().isBefore(c.endsAt()))throw new IllegalArgumentException("Valid campaign name and booking dates are required.");repo.campaign(c.id(),c.name().trim(),c.startsAt(),c.endsAt(),c.active(),c.revision());}
 public void reportSettings(long id,String email,boolean enabled){if(email!=null&&!email.isBlank()&&!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))throw new IllegalArgumentException("Invalid report email.");if(email!=null&&email.length()>254)throw new IllegalArgumentException("Email too long.");if(enabled&&(email==null||email.isBlank()))throw new IllegalArgumentException("Report email is required.");repo.lockPartner(id);repo.reportSettings(id,email,enabled);}
 public void apply(String name,String email,String business,String message,String requestKey,String website){
  if(website!=null&&!website.isBlank())return;
  key(requestKey);if(name==null||name.isBlank()||name.length()>255||email==null||email.length()>254||!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")||business==null||business.isBlank()||business.length()>255||message==null||message.length()>2000)throw new IllegalArgumentException("Please check application details.");
  repo.lockKey(requestKey);repo.application(name.trim(),email.trim(),business.trim(),message.trim(),requestKey);
 }
 @Transactional(readOnly=true)public List<Map<String,Object>> applications(){return repo.applications();}
 public void applicationStatus(long id,String status){if(!Set.of("NEW","CONTACTED","APPROVED","DECLINED").contains(status))throw new IllegalArgumentException("Invalid application status.");repo.applicationStatus(id,status);}
 private static void money(BigDecimal value){if(value==null||value.signum()<0||value.scale()>2||value.compareTo(new BigDecimal("10000000000"))>=0)throw new IllegalArgumentException("Invalid GBP amount (maximum two decimal places).");}
 private static void key(String value){if(value==null||!value.matches("[A-Za-z0-9_-]{1,64}"))throw new IllegalArgumentException("Invalid request key.");}
 private static String actor(){var a=SecurityContextHolder.getContext().getAuthentication();return a==null?"system":a.getName();}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
}
