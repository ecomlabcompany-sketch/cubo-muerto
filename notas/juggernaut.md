---
name: juggernaut
description: "Tercera granada de apoyo (humo blanco, ×99, tecla H) que trae un solo Juggernaut con minigun calibre .50, ya integrada: diseño elegido (Centurión y Cóndor), sus 16 respuestas, qué no marcó y qué decidí yo"
metadata:
  node_type: memory
  type: project
  originSessionId: eb16f30c-a5ac-4767-9353-7ceedee8ca96
---

El 2026-12-24 pidió otra granada como la del FBI y la de los soldados, llamada **Juggernaut**: humo blanco, helicóptero de fuerzas especiales y un solo personaje, inspirado en cuatro fotos del Juggernaut de MW3, con una minigun giratoria calibre .50. Pidió que le hiciera todas las preguntas antes de empezar, vio tres opciones de personaje y tres helicópteros, y eligió el **Juggernaut B, Centurión** (visor dorado, cuello bajo) y el **helicóptero C, Cóndor** (dos rotores). **Integrado el 2026-12-25**, justo después de Villa Guayacán.

Lo que respondió:

- **Tamaño:** como el diablo, un 25 % más alto que un soldado y mucho más ancho. Armadura **negra** con franjas crema.
- **Detalles:** mochila de munición con cinta hasta la minigun, y pasos pesados (suenan a metal y levantan polvo). **No** marcó mira láser ni cañones al rojo.
- **Minigun:** 40 de daño desde el 2026-12-25, a pedido suyo ([[teclado-uzi-y-minigun]]); antes 60, 10 por segundo, 12 casillas de alcance, dispara al instante. Frena al diablo y revienta autos y barriles. **No** marcó que atraviese zombies.
- **Vida:** 300, y +35 con cada caja, como todos.
- **Sin límite** de cuántos a la vez. Lo eligió viendo los datos: con dos, en Experto ninguno cayó en 8 minutos.
- **Movimiento:** más lento que el jugador, pero aprieta el paso si se aleja. **Pelea** como escolta, igual que los demás, y retrocede si lo rodean.
- **Combo ×99** y en las cajas. **Tecla H**, y Ctrl + H para quedarse o seguir.
- **Bajada:** con cable, despacio, de pie y **disparando desde el aire**.

**Decidí yo; si opina, manda lo que diga:** baliza negra con luz blanca, la etiqueta «Juggernaut» con barra de vida, sin mejoras nunca, solo lo hieren zombies y diablos, no existe en Duelo, nadie lo toca mientras cuelga, busca primero al diablo, no rompe barricadas, los golpes le sacan chispas en vez de sangre, y la página «Apoyo» de las instrucciones pasó a tres columnas. Sus dibujos se pintan por partes para que no haya tirones (`Raster` y `SLICE` en `render/raster.ts`): hacerlos de golpe costaba 45 ms por casco. Los sonidos solo se midieron con números: **nadie los ha oído**, así que si dice que algo suena mal, empezar por ahí (`minigun`, `stomp`, `clank` y `winch`, al final de `core/synth.ts`).

**Why:** quiere «un trabajo impecable y profesional» y elegir viendo opciones en acción antes de integrar.

**How to apply:** los números están en `WEAPONS.minigun`, `BODIES.heavy` y `SUPPORT.crews.heavy` de `balance.ts`; la figura está en `src/render/juggernaut.ts` y el helicóptero en `src/render/condor.ts`. Las opciones que no eligió se borraron el 2026-12-26 ([[fluidez-y-otros-hilos]]). Mismo método que [[soldados-m16]] y [[apoyo-en-helicoptero]]; al cambiar algo, [[comprobar-que-nada-mas-cambio]]. La ciudad que se integró a la vez: [[ciudades-nuevas]].
