package com.viptransfer.partner;
import java.util.*;
import org.springframework.web.bind.annotation.*;
@RestController
public class PartnerApplicationController {
 private final PartnerProgramService service;
 public PartnerApplicationController(PartnerProgramService service){this.service=service;}
 public record Application(String name,String email,String business,String message,String requestKey,String website){}
 @PostMapping("/partner-applications")public Map<String,String> apply(@RequestBody Application a){service.apply(a.name(),a.email(),a.business(),a.message(),a.requestKey(),a.website());return Map.of("status","received");}
 @GetMapping("/partner-campaigns")public List<Map<String,Object>> campaigns(){var now=java.time.Instant.now();return service.campaigns().stream().filter(c->Boolean.TRUE.equals(c.get("active"))&&!((java.sql.Timestamp)c.get("starts_at")).toInstant().isAfter(now)&&((java.sql.Timestamp)c.get("ends_at")).toInstant().isAfter(now)).map(c->Map.<String,Object>of("name",c.get("name"),"startsAt",c.get("starts_at"),"endsAt",c.get("ends_at"),"currentTariff",true)).toList();}
}
