# Porota's Adventure

Aventura cooperativa para dos, en un bosque mágico. Se juega en el navegador, con uno o dos teléfonos.

- **Un teléfono:** elige "Jugar en un solo teléfono".
- **Dos teléfonos:** una persona crea la partida y la otra entra con el código de 4 letras. Las dos necesitan internet.

Está hecho con HTML y JavaScript, sin pasos de compilación: basta abrir `index.html`.

| Archivo | Qué tiene |
| --- | --- |
| `sim.js` | Reglas, mapa y acertijos |
| `game.js` | Pantalla, controles, sonido y conexión |
| `memorice.js` | El claro del memorice |
| `portada.js` | La portada y el menú |
| `fx.js` | Luces y efectos |
| `historia.js` | Cuento, noticiero y textos |
| `personajes.js` | Dibujo de los personajes |

La conexión entre teléfonos usa [PeerJS](https://peerjs.com) (licencia MIT).
La letra es [Fredoka](https://github.com/hafontia/Fredoka-One) (licencia SIL OFL, en `FREDOKA-LICENSE.txt`).
