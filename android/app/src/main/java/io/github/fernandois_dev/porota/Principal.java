package io.github.fernandois_dev.porota;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.DatagramSocket;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;

/** Muestra el juego, que viene dentro de la app, y le presta la conexión directa entre teléfonos (directo.js). */
public final class Principal extends Activity {
    private static final String SITIO = "https://appassets.androidplatform.net/";
    private static final int PEDIR_CERCA = 1, ENCENDER_BLUETOOTH = 2;

    private final Handler mano = new Handler(Looper.getMainLooper());
    private WebView web;
    private int caidas;
    private WifiManager.WifiLock wifiDespierto;
    private WifiManager.MulticastLock wifiAbierto;
    // el intento de conexión en curso
    private int intento;
    private Union union;
    private Lan lan;
    private Cerca cerca;
    private Runnable alTenerPermiso, alEncender;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm != null) {
            // sin esto el wifi se duerme entre mensajes para ahorrar batería, y cada uno llega tarde
            wifiDespierto = wm.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "porota:juego");
            wifiAbierto = wm.createMulticastLock("porota:buscar");
            wifiDespierto.setReferenceCounted(false); wifiAbierto.setReferenceCounted(false);
        }
        abrirJuego();
    }

    private void abrirJuego() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF14261C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Puente(), "PorotaNativo");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return archivo(r); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                if (v != web) return true;
                terminar(); v.destroy(); web = null;
                if (++caidas > 3) finish(); else abrirJuego();
                return true;
            }
        });
        setContentView(web);
        // el juego dibuja apenas carga, así que espera a que la pantalla ya tenga su tamaño
        web.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int iz, int ar, int de, int ab, int a, int b, int c, int d) {
                if (de - iz <= 0 || ab - ar <= 0) return;
                v.removeOnLayoutChangeListener(this);
                v.post(() -> { if (v == web) web.loadUrl(SITIO + "index.html"); });
            }
        });
    }

    /** Todo sale de la app: el juego no pide nada a internet. */
    private WebResourceResponse archivo(WebResourceRequest r) {
        String u = r.getUrl().toString(), ruta = r.getUrl().getPath();
        if (u.startsWith(SITIO) && ruta != null) {
            try { return new WebResourceResponse(tipo(ruta), ruta.endsWith(".png") || ruta.endsWith(".woff2") ? null : "utf-8", getAssets().open("www" + ruta)); } catch (IOException ignored) { }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", null, new ByteArrayInputStream(new byte[0]));
    }
    private static String tipo(String r) {
        return r.endsWith(".html") ? "text/html" : r.endsWith(".js") ? "text/javascript" : r.endsWith(".png") ? "image/png"
                : r.endsWith(".woff2") ? "font/woff2" : r.endsWith(".json") ? "application/json" : "text/plain";
    }

    // ---------- lo que el juego puede pedir ----------
    private final class Puente {
        @JavascriptInterface public void esperar(int n, String codigo) { mano.post(() -> conectar(n, codigo, false)); }
        @JavascriptInterface public void buscar(int n, String codigo) { mano.post(() -> conectar(n, codigo, true)); }
        @JavascriptInterface public void enviar(int n, String texto, boolean rapido) { mano.post(() -> { if (n == intento && union != null) union.enviar(texto, rapido); }); }
        @JavascriptInterface public void cerrar(int n) { mano.post(() -> { if (n == intento) terminar(); }); }
        @JavascriptInterface public void salir() { mano.post(Principal.this::finish); }
    }
    private void avisar(int n, String que, String dato) { avisar(n, que, dato, null); }
    private void avisar(int n, String que, String dato, ValueCallback<String> alTerminar) {
        if (web != null) web.evaluateJavascript("Directo.aviso(" + n + ",'" + que + "'," + JSONObject.quote(dato) + ")", alTerminar);
    }
    // En un teléfono lento, los mensajes rápidos harían fila y el atraso crecería: si el juego no alcanza a leerlos, queda solo el más nuevo.
    private static final int SIN_LEER = 3;
    private int sinLeer;
    private String masNuevo;
    private void entregar(int n, String t, boolean rapido) {
        if (n != intento) return;
        if (!rapido) { avisar(n, "dato", t); return; }
        if (sinLeer >= SIN_LEER) { masNuevo = t; return; }
        sinLeer++; masNuevo = null;
        avisar(n, "dato", t, r -> {
            if (n != intento) return;
            sinLeer--;
            if (masNuevo != null) entregar(n, masNuevo, true);
        });
    }

    private void conectar(int n, String codigo, boolean buscar) {
        terminar();
        intento = n; sinLeer = 0; masNuevo = null;
        if (!codigo.matches("[A-Z0-9]{4}")) return;
        Union u = union = new Union(buscar, new Union.Aviso() {
            @Override public void listo(String via) { avisar(n, "abierto", via); }
            @Override public void dato(String t, boolean rapido) { entregar(n, t, rapido); }
            @Override public void fin() { avisar(n, "cerrado", ""); }
            @Override public void via(String via) { avisar(n, "via", via); }
        }, this::dejarDeBuscar);
        // los avisos llegan desde varios hilos; se atienden en el principal y en orden
        Enlace.Oyente o = new Enlace.Oyente() {
            @Override public void abierto(Enlace e) { mano.post(() -> u.abierto(e)); }
            @Override public void recibido(Enlace e, String t) { mano.post(() -> u.recibido(e, t)); }
            @Override public void cerrado(Enlace e) { mano.post(() -> u.cerrado(e)); }
            @Override public void cambio(Enlace e) { mano.post(() -> u.cambio(e)); }
            @Override public void problema(String cual) { mano.post(() -> { if (n == intento) avisar(n, "problema", cual); }); }
        };
        if (wifiAbierto != null) wifiAbierto.acquire();
        if (wifiDespierto != null) wifiDespierto.acquire();
        Network wifi = redWifi();
        lan = new Lan(o, new Lan.Red() {
            @Override public void atar(DatagramSocket s) throws IOException { if (wifi != null) wifi.bindSocket(s); }
            @Override public void atar(Socket s) throws IOException { if (wifi != null) wifi.bindSocket(s); }
        });
        if (buscar) lan.buscar(codigo); else lan.esperar(codigo);
        conPermiso(() -> conBluetooth(() -> {
            if (u != union || lan == null) return; // ya se conectó por wifi, o se arrepintió
            cerca = new Cerca(this, o);
            if (buscar) cerca.buscar(codigo); else cerca.esperar(codigo);
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null && !wm.isWifiEnabled()) avisar(n, "problema", "wifi-apagado");
        }));
    }
    private Network redWifi() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        for (Network r : cm.getAllNetworks()) {
            NetworkCapabilities c = cm.getNetworkCapabilities(r);
            if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return r;
        }
        return null;
    }
    private void dejarDeBuscar() {
        if (lan != null) { lan.terminar(); lan = null; }
        if (cerca != null) { cerca.terminar(); cerca = null; }
        if (wifiAbierto != null) wifiAbierto.release();
    }
    private void terminar() {
        if (union != null) { Union u = union; union = null; u.cerrar(); }
        alTenerPermiso = alEncender = null;
        if (wifiDespierto != null) wifiDespierto.release();
    }

    // ---------- permisos para hablarse de teléfono a teléfono ----------
    private void conPermiso(Runnable r) {
        List<String> faltan = new ArrayList<>();
        for (String p : permisos()) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) faltan.add(p);
        if (faltan.isEmpty()) { r.run(); return; }
        alTenerPermiso = r;
        requestPermissions(faltan.toArray(new String[0]), PEDIR_CERCA);
    }
    private static List<String> permisos() {
        List<String> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) { l.add(Manifest.permission.BLUETOOTH_ADVERTISE); l.add(Manifest.permission.BLUETOOTH_CONNECT); l.add(Manifest.permission.BLUETOOTH_SCAN); }
        if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.NEARBY_WIFI_DEVICES);
        else { l.add(Manifest.permission.ACCESS_COARSE_LOCATION); l.add(Manifest.permission.ACCESS_FINE_LOCATION); }
        return l;
    }
    @Override public void onRequestPermissionsResult(int pedido, String[] permisos, int[] r) {
        if (pedido != PEDIR_CERCA || r.length == 0) return;
        Runnable sigue = alTenerPermiso; alTenerPermiso = null;
        if (sigue == null) return;
        for (int x : r) if (x != PackageManager.PERMISSION_GRANTED) { avisar(intento, "problema", "permiso"); return; }
        sigue.run();
    }

    /** Nearby Connections ya no enciende el Bluetooth por su cuenta: hay que pedirlo. */
    @android.annotation.SuppressLint("MissingPermission") // se llega aquí con los permisos dados
    private void conBluetooth(Runnable r) {
        BluetoothManager bm = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
        BluetoothAdapter b = bm == null ? null : bm.getAdapter();
        if (b == null || b.isEnabled()) { r.run(); return; }
        alEncender = r;
        startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), ENCENDER_BLUETOOTH);
    }
    @Override protected void onActivityResult(int pedido, int r, Intent datos) {
        super.onActivityResult(pedido, r, datos);
        if (pedido != ENCENDER_BLUETOOTH || alEncender == null) return;
        Runnable sigue = alEncender; alEncender = null;
        if (r == RESULT_OK) sigue.run(); else avisar(intento, "problema", "bluetooth");
    }

    // ---------- pantalla ----------
    @Override public void onWindowFocusChanged(boolean si) {
        super.onWindowFocusChanged(si);
        if (si) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onBackPressed() { if (web != null) web.evaluateJavascript("Directo.atras()", null); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { terminar(); if (web != null) web.destroy(); web = null; super.onDestroy(); }
}
