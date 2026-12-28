package io.github.fernandois_dev.porota;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * Conexión por el mismo wifi (o por el wifi que comparte uno de los teléfonos), sin salir a internet.
 * Se encuentran por UDP con el código de la partida. Después, lo que no puede perderse va por TCP
 * y las fotos del juego por UDP, para que un paquete perdido no atrase a los que vienen detrás.
 * No usa nada de Android, para poder probarla en un computador.
 */
final class Lan {
    /** Amarra cada conexión al wifi: si no, un wifi sin internet haría que Android use los datos del celular. */
    interface Red {
        void atar(DatagramSocket s) throws IOException;
        void atar(Socket s) throws IOException;
    }

    static final int PUERTO = 47654;
    private static final String MARCA = "POROTA1";
    private static final int MAXIMO_UDP = 60000, MAXIMO_LINEA = 4 << 20, LATIDO = 1000, MUDO = 15000;

    private final Enlace.Oyente oyente;
    private final Red red;
    private final List<Closeable> abiertos = new CopyOnWriteArrayList<>();
    private volatile boolean vivo = true;
    private boolean conectando;

    Lan(Enlace.Oyente oyente, Red red) { this.oyente = oyente; this.red = red; }

    private static void hilo(String nombre, Runnable r) {
        Thread t = new Thread(r, "porota-" + nombre);
        t.setDaemon(true); t.start();
    }
    private static void dormir(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
    private static void cerrar(Closeable c) { try { if (c != null) c.close(); } catch (IOException ignored) { } }
    private void guardar(Closeable c) { abiertos.add(c); if (!vivo) cerrar(c); }

    /** Deja de buscar o de esperar. Los enlaces ya abiertos siguen: cada uno se cierra aparte. */
    void terminar() { vivo = false; for (Closeable c : abiertos) cerrar(c); abiertos.clear(); }

    // ---------- quien crea la partida ----------
    void esperar(String codigo) {
        hilo("espera", () -> {
            ServerSocket srv = null;
            try {
                srv = new ServerSocket(0); guardar(srv);
                DatagramSocket udp = new DatagramSocket(null);
                guardar(udp);
                udp.setReuseAddress(true); udp.setBroadcast(true); red.atar(udp); udp.bind(new InetSocketAddress(PUERTO));
                final int puerto = srv.getLocalPort();
                hilo("anuncio", () -> anunciar(udp, codigo, puerto));
                while (vivo) {
                    Socket s = srv.accept();
                    hilo("llegada", () -> recibirVisita(s, codigo));
                }
            } catch (IOException e) {
                if (vivo) oyente.problema("wifi");
            } finally { cerrar(srv); }
        });
    }
    private void anunciar(DatagramSocket udp, String codigo, int puerto) {
        byte[] b = new byte[64], r = (MARCA + "!" + codigo + " " + puerto).getBytes(StandardCharsets.UTF_8);
        String busco = MARCA + "?" + codigo;
        while (vivo) {
            try {
                DatagramPacket p = new DatagramPacket(b, b.length); udp.receive(p);
                if (new String(b, 0, p.getLength(), StandardCharsets.UTF_8).equals(busco)) udp.send(new DatagramPacket(r, r.length, p.getSocketAddress()));
            } catch (IOException e) { if (udp.isClosed()) return; dormir(50); }
        }
    }
    private void recibirVisita(Socket s, String codigo) {
        try {
            s.setSoTimeout(4000); s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            String[] h = leer(in, 200).split(" "); // MARCA código puertoUdp ficha
            if (h.length != 4 || !h[0].equals(MARCA) || !h[1].equals(codigo)) { cerrar(s); return; }
            DatagramSocket udp = canal();
            s.getOutputStream().write((MARCA + " " + udp.getLocalPort() + "\n").getBytes(StandardCharsets.UTF_8));
            new Camino(s, in, udp, Integer.parseInt(h[2]), h[3]).empezar();
        } catch (IOException | RuntimeException e) { cerrar(s); }
    }
    private DatagramSocket canal() throws IOException {
        DatagramSocket u = new DatagramSocket(null);
        try { red.atar(u); u.bind(new InetSocketAddress(0)); return u; } catch (IOException e) { u.close(); throw e; }
    }

    // ---------- quien se une ----------
    void buscar(String codigo) {
        hilo("busca", () -> {
            try {
                DatagramSocket udp = new DatagramSocket(null);
                guardar(udp);
                udp.setBroadcast(true); red.atar(udp); udp.bind(new InetSocketAddress(0));
                hilo("respuesta", () -> oirRespuestas(udp, codigo));
                byte[] q = (MARCA + "?" + codigo).getBytes(StandardCharsets.UTF_8);
                for (int i = 0; vivo; i++) {
                    // primero a todos de una vez; algunos routers no lo reparten, así que cada tanto se pregunta uno por uno
                    for (InetAddress a : destinos(i % 8 == 2)) {
                        if (!vivo) return;
                        try { udp.send(new DatagramPacket(q, q.length, a, PUERTO)); } catch (IOException ignored) { }
                    }
                    dormir(400);
                }
            } catch (IOException e) { if (vivo) oyente.problema("wifi"); }
        });
    }
    static Set<InetAddress> destinos(boolean unoPorUno) {
        Set<InetAddress> r = new LinkedHashSet<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String nombre = n.getName();
                if (!n.isUp() || n.isLoopback() || n.isPointToPoint() || nombre.startsWith("rmnet") || nombre.startsWith("ccmni")) continue;
                for (InterfaceAddress ia : n.getInterfaceAddresses()) {
                    if (!(ia.getAddress() instanceof Inet4Address)) continue;
                    if (ia.getBroadcast() != null) r.add(ia.getBroadcast());
                    if (!unoPorUno || !ia.getAddress().isSiteLocalAddress()) continue;
                    byte[] b = ia.getAddress().getAddress();
                    for (int i = 1; i < 255; i++) { byte[] c = b.clone(); c[3] = (byte) i; r.add(InetAddress.getByAddress(c)); }
                }
            }
        } catch (IOException ignored) { }
        return r;
    }
    private void oirRespuestas(DatagramSocket udp, String codigo) {
        byte[] b = new byte[64]; String espero = MARCA + "!" + codigo + " ";
        while (vivo) {
            try {
                DatagramPacket p = new DatagramPacket(b, b.length); udp.receive(p);
                String t = new String(b, 0, p.getLength(), StandardCharsets.UTF_8);
                if (!t.startsWith(espero)) continue;
                int puerto = Integer.parseInt(t.substring(espero.length()));
                synchronized (this) { if (conectando) continue; conectando = true; }
                InetAddress a = p.getAddress();
                hilo("llamada", () -> llamar(a, puerto, codigo));
            } catch (NumberFormatException ignored) {
            } catch (IOException e) { if (udp.isClosed()) return; dormir(50); }
        }
    }
    private void llamar(InetAddress a, int puerto, String codigo) {
        Socket s = new Socket(); DatagramSocket udp = null;
        try {
            red.atar(s); s.connect(new InetSocketAddress(a, puerto), 3000);
            s.setSoTimeout(4000); s.setTcpNoDelay(true);
            udp = canal();
            byte[] f = new byte[8]; new SecureRandom().nextBytes(f);
            StringBuilder ficha = new StringBuilder(); for (byte x : f) ficha.append(String.format("%02x", x & 255));
            s.getOutputStream().write((MARCA + " " + codigo + " " + udp.getLocalPort() + " " + ficha + "\n").getBytes(StandardCharsets.UTF_8));
            InputStream in = new BufferedInputStream(s.getInputStream());
            String[] h = leer(in, 200).split(" ");
            if (h.length != 2 || !h[0].equals(MARCA)) throw new IOException("respuesta");
            new Camino(s, in, udp, Integer.parseInt(h[1]), ficha.toString()).empezar();
        } catch (IOException | RuntimeException e) {
            cerrar(s); cerrar(udp); dormir(500);
            synchronized (this) { conectando = false; }
        }
    }

    private static String leer(InputStream in, int maximo) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(256);
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0 || o.size() >= maximo) throw new IOException("fin");
            o.write(c);
        }
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }

    // ---------- el camino abierto ----------
    private static final class Envio {
        final char tipo; final String texto; final boolean rapido;
        Envio(char tipo, String texto, boolean rapido) { this.tipo = tipo; this.texto = texto; this.rapido = rapido; }
    }
    /** Por TCP va una línea por mensaje: "m" + texto, "p" (sigo aquí) o "u" (me llegan tus UDP). Por UDP va ficha + texto. */
    private final class Camino implements Enlace {
        private final Socket s; private final InputStream in; private final DatagramSocket udp;
        private final InetSocketAddress otro; private final String ficha;
        private final LinkedBlockingQueue<Envio> cola = new LinkedBlockingQueue<>();
        private volatile boolean abierto = true, udpSirve;

        Camino(Socket s, InputStream in, DatagramSocket udp, int puertoUdp, String ficha) {
            this.s = s; this.in = in; this.udp = udp; this.ficha = ficha;
            otro = new InetSocketAddress(s.getInetAddress(), puertoUdp);
        }
        void empezar() throws IOException {
            if (!vivo) { cerrar(); return; }
            s.setSoTimeout(MUDO);
            oyente.abierto(this);
            hilo("escribe", this::escribir); hilo("lee", this::leerTcp); hilo("lee-udp", this::leerUdp); hilo("latido", this::latir);
        }
        private void escribir() {
            try {
                OutputStream out = s.getOutputStream();
                while (abierto) {
                    Envio m = cola.take();
                    if (m.rapido && udpSirve) {
                        byte[] b = (ficha + m.texto).getBytes(StandardCharsets.UTF_8);
                        if (b.length <= MAXIMO_UDP) { try { udp.send(new DatagramPacket(b, b.length, otro)); } catch (IOException ignored) { } continue; }
                    }
                    out.write((m.tipo + m.texto + "\n").getBytes(StandardCharsets.UTF_8));
                }
            } catch (IOException | InterruptedException e) { cerrar(); }
        }
        private void latir() {
            byte[] b = ficha.getBytes(StandardCharsets.UTF_8);
            while (abierto) {
                cola.add(new Envio('p', "", false));
                try { udp.send(new DatagramPacket(b, b.length, otro)); } catch (IOException ignored) { }
                dormir(LATIDO);
            }
        }
        private void leerTcp() {
            try {
                while (abierto) {
                    String l = leer(in, MAXIMO_LINEA);
                    if (l.startsWith("m")) oyente.recibido(this, l.substring(1));
                    else if (l.equals("u")) udpSirve = true;
                }
            } catch (IOException ignored) { }
            cerrar();
        }
        private void leerUdp() {
            byte[] b = new byte[65535]; boolean avise = false;
            while (abierto) {
                try {
                    DatagramPacket p = new DatagramPacket(b, b.length); udp.receive(p);
                    String t = new String(b, 0, p.getLength(), StandardCharsets.UTF_8);
                    if (!t.startsWith(ficha)) continue;
                    if (!avise) { avise = true; cola.add(new Envio('u', "", false)); }
                    if (t.length() > ficha.length()) oyente.recibido(this, t.substring(ficha.length()));
                } catch (IOException e) { if (udp.isClosed()) return; }
            }
        }
        @Override public void enviar(String texto, boolean rapido) { if (abierto) cola.add(new Envio('m', texto, rapido)); }
        @Override public void cerrar() {
            synchronized (this) { if (!abierto) return; abierto = false; }
            cola.add(new Envio('p', "", false));
            Lan.cerrar(s); Lan.cerrar(udp);
            oyente.cerrado(this);
        }
        @Override public String via() { return "wifi"; }
    }
}
