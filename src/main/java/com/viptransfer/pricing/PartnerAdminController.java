package com.viptransfer.pricing;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import com.viptransfer.pricing.PartnerAdminService.Change;
@RestController
@RequestMapping("/admin/partners")
public class PartnerAdminController {
 private final PartnerAdminService service;
 public PartnerAdminController(PartnerAdminService service){this.service=service;}
 @GetMapping public List<Partner> list(){return service.list();}
 @PostMapping public Partner create(@RequestBody Change c){return service.create(c);}
 @PutMapping("/{id}") public Partner update(@PathVariable Long id,@RequestBody Change c){return service.update(id,c);}
 @PostMapping("/{id}/archive") public Partner archive(@PathVariable Long id,@RequestBody Change c){return service.archive(id,c);}
}
