package fit.ritm.daily;
import java.io.*;
import java.security.*;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.*;

final class Vault {
 private static final byte[] MAGIC={'R','I','T','M',2};
 private final SecretKey key;
 private final byte[] prefix=new byte[8];
 private int index;
 Vault(DataInputStream in,DataOutputStream out,char[] password)throws Exception{
  byte[] salt=new byte[16];
  if(out!=null){
   SecureRandom random=new SecureRandom();random.nextBytes(salt);random.nextBytes(prefix);
   out.write(MAGIC);out.write(salt);out.write(prefix);
  }else{
   byte[] h=new byte[MAGIC.length];in.readFully(h);if(!Arrays.equals(h,MAGIC))throw new IOException();
   in.readFully(salt);in.readFully(prefix);
  }
  PBEKeySpec spec=new PBEKeySpec(password,salt,600000,256);
  try{key=new SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(),"AES");}
  finally{spec.clearPassword();Arrays.fill(password,'\0');}
 }
 private Cipher cipher(int mode)throws Exception{
  byte[] iv=java.nio.ByteBuffer.allocate(12).put(prefix).putInt(index++).array();
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(mode,key,new GCMParameterSpec(128,iv));c.updateAAD(MAGIC);return c;
 }
 void write(DataOutputStream out,String text)throws Exception{
  byte[] data=cipher(Cipher.ENCRYPT_MODE).doFinal(text.getBytes("UTF-8"));
  if(data.length>16000000)throw new IOException();
  out.writeInt(data.length);out.write(data);
 }
 String read(DataInputStream in,int max)throws Exception{
  int n=in.readInt();if(n<16||n>max)throw new IOException();
  byte[] b=new byte[n];in.readFully(b);
  return new String(cipher(Cipher.DECRYPT_MODE).doFinal(b),"UTF-8");
 }
}
