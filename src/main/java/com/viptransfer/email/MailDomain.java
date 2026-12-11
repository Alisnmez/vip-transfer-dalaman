package com.viptransfer.email;

import javax.naming.NamingException;
import javax.naming.NameNotFoundException;
import javax.naming.directory.InitialDirContext;
import java.util.Hashtable;
import org.springframework.stereotype.Component;

@Component
public class MailDomain {
    public enum Result { ROUTABLE, INVALID, TEMPORARY }

    private record Cached(Result result, long until) { }
    private final java.util.concurrent.ConcurrentMap<String,Cached> cache = new java.util.concurrent.ConcurrentHashMap<>();

    public Result lookup(String domain) {
        domain = domain.toLowerCase(java.util.Locale.ROOT);
        long now = System.currentTimeMillis();
        Cached cached = cache.get(domain);
        if (cached != null && cached.until() > now) return cached.result();
        Result result = resolve(domain);
        if (cache.size() >= 512) cache.entrySet().removeIf(entry -> entry.getValue().until() <= now);
        if (cache.size() < 512) cache.put(domain,new Cached(result,now+(result==Result.TEMPORARY ? 5000 : 60000)));
        return result;
    }

    private Result resolve(String domain) {
        if (!domain.matches("(?i)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})") ||
                domain.matches("(?i)(.*\\.)?(invalid|test|localhost|example|example\\.(com|net|org))")) return Result.INVALID;
        try {
            var ctx = context();
            try {
                var attrs = ctx.getAttributes(domain + ".", new String[]{"MX"});
                var mx = attrs.get("MX");
                if (mx != null && mx.size() > 0) {
                    for (int i = 0; i < mx.size(); i++)
                        if (!mx.get(i).toString().trim().matches("[0-9]+\\s+\\.")) return Result.ROUTABLE;
                    return Result.INVALID;
                }
                var fallback = ctx.getAttributes(domain + ".", new String[]{"A","AAAA"});
                return fallback.size() > 0 ? Result.ROUTABLE : Result.INVALID;
            } finally { ctx.close(); }
        } catch (NameNotFoundException e) { return Result.INVALID; }
        catch (NamingException e) { return Result.TEMPORARY; }
    }

    javax.naming.directory.DirContext context() throws NamingException {
        var env = new Hashtable<String,String>();
        env.put("java.naming.factory.initial", "com.sun.jndi.dns.DnsContextFactory");
        env.put("com.sun.jndi.dns.timeout.initial", "1500");
        env.put("com.sun.jndi.dns.timeout.retries", "1");
        return new InitialDirContext(env);
    }
}
