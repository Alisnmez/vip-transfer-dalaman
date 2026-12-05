package com.viptransfer.pricing;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import com.viptransfer.pricing.PricingOfferAdminService.Change;
@RestController
@RequestMapping("/admin/pricing-offers")
public class PricingOfferAdminController {
 private final PricingOfferAdminService service;
 public PricingOfferAdminController(PricingOfferAdminService service){this.service=service;}
 @GetMapping public List<PricingOffer> list(){return service.list();}
 @PostMapping public PricingOffer create(@RequestBody Change c){return service.create(c);}
 @PutMapping("/{id}") public PricingOffer update(@PathVariable Long id,@RequestBody Change c){return service.update(id,c);}
}
