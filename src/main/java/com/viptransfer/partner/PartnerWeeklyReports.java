package com.viptransfer.partner;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.viptransfer.email.*;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.beans.factory.annotation.Value;

@Service
public class PartnerWeeklyReports {
 private final PartnerProgramRepository repo;private final ObjectMapper json;private final EmailGateway gateway;private final EmailSettings settings;private final TransactionTemplate tx;private final boolean deliveryEnabled;
 public PartnerWeeklyReports(PartnerProgramRepository repo,ObjectMapper json,EmailGateway gateway,EmailSettings settings,PlatformTransactionManager manager,@Value("${app.partner.reports.delivery-enabled:false}") boolean enabled){this.repo=repo;this.json=json;this.gateway=gateway;this.settings=settings;this.tx=new TransactionTemplate(manager);this.deliveryEnabled=enabled;}
 @Scheduled(initialDelay=60000,fixedDelay=3600000)
 public void scheduled(){
  // Flyway/TEST adoption must have finished, and TEST never transmits partner email.
  if(!repo.ready())return;
  generate(LocalDate.now(ZoneId.of("Europe/London")));
  if(!deliveryEnabled||!settings.enabled()||"srv-dbt0pe7f3r2c73bjqfo0".equals(System.getenv("RENDER_SERVICE_ID")))return;
  for(var report:tx.execute(s->repo.claimReports())){
   try{gateway.send(report.get("id").toString(),report.get("payload").toString());repo.reportResult((UUID)report.get("id"),"SENT");}
   catch(RuntimeException e){repo.reportResult((UUID)report.get("id"),"REVIEW");}
  }
 }
 public void generate(LocalDate day){
  LocalDate week=day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);
  for(var p:repo.reportPartners())tx.executeWithoutResult(status->{
   long id=((Number)p.get("id")).longValue();repo.lockPartner(id);String recipient=(String)p.get("report_email");
   try{
    Map<String,Object> payload=PartnerReportTemplate.payload(settings,id,recipient,week,day,repo.totals(id),repo.weekBookings(id,week));
    repo.report(UUID.randomUUID(),id,week,recipient,json.writeValueAsString(payload));
   }catch(com.fasterxml.jackson.core.JsonProcessingException e){throw new IllegalStateException("Report could not be prepared",e);}
  });
 }
}
