package fit.ritm.daily;
import java.time.*;

public class NoticeTimeTest {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Unexpected reminder time");
    }

    public static void main(String[] args) {
        ZoneId zone=ZoneId.of("Europe/Moscow");
        long noon=LocalDateTime.parse("2026-03-02T12:00").atZone(zone).toInstant().toEpochMilli();
        check(NoticeTime.next(noon,zone,"","13:00","1","")==noon+3_600_000L);
        check(NoticeTime.next(noon,zone,"","12:00","1","")==noon+7*86_400_000L);
        check(NoticeTime.next(noon,zone,"","13:00","12","2026-03-02")==noon+25*3_600_000L);
        check(NoticeTime.next(noon,zone,"2026-03-02","07:00","","")==0);
        check(NoticeTime.next(noon,zone,"2026-03-03","07:00","","")==noon+19*3_600_000L);
        check(NoticeTime.next(noon,ZoneId.of("UTC"),"2026-03-02","13:00","","")==noon+4*3_600_000L);
        check(NoticeTime.next(noon,zone,"","10:00","","")==0);
        check(NoticeTime.next(noon,zone,"","13:00","1","2026-03-02,2026-03-09")==noon+14*86_400_000L+3_600_000L);
        check(NoticeTime.next(noon,zone,"","26:00","12345","")==0);
        check(NoticeTime.quiet(noon,zone,"12:00","13:00"));
        check(!NoticeTime.quiet(noon,zone,"00:00","12:00"));
        check(NoticeTime.quiet(noon-5*3_600_000L,zone,"22:00","08:00"));
        check(!NoticeTime.quiet(noon,zone,"22:00","08:00"));
        check(!NoticeTime.quiet(noon,zone,"00:00","00:00"));
        System.out.println("Calendar and quiet hours OK");
    }
}
