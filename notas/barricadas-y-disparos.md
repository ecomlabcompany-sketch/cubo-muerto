---
name: barricadas-y-disparos
description: "Barricadas: los disparos de jugadores y equipos las atraviesan sin dañarlas y se quitan como las torretas; ya integrado el 2026-12-25, con lo que eligió para cohete, fuego, equipos y Duelo"
metadata:
  type: project
---

El 2026-12-25 pidió que ni él ni sus compañeros dañen las barricadas, y poder quitarlas como las torretas. Respondió 8 preguntas; esto reemplaza su decisión anterior de «barricadas que detienen todas las balas»:

- Balas, riel, lanzallamas y FBI, militares y Juggernaut las **atraviesan** sin efecto al tocarlas («no debe pegar la bala, sigue la trayectoria»).
- **El cohete del jugador sigue estallando ahí** (lo eligió contra la recomendación).
- Se quitan con **otra barricada** en la mano, 0,6 s; las torretas, con cualquier torreta. No quiso mezclarlas.
- **Duelo:** cada uno atraviesa las suyas; las del rival frenan y se rompen a tiros. Cada uno quita solo las suyas. Se le avisó que da ventaja a quien se encierre.
- Pidió lo mismo para torreta, mortero y lanzacohetes: ya lo cumplían, y quedó vigilado en `tests/barricades.test.ts`.

**Decidí yo:** en Cooperativo se quitan también las del compañero (como las torretas); tras quitar una hay que soltar el botón para volver a colocar; siguen rompiéndose con zombies, diablos y con barriles o autos del mapa que detone un enemigo.

**Why:** quiere defensas que solo rompan los enemigos.

**How to apply:** la regla vive en `openTo` y `removable` (`weapons/fire.ts`) e `isAlly` (`weapons/blasts.ts`). Si dice que quedó muy fácil, lo que más pesa es que los equipos disparen tras el muro. Ver [[user-equipo-y-forma-de-trabajo]] y [[teclado-uzi-y-minigun]].
