package com.viptransfer.partner;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;

/** The report calendar only. It never schedules a payout or sends a message. */
final class PartnerReportCalendar2027 {
    private static final ZoneId UK = ZoneId.of("Europe/London");
    private static final LocalTime SEND_TIME = LocalTime.of(10, 0);

    record Week(LocalDate londonMonday, Instant start, Instant end) {}
    record Reminder(LocalDate dueDate, Instant sendAt, int daysUntil, Instant periodStart, Instant periodEnd) {}

    private PartnerReportCalendar2027() {}

    /** Last completed Monday–Sunday, independent of the report reminder or any payout due date. */
    static Week previousCompletedWeek(Instant now) {
        LocalDate monday = now.atZone(UK).toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate start = monday.minusWeeks(1);
        return new Week(start, start.atStartOfDay(UK).toInstant(), monday.atStartOfDay(UK).toInstant());
    }

    static Reminder forTime(Instant now) {
        LocalDate today = now.atZone(UK).toLocalDate();
        LocalDate monday = today.with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
        return new Reminder(monday, monday.atTime(SEND_TIME).atZone(UK).toInstant(),
                Math.toIntExact(ChronoUnit.DAYS.between(today, monday)),
                monday.minusWeeks(1).atStartOfDay(UK).toInstant(),
                monday.atStartOfDay(UK).toInstant());
    }
}
