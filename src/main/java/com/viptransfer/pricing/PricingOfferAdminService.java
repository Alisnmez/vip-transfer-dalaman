package com.viptransfer.pricing;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@org.springframework.stereotype.Service

public class PricingOfferAdminService {
 private final PricingOfferRepository offers;
 private final PartnerRepository partners;
 private final org.springframework.jdbc.core.JdbcTemplate jdbc;
 public PricingOfferAdminService(PricingOfferRepository offers, PartnerRepository partners,org.springframework.jdbc.core.JdbcTemplate jdbc){this.offers=offers;this.partners=partners;this.jdbc=jdbc;}
 public record Change(Long partnerId,String code,String name,boolean active,Instant startsAt,Instant endsAt,String dateBasis,
 DiscountCalculator.Type discountType,BigDecimal discountValue,DiscountCalculator.Type commissionType,BigDecimal commissionValue,
 Long usageLimit,Set<String> destinations,Set<String> vehicles,Long version,Boolean priceIncludesDiscount,
 Boolean bannerEnabled,String bannerTemplate,String bannerBackground,String bannerTextColor,Map<String,String> bannerMessage,Integer bannerSpeed){}
  @Transactional(readOnly=true) public List<PricingOffer> list(){
  var result=offers.findAll(org.springframework.data.domain.Sort.by("id"));
  result.forEach(o->{o.destinations.size();o.vehicles.size();});return result;
 }
  @Transactional public PricingOffer create(Change c){return save(new PricingOffer(),c);}
  @Transactional public PricingOffer update(Long id,Change c){
  var o=offers.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Offer not found."));
  if(!Objects.equals(o.version,c.version()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Offer has changed.");
  if(!Objects.equals(o.partnerId,c.partnerId()))throw new IllegalArgumentException("Offer ownership cannot change.");
  return save(o,c);
 }
 private PricingOffer save(PricingOffer o,Change c){
  if(c.name()==null||c.name().isBlank()||c.name().trim().length()>255)throw new IllegalArgumentException("Invalid offer name.");
  if(c.discountType()==null||c.discountValue()==null||c.discountValue().signum()<=0||c.discountValue().scale()>4||c.discountValue().compareTo(new BigDecimal("100000000"))>=0)throw new IllegalArgumentException("Invalid discount.");
  new DiscountCalculator.Discount(c.discountType(),c.discountValue());
  if(c.discountType()==DiscountCalculator.Type.PERCENTAGE&&c.discountValue().compareTo(BigDecimal.valueOf(100))>=0)throw new IllegalArgumentException("Discount must be below 100 percent.");
  String basis=c.dateBasis()==null?"BOOKING":c.dateBasis();
  if(!Set.of("BOOKING","TRAVEL").contains(basis))throw new IllegalArgumentException("Invalid date basis.");
  var rules=new OfferEligibility(c.active(),c.startsAt(),c.endsAt(),c.usageLimit(),c.destinations(),c.vehicles());
  String code=null;
  if(c.partnerId()!=null){
   var p=partners.findById(c.partnerId()).orElseThrow(()->new IllegalArgumentException("Unknown partner."));
   if(c.active()&&(!p.active||p.archived))throw new IllegalArgumentException("Partner is inactive.");
   code=c.code()==null?"":c.code().trim().toUpperCase(Locale.ROOT);
   if(!code.matches("[A-Z0-9_-]{1,64}"))throw new IllegalArgumentException("Invalid coupon code.");
   var existing=offers.findByCode(code);
   if(existing.isPresent()&&!Objects.equals(existing.get().id,o.id))throw new ResponseStatusException(HttpStatus.CONFLICT,"Coupon code already exists.");
   if(c.commissionType()==null||c.commissionValue()==null||c.commissionValue().signum()<0||c.commissionValue().scale()>4||c.commissionValue().compareTo(new BigDecimal("100000000"))>=0)throw new IllegalArgumentException("Invalid commission.");
   new DiscountCalculator.Discount(c.commissionType(),c.commissionValue());
  }else if(c.code()!=null||c.commissionType()!=null||c.commissionValue()!=null)throw new IllegalArgumentException("Campaign cannot have partner terms.");
  if(c.usageLimit()!=null&&c.usageLimit()<o.usedCount)throw new IllegalArgumentException("Limit below existing usage.");
  boolean included=c.priceIncludesDiscount()==null?o.priceIncludesDiscount:c.priceIncludesDiscount();
  boolean banner=c.bannerEnabled()==null?o.bannerEnabled:c.bannerEnabled();
  if((included||banner)&&(c.partnerId()!=null||!"BOOKING".equals(basis)))throw new IllegalArgumentException("Tariff metadata and banners require a booking-date general campaign.");
  if(included&&c.discountType()!=DiscountCalculator.Type.PERCENTAGE)throw new IllegalArgumentException("Included tariff discount must be a percentage.");
  String template=c.bannerTemplate()==null?o.bannerTemplate:c.bannerTemplate();
  if(!Set.of(
    "MINIMAL", "LUXURY", "SEASONAL", "MODERN", "NEW_YEAR",
    "VALENTINE", "SPRING", "EASTER", "EARLY_SUMMER", "MED_TRAVEL",
    "PEAK_SUMMER", "LUX_HOLIDAY", "LATE_SUMMER", "AUTUMN", "HALLOWEEN",
    "BLACK_FRIDAY", "WINTER", "XMAS_CLASSIC", "XMAS_PREMIUM", "EARLY_BOOKING",
    "LAST_MINUTE", "CLEAN_TRAVEL", "GOLD_LINE", "MED_BREEZE", "SOFT_NEUTRAL",
    "AIRPORT_MOTION").contains(template))throw new IllegalArgumentException("Invalid banner template.");
  for(String color:new String[]{c.bannerBackground(),c.bannerTextColor()})if(color!=null&&!color.isBlank()&&!color.matches("#[0-9A-Fa-f]{6}"))throw new IllegalArgumentException("Invalid banner color.");
  int speed=c.bannerSpeed()==null?o.bannerSpeed:c.bannerSpeed();
  if(speed!=0&&(speed<8||speed>120))throw new IllegalArgumentException("Use zero for a static banner or a duration of 8 to 120 seconds.");
  Map<String,String> messages=c.bannerMessage()==null?o.bannerMessage:new HashMap<>(c.bannerMessage());
  if(messages.size()>3||messages.entrySet().stream().anyMatch(e->!Set.of("en","de","ru").contains(e.getKey())||e.getValue()==null||e.getValue().length()>300))throw new IllegalArgumentException("Invalid localized banner message.");
  if(c.partnerId()==null){
   // Serialize create/activation checks across all administrators. Old booking snapshots are untouched.
   jdbc.queryForList("SELECT pg_advisory_xact_lock(174120261307)");
   if(c.active()&&offers.findByPartnerIdIsNullAndActiveTrue().stream().anyMatch(other->!Objects.equals(other.id,o.id)
    &&(c.startsAt()==null||other.endsAt==null||c.startsAt().isBefore(other.endsAt))
    &&(c.endsAt()==null||other.startsAt==null||other.startsAt.isBefore(c.endsAt))))
    throw new ResponseStatusException(HttpStatus.CONFLICT,"General campaign periods cannot overlap.");
  }
  o.partnerId=c.partnerId();o.code=code;o.name=c.name().trim();o.active=c.active();o.startsAt=c.startsAt();o.endsAt=c.endsAt();
  o.dateBasis=basis;o.discountType=c.discountType();o.discountValue=c.discountValue();o.commissionType=c.commissionType();o.commissionValue=c.commissionValue();o.usageLimit=c.usageLimit();
  o.priceIncludesDiscount=included;o.bannerEnabled=banner;o.bannerTemplate=template;o.bannerSpeed=speed;o.bannerMessage=messages;
  o.bannerBackground=c.bannerBackground()==null||c.bannerBackground().isBlank()?null:c.bannerBackground();
  o.bannerTextColor=c.bannerTextColor()==null||c.bannerTextColor().isBlank()?null:c.bannerTextColor();
  o.destinations.clear();if(c.destinations()!=null)o.destinations.addAll(c.destinations());
  o.vehicles.clear();if(c.vehicles()!=null)o.vehicles.addAll(c.vehicles());
  return offers.saveAndFlush(o);
 }
}
