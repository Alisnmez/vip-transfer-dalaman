package com.viptransfer.pricing;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;
public interface PricingOfferRepository extends JpaRepository<PricingOffer,Long> {
 Optional<PricingOffer> findByCode(String code);
 List<PricingOffer> findByPartnerIdIsNullAndActiveTrue();
}
