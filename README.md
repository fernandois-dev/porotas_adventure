# Porota's Adventure

Aventura cooperativa para dos, en un bosque mágico. Se juega en el navegador, con uno o dos teléfonos.

- **Un teléfono:** elige "Jugar en un solo teléfono".
- **Dos teléfonos:** una persona crea la partida y la otra entra con el código de 4 letras. Las dos necesitan internet.

- **App para Android:** en [Releases](https://github.com/fernandois-dev/porotas_adventure/releases) está el APK. Con la app en los dos teléfonos se conectan directo, sin internet. Su código está en [`android/`](android/README.md).

Está hecho con HTML y JavaScript, sin pasos de compilación: basta abrir `index.html`.

| Archivo | Qué tiene |
| --- | --- |
| `sim.js` | Reglas, mapa y acertijos |
| `game.js` | Pantalla, controles, sonido y conexión |
| `red.js` | Segundo camino entre teléfonos |
| `fluido.js` | Movimiento parejo en el segundo teléfono y calidad según el equipo |
| `memorice.js` | El claro del memorice |
| `portada.js` | La portada y el menú |
| `fx.js` | Luces y efectos |
| `historia.js` | Cuento, noticiero y textos |
| `personajes.js` | Dibujo de los personajes |

Los teléfonos se conectan directo con [PeerJS](https://peerjs.com) (licencia MIT). Si la red no lo permite, los mensajes pasan cifrados por un servidor público de MQTT.
La letra es [Fredoka](https://github.com/hafontia/Fredoka-One) (licencia SIL OFL, en `FREDOKA-LICENSE.txt`).
