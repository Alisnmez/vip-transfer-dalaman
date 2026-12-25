package com.viptransfer.email;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class BookingEmailDiagnosticsTest {
    private static final String SCHEMA_CHECK = "SELECT to_regclass('booking_email_outbox') IS NOT NULL";

    @Test void missingOutboxIsUnavailableNotAnEmptyDeliveryHistory() {
        assertUnavailable(false);
    }

    @Test void unknownSchemaStateFailsClosed() {
        assertUnavailable(null);
    }

    private void assertUnavailable(Boolean present) {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(SCHEMA_CHECK, Boolean.class)).thenReturn(present);
        var error = assertThrows(ResponseStatusException.class,
                () -> new BookingEmailDiagnosticsController(jdbc).forBooking(14));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        assertTrue(error.getReason().contains("mail outbox schema is not initialized"));
        verify(jdbc).queryForObject(SCHEMA_CHECK, Boolean.class);
        verifyNoMoreInteractions(jdbc); // Never query absent tables or initialize schema from GET.
    }

    @Test @SuppressWarnings("unchecked")
    void initializedOutboxKeepsTheExistingReadOnlyHistoryQuery() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(SCHEMA_CHECK, Boolean.class)).thenReturn(true);
        List<BookingEmailDiagnosticsController.EmailStatus> expected = List.of();
        when(jdbc.query(anyString(), any(RowMapper.class), eq(14L))).thenReturn(expected);
        assertSame(expected, new BookingEmailDiagnosticsController(jdbc).forBooking(14));
        var sql = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(jdbc).query(sql.capture(), any(RowMapper.class), eq(14L));
        assertTrue(sql.getValue().contains("WHERE o.booking_id = ?"));
        assertTrue(sql.getValue().contains("LIMIT 100"));
        assertFalse(sql.getValue().contains("SELECT o.payload"));
        verify(jdbc).queryForObject(SCHEMA_CHECK, Boolean.class);
        verifyNoMoreInteractions(jdbc);
    }
}
