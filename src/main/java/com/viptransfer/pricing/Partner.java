package com.viptransfer.pricing;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
@Table(name="partners")
public class Partner {
 public String reportEmail;
 public boolean weeklyReports;
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(nullable=false) public String name;
 @Column(nullable=false) public boolean active=true;
 @Column(nullable=false) public boolean archived=false;
 @Version public Long version;
 @Column(name="created_at",nullable=false,updatable=false) public Instant createdAt=Instant.now();
}
