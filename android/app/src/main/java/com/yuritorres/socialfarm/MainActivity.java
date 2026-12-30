package com.yuritorres.socialfarm;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Mostra a mesma tela do painel e guarda os dados no celular. */
public final class MainActivity extends Activity {
    static final String OPEN_POSTS = "com.yuritorres.socialfarm.POSTAGENS";
    private static final String TAG = "SocialFarm";
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String HOME = "https://" + HOST + "/";
    private static final int PICK_PHOTOS = 1;
    private static final int EXPORT_BACKUP = 2;
    private static final int RESTORE_BACKUP = 3;
    private static final int PICK_VIDEO = 4;
    private static final int ASK_NOTIFICATIONS = 5;
    private boolean askedNotifications;
    private Storage storage;
    private WebView web;
    private ValueCallback<Uri[]> photosCallback;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        storage = new Storage(getFilesDir(), BackupDatabase::check);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);
        web.addJavascriptInterface(new Bridge(), "SocialFarmNative");
        web.setWebViewClient(new PanelClient());
        web.setWebChromeClient(new PhotoChooser());

        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.WHITE);
        frame.addView(web);
        // O Android 15 desenha o aplicativo por baixo das barras e do teclado.
        if (Build.VERSION.SDK_INT >= 30) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets space = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(space.left, space.top, space.right, space.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        web.loadUrl(addressOf(getIntent()));
    }

    private static String addressOf(Intent intent) {
        return OPEN_POSTS.equals(intent.getAction()) ? HOME + "postagens" : HOME;
    }

    /** O aviso foi tocado com o aplicativo já aberto. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (OPEN_POSTS.equals(intent.getAction())) web.loadUrl(addressOf(intent));
    }

    /** A pessoa respondeu ao pedido de notificações; a tela confere de novo. */
    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == ASK_NOTIFICATIONS) web.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        web.evaluateJavascript("!!window.closeTopWindow && window.closeTopWindow()", closed -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else finish();
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_PHOTOS) {
            if (photosCallback != null) photosCallback.onReceiveValue(result == RESULT_OK ? pickedUris(data) : null);
            photosCallback = null;
            return;
        }
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == PICK_VIDEO && uri == null) reportVideo(null, null, null);
        if (uri == null) return;
        // Dezenas de fotos podem levar segundos; na thread da tela, o Android acusaria travamento.
        new Thread(() -> {
            if (request == EXPORT_BACKUP) exportBackup(uri);
            else if (request == RESTORE_BACKUP) restoreBackup(uri);
            else if (request == PICK_VIDEO) saveVideo(uri);
        }).start();
    }

    private static Uri[] pickedUris(Intent data) {
        if (data == null) return null;
        ClipData clip = data.getClipData();
        if (clip == null) return data.getData() == null ? null : new Uri[] {data.getData()};
        Uri[] uris = new Uri[clip.getItemCount()];
        for (int index = 0; index < uris.length; index++) uris[index] = clip.getItemAt(index).getUri();
        return uris;
    }

    private void exportBackup(Uri uri) {
        try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
            if (output == null) throw new IOException("Destino indisponível");
            storage.exportTo(output);
            report(true, "Cópia salva.");
        } catch (IOException | SecurityException error) {
            Log.e(TAG, "Falha ao salvar a cópia", error);
            report(false, "Não consegui salvar a cópia. Escolha outra pasta.");
        }
    }

    private void restoreBackup(Uri uri) {
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            if (input == null) throw new IOException("Arquivo indisponível");
            storage.restoreFrom(input);
            // A tela ainda tem o banco antigo na memória.
            runOnUiThread(() -> web.loadUrl(HOME));
        } catch (IOException | IllegalArgumentException | SecurityException error) {
            Log.e(TAG, "Falha ao restaurar a cópia", error);
            report(false, "Esse arquivo não é uma cópia válida. Seus dados continuam como estavam.");
        }
    }

    /** A cópia fica no aplicativo porque o original pode ser apagado da galeria antes da hora de postar. */
    private void saveVideo(Uri uri) {
        String type = getContentResolver().getType(uri);
        String extension = "video/quicktime".equals(type) ? "mov" : "video/webm".equals(type) ? "webm" : "mp4";
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            if (input == null) throw new IOException("Arquivo indisponível");
            reportVideo(storage.saveVideo(input, extension), displayName(uri), null);
        } catch (IOException | SecurityException error) {
            Log.e(TAG, "Falha ao copiar o vídeo", error);
            reportVideo(null, null, "Não consegui copiar o vídeo. Confira se há espaço livre no celular.");
        }
    }

    private String displayName(Uri uri) {
        String[] columns = {OpenableColumns.DISPLAY_NAME};
        try (Cursor cursor = getContentResolver().query(uri, columns, null, null, null)) {
            String name = cursor != null && cursor.moveToFirst() ? cursor.getString(0) : null;
            return name == null ? "Vídeo" : name.substring(0, Math.min(name.length(), 300));
        }
    }

    private void reportVideo(String file, String name, String error) {
        try {
            Object video = file == null ? JSONObject.NULL : new JSONObject().put("file", file).put("name", name);
            String result = new JSONObject().put("video", video).put("error", error == null ? JSONObject.NULL : error).toString();
            runOnUiThread(() -> web.evaluateJavascript("window.onVideoPicked?.(" + result + ")", null));
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void publish(String file, String platform, String caption) {
        Uri video;
        try {
            video = FileProvider.getUriForFile(this, getPackageName() + ".videos", storage.video(file));
        } catch (IOException error) {
            Log.e(TAG, "Vídeo ausente", error);
            toast("O vídeo não está mais no celular. Edite a postagem e escolha de novo.");
            return;
        }
        if (!caption.isEmpty()) getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Legenda", caption));
        Intent send = new Intent(Intent.ACTION_SEND).setType("video/*").putExtra(Intent.EXTRA_STREAM, video)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri("Vídeo", video));
        // O TikTok tem dois pacotes, conforme a região em que foi instalado.
        String[] packages = "instagram".equals(platform)
                ? new String[] {"com.instagram.android"}
                : new String[] {"com.zhiliaoapp.musically", "com.ss.android.ugc.trill"};
        for (String name : packages) {
            try {
                startActivity(new Intent(send).setPackage(name));
                return;
            } catch (ActivityNotFoundException error) {
                Log.i(TAG, name + " não está instalado");
            }
        }
        startActivity(Intent.createChooser(send, "Publicar com"));
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void askNotifications() {
        if (askedNotifications || Build.VERSION.SDK_INT < 33) return;
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        askedNotifications = true;
        requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFICATIONS);
    }

    private void report(boolean ok, String message) {
        try {
            String result = new JSONObject().put("ok", ok).put("message", message).toString();
            runOnUiThread(() -> web.evaluateJavascript("window.onBackupResult?.(" + result + ")", null));
        } catch (JSONException error) {
            throw new IllegalStateException(error);
        }
    }

    private void open(Intent intent, int request) {
        runOnUiThread(() -> {
            try {
                startActivityForResult(intent, request);
            } catch (ActivityNotFoundException error) {
                Log.e(TAG, "Nenhum aplicativo de arquivos", error);
                if (request == PICK_VIDEO) reportVideo(null, null, "Este celular não tem um aplicativo de arquivos.");
                else report(false, "Este celular não tem um aplicativo de arquivos.");
            }
        });
    }

    /** Só a tela embutida no aplicativo chega aqui: qualquer outro endereço abre fora. */
    private final class Bridge {
        @JavascriptInterface
        public String readDatabase() throws IOException {
            byte[] bytes = storage.readDatabase();
            return bytes == null ? null : Base64.encodeToString(bytes, Base64.NO_WRAP);
        }

        @JavascriptInterface
        public boolean writeDatabase(String base64) {
            try {
                storage.writeDatabase(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException error) {
                Log.e(TAG, "Falha ao gravar o banco", error);
                return false;
            }
        }

        @JavascriptInterface
        public boolean writeMedia(String name, String base64) {
            try {
                storage.writeMedia(name, Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException error) {
                Log.e(TAG, "Falha ao gravar a imagem", error);
                return false;
            }
        }

        @JavascriptInterface
        public void removeMedia(String name) {
            storage.removeMedia(name);
        }

        @JavascriptInterface
        public void pickVideo() {
            open(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), PICK_VIDEO);
        }

        @JavascriptInterface
        public void publishPost(String file, String platform, String caption) {
            runOnUiThread(() -> publish(file, platform, caption));
        }

        @JavascriptInterface
        public void scheduleReminders(String json) throws JSONException {
            Reminders.replace(MainActivity.this, json);
            if (new JSONArray(json).length() > 0) runOnUiThread(MainActivity.this::askNotifications);
        }

        @JavascriptInterface
        public void keepVideos(String json) throws JSONException {
            JSONArray list = new JSONArray(json);
            Set<String> names = new HashSet<>();
            for (int index = 0; index < list.length(); index++) names.add(list.getString(index));
            storage.keepVideos(names);
        }

        @JavascriptInterface
        public boolean remindersAllowed() {
            return Reminders.allowed(MainActivity.this);
        }

        @JavascriptInterface
        public void openReminderSettings() {
            runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())));
        }

        @JavascriptInterface
        public void exportBackup() {
            String day = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
            open(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/zip").putExtra(Intent.EXTRA_TITLE, "social-farm-" + day + ".zip"), EXPORT_BACKUP);
        }

        @JavascriptInterface
        public void restoreBackup() {
            // Alguns gerenciadores não reconhecem o tipo do .zip, então a conferência fica para o conteúdo.
            open(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), RESTORE_BACKUP);
        }
    }

    private final class PhotoChooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (photosCallback != null) photosCallback.onReceiveValue(null);
            photosCallback = callback;
            try {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), PICK_PHOTOS);
                return true;
            } catch (ActivityNotFoundException error) {
                Log.e(TAG, "Nenhum aplicativo de fotos", error);
                photosCallback = null;
                return false;
            }
        }
    }

    private final class PanelClient extends WebViewClient {
        private final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/media/", new WebViewAssetLoader.InternalStoragePathHandler(MainActivity.this, storage.mediaDir()))
                .addPathHandler("/", this::openAsset)
                .build();

        private String mimeType(String extension) {
            switch (extension) {
                case "html": return "text/html";
                case "js": return "text/javascript";
                case "css": return "text/css";
                case "svg": return "image/svg+xml";
                case "woff2": return "font/woff2";
                case "wasm": return "application/wasm";
                default: return null;
            }
        }

        /** Endereço sem arquivo, como /aquecimento/3, é uma página: quem resolve é o roteador da tela. */
        private WebResourceResponse openAsset(String path) {
            String name = path.contains(".") ? path : "index.html";
            String type = mimeType(name.substring(name.lastIndexOf('.') + 1));
            try {
                return new WebResourceResponse(type, type != null && type.startsWith("text/") ? "UTF-8" : null,
                        getAssets().open("web/" + name));
            } catch (IOException error) {
                return new WebResourceResponse(null, null, null);
            }
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return loader.shouldInterceptRequest(request.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) return false;
            if ("https".equals(url.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException error) {
                    Log.w(TAG, "Nenhum aplicativo abre o link", error);
                }
            }
            return true;
        }
    }
}
