package fit.ritm.daily;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** The ordinary alarm stays available if permission changes while the app is closed. */
final class ReminderDelivery {
 private ReminderDelivery(){}

 static boolean allowed(Context c){
  if(Build.VERSION.SDK_INT<31)return true;
  try{return c.getSystemService(AlarmManager.class).canScheduleExactAlarms();}
  catch(SecurityException ignored){return false;}
 }

 static boolean install(Context c,long next,boolean requested){
  AlarmManager alarms=c.getSystemService(AlarmManager.class);
  Intent intent=new Intent(c,Main.Reminder.class);
  PendingIntent normal=PendingIntent.getBroadcast(c,900,intent,PendingIntent.FLAG_IMMUTABLE);
  PendingIntent precise=PendingIntent.getBroadcast(c,901,intent,PendingIntent.FLAG_IMMUTABLE);
  alarms.cancel(normal);
  alarms.cancel(precise);
  if(next==Long.MAX_VALUE)return false;
  boolean active=false;
  if(requested&&allowed(c)){
   try{
    alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,precise);
    active=true;
   }catch(SecurityException ignored){
    // Access can be revoked between checking and calling the OS.
   }
  }
  // The earlier receiver cancels both requests and advances the same cursor.
  // If exact access disappears while idle, the inexact alarm is already present.
  long fallback=active&&next<Long.MAX_VALUE-60000?next+60000:next;
  alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,fallback,normal);
  return active;
 }
}
