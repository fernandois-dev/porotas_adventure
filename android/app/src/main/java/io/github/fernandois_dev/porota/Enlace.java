package io.github.fernandois_dev.porota;

/** Un camino abierto entre los dos teléfonos. */
interface Enlace {
    /** Un mensaje rápido puede perderse: importa que llegue pronto, no que lleguen todos. */
    void enviar(String texto, boolean rapido);
    void cerrar();
    String via();

    interface Oyente {
        void abierto(Enlace e);
        void recibido(Enlace e, String texto);
        void cerrado(Enlace e);
        /** Cambió el tipo de conexión. */
        void cambio(Enlace e);
        /** Este camino no se puede usar. */
        void problema(String cual);
    }
}
