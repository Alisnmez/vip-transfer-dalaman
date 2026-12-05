package com.viptransfer.partner;

import com.viptransfer.booking.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;

@SpringBootTest(properties={"app.admin.username=testadmin","app.admin.password=testpassword"})
@AutoConfigureMockMvc @Transactional
class PartnerProgramIntegrationTest {
 @Autowired PartnerProgramService service;
 @Autowired PartnerProgramRepository repo;
 @Autowired BookingRepository bookings;
 @Autowired JdbcTemplate jdbc;
 @Autowired MockMvc mvc;
 @Autowired PartnerWeeklyReports reports;
 @Autowired PlatformTransactionManager manager;
 static BigDecimal money(String s){return new BigDecimal(s);}
 long partner(){return jdbc.queryForObject("INSERT INTO partners(name) VALUES(?) RETURNING id",Long.class,"QA partner "+UUID.randomUUID());}
 Booking booking(long partner,String fare,String status){
  Booking b=new Booking();b.setPrice(money(fare));b.setStatus(status);b.setTripType("round-trip");b.setTransferDateTime(LocalDateTime.of(2027,6,1,12,0));b.setReturnDateTime(LocalDateTime.of(2027,6,8,12,0));
  org.springframework.test.util.ReflectionTestUtils.setField(b,"createdAt",Instant.parse("2026-12-05T00:00:00Z"));
  b.snapshotOffer(money(fare).add(money("10")),money("10"),null,partner,null);bookings.saveAndFlush(b);service.register(b);return b;
 }
 void evidence(long p,Booking b,String received,String refund,String review){long version=((Number)repo.account(b.getId()).get("revision")).longValue();service.evidence(p,b.getId(),new PartnerProgramService.Evidence(money(received),money(refund),review,null,version));}
 BigDecimal total(long p,String key){return (BigDecimal)repo.totals(p).get(key);}
 void amount(String expected,BigDecimal actual){assertEquals(0,money(expected).compareTo(actual));}
 @Test void finalDiscountedFareBoundaryIsExact(){amount("1.50",PartnerProgramService.commission(money("70.00")));amount("2",PartnerProgramService.commission(money("70.01")));assertThrows(IllegalArgumentException.class,()->PartnerProgramService.commission(money("1.001")));}
 @Test void returnReservationEarnsOnceOnlyAfterCompletionAndFullReceipt(){long p=partner();Booking b=booking(p,"80","CONFIRMED");evidence(p,b,"40","0","NONE");amount("0",total(p,"earned"));b.setStatus("COMPLETED");service.statusChanged(b);amount("0",total(p,"earned"));evidence(p,b,"80","0","NONE");amount("2",total(p,"earned"));service.statusChanged(b);amount("2",total(p,"earned"));}
 @Test void elapsedDateAloneNeverEarns(){long p=partner();Booking b=booking(p,"70","CONFIRMED");b.setTransferDateTime(LocalDateTime.of(2020,1,1,0,0));b.setReturnDateTime(LocalDateTime.of(2020,1,2,0,0));evidence(p,b,"70","0","NONE");amount("0",total(p,"earned"));}
 @Test void campaignUsesBookingDateAndExpiryDoesNotReprice(){long p=partner();Booking b=booking(p,"70","COMPLETED");var a=repo.account(b.getId());assertNotNull(a.get("campaign_id"));jdbc.update("UPDATE partner_campaigns SET active=false WHERE id=?",a.get("campaign_id"));evidence(p,b,"70","0","NONE");amount("1.5",total(p,"earned"));amount("70",(BigDecimal)repo.account(b.getId()).get("fare"));assertEquals(a.get("campaign_id"),repo.account(b.getId()).get("campaign_id"));}
 @Test void fullRefundReversesEarnedAndRetainsPaymentAsCredit(){long p=partner();Booking b=booking(p,"70","COMPLETED");evidence(p,b,"70","0","NONE");service.pay(p,new PartnerProgramService.Payment(money("1.5"),"2026-12",UUID.randomUUID().toString(),"QA payment"));evidence(p,b,"70","70","NONE");amount("0",total(p,"earned"));amount("1.5",total(p,"paid"));amount("-1.5",total(p,"balance"));}
 @Test void partialRefundRequiresSeparateReviewAndChangedRefundReopensReview(){long p=partner();Booking b=booking(p,"80","COMPLETED");evidence(p,b,"80","10","APPROVED");assertEquals("PENDING",repo.account(b.getId()).get("refund_review"));amount("0",total(p,"earned"));evidence(p,b,"80","10","APPROVED");amount("2",total(p,"earned"));evidence(p,b,"80","20","APPROVED");amount("0",total(p,"earned"));}
 @Test void cancellationReversesAccrual(){long p=partner();Booking b=booking(p,"70","COMPLETED");evidence(p,b,"70","0","NONE");b.setStatus("CANCELLED");bookings.flush();service.statusChanged(b);amount("0",total(p,"earned"));}
 @Test void partialPaymentReplayIsIdempotentAndChangedPayloadConflicts(){long p=partner();Booking b=booking(p,"80","COMPLETED");evidence(p,b,"80","0","NONE");String key=UUID.randomUUID().toString();var payment=new PartnerProgramService.Payment(money("1"),"2026-12",key,"QA reference");service.pay(p,payment);service.pay(p,payment);amount("1",total(p,"paid"));assertThrows(ResponseStatusException.class,()->service.pay(p,new PartnerProgramService.Payment(money("2"),"2026-12",key,"QA reference")));}
 @Test void overpaymentAndStaleEvidenceAreRejected(){long p=partner();Booking b=booking(p,"70","COMPLETED");evidence(p,b,"70","0","NONE");assertThrows(ResponseStatusException.class,()->service.evidence(p,b.getId(),new PartnerProgramService.Evidence(money("70"),money("0"),"NONE",null,0L)));assertThrows(ResponseStatusException.class,()->service.pay(p,new PartnerProgramService.Payment(money("2"),"2026-12",UUID.randomUUID().toString(),"QA reference")));}
 @Test void allBonusMilestonesAreCumulativeAndUnique(){long p=partner();Long campaign=repo.campaignAt(Instant.parse("2026-12-05T00:00:00Z"));for(int i=0;i<1000;i++){Booking b=booking(p,"70","COMPLETED");jdbc.update("UPDATE partner_booking_accounts SET received=70,earned_at=now() WHERE booking_id=?",b.getId());}repo.bonuses(p);repo.bonuses(p);amount("1235",total(p,"bonus"));assertEquals(6,repo.awards(p).size());jdbc.update("UPDATE partner_booking_accounts SET reversed_at=now() WHERE partner_id=? AND booking_id IN(SELECT booking_id FROM partner_booking_accounts WHERE partner_id=? LIMIT 1)",p,p);repo.bonuses(p);amount("485",total(p,"bonus"));assertNotNull(campaign);}
 @Test void historicalBookingsAreNeverBackfilledOrRepriced(){long p=partner();Booking b=new Booking();b.setPrice(money("50"));b.snapshotOffer(money("60"),money("10"),null,p,money("7"));bookings.saveAndFlush(b);service.statusChanged(b);assertNull(repo.account(b.getId()));assertEquals(1,repo.legacy(p).size());amount("7",b.getCommissionPerLeg());}
 @Test void unknownCostsNeverProduceInventedProfit(){long p=partner();booking(p,"70","COMPLETED");assertNull(repo.totals(p).get("contribution"));}
 @Test void weeklyReportsAreUniqueAndDoNotContainCustomerDetails(){long p=partner();service.reportSettings(p,"qa@example.invalid",true);Booking b=booking(p,"70","CONFIRMED");b.setEmail("private-customer@example.invalid");bookings.flush();reports.generate(LocalDate.of(2026,12,14));reports.generate(LocalDate.of(2026,12,14));assertEquals(1,repo.reports(p).size());String payload=jdbc.queryForObject("SELECT payload FROM partner_weekly_reports WHERE partner_id=?",String.class,p);assertFalse(payload.contains("private-customer"));assertEquals("PENDING",repo.reports(p).getFirst().get("status"));assertTrue(repo.claimReports().isEmpty());}
 @Test void applicationReplayCannotSilentlyChangePayload(){String key=UUID.randomUUID().toString();service.apply("QA","qa@example.invalid","Test","Hello",key,"");service.apply("QA","qa@example.invalid","Test","Hello",key,"");assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM partner_applications WHERE request_key=?",Integer.class,key));assertThrows(ResponseStatusException.class,()->service.apply("Different","qa@example.invalid","Test","Hello",key,""));}
 @Test void financialEndpointsRequireAdminAndCsrf() throws Exception {mvc.perform(get("/admin/partner-program/summary")).andExpect(status().isUnauthorized());mvc.perform(post("/admin/partner-program/campaigns").with(httpBasic("testadmin","testpassword")).contentType("application/json").content("{}" )).andExpect(status().isForbidden());mvc.perform(get("/admin/partner-program/summary").with(httpBasic("testadmin","testpassword"))).andExpect(status().isOk());}
 @Test void snapshotCannotBeChangedBySql(){long p=partner();Booking b=booking(p,"70","CONFIRMED");assertThrows(org.springframework.dao.DataAccessException.class,()->jdbc.update("UPDATE partner_booking_accounts SET fare=1 WHERE booking_id=?",b.getId()));}
 @Test @Transactional(propagation=Propagation.NOT_SUPPORTED) void concurrentPaymentsCannotOverdraw() throws Exception {
  TransactionTemplate tx=new TransactionTemplate(manager);long p=tx.execute(s->{long id=partner();Booking b=booking(id,"80","COMPLETED");evidence(id,b,"80","0","NONE");return id;});ExecutorService pool=Executors.newFixedThreadPool(2);CountDownLatch start=new CountDownLatch(1);
  try {Callable<Boolean> task=()->{start.await();try{service.pay(p,new PartnerProgramService.Payment(money("2"),"2026-12",UUID.randomUUID().toString(),"QA concurrency"));return true;}catch(ResponseStatusException e){assertEquals(409,e.getStatusCode().value());return false;}};var a=pool.submit(task);var b=pool.submit(task);start.countDown();assertNotEquals(a.get(15,TimeUnit.SECONDS),b.get(15,TimeUnit.SECONDS));amount("2",total(p,"paid"));}finally{pool.shutdownNow();}
 }
 @Autowired com.viptransfer.pricing.PricingOfferRepository offers;
 @Autowired com.viptransfer.pricing.OfferQuoteService quotes;
 @Autowired com.fasterxml.jackson.databind.ObjectMapper json;
 @Test void fixedAndPercentageCouponsUseDiscountedTotal() {
  long p=partner();var offer=new com.viptransfer.pricing.PricingOffer();offer.name="QA coupon";offer.code="QA"+p;offer.partnerId=p;offer.active=true;offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.discountValue=money("5");offer.commissionType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.commissionValue=money("9");offers.saveAndFlush(offer);
  var first=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,Instant.now(),Instant.now(),offer.code);
  amount("75",first.total());amount("2",first.commissionPerLeg());
  offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.PERCENTAGE;offer.discountValue=money("20");offers.saveAndFlush(offer);
  var second=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,Instant.now(),Instant.now(),offer.code);
  amount("68",second.total());amount("1.5",second.commissionPerLeg());
 }
 @Test void actualBookingApiPersistsSnapshotAndOfferChangesDoNotAlterIt() throws Exception {
  long p=partner();var offer=new com.viptransfer.pricing.PricingOffer();offer.name="QA booking coupon";offer.code="QA"+p;offer.partnerId=p;offer.active=true;offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.discountValue=money("5");offer.commissionType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.commissionValue=money("9");offers.saveAndFlush(offer);
  Map<String,Object> body=new HashMap<>();body.put("customerName","QA partner booking");body.put("passengerCount",2);body.put("pickUpLocation","Dalaman Airport");body.put("dropOffLocation","Marmaris(Any Hotel)");body.put("transferDateTime",LocalDateTime.now().plusDays(60).toString());body.put("phoneNumber","+905551234567");body.put("email","qa@example.invalid");body.put("vehicleId","vip-minivan");body.put("tripType","one-way");body.put("couponCode",offer.code);body.put("expectedPrice",money("37.50"));
  String result=mvc.perform(post("/bookings").contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  long id=json.readTree(result).get("id").asLong();assertNotNull(repo.account(id));amount("37.50",(BigDecimal)repo.account(id).get("fare"));amount("1.50",(BigDecimal)repo.account(id).get("commission"));
  offer.active=false;offer.discountValue=money("10");offers.saveAndFlush(offer);amount("37.50",bookings.findById(id).orElseThrow().getPrice());amount("5",(BigDecimal)repo.account(id).get("discount"));
 }
 @Test void paymentHistoryCannotBeDeleted(){long p=partner();Booking b=booking(p,"70","COMPLETED");evidence(p,b,"70","0","NONE");service.pay(p,new PartnerProgramService.Payment(money("1"),"2026-12",UUID.randomUUID().toString(),"QA immutable"));assertThrows(org.springframework.dao.DataAccessException.class,()->jdbc.update("DELETE FROM partner_monthly_payments WHERE partner_id=?",p));}
 @Test void globalDebtsAndCreditsAreReportedSeparately(){long p=partner(),q=partner();Booking b=booking(p,"70","COMPLETED"),c=booking(q,"70","COMPLETED");evidence(p,b,"70","0","NONE");evidence(q,c,"70","0","NONE");service.pay(p,new PartnerProgramService.Payment(money("1.5"),"2026-12",UUID.randomUUID().toString(),"QA credit"));evidence(p,b,"70","70","NONE");assertTrue(((BigDecimal)repo.totals(null).get("outstanding")).compareTo(money("1.5"))>=0);assertTrue(((BigDecimal)repo.totals(null).get("credit")).compareTo(money("1.5"))>=0);}

}
