package com.stradaoffline.game;

import android.app.Activity;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** An offline app. HTTPS-looking requests are mapped only to bundled APK assets. */
public final class GameActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PREFIX = "/strada/";
    private static final String ENTRY = "https://" + HOST + PREFIX + "index.html?offline=1";
    private static final byte[] EMPTY = new byte[0];
    private WebView game;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            game = new WebView(this);
        } catch (RuntimeException missingWebView) {
            error("Android System WebView is unavailable on this device.");
            return;
        }
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Chromium can block HTTPS before asking the interceptor. The
        // INTERNET permission enables interception, not external access:
        // the client below always answers requests and the document CSP
        // blocks external connections, scripts, frames and media.
        settings.setBlockNetworkLoads(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(false);
        game.setBackgroundColor(0xff141615);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setWebChromeClient(new WebChromeClient());
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !local(request.getUrl());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!local(url) || !"GET".equals(request.getMethod())) return missing();
                String file = url.getPath().substring(PREFIX.length());
                if (file.isEmpty()) file = "index.html";
                // Reject ambiguous paths before accessing AssetManager.
                if (file.indexOf('\\') >= 0 || file.indexOf('\0') >= 0) return missing();
                for (String part : file.split("/", -1)) {
                    if (part.isEmpty() || ".".equals(part) || "..".equals(part)) return missing();
                }
                String mime = mime(file);
                Map<String, String> headers = new HashMap<>();
                headers.put("X-Content-Type-Options", "nosniff");
                headers.put("Content-Security-Policy",
                    "default-src 'self' blob: data:; connect-src https://" + HOST + " blob: data:; " +
                    "script-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
                    "worker-src 'self' blob:; object-src 'none'; frame-src 'none'; " +
                    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
                try {
                    return new WebResourceResponse(mime, text(mime) ? "UTF-8" : null, 200, "OK",
                        headers, getAssets().open("strada/" + file, AssetManager.ACCESS_STREAMING));
                } catch (IOException gone) {
                    return missing();
                }
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                error("Strada’s graphics renderer stopped. Reopen the app and try a lower graphics setting.");
                view.destroy();
                game = null;
                return true;
            }
        });
        setContentView(game);
        immersive();
        if (state == null || game.restoreState(state) == null) game.loadUrl(ENTRY);
    }

    private static boolean local(Uri url) {
        String path = url.getPath();
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost()) &&
            url.getUserInfo() == null && (url.getPort() == -1 || url.getPort() == 443) &&
            path != null && path.startsWith(PREFIX);
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(EMPTY));
    }

    private static boolean text(String mime) {
        return mime.startsWith("text/") || "application/javascript".equals(mime) ||
            "application/json".equals(mime) || "application/manifest+json".equals(mime) ||
            "image/svg+xml".equals(mime);
    }

    private static String mime(String file) {
        int dot = file.lastIndexOf('.');
        if (dot < 0) return "application/octet-stream";
        switch (file.substring(dot + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "txt": return "text/plain";
            case "js": case "mjs": return "application/javascript";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "ogg": return "audio/ogg";
            case "opus": return "audio/ogg";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    private void error(String message) {
        TextView text = new TextView(this);
        text.setText(message);
        text.setTextSize(17);
        text.setPadding(32, 32, 32, 32);
        setContentView(text);
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controls = getWindow().getInsetsController();
            if (controls != null) {
                controls.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controls.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && game != null) immersive();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if (game != null) game.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override protected void onPause() {
        if (game != null) game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }

    @Override protected void onDestroy() {
        if (game != null) {
            android.view.ViewParent parent = game.getParent();
            if (parent instanceof android.view.ViewGroup) ((android.view.ViewGroup) parent).removeView(game);
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }
}
