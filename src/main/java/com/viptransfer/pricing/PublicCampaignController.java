package com.viptransfer.pricing;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.math.BigDecimal;
import java.util.List;
@RestController
public class PublicCampaignController {
 private final PricingOfferRepository offers;
 public PublicCampaignController(PricingOfferRepository offers){this.offers=offers;}
 public record Campaign(Long id, DiscountCalculator.Type type, BigDecimal value, boolean restricted, Instant endsAt){}
 @GetMapping("/campaigns") @Transactional(readOnly=true)
 public List<Campaign> campaigns(){
  Instant now=Instant.now();
  return offers.findByPartnerIdIsNullAndActiveTrue().stream()
   .filter(o->"BOOKING".equals(o.dateBasis)&&(o.startsAt==null||!now.isBefore(o.startsAt))&&(o.endsAt==null||now.isBefore(o.endsAt))&&(o.usageLimit==null||o.usedCount<o.usageLimit))
   .map(o->new Campaign(o.id,o.discountType,o.discountValue,!o.destinations.isEmpty()||!o.vehicles.isEmpty(),o.endsAt)).toList();
 }
}
