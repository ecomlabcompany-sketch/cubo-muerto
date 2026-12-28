---
name: armas-ak47-y-lanzallamas
description: "AK-47 y lanzallamas ya integrados (2026-12-23): qué diseño eligió, qué descartó a propósito y dónde quedaron las otras opciones"
metadata:
  type: project
---

El 2026-12-23 eligió la **AK-47 A (Clásica)** en lugar de la UZI y el **lanzallamas A (Mochila)**, y quedaron integrados en el juego. Las reglas están en el README y en `balance.ts`; aquí solo lo que no se ve en el código:

- Quiso la AK **más poderosa** que la UZI sabiendo que facilita el juego y afecta los récords.
- Pidió 4 casillas de alcance y zombies que siguen ardiendo. **No** marcó suelo ardiendo ni contagio para el lanzallamas: no añadirlos por cuenta propia. El suelo que arde es del [[molotov]], y desde esa sesión el diablo es inmune al lanzallamas en los mapas con refugios.
- Las teclas cambiaron el 2026-12-25 y la UZI volvió como arma aparte: ver [[teclado-uzi-y-minigun]].
- Los diseños B y C descartados se borraron el 2026-12-26 ([[fluidez-y-otros-hilos]]).

**Why:** para armas nuevas quiere elegir entre 3 diseños vistos en acción, hechos con el motor del juego.

**How to apply:** con otra arma, repetir el proceso: preguntas primero, 3 opciones en acción en una página HTML hecha con el motor del juego, y solo después tocar `src/`. Al terminar, no dejar la página ni las opciones dentro del proyecto: pidió la carpeta solo con lo necesario. Ver [[user-equipo-y-forma-de-trabajo]].
