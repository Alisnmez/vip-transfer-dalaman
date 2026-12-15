package com.viptransfer.pricing;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@org.springframework.stereotype.Service

public class PartnerAdminService {
    private final PartnerRepository partners;
    public PartnerAdminService(PartnerRepository partners) { this.partners=partners; }
    public record Change(String name, Boolean active, Long version) {}
     public List<Partner> list() { return partners.findAll(org.springframework.data.domain.Sort.by("name","id")); }
     @Transactional public Partner create(Change request) {
        Partner partner=new Partner();
        apply(partner,request);
        return partners.saveAndFlush(partner);
    }
     @Transactional public Partner update(Long id,Change request) {
        Partner partner=find(id);
        checkVersion(partner,request.version());
        if(partner.archived) throw new ResponseStatusException(HttpStatus.CONFLICT,"Partner is archived.");
        apply(partner,request);
        return partners.saveAndFlush(partner);
    }
     @Transactional public Partner archive(Long id,Change request) {
        Partner partner=find(id);
        checkVersion(partner,request.version());
        partner.active=false;
        partner.archived=true;
        return partners.saveAndFlush(partner);
    }
    private Partner find(Long id) {
        return partners.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Partner not found."));
    }
    private static void checkVersion(Partner partner,Long version) {
        if(version==null || !version.equals(partner.version)) throw new ResponseStatusException(HttpStatus.CONFLICT,"Partner has changed. Refresh and retry.");
    }
    private static void apply(Partner partner,Change request) {
        if(request.name()==null || request.name().isBlank() || request.name().trim().length()>255)
            throw new IllegalArgumentException("Invalid partner name.");
        partner.name=request.name().trim();
        if(request.active()!=null) partner.active=request.active();
    }
}
