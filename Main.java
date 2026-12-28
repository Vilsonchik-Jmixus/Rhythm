package fit.ritm.daily;
import android.app.*;
import android.content.*;
import android.webkit.*;
import android.security.keystore.*;
import android.util.*;
import android.widget.*;
import android.view.*;
import android.net.Uri;
import android.graphics.*;
import android.os.Build;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Calendar;
import java.time.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;

public class Main extends Activity {
 WebView w;
 static final String ALIAS="ritm.storage.v1";
 static final String[] TITLES={"Пора немного подвигаться","Время тренировки","Время для английского","Время программировать","Как прошёл день?","Запланирована встреча","Фокус завершён","Время для своей цели","Доброе утро! Какой у тебя план на сегодня?","Как идёт день? Выберем следующее занятие?","Время для фото прогресса",
  "Английский в Duolingo · откроем урок?", "Математика в Duolingo · попробуем один урок?",
  "Шахматы в Duolingo · сыграем?", "Музыка в Duolingo · время практики?",
  "Время для дела из плана", "У тебя напоминание о заметке", "Загляни в свой план", "Время для короткого занятия", "Что сегодня по настроению? Выберем предмет."};
 public void onCreate(android.os.Bundle b){
  super.onCreate(b);
  launchHandled=b!=null&&b.getBoolean("launchHandled",false);
  getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE,WindowManager.LayoutParams.FLAG_SECURE);
  getWindow().setStatusBarColor(0xff080a0f);
  getWindow().setNavigationBarColor(0xff10131a);
  w=new WebView(this); w.setBackgroundColor(0xff080a0f);
  WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setAllowFileAccess(false);
  s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
  s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  w.setWebViewClient(new LocalAssets(this){
   @Override public void onPageFinished(WebView v,String url){ready=true;showNotice();}
  });
  w.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onJsConfirm(WebView view,String url,String message,JsResult result){
    if(!unlocked||isFinishing()||isDestroyed()||confirmation!=null){
     result.cancel();return true;
    }
    AlertDialog dialog=new AlertDialog.Builder(Main.this)
     .setTitle("Rhythm")
     .setMessage(message)
     .setPositiveButton("Продолжить",(d,k)->result.confirm())
     .setNegativeButton("Отмена",(d,k)->result.cancel())
     .setOnCancelListener(d->result.cancel()).create();
    dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    dialog.setOnDismissListener(d->{if(confirmation==dialog)confirmation=null;});
    confirmation=dialog;
    dialog.show();
    return true;
   }
  });
  w.addJavascriptInterface(this,"Ritm");
  w.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  w.setSaveEnabled(false);
  w.setVisibility(View.INVISIBLE);
  FrameLayout root=new FrameLayout(this);root.setBackgroundColor(0xff080a0f);
  root.addView(w);
  lock=new Button(this);lock.setText("Rhythm   /   Разблокировать");lock.setTextColor(0xff41e4ce);
  lock.setBackgroundColor(0xff141820);
  lock.setOnClickListener(v->{checkingLock=false;unlock();});
  root.addView(lock,new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER));
  setContentView(root);
  ReefWidget.publishShortcuts(this);
  if(b==null)new File(getCacheDir(),"photo.jpg").delete();
 }

 volatile boolean unlocked;
 boolean checkingLock,started,ready,launchHandled;
 @Override protected void onSaveInstanceState(android.os.Bundle state){
  super.onSaveInstanceState(state);
  // Persist one bit, never the active profile, note, or pending action.
  state.putBoolean("launchHandled",launchHandled);
 }
 @JavascriptInterface public boolean active(){return unlocked;}
 protected void onNewIntent(Intent i){
  super.onNewIntent(i);setIntent(i);launchHandled=false;showNotice();
 }
 void showNotice(){
  if(!ready||!unlocked||launchHandled)return;
  launchHandled=true;
  // A task restored from Recents may include its original shortcut or notification.
  // Never replay it after process death. A new tap will arrive via onNewIntent.
  if((getIntent().getFlags()&Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)!=0)return;
  String home=ReefWidget.destination(getIntent().getAction());
  if(!home.isEmpty())getIntent().setAction(Intent.ACTION_MAIN);
  int id=getIntent().getIntExtra("notice",-1);
  String ref=getIntent().getStringExtra("noticeRef");
  long at=getIntent().getLongExtra("noticeAt",0);
  int action=getIntent().getIntExtra("noticeAction",0);
  getIntent().removeExtra("noticeAction");
  getIntent().removeExtra("noticeAt");
  getIntent().removeExtra("notice");
  getIntent().removeExtra("noticeRef");
  // A launch intent can only open a review. Mutations need another tap after unlock.
  if(id>=0&&id<TITLES.length)emit("openNotice",""+id,noticeRef(ref),at,action>=1&&action<=3?action:0);
  else if(!home.isEmpty())emit("openHomeAction",home,"");
 }
 AlertDialog keyDialog,confirmation;
 Button lock;
 final Voice voice=new Voice(this);
 final ReefSpeech reader=new ReefSpeech(this);
 @JavascriptInterface public void pinReef(){
  runOnUiThread(()->{
   if(unlocked&&!ReefWidget.requestPin(this))emit("showWidgetGuide","","");
  });
 }
 @JavascriptInterface public void readAloud(String token,String text){runOnUiThread(()->reader.start(token,text));}
 @JavascriptInterface public void stopReading(){runOnUiThread(reader::stop);}
 @JavascriptInterface public void transcribe(String id,String token){runOnUiThread(()->voice.start(id,token));}
 @JavascriptInterface public void finishVoice(){runOnUiThread(voice::stop);}
 @JavascriptInterface public void discardVoice(){runOnUiThread(voice::cancel);}
 protected void onDestroy(){reader.stop();voice.cancel();super.onDestroy();}
 long pausedAt=-1;
 // Permission results can arrive before onResume. Wait for the foreground instead of a fixed delay.
 private Boolean microphoneGranted;
 private long microphoneResultAt;
 private void handleMicrophoneResult(){
  if(microphoneGranted==null||!unlocked||!hasWindowFocus())return;
  boolean granted=microphoneGranted;
  microphoneGranted=null;
  if(android.os.SystemClock.elapsedRealtime()-microphoneResultAt>15000){
   voice.cancel();emit("voiceCancelled","","");return;
  }
  voice.permission(granted);
 }
 @Override public void onWindowFocusChanged(boolean focused){
  super.onWindowFocusChanged(focused);
  if(focused)handleMicrophoneResult();
 }
 protected void onResume(){
  super.onResume();
  if(!unlocked&&!checkingLock){
   if(pausedAt>=0&&android.os.SystemClock.elapsedRealtime()-pausedAt<300000&&!getSystemService(KeyguardManager.class).isDeviceLocked())open();
   else {pausedAt=-1;unlock();}
  }
 }
 protected void onPause(){
  super.onPause();
  if(unlocked){
   pausedAt=android.os.SystemClock.elapsedRealtime();
   reader.stop();
   if(voice.recording()){voice.cancel();emit("voiceCancelled","","");}
   unlocked=false;
   if(keyDialog!=null)keyDialog.dismiss();
   if(confirmation!=null)confirmation.cancel();
   w.setVisibility(View.INVISIBLE);
   lock.setVisibility(View.VISIBLE);
  }
 }
 void unlock(){
  KeyguardManager km=getSystemService(KeyguardManager.class);
  if(!km.isDeviceSecure()){
   lock.setText("Настрой блокировку экрана в Android\nЗатем нажми здесь для входа");
   return;
  }
  Intent i=km.createConfirmDeviceCredentialIntent("Rhythm","Подтверди вход в личный дневник");
  if(i!=null){
   checkingLock=true;
   try{startActivityForResult(i,90);}catch(Exception e){checkingLock=false;}
  }
 }
 void open(){
  // A force-stop may have removed the OS alarm without changing the saved list.
  unlocked=true;
  if(!started)schedule(this,true);else refreshDelivery(this);
  showNotice();if(ready)emit("resumed","","");
  lock.setVisibility(View.GONE);w.setVisibility(View.VISIBLE);
  if(!started){started=true;w.loadUrl(LocalAssets.HOME);}
  handleMicrophoneResult();
  if(installOnReturn){
   installOnReturn=false;
   if(getPackageManager().canRequestPackageInstalls())install();
   else emit("updateStatus","","Разрешение на установку не получено.");
  }
 }

 public void onBackPressed(){if(!unlocked){moveTaskToBack(true);return;}w.evaluateJavascript("window.back&&back()",null);}
 @JavascriptInterface public void closeApp(){runOnUiThread(()->moveTaskToBack(true));}
 void emit(String name,String id,String val){emit(name,id,val,0);}
 void emit(String name,String id,String val,long when){emit(name,id,val,when,0);}
 void emit(String name,String id,String val,long when,int action){
  String args=JSONObject.quote(id)+","+JSONObject.quote(val)+(when>0?","+when+(action>0?","+action:""):"");
  runOnUiThread(()->{if(!isDestroyed())w.evaluateJavascript("window."+name+"&&window."+name+"("+args+")",null);});
 }
 synchronized SecretKey secret() throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
  KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
  gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
   .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
  return gen.generateKey();
 }
 AtomicFile file(String name){return new AtomicFile(new File(getFilesDir(),name));}
 synchronized boolean write(String name,String value){
  AtomicFile f=file(name);
  try{
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,secret());
   c.updateAAD(name.getBytes("UTF-8"));
   byte[] body=c.doFinal(value.getBytes("UTF-8"));
   FileOutputStream out=f.startWrite();
   try{out.write(c.getIV());out.write(body);f.finishWrite(out);}
   catch(Exception e){f.failWrite(out);return false;}
   return true;
  }catch(Exception e){return false;}
 }
 synchronized String read(String name){
  try{
   byte[] a=file(name).readFully();
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
   c.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,a,0,12));
   c.updateAAD(name.getBytes("UTF-8"));
   return new String(c.doFinal(a,12,a.length-12),"UTF-8");
  }catch(FileNotFoundException e){return "";}catch(Exception e){return "ERROR";}
 }
 @JavascriptInterface public String load(){return read("journal");}
 @JavascriptInterface public boolean save(String data){return write("journal",data);}
 boolean valid(String id){return id!=null&&id.matches("[a-z0-9]{5,40}");}
 // The encrypted journal is committed before cleaning up files specific to this profile.
 @JavascriptInterface public synchronized boolean removeProfile(String id){
  if(!unlocked||!valid(id)||transferring||voice.recording())return false;
  try{
   JSONObject journal=new JSONObject(read("journal"));
   if(!id.equals(journal.optString("active")))return false;
   JSONArray users=journal.getJSONArray("users");
   java.util.Set<String> photos=new java.util.HashSet<>(),kept=new java.util.HashSet<>();
   int selected=-1;
   for(int i=0;i<users.length();i++){
    JSONObject u=users.getJSONObject(i);
    boolean deleting=id.equals(u.getString("id"));
    if(deleting){if(selected!=-1)return false;selected=i;}
    JSONObject days=u.getJSONObject("days");
    java.util.Iterator<String> dates=days.keys();
    while(dates.hasNext()){
     String snap=days.getJSONObject(dates.next()).optString("snap");
     if(valid(snap))(deleting?photos:kept).add(snap);
    }
   }
   if(selected<0)return false;
   users.remove(selected);
   journal.put("active","");
   if(!write("journal",journal.toString()))return false;
   file("links"+id).delete();
   file("api"+id).delete();
   photos.removeAll(kept);
   for(String photo:photos)file("snap"+photo).delete();
   clearNotices();
   return true;
  }catch(Exception e){return false;}
 }
  private final Connections keys=new Connections(this);
  @JavascriptInterface public String connections(String id){return unlocked?keys.summary(id):"{}";}
  @JavascriptInterface public void addConnection(String id,String type,String name,String url){
   runOnUiThread(()->keys.prompt(id,type,name,url));
  }
  @JavascriptInterface public boolean changeConnection(String id,String action,String key){
   return keys.change(id,action,key);
  }
  @JavascriptInterface public boolean targetShop(String id){
   JSONObject active=keys.current(id,"chat");
   return active!=null&&"target".equals(active.optString("type"));
  }
  @JavascriptInterface public boolean connected(String id){return keys.current(id,"chat")!=null;}
  String voiceKey(String id){return keys.key(id,"voice");}
  @JavascriptInterface public void duolingo(){
   runOnUiThread(()->{
    if(!unlocked)return;
    try{
     Intent i=getPackageManager().getLaunchIntentForPackage("com.duolingo");
     if(i==null) i=new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.duolingo.com/learn"));
     startActivity(i);
    }catch(Exception e){emit("duoUnavailable","","");}
   });
  }
  String selection="";
 @JavascriptInterface public void pick(String token){
  runOnUiThread(()->{
   selection=token;
   Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
    .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/*","application/pdf"});
   try{startActivityForResult(pick,12);}catch(Exception e){emit("picked",token,"");}
  });
 }
 static byte[] bytes(InputStream in,int limit)throws Exception{
  try(InputStream stream=in;ByteArrayOutputStream o=new ByteArrayOutputStream()){
   byte[] buf=new byte[16384];int n;
   while((n=stream.read(buf))!=-1){if(o.size()+n>limit)throw new IOException();o.write(buf,0,n);}
   return o.toByteArray();
  }
 }
 @JavascriptInterface public void checkBalance(String id,String token){
  if(!valid(id)||!unlocked)return;
  new Thread(()->{
   HttpsURLConnection c=null;
   try{
    String key=keys.key(id,"chat");
    if(!targetShop(id)||!key.startsWith("gk-"))throw new IOException();
    c=(HttpsURLConnection)new URL("https://target-app.shop/check?key="+URLEncoder.encode(key,"UTF-8")).openConnection();
    c.setUseCaches(false);c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(15000);
    c.setRequestProperty("Cache-Control","no-store");c.setRequestProperty("Accept","application/json");
    if(c.getResponseCode()!=200)throw new IOException();
    JSONObject data=new JSONObject(new String(bytes(c.getInputStream(),300000),"UTF-8"));
    JSONObject out=new JSONObject();
    long left=data.optLong("balance",data.optLong("tokens_left",-1));
    boolean unlimited=data.has("credit_limit")&&data.isNull("credit_limit");
    if(!unlimited&&left<0)throw new IOException();
    out.put("left",left);out.put("unlimited",unlimited);
    out.put("spent",data.optLong("spent_tokens_24h",-1));
    String status=data.optString("status","active");out.put("active","active".equalsIgnoreCase(status)||"1".equals(status)||"true".equals(status));
    if(key.equals(keys.key(id,"chat")))emit("balanceResult",token,out.toString());
   }catch(Exception e){emit("balanceResult",token,"");}
   finally{if(c!=null)c.disconnect();}
  }).start();
 }
 @JavascriptInterface public void balanceSite(){
  runOnUiThread(()->{
   try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://target-app.shop/check")));}
   catch(Exception ignored){}
  });
 }
 String voiceToken="";
 @JavascriptInterface public void dictate(String token){
  runOnUiThread(()->{
   if(!unlocked||!voiceToken.isEmpty())return;
   voiceToken=token;
   Intent i=new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
   i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
   i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE,"ru-RU");
   i.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
   i.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT,"Продиктуй сообщение для Рифа");
   try{startActivityForResult(i,73);}catch(Exception e){voiceToken="";emit("dictated",token,"");}
  });
 }
 @JavascriptInterface public void catalog(String token){
  new Thread(()->{
   HttpsURLConnection c=null;
   try{
    c=(HttpsURLConnection)new URL("https://api.target-app.shop/v1/models").openConnection();
    c.setInstanceFollowRedirects(false);c.setConnectTimeout(9000);c.setReadTimeout(9000);
    JSONArray models=new JSONObject(new String(bytes(c.getInputStream(),500000),"UTF-8")).getJSONArray("data"),ids=new JSONArray();
    for(int i=0;i<models.length()&&i<300;i++)ids.put(models.getJSONObject(i).getString("id"));
    emit("catalogResult",token,ids.toString());
   }catch(Exception e){emit("catalogResult",token,"[]");}finally{if(c!=null)c.disconnect();}
  }).start();
 }
 protected void onActivityResult(int request,int result,Intent intent){
  super.onActivityResult(request,result,intent);
  if(request==73){
   java.util.ArrayList<String> lines=result==RESULT_OK&&intent!=null?intent.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS):null;
   if(result==RESULT_OK)emit("dictated",voiceToken,lines==null||lines.isEmpty()?"":lines.get(0));
   else emit("voiceCancelled",voiceToken,"");
   voiceToken="";return;
  }
  if(request==51||request==52){
   if(pass!=null&&intent!=null&&result==RESULT_OK)handleTransfer(intent.getData(),request==52);
   else endTransfer("cancel");
   return;
  }
  if(request==90){
   if(result==RESULT_OK){checkingLock=false;open();}
   return;
  }
  if(request==13){
   revokeUriPermission(share("photo.jpg"),3);
   if(result!=RESULT_OK){new File(getCacheDir(),"photo.jpg").delete();return;}
   intent=new Intent().setData(share("photo.jpg"));
  }else if(request!=12||result!=RESULT_OK||intent==null)return;
  String token=selection;Uri u=intent.getData();
  new Thread(()->{
   try{
    if(u==null||!"content".equals(u.getScheme()))throw new IOException();
    byte[] b;
    try{b=bytes(getContentResolver().openInputStream(u),request==13?20000000:6000000);}
    finally{if(request==13)new File(getCacheDir(),"photo.jpg").delete();}
    boolean pdf=new String(b,0,5,"US-ASCII").equals("%PDF-");
    if(!pdf){
     BitmapFactory.Options op=new BitmapFactory.Options();op.inJustDecodeBounds=true;
     BitmapFactory.decodeByteArray(b,0,b.length,op);
     if(op.outWidth<1||op.outHeight<1)throw new IOException();
     op.inJustDecodeBounds=false;op.inSampleSize=1;
     while(Math.max(op.outWidth,op.outHeight)/op.inSampleSize>2048)op.inSampleSize*=2;
     Bitmap bmp=BitmapFactory.decodeByteArray(b,0,b.length,op);
     try{
      android.media.ExifInterface exif=new android.media.ExifInterface(new ByteArrayInputStream(b));
      int orientation=exif.getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION,1);
      Matrix rotate=new Matrix();
      if(orientation==3||orientation==4)rotate.postRotate(180);
      if(orientation==6||orientation==5)rotate.postRotate(90);
      if(orientation==8||orientation==7)rotate.postRotate(270);
      if(orientation==2||orientation==4||orientation==5||orientation==7)rotate.postScale(-1,1);
      if(!rotate.isIdentity()){
       Bitmap fixed=Bitmap.createBitmap(bmp,0,0,bmp.getWidth(),bmp.getHeight(),rotate,true);
       if(fixed!=bmp)bmp.recycle();bmp=fixed;
      }
     }catch(IOException ignored){}
     ByteArrayOutputStream out=new ByteArrayOutputStream();
     bmp.compress(Bitmap.CompressFormat.JPEG,88,out);bmp.recycle();b=out.toByteArray();
    }
    emit("picked",token,(pdf?"data:application/pdf;base64,":"data:image/jpeg;base64,")+Base64.encodeToString(b,Base64.NO_WRAP));
   }catch(Exception e){emit("picked",token,"");}
  }).start();
 }
 @JavascriptInterface public void ask(String id,String token,String payload){
  if(!valid(id))return;
  new Thread(()->{
   HttpsURLConnection con=null;
   try{
     JSONObject account=keys.current(id,"chat");
     if(account==null||!unlocked){emit("failure",token,"Выбери ключ в настройках.");return;}
     String key=account.getString("key");
     boolean target=!"openai".equals(account.getString("type"));
     con=(HttpsURLConnection)new URL(account.getString("url")).openConnection();
     con.setUseCaches(false);
    con.setInstanceFollowRedirects(false);con.setConnectTimeout(20000);con.setReadTimeout(110000);
    con.setDoOutput(true);con.setRequestMethod("POST");
    con.setRequestProperty("Authorization","Bearer "+key);con.setRequestProperty("Content-Type","application/json");
    JSONObject request=new JSONObject(payload);
     if(target!=request.optBoolean("compatible")||!account.getString("id").equals(request.optString("connection"))){
      emit("failure",token,"Провайдер изменился. Открой чат заново.");return;
     }
     request.remove("compatible");request.remove("connection");
    byte[] data=request.toString().getBytes(StandardCharsets.UTF_8);con.setFixedLengthStreamingMode(data.length);
    try(OutputStream out=con.getOutputStream()){out.write(data);}
    int code=con.getResponseCode();
    if(code!=200){
     emit("failure",token,(target?"Сервис • ":"OpenAI • ")+code+" · "+(code==401?"Ключ отклонён":code==429||code==402?"Проверьте баланс и лимиты":code==403?"Нет доступа к сервису или модели":code==400?"Проверьте модель, выберите авто для рассуждений и повторите без вложения":"Не удалось получить ответ"));return;
    }
    JSONObject response=new JSONObject(new String(bytes(con.getInputStream(),2000000),"UTF-8"));
    if(target){
     String answer=response.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content");
     emit("answer",token,answer);return;
    }
    JSONArray output=response.getJSONArray("output");
    for(int j=0;j<output.length();j++){
     JSONArray parts=output.getJSONObject(j).optJSONArray("content");if(parts==null)continue;
     for(int k=0;k<parts.length();k++){
      JSONObject part=parts.getJSONObject(k);
      if("output_text".equals(part.optString("type"))){emit("answer",token,part.getString("text"));return;}
      if(part.has("refusal")){emit("failure",token,part.getString("refusal"));return;}
     }
    }
    emit("failure",token,"Ответ не завершён. Попробуйте сократить запрос.");
   }catch(Exception e){emit("failure",token,"Ответ не получен. Проверьте интернет и доступность API.");}
   finally{if(con!=null)con.disconnect();}
  }).start();
 }
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("alarms",0);}
 @JavascriptInterface public boolean allowed(){
  NotificationManager n=getSystemService(NotificationManager.class);
  NotificationChannel channel=n.getNotificationChannel("daily");
  return n.areNotificationsEnabled() && (channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);
 }
 @JavascriptInterface public void permit(){
  runOnUiThread(()->{
   try {
    if(Build.VERSION.SDK_INT>=33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0
       && (!prefs(this).getBoolean("asked",false)||shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS"))) {
     prefs(this).edit().putBoolean("asked",true).apply();
     requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
    } else {
     NotificationChannel channel=getSystemService(NotificationManager.class).getNotificationChannel("daily");
     Intent i=new Intent(channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE
       ?android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS:android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
     i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName());
     i.putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,"daily");
     startActivity(i);
    }
   } catch(Exception e){emit("notificationAccess","","off");}
  });
 }
 @JavascriptInterface public boolean preciseAccess(){return unlocked&&ReminderDelivery.allowed(this);}
 @JavascriptInterface public long nextSignal(){
  if(!unlocked)return 0;
  long at=prefs(this).getLong("due",0);
  return at==Long.MAX_VALUE?0:at;
 }
 @JavascriptInterface public void askForPrecision(){
  if(Build.VERSION.SDK_INT<31||!unlocked)return;
  runOnUiThread(()->{
   if(!unlocked)return;
   try{
    Intent page=new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
    page.setData(Uri.fromParts("package",getPackageName(),null));
    startActivity(page);
   }catch(RuntimeException ignored){emit("precisionUnavailable","","");}
  });
 }
 static synchronized void refreshDelivery(Context context){
  SharedPreferences state=prefs(context);
  if(state.getBoolean("preciseRequested",false)&&state.getBoolean("preciseActive",false)!=ReminderDelivery.allowed(context))schedule(context,true);
 }
 @JavascriptInterface public void plan(String json){
  replaceSchedule(this,json,true);
 }
 static synchronized void replaceSchedule(Context c,String json,boolean handleDue){
  SharedPreferences sp=prefs(c);
  if(json.equals(sp.getString("items","")))return;
  // Refreshes can run between the requested time and Android's inexact delivery.
  long due=sp.getLong("due",0);
  if(handleDue&&due>0&&due<=System.currentTimeMillis())schedule(c,true);
  sp.edit().putString("items",json).apply();
  schedule(c,false);
 }
 static String noticeRef(String ref){
  return ref!=null&&ref.matches("[a-z0-9]{5,40}")?ref:"";
 }
 static boolean dailyAction(int id){
  return id>=11&&id<=16||id==18||id==19;
 }
 static PendingIntent noticeTap(Context c,int id,String ref,long when,int choice){
  // Android does not distinguish pending intents by extras alone.
  Intent open=new Intent(c,Main.class)
   .setAction(c.getPackageName()+".NOTICE."+id+"."+ref+"."+when+"."+choice)
   .putExtra("notice",id).putExtra("noticeRef",ref).putExtra("noticeAt",when).putExtra("noticeAction",choice);
  return PendingIntent.getActivity(c,id,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 }
 static void notifyNow(Context c,int id,String ref,long when){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  n.createNotificationChannel(new NotificationChannel("daily","Ритм дня",NotificationManager.IMPORTANCE_DEFAULT));
  if(!n.areNotificationsEnabled())return;
  int icon=c.getResources().getIdentifier("icon","drawable",c.getPackageName());
  Notification.Builder card=new Notification.Builder(c,"daily").setSmallIcon(icon)
   .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
   .setContentTitle("Риф  ·  Rhythm").setContentText(TITLES[id])
   .setTimeoutAfter(3*60*60*1000L).setAutoCancel(true).setContentIntent(noticeTap(c,id,ref,when,0));
  if(dailyAction(id)&&when>0&&!ref.isEmpty()){
   card.setPublicVersion(new Notification.Builder(c,"daily").setSmallIcon(icon)
    .setContentTitle("Rhythm").setContentText(id==16?"Напоминание из дневника":"Время для дела из плана").build());
   card.getExtras().putLong("fit.ritm.daily.at",when);
   String[] names=id==16?new String[]{"Открыть","Через час","Снять сигнал"}:
      new String[]{"Начать","Через час","Пропустить"};
   for(int choice=id==19?2:1;choice<=3;choice++){
    Notification.Action.Builder action=new Notification.Action.Builder(
     android.graphics.drawable.Icon.createWithResource(c,icon),names[choice-1],noticeTap(c,id,ref,when,choice));
    if(Build.VERSION.SDK_INT>=31)action.setAuthenticationRequired(true);
    card.addAction(action.build());
   }
  }
  try{n.notify(ref.isEmpty()?null:ref,id,card.build());}catch(SecurityException ignored){}
 }
 @JavascriptInterface public void reviewedNotice(String ref,long when){
  if(!unlocked||noticeRef(ref).isEmpty()||when<=0)return;
  // Only clear the occurrence that was reviewed, never a later one with the same tag.
  NotificationManager n=getSystemService(NotificationManager.class);
  try{
   for(android.service.notification.StatusBarNotification item:n.getActiveNotifications()){
    if(dailyAction(item.getId())&&ref.equals(item.getTag())&&
       item.getNotification().extras.getLong("fit.ritm.daily.at",0)==when)n.cancel(ref,item.getId());
   }
  }catch(SecurityException ignored){}
 }
 @JavascriptInterface public void clearNotices(){
  if(unlocked){
   replaceSchedule(this,"[]",false);
   getSystemService(NotificationManager.class).cancelAll();
  }
 }
 @JavascriptInterface public void sampleNotice(){
  if(unlocked&&allowed())notifyNow(this,17,"",0);
 }
 static synchronized void schedule(Context c,boolean show){
  boolean preciseRequested=false;
  SharedPreferences sp=prefs(c);
  long now=System.currentTimeMillis(),next=Long.MAX_VALUE;
  long due=sp.getLong("due",0);
  long floor=show&&due>0&&due<=now?Math.max(now-3600000,due-1):now;
  java.util.Map<String,Long> fire=new java.util.LinkedHashMap<>();
  ZoneId zone=ZoneId.systemDefault();
  try{
   JSONArray list=new JSONArray(sp.getString("items","[]"));
   for(int i=0;i<list.length();i++){
    JSONObject item=list.optJSONObject(i);
    if(item==null)continue;
    int type=item.optInt("type",-1);
    if(type<0||type>=TITLES.length)continue;
    // Timers are absolute. Appointments, tasks and repeating reminders follow local time.
    long at=item.optLong("at",0);
    String date=item.optString("date"),time=item.optString("time"),days=item.optString("days"),skip=item.optString("skip");
    if(!time.isEmpty()) at=NoticeTime.next(floor,zone,date,time,days,skip);
    if(at>floor&&at<=now&&!NoticeTime.quiet(now,zone,item.optString("quietStart"),item.optString("quietEnd"))){
     String ref=noticeRef(item.optString("ref",""));
     fire.put(type+":"+ref,at);
    }
    if(at<=now&&!time.isEmpty()&&date.isEmpty()) at=NoticeTime.next(now,zone,date,time,days,skip);
    if(at>now&&at<next){next=at;preciseRequested=item.optBoolean("precise",false);}
   }
  }catch(Exception ignored){}
  boolean active=ReminderDelivery.install(c,next,preciseRequested);
  sp.edit().putLong("due",next).putBoolean("preciseRequested",preciseRequested).putBoolean("preciseActive",active).apply();
  for(java.util.Map.Entry<String,Long> entry:fire.entrySet()){
   String key=entry.getKey();
   int separator=key.indexOf(':');
   notifyNow(c,Integer.parseInt(key.substring(0,separator)),key.substring(separator+1),entry.getValue());
  }
 }

  @JavascriptInterface public void demo(){runOnUiThread(()->startActivity(new Intent(this,Demo.class)));}
 public static class Demo extends Activity{
  private WebView sample;
  @Override public void onBackPressed(){
   if(sample==null){finish();return;}
   sample.evaluateJavascript(
    "(()=>{if(!window.demoMode||typeof rhythmBack!=='function'||(zHidden()&&tab==='today'))return false;rhythmBack();return true})()",
    result->{if(!"true".equals(result))finish();});
  }
  public void onCreate(android.os.Bundle state){
   super.onCreate(state);
   sample=new WebView(this);
   sample.setBackgroundColor(0xff080a0f);
   sample.getSettings().setAllowFileAccess(false);
   sample.getSettings().setAllowContentAccess(false);
   sample.getSettings().setBlockNetworkLoads(true);
   sample.getSettings().setJavaScriptEnabled(true);
   sample.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    sample.setWebViewClient(new LocalAssets(this));
   setContentView(sample);
   sample.loadUrl(LocalAssets.HOME+"#demo");
  }
 }
 public static class Rationale extends Activity{
  public void onCreate(android.os.Bundle b){
   super.onCreate(b);
   TextView t=new TextView(this);t.setPadding(48,80,48,48);t.setTextSize(18);
   t.setText("Ритм · Health Connect\n\nТолько чтение. Шаги, продолжительность сна и тренировок, пульс и активные калории нужны для личной статистики. Записи сохраняются локально и попадают в защищённую копию профиля. Доступ можно отозвать в настройках Health Connect. Импортированные показатели не передаются в чат автоматически.");
   setContentView(t);
  }
 }
 @JavascriptInterface public void watch(String token,String date,boolean request){
  runOnUiThread(()->{
   if(Build.VERSION.SDK_INT<34){emit("watchResult",token,"old");return;}
   if(request){
    String[] perms=new String[5];for(int i=0;i<5;i++)perms[i]=Watch.permission(i);
    try{requestPermissions(perms,45);}catch(Exception e){emit("watchResult",token,"");}
   }else Watch.sync(this,token,date);
  });
 }
 public void onRequestPermissionsResult(int code,String[] perms,int[] results){
  super.onRequestPermissionsResult(code,perms,results);
  if(code==86){
   microphoneGranted=results.length>0&&results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED;
   microphoneResultAt=android.os.SystemClock.elapsedRealtime();
   handleMicrophoneResult();
  }
  if(code==45)emit("watchGranted","","");
  if(code==1)emit("notificationAccess","",allowed()?"on":"off");
 }
 @JavascriptInterface public boolean keepPhoto(String id,String b64){
  if(!valid(id)||!b64.startsWith("data:image/jpeg;base64,")||b64.length()>8000000)return false;
  try{
   byte[] data=Base64.decode(b64.substring(23),Base64.NO_WRAP);
   BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
   BitmapFactory.decodeByteArray(data,0,data.length,o);
   int k=1;while(Math.max(o.outWidth,o.outHeight)/k>1200)k*=2;
   o.inJustDecodeBounds=false;o.inSampleSize=k;
   Bitmap image=BitmapFactory.decodeByteArray(data,0,data.length,o);
   ByteArrayOutputStream result=new ByteArrayOutputStream();image.compress(Bitmap.CompressFormat.JPEG,78,result);image.recycle();
   return write("snap"+id,Base64.encodeToString(result.toByteArray(),Base64.NO_WRAP));
  }catch(Exception e){return false;}
 }
 @JavascriptInterface public String photo(String id){return valid(id)?read("snap"+id):"";}
 @JavascriptInterface public void erasePhoto(String id){if(valid(id))file("snap"+id).delete();}
 char[] pass;
 String transferId;
 volatile boolean transferring;
 @JavascriptInterface public void transfer(String id,String password,boolean restore){
  runOnUiThread(()->{
   if(transferring||!valid(id)||password.length()<10){emit("transferResult",id,"busy");return;}
   transferring=true;pass=password.toCharArray();transferId=id;
   Intent i=new Intent(restore?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
   i.addCategory(Intent.CATEGORY_OPENABLE).setType(restore?"*/*":"application/octet-stream");
   if(!restore)i.putExtra(Intent.EXTRA_TITLE,"Ritm-"+LocalDate.now()+".ritm");
   try{startActivityForResult(i,restore?52:51);}catch(Exception e){endTransfer("error");}
  });
 }
 void endTransfer(String v){
  if(pass!=null)java.util.Arrays.fill(pass,'\0');
  pass=null;transferring=false;emit("transferResult",transferId,v);
 }
 void handleTransfer(Uri uri,boolean restore){
  new Thread(()->{
   java.util.ArrayList<String> created=new java.util.ArrayList<>();
   try{
    if(uri==null||!"content".equals(uri.getScheme())||"fit.ritm.daily.shared".equals(uri.getAuthority()))throw new IOException();
    if(restore){
     JSONObject profile;
     try(DataInputStream in=new DataInputStream(new BufferedInputStream(getContentResolver().openInputStream(uri)))){
      Vault v=new Vault(in,null,pass);
      profile=new JSONObject(v.read(in,16000000));
      JSONObject days=profile.getJSONObject("days");
      JSONArray seq=new JSONArray(v.read(in,200000));
      if(seq.length()>2000)throw new IOException();
      java.util.Iterator<String> keys=days.keys();while(keys.hasNext())days.getJSONObject(keys.next()).remove("snap");
      for(int z=0;z<seq.length();z++){
       String id=java.util.UUID.randomUUID().toString().replace("-","");
       String b64=v.read(in,4000000);
       if(!b64.startsWith("/9j/")||!b64.matches("[a-zA-Z0-9+/=]+")||!write("snap"+id,b64))throw new IOException();
       created.add(id);days.getJSONObject(seq.getString(z)).put("snap",id);
      }
      if(!v.read(in,100).equals("complete")||in.read()!=-1)throw new IOException();
     }
     endTransfer(profile.toString());
    }else{
     JSONArray profiles=new JSONObject(read("journal")).getJSONArray("users");JSONObject profile=null;
     for(int j=0;j<profiles.length();j++)if(transferId.equals(profiles.getJSONObject(j).getString("id")))profile=profiles.getJSONObject(j);
     if(profile==null)throw new IOException();
     JSONObject days=profile.getJSONObject("days");JSONArray seq=new JSONArray();
     java.util.Iterator<String> keys=days.keys();
     while(keys.hasNext()){String day=keys.next();if(days.getJSONObject(day).has("snap"))seq.put(day);}
     if(seq.length()>2000)throw new IOException();
     try(DataOutputStream out=new DataOutputStream(new BufferedOutputStream(getContentResolver().openOutputStream(uri,"wt")))){
      Vault v=new Vault(null,out,pass);
      v.write(out,profile.toString());v.write(out,seq.toString());
      for(int j=0;j<seq.length();j++){
       String data=photo(days.getJSONObject(seq.getString(j)).getString("snap"));
       if(!data.startsWith("/9j/")||data.length()>3900000)throw new IOException();
       v.write(out,data);
      }
      v.write(out,"complete");
     }
     endTransfer("ok");
    }
   }catch(Exception e){for(String id:created)erasePhoto(id);endTransfer("error");}
  }).start();
 }

 public static class SharedFile extends ContentProvider{
  public boolean onCreate(){return true;}
  public android.database.Cursor query(Uri u,String[] proj,String where,String[] args,String order){
   String[] cols=proj==null?new String[]{"_display_name","_size"}:proj;
   android.database.MatrixCursor c=new android.database.MatrixCursor(cols);
   Object[] v=new Object[cols.length];File f=target(u);
   for(int i=0;i<cols.length;i++){
    if("_display_name".equals(cols[i]))v[i]=f.getName();
    if("_size".equals(cols[i]))v[i]=f.length();
   }
   c.addRow(v);return c;
  }
  File target(Uri u){
   String name=u.getPath();
   if(!"/Ritm.apk".equals(name)&&!"/photo.jpg".equals(name))throw new SecurityException();
   return new File(getContext().getCacheDir(),name.substring(1));
  }
  public String getType(Uri u){return "/photo.jpg".equals(u.getPath())?"image/jpeg":"application/vnd.android.package-archive";}
  public android.os.ParcelFileDescriptor openFile(Uri u,String mode)throws FileNotFoundException{
   File f=target(u);
   if(!"r".equals(mode)&&!"photo.jpg".equals(f.getName()))throw new SecurityException();
   return android.os.ParcelFileDescriptor.open(f,android.os.ParcelFileDescriptor.parseMode(mode));
  }
  public Uri insert(Uri u,ContentValues v){throw new SecurityException();}
  public int delete(Uri u,String s,String[] a){throw new SecurityException();}
  public int update(Uri u,ContentValues v,String s,String[] a){throw new SecurityException();}
 }
 Uri share(String name){return Uri.parse("content://fit.ritm.daily.shared/"+name);}
 @JavascriptInterface public void camera(String token){
  runOnUiThread(()->{
   selection=token;
   Uri u=share("photo.jpg");
   try{
    new File(getCacheDir(),"photo.jpg").delete();
    Intent i=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
    i.putExtra(android.provider.MediaStore.EXTRA_OUTPUT,u);
    i.setClipData(ClipData.newRawUri("photo",u));
    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
    startActivityForResult(i,13);
   }catch(Exception e){emit("picked",token,"");}
  });
 }
 volatile boolean checking;
 boolean installOnReturn;
 @JavascriptInterface public synchronized void update(String repo){
  if(checking)return;
  if(!repo.matches("[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}")){emit("updateStatus","","Неверная ссылка");return;}
  checking=true;
  new Thread(()->{
   try{
    Updater.download(this,repo);
    runOnUiThread(this::install);
   }catch(Exception e){emit("updateStatus","","Не удалось скачать Ritm.apk. Проверь адрес, релиз и интернет.");}
   finally{checking=false;}
  }).start();
 }
 void install(){
  try{
   if(!unlocked){installOnReturn=true;return;}
   android.content.pm.PackageManager pm=getPackageManager();
   android.content.pm.PackageInfo old=pm.getPackageInfo(getPackageName(),64);
   android.content.pm.PackageInfo fresh=pm.getPackageArchiveInfo(new File(getCacheDir(),"Ritm.apk").getAbsolutePath(),64);
   if(fresh==null||!old.packageName.equals(fresh.packageName)||old.signatures==null||old.signatures.length!=1||
     !java.util.Arrays.equals(old.signatures,fresh.signatures)){
    emit("updateStatus","","Файл отклонён. Не совпадает приложение или подпись.");return;
   }
   if(fresh.versionCode<=old.versionCode){emit("updateStatus","","Установлена актуальная версия.");return;}
   if(!pm.canRequestPackageInstalls()){
    installOnReturn=true;
    startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));return;
   }
   emit("updateStatus","","Подтверди установку версии "+fresh.versionName+" в Android.");
   startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(share("Ritm.apk"),"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
  }catch(Exception e){emit("updateStatus","","Не удалось открыть установщик Android.");}
 }

 public static class Reminder extends BroadcastReceiver{
  public void onReceive(Context c,Intent i){
   if(AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(i.getAction()))refreshDelivery(c);
   else schedule(c,i.getAction()==null);
  }
 }
}
