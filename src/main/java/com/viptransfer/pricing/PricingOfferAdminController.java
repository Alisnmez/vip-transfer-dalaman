package com.viptransfer.pricing;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/admin/pricing-offers")
public class PricingOfferAdminController {
 private final PricingOfferRepository offers;
 private final PartnerRepository partners;
 public PricingOfferAdminController(PricingOfferRepository offers, PartnerRepository partners){this.offers=offers;this.partners=partners;}
 public record Change(Long partnerId,String code,String name,boolean active,Instant startsAt,Instant endsAt,String dateBasis,
 DiscountCalculator.Type discountType,BigDecimal discountValue,DiscountCalculator.Type commissionType,BigDecimal commissionValue,
 Long usageLimit,Set<String> destinations,Set<String> vehicles,Long version){}
 @GetMapping @Transactional(readOnly=true) public List<PricingOffer> list(){
  var result=offers.findAll(org.springframework.data.domain.Sort.by("id"));
  result.forEach(o->{o.destinations.size();o.vehicles.size();});return result;
 }
 @PostMapping @Transactional public PricingOffer create(@RequestBody Change c){return save(new PricingOffer(),c);}
 @PutMapping("/{id}") @Transactional public PricingOffer update(@PathVariable Long id,@RequestBody Change c){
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
  o.partnerId=c.partnerId();o.code=code;o.name=c.name().trim();o.active=c.active();o.startsAt=c.startsAt();o.endsAt=c.endsAt();
  o.dateBasis=basis;o.discountType=c.discountType();o.discountValue=c.discountValue();o.commissionType=c.commissionType();o.commissionValue=c.commissionValue();o.usageLimit=c.usageLimit();
  o.destinations.clear();if(c.destinations()!=null)o.destinations.addAll(c.destinations());
  o.vehicles.clear();if(c.vehicles()!=null)o.vehicles.addAll(c.vehicles());
  return offers.saveAndFlush(o);
 }
}
