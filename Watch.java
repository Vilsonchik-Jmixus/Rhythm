package fit.ritm.daily;

import android.health.connect.*;
import android.health.connect.datatypes.*;
import android.os.OutcomeReceiver;
import java.time.*;
import org.json.JSONObject;

final class Watch {
 static final String[] PERMS={"STEPS","SLEEP","EXERCISE","HEART_RATE","ACTIVE_CALORIES_BURNED"};
 static String permission(int i){return "android.permission.health.READ_"+PERMS[i];}
 static void sync(Main a,String token,String date){
  try{
   HealthConnectManager m=a.getSystemService(HealthConnectManager.class);
   if(m==null)throw new Exception();
   LocalDate day=LocalDate.parse(date);
   ZoneId zone=ZoneId.systemDefault();
   TimeInstantRangeFilter range=new TimeInstantRangeFilter.Builder()
    .setStartTime(day.atStartOfDay(zone).toInstant()).setEndTime(day.plusDays(1).atStartOfDay(zone).toInstant()).build();
   new Chain(a,m,token,range).next();
  }catch(Exception e){a.emit("watchResult",token,"");}
 }
 static class Chain{
  Main a;HealthConnectManager m;String token;TimeInstantRangeFilter range;
  int i=0;JSONObject result=new JSONObject();
  Chain(Main a,HealthConnectManager m,String t,TimeInstantRangeFilter r){this.a=a;this.m=m;token=t;range=r;}
  void next(){
   while(i<5&&a.checkSelfPermission(permission(i))!=0)i++;
   switch(i++){
    case 0:read(StepsRecord.STEPS_COUNT_TOTAL,"steps",1);break;
    case 1:read(SleepSessionRecord.SLEEP_DURATION_TOTAL,"sleep",3600000);break;
    case 2:read(ExerciseSessionRecord.EXERCISE_DURATION_TOTAL,"minutes",60000);break;
    case 3:read(HeartRateRecord.BPM_AVG,"pulse",1);break;
    case 4:read(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL,"kcal",1000);break;
    default:a.emit("watchResult",token,result.toString());
   }
  }
  <T> void read(AggregationType<T> type,String field,double scale){
   try{
    AggregateRecordsRequest<T> req=new AggregateRecordsRequest.Builder<T>(range).addAggregationType(type).build();
    m.aggregate(req,a.getMainExecutor(),new OutcomeReceiver<AggregateRecordsResponse<T>,HealthConnectException>(){
     public void onResult(AggregateRecordsResponse<T> data){
      try{
       T n=data.get(type);
       if(n!=null){
        double value=n instanceof Number?((Number)n).doubleValue():((android.health.connect.datatypes.units.Energy)n).getInCalories();
        result.put(field,Math.round(10*value/scale)/10.0);
       }
      }catch(Exception ignored){}
      next();
     }
     public void onError(HealthConnectException e){next();}
    });
   }catch(Exception e){next();}
  }
 }
}
