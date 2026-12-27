package fit.ritm.daily;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** Calendar reminders follow the user's local clock, including after a zone change. */
final class NoticeTime {
    private NoticeTime() {}

    static long next(long now, ZoneId zone, String date, String time, String days, String skip) {
        try {
            LocalDate start=Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
            LocalTime wall=LocalTime.parse(time);
            boolean once=!date.isEmpty();
            if (once) start=LocalDate.parse(date);
            if (!once && days.isEmpty()) return 0;
            Set<String> skipped=new HashSet<>(Arrays.asList(skip.split(",")));
            // A whole week may already have lessons. Continue to the next eligible weekday.
            int horizon=once?0:7*(skipped.size()+1);
            for (int n=0;n<=horizon;n++) {
                LocalDate day=start.plusDays(n);
                if (skipped.contains(day.toString())) continue;
                if (!once && !days.contains(String.valueOf(day.getDayOfWeek().getValue()))) continue;
                long at=day.atTime(wall).atZone(zone).toInstant().toEpochMilli();
                if (at>now) return at;
            }
        } catch (RuntimeException ignored) {}
        return 0;
    }

    static boolean quiet(long when, ZoneId zone, String from, String to) {
        try {
            LocalTime start=LocalTime.parse(from),end=LocalTime.parse(to);
            LocalTime time=Instant.ofEpochMilli(when).atZone(zone).toLocalTime();
            if (start.equals(end)) return false;
            return start.isBefore(end)?!time.isBefore(start)&&time.isBefore(end):
                !time.isBefore(start)||time.isBefore(end);
        } catch (RuntimeException ignored) { return false; }
    }
}
