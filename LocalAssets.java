package fit.ritm.daily;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Provide one isolated secure origin. No network or file scheme navigation. */
class LocalAssets extends WebViewClient {
    static final String HOME="https://appassets.androidplatform.net/index.html";
    private final Context context;

    LocalAssets(Context context) { this.context=context.getApplicationContext(); }

    @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){ return true; }

    @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r) {
        Uri url=r.getUrl();
        String path=url.getPath();
        if ("GET".equals(r.getMethod()) && "https".equals(url.getScheme()) &&
                "appassets.androidplatform.net".equals(url.getAuthority()) &&
                path!=null && path.matches("/(?:(?:art|fonts)/)?[A-Za-z0-9_-]+\\.(?:html|js|css|ttf|png|webp)")) {
            String type=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":
                path.endsWith(".ttf")?"font/ttf":path.endsWith(".png")?"image/png":
                path.endsWith(".webp")?"image/webp":"text/html";
            try {
                return new WebResourceResponse(type,type.startsWith("text")||type.endsWith("javascript")?"UTF-8":null,
                    context.getAssets().open(path.substring(1)));
            } catch (IOException ignored) {}
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Not found",Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }
}
