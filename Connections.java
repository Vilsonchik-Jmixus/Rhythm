package fit.ritm.daily;

import android.app.AlertDialog;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URI;
import java.util.UUID;

/**
 * Keys, destinations and account choices stay together in one encrypted local file
 * per profile. No key is ever passed to the WebView, even for an export.
 */
final class Connections {
    private final Main app;
    Connections(Main app) { this.app = app; }

    private static String endpoint(String kind, String custom) throws Exception {
        switch (kind) {
            case "openai": return "https://api.openai.com/v1/responses";
            case "target": return "https://api.target-app.shop/v1/chat/completions";
            case "gemini": return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
            case "deepseek": return "https://api.deepseek.com/chat/completions";
            case "claude": return "https://api.anthropic.com/v1/chat/completions";
            case "router": return "https://openrouter.ai/api/v1/chat/completions";
            case "custom":
                URI uri = new URI(custom);
                if (custom.length() > 350 || !"https".equals(uri.getScheme()) || uri.getHost()==null ||
                        uri.getRawUserInfo()!=null || uri.getRawQuery()!=null || uri.getFragment()!=null ||
                        !uri.getPath().endsWith("/chat/completions") || uri.getPort()>65535 || uri.getPort()==0)
                    throw new IllegalArgumentException();
                return uri.toASCIIString();
            default: throw new IllegalArgumentException();
        }
    }

    private JSONObject read(String profile) throws Exception {
        if (!app.valid(profile)) throw new IllegalArgumentException();
        String text = app.read("links"+profile);
        if (!text.isEmpty()) return new JSONObject(text);
        // Until the first change, keep reading the original 2.3 file in place.
        String old = app.read("api"+profile);
        JSONArray list = new JSONArray();
        JSONObject book = new JSONObject().put("items", list).put("chat","").put("voice","");
        if ("ERROR".equals(old)) throw new IllegalStateException();
        if (old.startsWith("sk-") || old.startsWith("gk-")) {
            String type = old.startsWith("sk-") ? "openai" : "target";
            list.put(entry(type, "legacy", "", endpoint(type, ""), old));
            book.put("chat","legacy");
            if ("openai".equals(type)) book.put("voice","legacy");
        }
        return book;
    }

    private boolean save(String profile, JSONObject book) {
        if (!app.write("links"+profile,book.toString())) return false;
        app.file("api"+profile).delete();
        return true;
    }

    private static JSONObject entry(String type,String id,String name,String url,String key) throws Exception {
        return new JSONObject().put("type",type).put("id",id).put("name",name).put("url",url).put("key",key);
    }

    private static JSONObject find(JSONObject book,String id) throws Exception {
        JSONArray array = book.getJSONArray("items");
        for (int i=0;i<array.length();i++) {
            JSONObject item = array.getJSONObject(i);
            if (id.equals(item.getString("id"))) return item;
        }
        return null;
    }

    synchronized JSONObject current(String profile,String field) {
        try {
            JSONObject book = read(profile);
            return find(book, book.getString(field));
        } catch (Exception e) { return null; }
    }

    String key(String profile,String field) {
        JSONObject item = current(profile, field);
        return item==null ? "" : item.optString("key");
    }

    synchronized String summary(String profile) {
        try {
            JSONObject book = read(profile);
            JSONArray array = book.getJSONArray("items");
            for (int i=0;i<array.length();i++) {
                JSONObject item = array.getJSONObject(i);
                item.remove("key");
                item.put("host", new URI(item.getString("url")).getHost());
                item.remove("url");
            }
            return book.toString();
        } catch (Exception e) { return "{\"error\":true,\"items\":[]}"; }
    }

    synchronized boolean change(String profile,String action,String id) {
        if (!app.unlocked) return false;
        try {
            JSONObject book = read(profile);
            JSONObject item = find(book,id);
            if (item==null) return false;
            if ("chat".equals(action)) book.put("chat",id);
            else if ("voice".equals(action) && "openai".equals(item.getString("type"))) book.put("voice",id);
            else if ("remove".equals(action)) {
                JSONArray list=book.getJSONArray("items");
                for (int i=list.length()-1;i>=0;i--)
                    if (id.equals(list.getJSONObject(i).getString("id"))) list.remove(i);
                // Never silently route another request to a different provider.
                if (id.equals(book.optString("chat"))) book.put("chat","");
                if (id.equals(book.optString("voice"))) book.put("voice","");
            } else return false;
            return save(profile,book);
        } catch (Exception e) { return false; }
    }

    private synchronized boolean add(String profile,String type,String name,String url,String key) {
        if (!app.unlocked || !key.matches("[!-~]{8,1000}")) return false;
        if ("openai".equals(type) && !key.startsWith("sk-")) return false;
        if ("target".equals(type) && !key.startsWith("gk-")) return false;
        try {
            JSONObject book=read(profile);
            String id=UUID.randomUUID().toString().replace("-","");
            book.getJSONArray("items").put(entry(type,id,name,url,key));
            book.put("chat",id);
            if ("openai".equals(type) && book.optString("voice").isEmpty()) book.put("voice",id);
            return save(profile,book);
        } catch (Exception e) { return false; }
    }

    void prompt(String profile,String type,String name,String custom) {
        if (!app.unlocked || !app.valid(profile)) return;
        try {
            String url=endpoint(type,custom.trim());
            if (name.length()>40) throw new IllegalArgumentException();
            EditText input=new EditText(app);
            input.setHint("API-ключ");
            input.setSingleLine();
            input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD |
                    InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
            AlertDialog dialog=new AlertDialog.Builder(app).setTitle("Ключ для "+new URI(url).getHost())
                .setMessage("Адрес получателя\n"+url+"\n\nСохрани ключ только для этого сервиса. Он станет активным для чата. Люди с доступом к профилю смогут расходовать баланс. Ключ будет зашифрован на телефоне.")
                .setView(input).setNegativeButton("Отмена",null)
                .setPositiveButton("Сохранить",(d,k)->{
                    String secret=input.getText().toString().trim();
                    input.setText("");
                    app.emit("keyResult",profile,add(profile,type,name.trim(),url,secret)?"ok":"error");
                }).create();
            dialog.setOnDismissListener(d->{input.setText("");if(app.keyDialog==dialog) app.keyDialog=null;});
            app.keyDialog=dialog;
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            dialog.show();
        } catch (Exception e) { app.emit("keyResult",profile,"url"); }
    }
}
