package com.viptransfer.pricing;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;
public interface PricingOfferRepository extends JpaRepository<PricingOffer,Long> {
 @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
 @org.springframework.data.jpa.repository.Query("select o from PricingOffer o where o.id = :id")
 Optional<PricingOffer> findForUpdate(@org.springframework.data.repository.query.Param("id") Long id);
 Optional<PricingOffer> findByCode(String code);
 List<PricingOffer> findByPartnerIdIsNullAndActiveTrue();
}
