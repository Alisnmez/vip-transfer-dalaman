package com.viptransfer.pricing;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
@Entity
@Table(name="pricing_offers")
public class PricingOffer {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="partner_id") public Long partnerId;
 @Column(length=64,unique=true) public String code;
 @Column(nullable=false) public String name;
 public boolean active;
 public Instant startsAt;
 public Instant endsAt;
 @Column(nullable=false,length=16) public String dateBasis="BOOKING";
 @Enumerated(EnumType.STRING) @Column(nullable=false,length=16) public DiscountCalculator.Type discountType;
 @Column(nullable=false,precision=12,scale=4) public BigDecimal discountValue;
 @Enumerated(EnumType.STRING) @Column(length=16) public DiscountCalculator.Type commissionType;
 @Column(precision=12,scale=4) public BigDecimal commissionValue;
 public Long usageLimit;
 public long usedCount;
 @Version public Long version;
 public boolean priceIncludesDiscount;
 public boolean bannerEnabled;
 @Column(nullable=false,length=16) public String bannerTemplate="MINIMAL";
 @Column(length=7) public String bannerBackground;
 @Column(length=7) public String bannerTextColor;
 @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
 @Column(nullable=false,columnDefinition="jsonb") public java.util.Map<String,String> bannerMessage=new java.util.HashMap<>();
 public int bannerSpeed=24;
 @ElementCollection @CollectionTable(name="pricing_offer_destinations",joinColumns=@JoinColumn(name="offer_id"))
 @Column(name="destination") public Set<String> destinations=new HashSet<>();
 @ElementCollection @CollectionTable(name="pricing_offer_vehicles",joinColumns=@JoinColumn(name="offer_id"))
 @Column(name="vehicle_type") public Set<String> vehicles=new HashSet<>();
 public OfferEligibility eligibility(){return new OfferEligibility(active,startsAt,endsAt,usageLimit,destinations,vehicles);}
}
