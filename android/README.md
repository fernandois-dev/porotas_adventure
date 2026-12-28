# App para Android

El mismo juego de la página, dentro de una app, para que dos teléfonos se conecten directo y sin servidores.

| Archivo | Qué hace |
| --- | --- |
| `app/src/main/web/directo.js` | Solo se carga en la app: reemplaza la conexión de `game.js` por la directa |
| `Principal.java` | Muestra el juego, pide los permisos y mantiene despierto el wifi |
| `Lan.java` | Conexión por el mismo wifi (TCP para lo importante, UDP para lo que debe llegar rápido) |
| `Cerca.java` | Conexión de teléfono a teléfono con [Nearby Connections](https://developers.google.com/nearby/connections/overview): Bluetooth y wifi directo |
| `Union.java` | Prueba los dos caminos a la vez y se queda con uno |

`Lan`, `Union` y `Enlace` no usan nada de Android: se pueden probar en un computador.

La app no se conecta con la versión web: los dos teléfonos tienen que usar la app.

## Compilar

Con Gradle 8.14, Java 17 o más nuevo y el SDK de Android 36:

```
cd android
gradle -Pfirma=/ruta/firma.properties assembleRelease
```

El APK queda en `app/build/outputs/apk/release/`. `firma.properties` lleva `archivo`, `alias` y `clave`; **ni ese archivo ni la llave van en el repositorio**.
Sin `-Pfirma` sale un APK sin firmar. Para que una versión se instale sobre la anterior, usa la misma llave y sube `versionCode` en `app/build.gradle`.

Los archivos del juego se copian de la raíz al compilar: no hay que duplicarlos aquí. Si se renombra algo de lo que usa `directo.js` (`openHost`, `joinGame`, `closeNet`, `onHostData`, `onGuestData`, `lostConnection`, `paintPause`, `conn`, `peer`), hay que cambiarlo también ahí.
