package com.viptransfer.email;

import javax.naming.CommunicationException;
import javax.naming.NameNotFoundException;
import javax.naming.directory.BasicAttributes;
import javax.naming.directory.DirContext;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MailDomainTest {
    private final DirContext dns = mock(DirContext.class);
    private final MailDomain domains = new MailDomain() {
        @Override DirContext context() { return dns; }
    };

    @Test void distinguishesMailRoutingFromPermanentAndTemporaryFailures() throws Exception {
        when(dns.getAttributes("gmail.com.",new String[]{"MX"})).thenReturn(new BasicAttributes("MX","5 mail.example."));
        when(dns.getAttributes("outlook.com.",new String[]{"MX"})).thenReturn(new BasicAttributes("MX","5 mail.example."));
        when(dns.getAttributes("null.example.uk.",new String[]{"MX"})).thenReturn(new BasicAttributes("MX","0 ."));
        when(dns.getAttributes("company.co.uk.",new String[]{"MX"})).thenReturn(new BasicAttributes());
        when(dns.getAttributes("company.co.uk.",new String[]{"A","AAAA"})).thenReturn(new BasicAttributes("AAAA","2001:db8::1"));
        when(dns.getAttributes("missing.co.uk.",new String[]{"MX"})).thenThrow(new NameNotFoundException());
        when(dns.getAttributes("timeout.co.uk.",new String[]{"MX"})).thenThrow(new CommunicationException());
        assertEquals(MailDomain.Result.INVALID,domains.lookup("example.invalid"));
        assertEquals(MailDomain.Result.INVALID,domains.lookup("null.example.uk"));
        assertEquals(MailDomain.Result.INVALID,domains.lookup("missing.co.uk"));
        assertEquals(MailDomain.Result.TEMPORARY,domains.lookup("timeout.co.uk"));
        for (String domain : new String[]{"gmail.com","GMAIL.COM","outlook.com","company.co.uk"})
            assertEquals(MailDomain.Result.ROUTABLE,domains.lookup(domain));
        verify(dns,times(1)).getAttributes("gmail.com.",new String[]{"MX"});
    }
}
