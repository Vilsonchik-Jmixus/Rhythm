package fit.ritm.daily;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import java.io.*;
import java.net.URL;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class Voice {
 private final Main a;
 private final Handler ui=new Handler(Looper.getMainLooper());
 private final Runnable timeout=this::stop;
 private MediaRecorder recorder;
 private RandomAccessFile audio;
 private String id,token,key;
 private volatile int generation;
 private boolean waiting;

 Voice(Main a){this.a=a;}
 boolean recording(){return recorder!=null;}

 void start(String profile,String request){
  if(token!=null){a.emit("dictated",request,"");return;}
  id=profile;token=request;
  if(!a.unlocked||!a.valid(id)){fail();return;}
  key=a.voiceKey(id);
  if(!key.startsWith("sk-")){fail();return;}
  if(a.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)begin();
  else try{
   waiting=true;
   a.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},86);
  }catch(Exception e){fail();}
 }
 void permission(boolean ok){
  if(!waiting)return;
  waiting=false;
  if(!ok||!a.unlocked){fail();return;}
  begin();
 }
 private void begin(){
  try{
   File file=File.createTempFile("voice-",".m4a",a.getCacheDir());
   // Keep only an open descriptor. A process death also discards the recording.
   try{audio=new RandomAccessFile(file,"rw");}
   finally{if(!file.delete())throw new IOException();}
   MediaRecorder r=recorder=new MediaRecorder();
   r.setAudioSource(MediaRecorder.AudioSource.MIC);
   r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
   r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
   r.setAudioSamplingRate(16000);
   r.setAudioEncodingBitRate(64000);
   r.setOutputFile(audio.getFD());
   r.setMaxDuration(60000);
   r.setOnInfoListener((m,what,extra)->{
    if(m==recorder&&what==MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED)stop();
   });
   r.setOnErrorListener((m,what,extra)->{if(m==recorder)fail();});
   r.prepare();r.start();
   ui.postDelayed(timeout,59900);
   a.emit("recording",token,"start");
  }catch(Exception e){fail();}
 }
 private void release(){
  ui.removeCallbacks(timeout);
  if(recorder!=null){
   try{recorder.release();}catch(Exception ignored){}
   recorder=null;
  }
 }
 void cancel(){
  generation++;
  release();
  if(audio!=null)try{audio.close();}catch(IOException ignored){}
  audio=null;waiting=false;
  if(token!=null)a.emit("recording",token,"stop");
  id=token=key=null;
 }
 private void fail(){
  String t=token;cancel();
  if(t!=null)a.emit("dictated",t,"");
 }
 void stop(){
  if(!recording())return;
  if(!a.unlocked){cancel();return;}
  try{recorder.stop();}catch(RuntimeException e){fail();return;}
  release();
  a.emit("recording",token,"stop");
  final RandomAccessFile clip=audio;audio=null;
  final int job=generation;
  final String profile=id,secret=key;
  new Thread(()->{
   String text="";
   try(RandomAccessFile f=clip){
    long length=f.length();
    if(length>0&&length<=1500000&&job==generation&&secret.equals(a.voiceKey(profile))){
     byte[] bytes=new byte[(int)length];f.seek(0);f.readFully(bytes);
     text=upload(bytes,secret,job);
    }
   }catch(Exception ignored){}
   final String result=text;
   ui.post(()->{
    if(job!=generation)return;
    String t=token;id=token=key=null;
    a.emit("dictated",t,a.unlocked&&secret.equals(a.voiceKey(profile))?result:"");
   });
  }).start();
 }
 private String upload(byte[] bytes,String secret,int job)throws Exception{
  String base="https://api.openai.com";
  HttpsURLConnection c=(HttpsURLConnection)new URL(base+"/v1/audio/transcriptions").openConnection();
  try{
   String b="ritm"+UUID.randomUUID();
   byte[] head=("--"+b+"\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\ngpt-transcribe\r\n"+
     "--"+b+"\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voice.m4a\"\r\nContent-Type: audio/mp4\r\n\r\n").getBytes("UTF-8");
   byte[] tail=("\r\n--"+b+"--\r\n").getBytes("UTF-8");
   c.setInstanceFollowRedirects(false);c.setUseCaches(false);
   c.setConnectTimeout(12000);c.setReadTimeout(45000);
   c.setRequestMethod("POST");c.setDoOutput(true);
   c.setRequestProperty("Authorization","Bearer "+secret);
   c.setRequestProperty("Content-Type","multipart/form-data; boundary="+b);
   c.setFixedLengthStreamingMode(head.length+bytes.length+tail.length);
   if(job!=generation||!a.unlocked)return "";
   try(OutputStream out=c.getOutputStream()){
    if(job!=generation||!a.unlocked)return "";
    out.write(head);out.write(bytes);out.write(tail);
   }
   if(c.getResponseCode()!=200)return "";
   return new JSONObject(new String(Main.bytes(c.getInputStream(),131072),"UTF-8")).getString("text").trim();
  }finally{c.disconnect();}
 }
}
