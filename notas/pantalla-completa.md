---
name: pantalla-completa
description: "El juego llena toda la ventana, sin bordes negros (integrado el 2026-12-24): qué eligió en las 8 preguntas, qué descartó y qué decidí yo"
metadata:
  node_type: memory
  type: project
  originSessionId: 596ddca5-7c01-4ecb-948b-12be81d889ef
  modified: 2026-12-24T21:58:47.679Z
---

El 2026-12-24 pidió que el juego se viera en toda la pantalla, incluidos los bordes negros del formato 4:3, «sin alterar nada más», y que antes le hiciera todas las preguntas. Respondió 8 en dos tandas, con tres láminas hechas con el motor a la vista. Quedó integrado ese mismo día.

- **Cámara:** se ve más mapa a los lados y todo conserva su tamaño. Descartó acercar la cámara.
- **Pantalla completa real:** **no** quiso botón ni que entre sola al jugar; si la quiere, usa F11. No añadirla por cuenta propia.
- **Menús:** solo el cartón de orilla a orilla, con todo igual en el centro. Descartó adornos a los lados y reacomodarlos a lo ancho.
- **Duelo:** sin franjas negras; el marcador flota sobre el juego.
- **Cooperativo:** se pueden separar hasta la nueva orilla.
- **Minimapa** en la esquina real, **récords** en la misma tabla de antes, y la **zona oscura fuera de los muros** (El Ojo, Telaraña y Calavera) se queda igual.

**Decidí yo, y se lo conté al entregar:** si el mapa no alcanza para llenar la ventana, la cámara se acerca lo justo (solo pasa en La Mesa, un 7 % en su ventana), y en pantallas anchas los helicópteros entran y salen desde más lejos para no aparecer de la nada.

**Why:** los bordes negros le parecían un defecto visual, pero quiere que lo demás se sienta idéntico.

**How to apply:** los menús se siguen diseñando en 640×480; lo que vaya pegado a una orilla en la partida usa `screen.w` y `screen.h`. Ver [[comprobar-que-nada-mas-cambio]], [[user-equipo-y-forma-de-trabajo]], [[apoyo-en-helicoptero]] y [[suelo-sin-cuadricula]].
