package com.viptransfer.partner;

import java.time.Duration;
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
    void previousCompletedWeekDoesNotRollOverBeforeLondonMondayAndHandlesBothClockChanges() {
        var before = PartnerReportCalendar2027.previousCompletedWeek(Instant.parse("2027-03-28T22:59:59Z"));
        assertEquals(Instant.parse("2027-03-22T00:00:00Z"), before.end());
        var spring = PartnerReportCalendar2027.previousCompletedWeek(Instant.parse("2027-03-28T23:00:00Z"));
        assertEquals(Instant.parse("2027-03-22T00:00:00Z"), spring.start());
        assertEquals(Instant.parse("2027-03-28T23:00:00Z"), spring.end());
        assertEquals(Duration.ofHours(167), Duration.between(spring.start(), spring.end()));
        assertEquals(LocalDate.parse("2027-03-22"), spring.londonMonday());
        assertEquals(spring, PartnerReportCalendar2027.previousCompletedWeek(Instant.parse("2027-04-04T22:59:59Z")));
        assertEquals(LocalDate.parse("2027-03-29"),
                PartnerReportCalendar2027.previousCompletedWeek(Instant.parse("2027-04-04T23:00:00Z")).londonMonday());
        var autumn = PartnerReportCalendar2027.previousCompletedWeek(Instant.parse("2027-11-01T00:00:00Z"));
        assertEquals(Instant.parse("2027-10-24T23:00:00Z"), autumn.start());
        assertEquals(Instant.parse("2027-11-01T00:00:00Z"), autumn.end());
        assertEquals(Duration.ofHours(169), Duration.between(autumn.start(), autumn.end()));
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
