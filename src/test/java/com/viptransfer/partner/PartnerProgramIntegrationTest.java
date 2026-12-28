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
 @Test void stagedPreviewIsUnmappedAndAbsentFromLegacyDashboardByDefault() throws Exception {
  long partner=partner();
  mvc.perform(get("/admin/partner-program/{partner}",partner).with(user("qa-admin").roles("ADMIN")))
    .andExpect(status().isOk()).andExpect(jsonPath("$.programme2027Preview").doesNotExist());
  mvc.perform(get("/admin/partner-program/{partner}/programme-2027/weekly-preview",partner)
    .param("from","2026-12-01T00:00:00Z").param("to","2026-12-08T00:00:00Z").with(user("qa-admin").roles("ADMIN")))
    .andExpect(status().isNotFound());
 }
 @Test void stagedBookingCashRouteIsUnmappedByDefault() throws Exception {
  mvc.perform(get("/bookings/123/programme-2027/cash").with(user("qa-admin").roles("ADMIN")))
    .andExpect(status().isNoContent()).andExpect(header().string("Cache-Control","no-store"));
  mvc.perform(post("/bookings/123/programme-2027/cash/confirm").with(user("qa-admin").roles("ADMIN")).with(csrf())
    .contentType("application/json").content("{\"receivedPence\":5000,\"currency\":\"GBP\",\"receivedAt\":\"2026-12-01T10:00:00Z\"}"))
    .andExpect(status().isNotFound());
 }
 @Test void partnerListShowsBookingsAndSeparatesCashWaitingFromPartnerMoney() throws Exception {
  long alpha=partner(), beta=partner(), empty=partner();
  Booking paid=booking(alpha,"80","COMPLETED");
  evidence(alpha,paid,"80","0","NONE");
  service.pay(alpha,new PartnerProgramService.Payment(money("0.50"),"2026-12",UUID.randomUUID().toString(),"QA paid"));
  Booking partial=booking(alpha,"50","COMPLETED");
  evidence(alpha,partial,"20","0","NONE");
  booking(alpha,"60","CONFIRMED");
  booking(alpha,"70","CANCELLED");
  Booking unknown=new Booking();
  unknown.setPrice(money("50"));unknown.setStatus("COMPLETED");
  unknown.snapshotOffer(money("60"),money("10"),null,beta,money("1.50"));
  bookings.saveAndFlush(unknown); // No reliable cash record for this historical booking.

  var response=mvc.perform(get("/admin/partner-program/summary").with(user("qa-admin").roles("ADMIN")))
    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  var overview=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).path("partner_overview");
  var rows=new HashMap<Long,com.fasterxml.jackson.databind.JsonNode>();
  overview.forEach(row->rows.put(row.path("partner_id").asLong(),row));
  var a=rows.get(alpha);
  assertEquals(4,a.path("bookings").asInt()); // The return booking is one referral.
  amount("2.00",a.path("earned").decimalValue());
  amount("0.50",a.path("paid").decimalValue());
  amount("1.50",a.path("outstanding").decimalValue());
  amount("90.00",a.path("cash_waiting").decimalValue()); // £30 partial + £60 upcoming, not cancelled.
  amount("1.50",a.path("commission_waiting_for_cash").decimalValue()); // Not earned, not owed.
  assertEquals(1,rows.get(beta).path("bookings").asInt());
  assertTrue(rows.get(beta).path("cash_waiting").isNull());
  assertTrue(rows.get(beta).path("commission_waiting_for_cash").isNull());
  assertEquals(0,rows.get(empty).path("bookings").asInt());
  assertTrue(rows.get(empty).path("cash_waiting").isNumber());
  amount("0",rows.get(empty).path("cash_waiting").decimalValue());
  assertFalse(a.has("known_costs"));
  assertEquals(1,repo.payments(alpha).size()); // The summary is read-only.
 }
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
 @Test void weeklyReportsAreUniqueAndDoNotContainCustomerDetails(){
  long p=partner();service.reportSettings(p,"qa@example.invalid",true);Booking b=booking(p,"70","CONFIRMED");
  b.setEmail("private-customer@example.invalid");bookings.flush();reports.generate(LocalDate.of(2026,12,14));
  String payload=jdbc.queryForObject("SELECT payload FROM partner_weekly_reports WHERE partner_id=?",String.class,p);
  reports.generate(LocalDate.of(2026,12,15));assertEquals(1,repo.reports(p).size());
  assertEquals(payload,jdbc.queryForObject("SELECT payload FROM partner_weekly_reports WHERE partner_id=?",String.class,p));
  assertFalse(payload.contains("private-customer"));assertTrue(payload.contains("\"html\""));assertTrue(payload.contains("\"attachments\""));
  assertEquals("PENDING",repo.reports(p).getFirst().get("status"));assertTrue(repo.claimReports().isEmpty());
 }
 @Test void applicationReplayCannotSilentlyChangePayload(){String key=UUID.randomUUID().toString();service.apply("QA","qa@example.invalid","Test","Hello",key,"");service.apply("QA","qa@example.invalid","Test","Hello",key,"");assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM partner_applications WHERE request_key=?",Integer.class,key));assertThrows(ResponseStatusException.class,()->service.apply("Different","qa@example.invalid","Test","Hello",key,""));}
 @Test void financialEndpointsRequireAdminAndCsrf() throws Exception {
  mvc.perform(get("/admin/partner-program/summary")).andExpect(status().isUnauthorized());
  mvc.perform(post("/admin/partner-program/campaigns").with(httpBasic("testadmin","testpassword")).contentType("application/json").content("{}" )).andExpect(status().isForbidden());
  mvc.perform(get("/admin/partner-program/summary").with(httpBasic("testadmin","testpassword"))).andExpect(status().isOk());
  assertEquals(531,jdbc.queryForObject("SELECT count(*) FROM route_prices WHERE origin='Dalaman Airport'",Integer.class));
  for(var tariff:new com.viptransfer.booking.TransferPricingService(json).publishedPrices()){
   amount(tariff.oneWay().toPlainString(),jdbc.queryForObject("SELECT price FROM route_prices WHERE origin='Dalaman Airport' AND destination=? AND vehicle_type=?",BigDecimal.class,tariff.destination(),tariff.vehicleId()));
   amount(tariff.roundTrip().toPlainString(),jdbc.queryForObject("SELECT round_trip_price FROM route_prices WHERE origin='Dalaman Airport' AND destination=? AND vehicle_type=?",BigDecimal.class,tariff.destination(),tariff.vehicleId()));
  }
  Map<String,Object> body=new HashMap<>();body.put("name","QA future campaign");body.put("active",true);body.put("startsAt","2045-01-01T00:00:00Z");body.put("endsAt","2045-02-01T00:00:00Z");
  body.put("discountType","PERCENTAGE");body.put("discountValue",5);body.put("bannerEnabled",true);
  mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body)))
   .andExpect(status().isOk()).andExpect(jsonPath("$.bannerTemplate").value("MINIMAL"));
  body.put("name","QA overlapping campaign");body.put("startsAt","2045-01-15T00:00:00Z");
  mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isConflict());
  body.put("active",false);
  String inactive=mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  var draft=json.readTree(inactive);body.put("active",true);body.put("version",draft.get("version").asLong());
  mvc.perform(put("/admin/pricing-offers/"+draft.get("id").asLong()).with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isConflict());
  body.put("name","QA adjacent campaign");body.put("startsAt","2045-02-01T00:00:00Z");body.put("endsAt","2045-03-01T00:00:00Z");body.remove("version");
  mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isOk());
  body.put("active",false);body.put("bannerBackground","#F8FAFC");body.put("bannerTextColor","#1E3A5F");body.put("bannerMessage",Map.of("en","{name} {discount} {endDate}","de","{name} {discount} {endDate}","ru","{name} {discount} {endDate}"));body.put("bannerSpeed",24);
  for(String template:List.of("MINIMAL","LUXURY","SEASONAL","MODERN","XMAS_CLASSIC","AIRPORT_MOTION")){
   body.put("bannerSpeed",0);body.put("name","QA template "+template);body.put("bannerTemplate",template);
   mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body)))
    .andExpect(status().isOk()).andExpect(jsonPath("$.bannerTemplate").value(template));
  }
  body.put("bannerSpeed",7);
  mvc.perform(post("/admin/pricing-offers").with(httpBasic("testadmin","testpassword")).with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isBadRequest());
  assertFalse(mvc.perform(get("/campaigns")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString().contains("QA future campaign"));
 }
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
  Instant december=Instant.parse("2026-12-06T00:00:00Z");
  var first=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,december,december,offer.code);
  amount("75",first.total());amount("2",first.commissionPerLeg());
  offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.PERCENTAGE;offer.discountValue=money("20");offers.saveAndFlush(offer);
  var second=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,december,december,offer.code);
  amount("68",second.total());amount("1.5",second.commissionPerLeg());
  var campaign=new com.viptransfer.pricing.PricingOffer();campaign.name="QA general campaign";campaign.active=true;
  campaign.startsAt=Instant.parse("2040-01-01T00:00:00Z");campaign.endsAt=Instant.parse("2040-02-01T00:00:00Z");
  campaign.discountType=com.viptransfer.pricing.DiscountCalculator.Type.PERCENTAGE;campaign.discountValue=money("5");offers.saveAndFlush(campaign);
  Instant booked=Instant.parse("2040-01-15T00:00:00Z");
  var combined=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,booked,booked,offer.code);
  amount("68",combined.total());amount("1.5",combined.commissionPerLeg());assertEquals(campaign.id,combined.campaignId());assertEquals(offer.id,combined.offerId());
  offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.discountValue=money("5");offers.saveAndFlush(offer);
  var fixed=quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,booked,booked,offer.code);
  amount("75",fixed.total());amount("2",fixed.commissionPerLeg());
  campaign.priceIncludesDiscount=true;offers.saveAndFlush(campaign);
  amount("79",quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,booked,booked,offer.code).total());
  long campaignUses=campaign.usedCount,couponUses=offer.usedCount;
  amount("79",quotes.reserve("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,booked,booked,offer.code).total());
  assertEquals(campaignUses+1,campaign.usedCount);assertEquals(couponUses+1,offer.usedCount);
  campaign.active=false;offers.saveAndFlush(campaign);
  amount("79",quotes.quote("Dalaman Airport","Marmaris(Any Hotel)","vip-minivan","round-trip",2,booked,booked,offer.code).total());
 }
 @Test void actualBookingApiPersistsSnapshotAndOfferChangesDoNotAlterIt() throws Exception {
  // Keep the API test deterministic after December expires; never alter existing booking snapshots.
  for(var existing:offers.findByPartnerIdIsNullAndActiveTrue()){existing.active=false;offers.saveAndFlush(existing);}
  var general=new com.viptransfer.pricing.PricingOffer();general.name="QA booking general campaign";general.active=true;general.discountType=com.viptransfer.pricing.DiscountCalculator.Type.PERCENTAGE;general.discountValue=money("5");offers.saveAndFlush(general);
  long p=partner();var offer=new com.viptransfer.pricing.PricingOffer();offer.name="QA booking coupon";offer.code="QA"+p;offer.partnerId=p;offer.active=true;offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.discountValue=money("5");offer.commissionType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.commissionValue=money("9");offers.saveAndFlush(offer);
  Map<String,Object> body=new HashMap<>();body.put("customerName","QA partner booking");body.put("passengerCount",2);body.put("pickUpLocation","Dalaman Airport");body.put("dropOffLocation","Marmaris(Any Hotel)");body.put("transferDateTime",LocalDateTime.now().plusDays(60).toString());body.put("phoneNumber","+905551234567");body.put("email","qa@example.invalid");body.put("vehicleId","vip-minivan");body.put("tripType","one-way");body.put("couponCode",offer.code);body.put("expectedPrice",money("37.50"));
  String result=mvc.perform(post("/bookings").contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  long id=json.readTree(result).get("id").asLong();assertNotNull(repo.account(id));amount("37.50",(BigDecimal)repo.account(id).get("fare"));amount("1.50",(BigDecimal)repo.account(id).get("commission"));
  offer.active=false;offer.discountValue=money("10");offers.saveAndFlush(offer);amount("37.50",bookings.findById(id).orElseThrow().getPrice());amount("7",(BigDecimal)repo.account(id).get("discount"));
 }
 @Test void publicQuoteAcceptsBrowserIsoDateAndUnderscoreCouponWithoutConsumingUsage() throws Exception {
  for(var existing:offers.findByPartnerIdIsNullAndActiveTrue()){existing.active=false;offers.saveAndFlush(existing);}
  var campaign=new com.viptransfer.pricing.PricingOffer();campaign.name="QA browser campaign";campaign.active=true;campaign.discountType=com.viptransfer.pricing.DiscountCalculator.Type.PERCENTAGE;campaign.discountValue=money("5");offers.saveAndFlush(campaign);
  long p=partner();var offer=new com.viptransfer.pricing.PricingOffer();offer.name="QA browser coupon";offer.code="DW_QA_"+p;offer.partnerId=p;offer.active=true;offer.discountType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.discountValue=money("5");offer.commissionType=com.viptransfer.pricing.DiscountCalculator.Type.FIXED;offer.commissionValue=money("9");offers.saveAndFlush(offer);
  long uses=offer.usedCount;
  var request=get("/campaigns/quote").param("pickup","Dalaman Airport").param("destination","Marmaris(Any Hotel)").param("vehicle","vip-minivan").param("trip","one-way").param("passengers","2").param("travelAt","2035-12-07T17:13:00");
  mvc.perform(request.param("coupon","")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(42.5));
  mvc.perform(get("/campaigns/quote").param("pickup","Dalaman Airport").param("destination","Marmaris(Any Hotel)").param("vehicle","vip-minivan").param("trip","one-way").param("passengers","2").param("travelAt","2035-12-07T17:13:00").param("coupon",offer.code))
    .andExpect(status().isOk()).andExpect(jsonPath("$.original").value(44.5)).andExpect(jsonPath("$.discount").value(7)).andExpect(jsonPath("$.total").value(37.5));
  mvc.perform(get("/campaigns/quote").param("pickup","Dalaman Airport").param("destination","Marmaris(Any Hotel)").param("vehicle","vip-minivan").param("trip","one-way").param("passengers","2").param("travelAt","2035-12-07T17:13:00").param("coupon","DW_UNKNOWN_CODE"))
    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Invalid coupon code."));
  assertEquals(uses,offers.findById(offer.id).orElseThrow().usedCount);
 }
 @Test void paymentHistoryCannotBeDeleted(){long p=partner();Booking b=booking(p,"70","COMPLETED");evidence(p,b,"70","0","NONE");service.pay(p,new PartnerProgramService.Payment(money("1"),"2026-12",UUID.randomUUID().toString(),"QA immutable"));assertThrows(org.springframework.dao.DataAccessException.class,()->jdbc.update("DELETE FROM partner_monthly_payments WHERE partner_id=?",p));}
 @Test void globalDebtsAndCreditsAreReportedSeparately(){long p=partner(),q=partner();Booking b=booking(p,"70","COMPLETED"),c=booking(q,"70","COMPLETED");evidence(p,b,"70","0","NONE");evidence(q,c,"70","0","NONE");service.pay(p,new PartnerProgramService.Payment(money("1.5"),"2026-12",UUID.randomUUID().toString(),"QA credit"));evidence(p,b,"70","70","NONE");assertTrue(((BigDecimal)repo.totals(null).get("outstanding")).compareTo(money("1.5"))>=0);assertTrue(((BigDecimal)repo.totals(null).get("credit")).compareTo(money("1.5"))>=0);}


 private String portalKey(long partner) throws Exception {
  var response=mvc.perform(post("/admin/partner-program/{partner}/access",partner)
   .with(user("qa-admin").roles("ADMIN")).with(csrf())
   .contentType("application/json").content("{\"action\":\"ISSUE\"}"))
   .andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
   .andReturn().getResponse().getContentAsString();
  return new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).path("key").asText();
 }
 private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder readPortal(String key){
  return post("/partner-portal/statement").contentType("application/json")
    .content("{\"key\":\""+key+"\"}");
 }
 @Test void portalScopesTotalsPassengersPaymentsAndCodesToTheAuthenticatedPartner() throws Exception {
  long alpha=partner(), beta=partner();
  Booking a=booking(alpha,"80","COMPLETED"), b=booking(beta,"99","COMPLETED");
  evidence(alpha,a,"80","0","NONE");evidence(beta,b,"99","0","NONE");
  service.pay(alpha,new PartnerProgramService.Payment(money("0.50"),"2026-12",UUID.randomUUID().toString(),"PRIVATE_NOTE"));
  service.pay(beta,new PartnerProgramService.Payment(money("1.00"),"2026-12",UUID.randomUUID().toString(),"OTHER_NOTE"));
  for (var entry:Map.of(alpha,"ALPHA",beta,"BETA").entrySet()) {
   long offer=jdbc.queryForObject("""
      INSERT INTO pricing_offers(partner_id,code,name,discount_type,discount_value,commission_type,commission_value)
      VALUES(?,?,'Fixture','FIXED',5,'FIXED',2) RETURNING id
      """,Long.class,entry.getKey(),entry.getValue());
   jdbc.update("UPDATE booking SET passenger_count=3,pricing_offer_id=? WHERE pricing_partner_id=?",offer,entry.getKey());
  }
  String key=portalKey(alpha);
  assertTrue(key.matches("DW-[A-Za-z0-9_-]{43}"));
  var result=mvc.perform(readPortal(key).param("partnerId",Long.toString(beta)))
    .andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
    .andExpect(jsonPath("$.totals.earned").value(2.0)).andExpect(jsonPath("$.totals.outstanding").value(1.5))
    .andExpect(jsonPath("$.referrals.length()").value(1)).andExpect(jsonPath("$.referrals[0].passenger_count").value(3))
    .andExpect(jsonPath("$.referrals[0].code").value("ALPHA")).andExpect(jsonPath("$.referrals[0].state").value("EARNED"))
    .andExpect(jsonPath("$.codes.length()").value(1)).andExpect(jsonPath("$.codes[0].code").value("ALPHA"))
    .andExpect(jsonPath("$.payments.length()").value(1)).andExpect(jsonPath("$.payments[0].amount").value(0.5))
    .andExpect(jsonPath("$.payments[0].paid_at").isNotEmpty()).andExpect(jsonPath("$.payments[0].payment_month").isNotEmpty())
    .andReturn().getResponse().getContentAsString();
  for(String forbidden:List.of("BETA","PRIVATE_NOTE","OTHER_NOTE","reference","supplier_cost","request_key","recorded_by","customer","email","phone",key))
   assertFalse(result.contains(forbidden));
  mvc.perform(readPortal(portalKey(beta))).andExpect(status().isOk())
    .andExpect(jsonPath("$.codes[0].code").value("BETA")).andExpect(jsonPath("$.totals.paid").value(1.0));
 }
 @Test void partnerCannotIssueKeysOrUseAdminAuthorityAndUnauthenticatedReadsFail() throws Exception {
  long p=partner();
  mvc.perform(post("/admin/partner-program/{partner}/access",p).with(csrf())
     .contentType("application/json").content("{\"action\":\"ISSUE\"}")).andExpect(status().isUnauthorized());
  mvc.perform(post("/admin/partner-program/{partner}/access",p).with(user("admin").roles("ADMIN"))
     .contentType("application/json").content("{\"action\":\"ISSUE\"}")).andExpect(status().isForbidden());
  mvc.perform(readPortal("ALPHA").with(user("admin").roles("ADMIN"))).andExpect(status().isUnauthorized());
  mvc.perform(readPortal("DW-"+"A".repeat(43))).andExpect(status().isUnauthorized());
  mvc.perform(get("/admin/partner-program/summary").header("Authorization","Bearer "+portalKey(p)))
   .andExpect(status().isUnauthorized());
 }
 @Test void rotatingRevokingAndDeactivatingInvalidatePortalAccess() throws Exception {
  long p=partner();
  String first=portalKey(p),second=portalKey(p);
  assertNotEquals(first,second);
  mvc.perform(readPortal(first)).andExpect(status().isUnauthorized());
  mvc.perform(readPortal(second)).andExpect(status().isOk()).andExpect(jsonPath("$.referrals").isEmpty());
  mvc.perform(post("/admin/partner-program/{partner}/access",p).with(user("qa").roles("ADMIN")).with(csrf())
    .contentType("application/json").content("{\"action\":\"REVOKE\"}")).andExpect(status().isOk());
  mvc.perform(readPortal(second)).andExpect(status().isUnauthorized());
  String third=portalKey(p);
  jdbc.update("UPDATE partners SET active=false WHERE id=?",p);
  mvc.perform(readPortal(third)).andExpect(status().isUnauthorized());
  jdbc.update("UPDATE partners SET active=true WHERE id=?",p);
  mvc.perform(readPortal(third)).andExpect(status().isUnauthorized());
  jdbc.update("UPDATE partners SET active=false,archived=true WHERE id=?",p);
  mvc.perform(post("/admin/partner-program/{partner}/access",p).with(user("qa").roles("ADMIN")).with(csrf())
    .contentType("application/json").content("{\"action\":\"ISSUE\"}")).andExpect(status().isConflict());
 }

 @Test void partnerStatementShowsRefundReversalAndSeparatesPendingFromPaid() throws Exception {
  long p=partner();
  Booking refunded=booking(p,"70","COMPLETED");
  evidence(p,refunded,"70","0","NONE");
  service.pay(p,new PartnerProgramService.Payment(money("1.50"),"2026-12",UUID.randomUUID().toString(),"QA already paid"));
  evidence(p,refunded,"70","70","NONE");
  booking(p,"95","CONFIRMED");
  booking(p,"80","CANCELLED");
  mvc.perform(readPortal(portalKey(p))).andExpect(status().isOk())
    .andExpect(jsonPath("$.referrals.length()").value(3))
    .andExpect(jsonPath("$.totals.earned").value(org.hamcrest.Matchers.is(0.0),Double.class))
    .andExpect(jsonPath("$.totals.outstanding").value(org.hamcrest.Matchers.is(0.0),Double.class))
    .andExpect(jsonPath("$.totals.pending").value(2.0))
    .andExpect(jsonPath("$.totals.credit").value(1.5))
    .andExpect(jsonPath("$.totals.paid").value(1.5));
 }
}
