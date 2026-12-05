package com.viptransfer.partner;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import com.viptransfer.partner.PartnerProgramService.*;
@RestController @RequestMapping("/admin/partner-program")
public class PartnerProgramController {
 private final PartnerProgramService service;
 public PartnerProgramController(PartnerProgramService service){this.service=service;}
 @GetMapping("/summary")public Map<String,Object> summary(){return service.dashboard(null);}
 @GetMapping("/{partner}")public Map<String,Object> dashboard(@PathVariable long partner){return service.dashboard(partner);}
 @PostMapping("/{partner}/bookings/{booking}")public void evidence(@PathVariable long partner,@PathVariable long booking,@RequestBody Evidence e){service.evidence(partner,booking,e);}
 @PostMapping("/{partner}/payments")public void pay(@PathVariable long partner,@RequestBody Payment p){service.pay(partner,p);}
 @GetMapping("/campaigns")public List<Map<String,Object>> campaigns(){return service.campaigns();}
 @PostMapping("/campaigns")public void campaign(@RequestBody Campaign c){service.campaign(c);}
 public record ReportSettings(String email,boolean enabled){}
 @PostMapping("/{partner}/reports")public void reports(@PathVariable long partner,@RequestBody ReportSettings s){service.reportSettings(partner,s.email(),s.enabled());}
 @GetMapping("/applications")public List<Map<String,Object>> applications(){return service.applications();}
 public record ApplicationStatus(String status){}
 @PostMapping("/applications/{id}")public void applicationStatus(@PathVariable long id,@RequestBody ApplicationStatus s){service.applicationStatus(id,s.status());}
}
