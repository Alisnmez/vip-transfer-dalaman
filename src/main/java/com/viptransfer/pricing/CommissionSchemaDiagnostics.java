package com.viptransfer.pricing;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Read-only startup evidence. Never logs connection strings, credentials or customer rows. */
@Component
public class CommissionSchemaDiagnostics implements ApplicationRunner {
    private static final Logger log=LoggerFactory.getLogger(CommissionSchemaDiagnostics.class);
    private final JdbcTemplate jdbc;
    public CommissionSchemaDiagnostics(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    @Override public void run(ApplicationArguments args) {
        try {
            log.info("Commission schema database={} tables={}",jdbc.queryForObject("SELECT current_database()",String.class),
                jdbc.queryForList("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name",String.class));
            log.info("Commission schema columns={}",jdbc.queryForList("""
                SELECT table_name,column_name,data_type,numeric_precision,numeric_scale,is_nullable,column_default
                FROM information_schema.columns WHERE table_schema='public'
                AND table_name IN ('booking','partners','pricing_offers','partner_commission_legs','partner_commission_payments','partner_commission_events')
                ORDER BY table_name,ordinal_position
                """));
            if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT to_regclass('public.flyway_schema_history') IS NOT NULL",Boolean.class)))
                log.info("Commission schema migrations={}",jdbc.queryForList("SELECT version,description,success FROM flyway_schema_history ORDER BY installed_rank"));
        } catch(org.springframework.dao.DataAccessException e) {
            log.warn("Commission schema inspection unavailable ({})",e.getClass().getSimpleName());
        }
    }
}
