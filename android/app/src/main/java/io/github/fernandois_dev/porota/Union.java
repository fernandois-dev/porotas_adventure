package io.github.fernandois_dev.porota;

import java.util.ArrayList;
import java.util.List;

/**
 * Se buscan por varios caminos a la vez y al final queda uno. Elige quien se une, con el primero que se abre:
 * así los dos teléfonos se quedan siempre con el mismo. Se usa desde un solo hilo.
 */
final class Union {
    interface Aviso { void listo(String via); void dato(String texto, boolean rapido); void fin(); void via(String via); }
    private static final char ELEGIDO = 'e', DATO = 'd', RAPIDO = 'r';

    private final boolean elige;
    private final Aviso aviso;
    private final Runnable dejarDeBuscar;
    private final List<Enlace> candidatos = new ArrayList<>();
    private Enlace elegido;
    private boolean cerrada;

    Union(boolean elige, Aviso aviso, Runnable dejarDeBuscar) { this.elige = elige; this.aviso = aviso; this.dejarDeBuscar = dejarDeBuscar; }

    void abierto(Enlace e) {
        if (cerrada || elegido != null) { e.cerrar(); return; }
        candidatos.add(e);
        if (elige) { e.enviar(String.valueOf(ELEGIDO), false); quedarse(e); }
    }
    private void quedarse(Enlace e) {
        elegido = e; dejarDeBuscar.run();
        for (Enlace o : new ArrayList<>(candidatos)) if (o != e) o.cerrar();
        candidatos.clear();
        aviso.listo(e.via());
    }
    void recibido(Enlace e, String t) {
        if (cerrada || t.isEmpty()) return;
        if (elegido == null && !elige && t.charAt(0) == ELEGIDO && candidatos.contains(e)) quedarse(e);
        else if (e == elegido && (t.charAt(0) == DATO || t.charAt(0) == RAPIDO)) aviso.dato(t.substring(1), t.charAt(0) == RAPIDO);
    }
    void cerrado(Enlace e) {
        candidatos.remove(e);
        if (e == elegido && !cerrada) { cerrada = true; aviso.fin(); }
    }
    void cambio(Enlace e) { if (e == elegido && !cerrada) aviso.via(e.via()); }
    void enviar(String t, boolean rapido) { if (elegido != null && !cerrada) elegido.enviar((rapido ? RAPIDO : DATO) + t, rapido); }
    void cerrar() {
        if (cerrada) return;
        cerrada = true; dejarDeBuscar.run();
        if (elegido != null) elegido.cerrar();
        for (Enlace o : new ArrayList<>(candidatos)) o.cerrar();
        candidatos.clear();
    }
}
