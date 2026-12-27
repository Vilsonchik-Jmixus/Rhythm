package fit.ritm.daily;

import java.io.*;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class Updater {
 private static final int LIMIT=20_000_000;

 static void download(Main a,String repo) throws IOException {
  if(repo==null||!repo.matches("[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}")||repo.endsWith("/.")||repo.endsWith("/.."))
   throw new IOException("Invalid repository");
  String base="https://github.com/"+repo+"/releases/";
  File dir=a.getCacheDir(), temp=File.createTempFile("update-", ".apk",dir);
  try {
   try {
    fetch(a,base+"latest/download/Ritm.apk",temp);
   } catch(IOException failure) {
    a.emit("updateStatus","","Проверяю последний релиз через API GitHub…");
    fetch(a,base+"download/"+latest(repo)+"/Ritm.apk",temp);
   }
   Files.move(temp.toPath(),new File(dir,"Ritm.apk").toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
  } finally {temp.delete();}
 }

 private static HttpsURLConnection open(String address) throws IOException {
  URL url=new URL(address+"?t="+System.currentTimeMillis());
  for(int i=0;i<6;i++) {
   String h=url.getHost();
   if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||(url.getPort()!=-1&&url.getPort()!=443)||
      !("github.com".equals(h)||"api.github.com".equals(h)||"release-assets.githubusercontent.com".equals(h)||
        "objects.githubusercontent.com".equals(h)||"github-releases.githubusercontent.com".equals(h)))
    throw new IOException("Unexpected redirect");
   HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
   boolean keep=false;
   try {
    c.setInstanceFollowRedirects(false);
    c.setUseCaches(false);
    c.setRequestProperty("Cache-Control","no-cache, no-store");
    c.setRequestProperty("User-Agent","Ritm-Android");
    c.setRequestProperty("Accept-Encoding","identity");
    c.setConnectTimeout(12000);
    c.setReadTimeout(25000);
    int status=c.getResponseCode();
    if(status==200){keep=true;return c;}
    String next=c.getHeaderField("Location");
    if(status<300||status>=400||next==null)throw new IOException("HTTP "+status);
    url=new URL(url,next);
   } finally {if(!keep)c.disconnect();}
  }
  throw new IOException("Too many redirects");
 }

 private static String latest(String repo) throws IOException {
  HttpsURLConnection c=open("https://api.github.com/repos/"+repo+"/releases/latest");
  try(InputStream in=c.getInputStream()){
   ByteArrayOutputStream data=new ByteArrayOutputStream();
   byte[] buf=new byte[8192];
   for(int n;(n=in.read(buf))!=-1;){
    if(data.size()+n>1048576)throw new IOException("Metadata too large");
    data.write(buf,0,n);
   }
   JSONObject release=new JSONObject(data.toString("UTF-8"));
   String tag=release.getString("tag_name");
   JSONArray assets=release.getJSONArray("assets");
   if(tag.matches("[A-Za-z0-9_-][A-Za-z0-9_.-]{0,127}"))
    for(int i=0;i<assets.length();i++)
     if("Ritm.apk".equals(assets.getJSONObject(i).optString("name")))return tag;
   throw new IOException("Missing release asset");
  } catch(JSONException e){throw new IOException(e);}
  finally {c.disconnect();}
 }

 private static void fetch(Main a,String address,File file) throws IOException {
  HttpsURLConnection c=open(address);
  try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(file)){
   long size=c.getContentLengthLong();
   if(size>LIMIT)throw new IOException("APK too large");
   byte[] buf=new byte[32768];
   int total=0,last=-20;
   a.emit("updateStatus","","Скачиваю обновление…");
   for(int n;(n=in.read(buf))!=-1;){
    total+=n;
    if(total>LIMIT)throw new IOException("APK too large");
    out.write(buf,0,n);
    int percent=size>0?(int)(100L*total/size):0;
    if(percent>=last+20&&size>0&&percent<=100){
     a.emit("updateStatus","","Загрузка · "+percent+"%");
     last=percent;
    }
   }
   if(total==0||(size>=0&&total!=size))throw new IOException("Incomplete APK");
  } finally {c.disconnect();}
  if(a.getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(),0)==null)
   throw new IOException("Invalid APK");
 }
}
