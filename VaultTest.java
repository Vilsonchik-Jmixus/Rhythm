package fit.ritm.daily;
import java.io.*;
import java.security.GeneralSecurityException;
public class VaultTest {
 static String pass="Копия-тест-1234";
 static void verify(byte[] data,String password) throws Exception{
  DataInputStream in=new DataInputStream(new ByteArrayInputStream(data));
  Vault v=new Vault(in,null,password.toCharArray());
  if(!v.read(in,1000).equals("Содержание чата 🔒")||!v.read(in,1000).equals("photo")||!v.read(in,1000).equals("complete"))throw new AssertionError();
 }
 static void reject(byte[] data,String password)throws Exception{
  try{verify(data,password);throw new AssertionError("accepted");}
  catch(GeneralSecurityException|IOException expected){}
 }
 public static void main(String[] args)throws Exception{
  ByteArrayOutputStream bytes=new ByteArrayOutputStream();
  DataOutputStream out=new DataOutputStream(bytes);
  Vault v=new Vault(null,out,pass.toCharArray());
  v.write(out,"Содержание чата 🔒");v.write(out,"photo");v.write(out,"complete");
  byte[] data=bytes.toByteArray();verify(data,pass);reject(data,"wrong-12345");
  reject(java.util.Arrays.copyOf(data,data.length-5),pass);
  data[data.length-2]^=1;reject(data,pass);
  System.out.println("Vault PASS: round trip, wrong password, truncation, changed tag");
 }
}
