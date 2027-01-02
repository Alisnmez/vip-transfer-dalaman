package com.viptransfer.pricing;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.math.BigDecimal;
import java.util.List;
@RestController
public class PublicCampaignController {
 private final PricingOfferRepository offers;
 private final OfferQuoteService quotes;
 public PublicCampaignController(PricingOfferRepository offers, OfferQuoteService quotes){this.offers=offers;this.quotes=quotes;}
 public record PublicQuote(BigDecimal original, BigDecimal discount, BigDecimal total){}
 @GetMapping("/campaigns/quote")
 public PublicQuote quote(@RequestParam String pickup, @RequestParam String destination,
  @RequestParam String vehicle, @RequestParam String trip, @RequestParam int passengers,
  @RequestParam(required=false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime travelAt,
  @RequestParam(required=false) String coupon){
  if(coupon!=null && !coupon.matches("[A-Za-z0-9_-]{0,64}")) throw new IllegalArgumentException("Invalid coupon code.");
  var result=quotes.quote(pickup,destination,vehicle,trip,passengers,Instant.now(),
   travelAt==null?null:travelAt.atZone(java.time.ZoneId.of("Europe/Istanbul")).toInstant(),coupon);
  return new PublicQuote(result.original(),result.discount(),result.total());
 }
 public record Campaign(Long id,String name,DiscountCalculator.Type type,BigDecimal value,boolean restricted,
  Instant startsAt,Instant endsAt,boolean priceIncludesDiscount,boolean bannerEnabled,String bannerTemplate,
  String bannerBackground,String bannerTextColor,java.util.Map<String,String> bannerMessage,int bannerSpeed){}
 @GetMapping("/campaigns") @Transactional(readOnly=true)
 public List<Campaign> campaigns(){
  Instant now=Instant.now();
  return offers.findByPartnerIdIsNullAndActiveTrue().stream()
   .filter(o->"BOOKING".equals(o.dateBasis)&&(o.startsAt==null||!now.isBefore(o.startsAt))&&(o.endsAt==null||now.isBefore(o.endsAt))&&(o.usageLimit==null||o.usedCount<o.usageLimit))
   .map(o->new Campaign(o.id,o.name,o.discountType,o.discountValue,!o.destinations.isEmpty()||!o.vehicles.isEmpty(),
    o.startsAt,o.endsAt,o.priceIncludesDiscount,o.bannerEnabled,o.bannerTemplate,o.bannerBackground,o.bannerTextColor,o.bannerMessage,o.bannerSpeed)).toList();
 }
}
