package com.viptransfer.partner;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PartnerReportCalendar2027Test {
    @Test
    void countsUkCalendarDaysAndKeepsMondayMarkedDue() {
        var sunday = PartnerReportCalendar2027.forTime(Instant.parse("2027-07-04T22:59:59Z"));
        assertEquals(1, sunday.daysUntil());
        assertEquals(LocalDate.parse("2027-07-05"), sunday.dueDate());
        assertEquals(Instant.parse("2027-07-05T09:00:00Z"), sunday.sendAt());
        assertEquals(0, PartnerReportCalendar2027.forTime(Instant.parse("2027-07-04T23:00:00Z")).daysUntil());
        assertEquals(0, PartnerReportCalendar2027.forTime(Instant.parse("2027-07-05T10:00:00Z")).daysUntil());
        assertEquals(6, PartnerReportCalendar2027.forTime(Instant.parse("2027-07-05T23:00:00Z")).daysUntil());
    }

    @Test
    void reportUsesPreviousUkWeekAcrossClockChange() {
        var report = PartnerReportCalendar2027.forTime(Instant.parse("2027-03-29T08:00:00Z"));
        assertEquals(Instant.parse("2027-03-22T00:00:00Z"), report.periodStart());
        assertEquals(Instant.parse("2027-03-28T23:00:00Z"), report.periodEnd());
        assertEquals(Instant.parse("2027-03-29T09:00:00Z"), report.sendAt());
        var winter = PartnerReportCalendar2027.forTime(Instant.parse("2027-01-03T19:00:00Z"));
        assertEquals(Instant.parse("2027-01-04T10:00:00Z"), winter.sendAt());
    }
}
