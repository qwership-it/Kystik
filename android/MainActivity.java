package app.kystik.personal;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private static final String API = "padfgotuyaxsdlkpjqyy.supabase.co";
    private static final int PICK = 31, SAVE = 32;
    private WebView browser;
    private ValueCallback<Uri[]> picker;
    private final Bridge bridge = new Bridge();
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        browser = new WebView(this);
        browser.setBackgroundColor(Color.rgb(7,9,14));
        browser.setOnApplyWindowInsetsListener((view,insets)->{
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(browser);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        browser.addJavascriptInterface(bridge,"KystikAndroid");
        browser.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (HOME.equals(uri.toString()) && request.isForMainFrame()) {
                    try {return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}
                    catch(IOException ignored){}
                }
                if (!request.isForMainFrame() && "https".equals(uri.getScheme()) && (API.equals(uri.getHost()) || "padfgotuyaxsdlkpjqyy.storage.supabase.co".equals(uri.getHost()))) return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (request.isForMainFrame() && "https".equals(uri.getScheme()) && request.hasGesture()) {
                    try {startActivity(new Intent(Intent.ACTION_VIEW,uri));} catch(android.content.ActivityNotFoundException ignored){}
                }
                return true;
            }
        });
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                i.setType(params.getAcceptTypes().length>0 && params.getAcceptTypes()[0].startsWith("image/")?"image/*":"*/*");
                startActivityForResult(i,PICK);
                return true;
            }
        });
        browser.loadUrl(HOME);
    }

    private final class Bridge {
        @JavascriptInterface public synchronized String deviceSeal(String mode,String text){
            if(text==null||text.length()>65536)return null;
            try{
                String alias="Kystik.QuickUnlock.v1";
                java.security.KeyStore store=java.security.KeyStore.getInstance("AndroidKeyStore");
                store.load(null);
                if(!store.containsAlias(alias)){
                    if(!"seal".equals(mode))return null;
                    javax.crypto.KeyGenerator gen=javax.crypto.KeyGenerator.getInstance("AES","AndroidKeyStore");
                    gen.init(new android.security.keystore.KeyGenParameterSpec.Builder(alias,
                        android.security.keystore.KeyProperties.PURPOSE_ENCRYPT|android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                        .setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build());
                    gen.generateKey();
                }
                java.security.Key key=store.getKey(alias,null);
                javax.crypto.Cipher cipher=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                if("seal".equals(mode)){
                    cipher.init(javax.crypto.Cipher.ENCRYPT_MODE,key);
                    byte[] encrypted=cipher.doFinal(text.getBytes("UTF-8"));
                    byte[] iv=cipher.getIV();
                    if(iv.length!=12)return null;
                    return Base64.encodeToString(java.nio.ByteBuffer.allocate(12+encrypted.length).put(iv).put(encrypted).array(),Base64.NO_WRAP);
                }
                if("open".equals(mode)){
                    byte[] bytes=Base64.decode(text,Base64.NO_WRAP);
                    if(bytes.length<28)return null;
                    cipher.init(javax.crypto.Cipher.DECRYPT_MODE,key,new javax.crypto.spec.GCMParameterSpec(128,bytes,0,12));
                    return new String(cipher.doFinal(bytes,12,bytes.length-12),"UTF-8");
                }
            }catch(Exception ignored){}
            return null;
        }
        private byte[] content;
        private int offset;
        private String fileName;
        private String marker;
        private long deadline;
        private void expire(){
            if(marker==null || android.os.SystemClock.elapsedRealtime()<deadline || !hasWindowFocus())return;
            ClipboardManager manager=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
            android.content.ClipDescription current=manager.getPrimaryClipDescription();
            if(current!=null && marker.equals(current.getLabel())){
                if(android.os.Build.VERSION.SDK_INT>=28)manager.clearPrimaryClip();
                else manager.setPrimaryClip(ClipData.newPlainText("",""));
            }
            marker=null;
        }
        @JavascriptInterface public void copySecret(String value,int seconds){
            if(seconds<10 || seconds>120)return;
            writeClipboard(value,seconds);
        }
        @JavascriptInterface public void copy(String value) {writeClipboard(value,0);}
        private void writeClipboard(String value,int seconds) {
            runOnUiThread(()->{
                marker=seconds>0?"Kystik "+java.util.UUID.randomUUID().toString():null;
                ClipData clip=ClipData.newPlainText(marker==null?"Kystik":marker,value);
                android.os.PersistableBundle extras=new android.os.PersistableBundle();
                extras.putBoolean("android.content.extra.IS_SENSITIVE",true);
                clip.getDescription().setExtras(extras);
                ((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(clip);
                if(seconds>0){
                    deadline=android.os.SystemClock.elapsedRealtime()+seconds*1000L;
                    browser.postDelayed(this::expire,seconds*1000L);
                }
            });
        }
        @JavascriptInterface public void protect(boolean enabled) {
            runOnUiThread(()->{
                if(enabled)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }
        @JavascriptInterface public synchronized boolean beginSave(String name,int size){
            if(content!=null||size<0||size>49*1024*1024)return false;
            fileName=name.replace('/','_').replace((char)92,'_');
            content=new byte[size];
            offset=0;
            return true;
        }
        @JavascriptInterface public synchronized boolean appendSave(String text){
            if(content==null||text.length()>262144)return false;
            byte[] data=Base64.decode(text,Base64.DEFAULT);
            if(offset+data.length>content.length)return false;
            System.arraycopy(data,0,content,offset,data.length);
            offset+=data.length;
            return true;
        }
        @JavascriptInterface public synchronized void cancelSave(){content=null;}
        @JavascriptInterface public synchronized void finishSave(){
            if(content==null||offset!=content.length){complete(false);return;}
            runOnUiThread(()->{
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,fileName);
                try {startActivityForResult(i,SAVE);} catch(RuntimeException e){complete(false);}
            });
        }
        synchronized void save(Uri uri){
            if(uri==null||content==null){complete(false);return;}
            final byte[] data=content;
            io.execute(()->{
                try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                    if(stream==null)throw new IOException();
                    stream.write(data);
                }catch(Exception e){complete(false);return;}
                complete(true);
            });
        }
        void complete(boolean ok){
            cancelSave();
            runOnUiThread(()->{if(!isDestroyed())browser.evaluateJavascript("window.kystikSaved?.("+ok+")",null);});
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK && data!=null?data.getData():null;
        if(uri!=null && !"content".equals(uri.getScheme()))uri=null;
        if(request==PICK && picker!=null){
            android.content.ClipData items=result==RESULT_OK && data!=null ? data.getClipData() : null;
            if(items!=null) {
                Uri[] values=new Uri[items.getItemCount()];
                for(int index=0;index<values.length;index++) values[index]=items.getItemAt(index).getUri();
                picker.onReceiveValue(values);
            } else picker.onReceiveValue(uri==null?null:new Uri[]{uri});
            picker=null;
        }
        if(request==SAVE)bridge.save(uri);
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(focused && bridge!=null)bridge.expire();
    }
    @Override public void onBackPressed(){
        browser.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))",null);
    }
    @Override protected void onDestroy(){
        io.shutdown();
        browser.destroy();
        super.onDestroy();
    }
}