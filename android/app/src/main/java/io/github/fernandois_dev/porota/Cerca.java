package io.github.fernandois_dev.porota;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.BandwidthInfo;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionOptions;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionType;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.InflaterOutputStream;

/**
 * Conexión de teléfono a teléfono con Nearby Connections, para cuando el wifi no deja que se vean o no hay wifi.
 * Se encuentran por Bluetooth y, si pueden, siguen por wifi directo entre ellos. Todo corre en el hilo principal.
 * DISRUPTIVE: puede soltar el wifi de la casa para armar uno entre los dos, que responde más rápido que el Bluetooth.
 */
final class Cerca {
    private static final String SERVICIO = "io.github.fernandois_dev.porota";
    private static final long VENTAJA_WIFI = 2500, REINTENTO = 1500;

    private final ConnectionsClient cliente;
    private final Enlace.Oyente oyente;
    private final Handler mano = new Handler(Looper.getMainLooper());
    private final Map<String, Camino> caminos = new HashMap<>();
    private String codigo;
    private boolean vivo = true;
    private long desde;

    Cerca(Context c, Enlace.Oyente oyente) { cliente = Nearby.getConnectionsClient(c); this.oyente = oyente; cliente.stopAllEndpoints(); }

    void esperar(String codigo) {
        this.codigo = codigo;
        cliente.startAdvertising(codigo, SERVICIO, ciclo, new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_POINT_TO_POINT).setConnectionType(ConnectionType.DISRUPTIVE).build())
                .addOnFailureListener(this::fallo);
    }

    void buscar(String codigo) {
        this.codigo = codigo; desde = SystemClock.elapsedRealtime();
        cliente.startDiscovery(SERVICIO, new EndpointDiscoveryCallback() {
            @Override public void onEndpointFound(String id, DiscoveredEndpointInfo info) {
                if (!Cerca.this.codigo.equals(info.getEndpointName())) return;
                // si están en el mismo wifi, ese camino es más rápido y se le da ventaja
                mano.postDelayed(() -> pedir(id), Math.max(0, desde + VENTAJA_WIFI - SystemClock.elapsedRealtime()));
            }
            @Override public void onEndpointLost(String id) { }
        }, new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_POINT_TO_POINT).build()).addOnFailureListener(this::fallo);
    }
    private void pedir(String id) {
        if (!vivo || caminos.containsKey(id)) return;
        cliente.requestConnection(codigo, id, ciclo, new ConnectionOptions.Builder().setConnectionType(ConnectionType.DISRUPTIVE).build()).addOnFailureListener(e -> mano.postDelayed(() -> pedir(id), REINTENTO));
    }
    private void fallo(Exception e) {
        if (!vivo) return;
        int c = e instanceof ApiException ? ((ApiException) e).getStatusCode() : 0;
        android.util.Log.w("porota", "cerca", e);
        oyente.problema(c == ConnectionsStatusCodes.MISSING_SETTING_LOCATION_MUST_BE_ON ? "ubicacion" : c == ConnectionsStatusCodes.STATUS_RADIO_ERROR ? "bluetooth" : "cerca " + c);
    }

    /** Deja de buscar o de esperar. Los enlaces abiertos siguen: buscar mientras se juega haría más lenta la conexión. */
    void terminar() {
        vivo = false; mano.removeCallbacksAndMessages(null);
        cliente.stopAdvertising(); cliente.stopDiscovery();
    }

    private final ConnectionLifecycleCallback ciclo = new ConnectionLifecycleCallback() {
        @Override public void onConnectionInitiated(String id, ConnectionInfo info) {
            // quien llama se presenta con el código de la partida; quien espera, también
            if (!vivo || !codigo.equals(info.getEndpointName())) { cliente.rejectConnection(id); return; }
            Camino c = new Camino(id); caminos.put(id, c);
            cliente.acceptConnection(id, c.llegada).addOnFailureListener(e -> caminos.remove(id));
        }
        @Override public void onConnectionResult(String id, ConnectionResolution r) {
            Camino c = caminos.get(id); if (c == null) return;
            if (r.getStatus().isSuccess() && vivo) { c.abierto = true; oyente.abierto(c); return; }
            caminos.remove(id);
            if (r.getStatus().isSuccess()) cliente.disconnectFromEndpoint(id);
            else if (vivo && desde > 0) mano.postDelayed(() -> pedir(id), REINTENTO);
        }
        @Override public void onDisconnected(String id) {
            Camino c = caminos.remove(id); if (c != null) c.fin();
        }
        @Override public void onBandwidthChanged(String id, BandwidthInfo info) {
            Camino c = caminos.get(id); if (c == null) return;
            c.via = info.getQuality() == BandwidthInfo.Quality.HIGH ? "directo" : "bluetooth";
            if (c.abierto) oyente.cambio(c);
        }
    };

    /** Aquí nada se pierde, pero si la conexión no da abasto se manda solo el mensaje rápido más nuevo. */
    private final class Camino implements Enlace {
        private static final int EN_VUELO = 2; private static final long OLVIDO = 1000;
        private final String id;
        private final Map<Long, Long> vuelo = new HashMap<>(); // mensajes rápidos que aún no terminan de salir
        private String pendiente, via = "bluetooth";
        private boolean abierto;

        Camino(String id) { this.id = id; }
        final PayloadCallback llegada = new PayloadCallback() {
            @Override public void onPayloadReceived(String quien, Payload p) {
                byte[] b = p.asBytes(); if (b == null || !abierto) return;
                String t; try { t = abrir(b); } catch (IOException e) { return; }
                oyente.recibido(Camino.this, t);
            }
            @Override public void onPayloadTransferUpdate(String quien, PayloadTransferUpdate u) {
                if (u.getStatus() == PayloadTransferUpdate.Status.IN_PROGRESS || vuelo.remove(u.getPayloadId()) == null) return;
                if (pendiente != null) { String t = pendiente; pendiente = null; enviar(t, true); }
            }
        };
        @Override public void enviar(String texto, boolean rapido) {
            if (!abierto) return;
            long t = SystemClock.elapsedRealtime();
            if (rapido) {
                vuelo.values().removeIf(x -> t - x > OLVIDO);
                if (vuelo.size() >= EN_VUELO) { pendiente = texto; return; }
            }
            Payload p = Payload.fromBytes(cerrarTexto(texto));
            if (rapido) { pendiente = null; vuelo.put(p.getId(), t); }
            cliente.sendPayload(id, p);
        }
        void fin() { if (abierto) { abierto = false; oyente.cerrado(this); } }
        @Override public void cerrar() { caminos.remove(id); cliente.disconnectFromEndpoint(id); fin(); }
        @Override public String via() { return via; }
    }

    private static byte[] cerrarTexto(String t) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        Deflater d = new Deflater(Deflater.BEST_SPEED);
        try (DeflaterOutputStream z = new DeflaterOutputStream(o, d)) { z.write(t.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { throw new IllegalStateException(e); } finally { d.end(); }
        return o.toByteArray();
    }
    private static String abrir(byte[] b) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try (InflaterOutputStream z = new InflaterOutputStream(o)) { z.write(b); }
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }
}
